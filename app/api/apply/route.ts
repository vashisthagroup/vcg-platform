import { registerAllAgents, runAgent } from '@/lib/agents';
import { data } from '@/lib/db';
import { isEmail, asString, asStringArray, asNumber, asDataUrl } from '@/lib/validate';
import { extractResumeText } from '@/lib/resume-text';
import { ensureJobSkills, resolveJobForRole } from '@/lib/job-catalog';
import { candidateMatchText } from '@/lib/agents/matching';
import { Application, Candidate, Job } from '@/types';

// The application flow — this is where the platform's agents work together:
//   Matching Agent   → scores candidate↔job fit
//   Screening Agent  → evaluates responses (when provided)
//   Scheduling Agent → auto-books an interview above the cutoff
//   Outreach Agent   → drafts a follow-up (queued for Admin approval)
export async function POST(request: Request) {
  registerAllAgents();
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const email = asString(body.email, 200) || '';
  if (!isEmail(email)) return Response.json({ error: 'A valid email is required' }, { status: 400 });
  const name = asString(body.name, 120) || 'Anonymous';

  // Resolve the job by id, or by the role title the Emploi careers site sends.
  // Titles come from public visitors, so they never create arbitrary jobs:
  // an unknown title is matched to its catalog role, or else filed under
  // "General application" (the requested role is kept on the candidate).
  let job: Job | undefined =
    typeof body.jobId === 'string' ? await data.jobs.get(body.jobId) : undefined;
  if (job) job = await ensureJobSkills(job);
  const roleTitle = asString(body.role, 160) || asString(body.jobTitle, 160);
  if (!job && roleTitle) job = await resolveJobForRole(roleTitle);
  if (!job) return Response.json({ error: 'Missing jobId or role' }, { status: 400 });

  const uploadedResume = asDataUrl(body.resumeData) || undefined;
  const uploadedResumeText = extractResumeText(uploadedResume) || undefined;

  // Upsert candidate
  let candidate: Candidate | undefined = (await data.candidates.list()).find(
    (c) => c.email?.toLowerCase() === email.toLowerCase(),
  );
  if (!candidate) {
    candidate = {
      id: `cand-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      phone: asString(body.phone, 40) || undefined,
      location: asString(body.location, 120) || undefined,
      title: asString(body.title, 120) || roleTitle || job.title,
      skills: asStringArray(body.skills).map((s) => s.toLowerCase().trim()),
      resumeSummary: asString(body.summary, 2000) || undefined,
      linkedinUrl: asString(body.linkedin, 200) || undefined,
      yearsExperience: asNumber(body.yearsExperience, 0, 60) || undefined,
      resumeName: asString(body.resumeName, 260) || undefined,
      resumeType: asString(body.resumeType, 120) || undefined,
      resumeData: uploadedResume,
      resumeText: uploadedResumeText,
      createdAt: new Date().toISOString(),
    };
    await data.candidates.add(candidate);
  }

  const responses = asStringArray(body.responses, 20);

  // Returning candidates come from the light list, whose résumé text is
  // truncated; read the full record unless they just sent a new résumé.
  let resumeText = uploadedResumeText;
  if (!resumeText) {
    const full = await data.candidates.get(candidate.id);
    resumeText = full?.resumeText || extractResumeText(full?.resumeData) || candidate.resumeText;
  }

  // 1) Matching Agent: scores the résumé, note and answers against the job.
  // candidateText goes last: the activity log keeps only the first 400
  // characters of the input, so it doesn't fill up with résumé text.
  const match = await runAgent('matching', {
    candidateName: candidate.name,
    candidateSkills: candidate.skills,
    candidateSummary: candidate.resumeSummary,
    jobTitle: job.title,
    jobSkills: job.skills,
    jobRequirements: job.requirements,
    candidateText: candidateMatchText({
      resumeText,
      summary: Array.from(new Set([candidate.resumeSummary, asString(body.summary, 2000)].filter(Boolean))).join('\n'),
      responses,
    }),
  });

  const application: Application = {
    id: `app-${crypto.randomUUID().slice(0, 8)}`,
    candidateId: candidate.id,
    jobId: job.id,
    status: 'applied',
    matchScore: match.result.score,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const timeline: string[] = [`Matching Agent scored fit: ${match.result.score}/100`];

  // 2) Screening Agent (when responses supplied)
  if (responses.length) application.responses = responses;
  if (responses.length) {
    const screening = await runAgent('screening', {
      candidateName: candidate.name,
      jobTitle: job.title,
      requirements: job.requirements,
      responses,
    });
    application.screening = screening.result;
    application.status = 'screened';
    timeline.push(`Screening Agent: ${screening.result.score}/100 → ${screening.result.recommendation}`);

    // 3) Scheduling Agent
    const scheduling = await runAgent('scheduling', {
      candidateName: candidate.name,
      jobTitle: job.title,
      recruiterAvailability: ['Mon 10:00', 'Tue 14:00', 'Wed 11:00'],
      matchScore: Math.max(match.result.score, screening.result.score),
      autoScheduleCutoff: 75,
    });
    if (scheduling.result.shouldAutoSchedule) {
      application.status = 'interview_scheduled';
      timeline.push(`Scheduling Agent auto-booked: ${scheduling.result.proposedSlot}`);
    } else {
      timeline.push('Scheduling Agent: below cutoff, manual scheduling.');
    }
  }

  await data.applications.add(application);

  // 4) Outreach Agent drafts a follow-up message
  await runAgent('outreach', {
    kind: 'invite',
    to: candidate.email,
    from: 'recruiter@vcg.com',
    context: { jobTitle: job.title, company: job.company, candidateName: candidate.name, score: application.matchScore },
  });

  // 5) Outreach is automated — the invite is drafted and handled by agents.
  //    No admin approval is created for outreach/email: the admin queue is
  //    reserved for job-post and account approvals only.

  // This endpoint is public. Return only an acknowledgement: echoing the
  // candidate record would hand anyone who knows an applicant's email their
  // phone, location and résumé text.
  return Response.json({ ok: true, applicationId: application.id, status: application.status });
}
