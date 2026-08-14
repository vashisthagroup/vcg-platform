import { registerAllAgents, runAgent } from '@/lib/agents';
import { data } from '@/lib/db';
import { isEmail, asString, asStringArray, asNumber } from '@/lib/validate';
import { Application, Candidate } from '@/types';

// The application flow — this is where the platform's agents work together:
//   Matching Agent   → scores candidate↔job fit
//   Screening Agent  → evaluates responses (when provided)
//   Scheduling Agent → auto-books an interview above the cutoff
//   Outreach Agent   → drafts a follow-up (queued for Admin approval)
export async function POST(request: Request) {
  registerAllAgents();
  const body = await request.json().catch(() => null);
  if (!body || typeof body.jobId !== 'string') {
    return Response.json({ error: 'Missing jobId' }, { status: 400 });
  }
  const email = asString(body.email, 200) || '';
  if (!isEmail(email)) return Response.json({ error: 'A valid email is required' }, { status: 400 });
  const name = asString(body.name, 120) || 'Anonymous';

  const job = await data.jobs.get(body.jobId);
  if (!job) return Response.json({ error: 'Job not found' }, { status: 404 });

  // Upsert candidate
  let candidate: Candidate | undefined = (await data.candidates.list()).find(
    (c) => c.email?.toLowerCase() === email.toLowerCase(),
  );
  if (!candidate) {
    candidate = {
      id: `cand-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      location: asString(body.location, 120) || undefined,
      title: asString(body.title, 120) || undefined,
      skills: asStringArray(body.skills).map((s) => s.toLowerCase().trim()),
      resumeSummary: asString(body.summary, 2000) || undefined,
      yearsExperience: asNumber(body.yearsExperience, 0, 60) || undefined,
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

  return Response.json({
    application,
    candidate,
    match: match.result,
    screening: application.screening,
    outreachDraft: outreach.result,
    timeline,
  });
}
