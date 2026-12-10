import { registerAllAgents, runAgent } from '@/lib/agents';
import { data } from '@/lib/db';
import { isEmail, asString, asStringArray, asNumber, asDataUrl } from '@/lib/validate';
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

  // Resolve the job by id, or by role title coming from the Emploi careers site.
  // Upsert when a public careers role has no backend job yet, so applications
  // from Emploi always land in Vitae.
  let job: Job | undefined =
    typeof body.jobId === 'string' ? await data.jobs.get(body.jobId) : undefined;
  if (!job) {
    const roleTitle = asString(body.role, 160) || asString(body.jobTitle, 160);
    if (roleTitle) {
      const all = await data.jobs.list();
      job = all.find((j) => j.title.toLowerCase() === roleTitle.toLowerCase());
      if (!job) {
        const now = new Date().toISOString();
        job = {
          id: `job-${crypto.randomUUID().slice(0, 8)}`,
          title: roleTitle,
          company: 'VCG',
          department: asString(body.department, 120) || 'General',
          location: asString(body.location, 120) || 'Remote',
          remote: true,
          employmentType: 'Full-time',
          currency: 'LPA',
          description: '',
          requirements: [],
          skills: [],
          status: 'active',
          postedBy: 'emploi',
          createdAt: now,
          updatedAt: now,
        };
        await data.jobs.add(job);
      }
    }
  }
  if (!job) return Response.json({ error: 'Missing jobId or role' }, { status: 400 });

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
      title: asString(body.title, 120) || job.title,
      skills: asStringArray(body.skills).map((s) => s.toLowerCase().trim()),
      resumeSummary: asString(body.summary, 2000) || undefined,
      linkedinUrl: asString(body.linkedin, 200) || undefined,
      yearsExperience: asNumber(body.yearsExperience, 0, 60) || undefined,
      resumeName: asString(body.resumeName, 260) || undefined,
      resumeType: asString(body.resumeType, 120) || undefined,
      resumeData: asDataUrl(body.resumeData) || undefined,
      createdAt: new Date().toISOString(),
    };
    await data.candidates.add(candidate);
  }

  // 1) Matching Agent
  const match = await runAgent('matching', {
    candidateName: candidate.name,
    candidateSkills: candidate.skills,
    candidateSummary: candidate.resumeSummary,
    jobTitle: job.title,
    jobSkills: job.skills,
    jobRequirements: job.requirements,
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
  const responses = asStringArray(body.responses, 20);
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
  const outreach = await runAgent('outreach', {
    kind: 'invite',
    to: candidate.email,
    from: 'recruiter@vcg.com',
    context: { jobTitle: job.title, company: job.company, candidateName: candidate.name, score: application.matchScore },
  });

  // 5) Queue an interview-invite approval so an admin can approve → Vitae then
  //    emails the candidate automatically (see /api/approvals + lib/notify).
  const score = application.matchScore || 0;
  await data.approvals.add({
    id: `apr-${crypto.randomUUID().slice(0, 8)}`,
    type: 'outreach',
    title: `Approve outreach — interview invite to ${candidate.name}`,
    description: `Drafted interview invitation for ${job.title}. Match ${score}/100.`,
    entityId: application.id,
    submittedBy: 'emploi',
    status: 'pending',
    agentRecommendation: score >= 70 ? 'approve' : 'review',
    agentReasoning:
      score >= 70
        ? 'Strong match — standard interview invite, safe to approve for sending.'
        : 'Moderate match — review before inviting to interview.',
    riskScore: Math.max(5, Math.min(60, 100 - score)),
    createdAt: new Date().toISOString(),
  });

  return Response.json({
    application,
    candidate,
    match: match.result,
    screening: application.screening,
    outreachDraft: outreach.result,
    timeline,
  });
}
