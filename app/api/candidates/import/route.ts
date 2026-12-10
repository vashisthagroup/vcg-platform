import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { isEmail, asString, asStringArray, asNumber, asDataUrl } from '@/lib/validate';
import { Application, ApplicationStatus, Candidate, Job } from '@/types';

// Bulk candidate import used by Vitae's "Import candidates" modal (CSV, pasted
// rows, and parsed resumes). Unlike the old client-only flow, this PERSISTS to
// the database: it upserts a candidate (by email), ensures the job exists (by
// role title), and creates an application so the candidate shows in the
// pipeline. Idempotent per candidate+job. Gated to recruiters/admins.
//
// Large uploads (the modal advertises ~1 lakh rows) must be sent in batches —
// the server caps one request at MAX_ROWS and the client loops.
const MAX_ROWS = 2000;

const STAGE_TO_STATUS: Record<string, ApplicationStatus> = {
  applied: 'applied',
  screening: 'screening',
  screened: 'screening',
  tr1: 'interview_scheduled',
  tr2: 'interview_completed',
  interview: 'interview_scheduled',
  offer: 'offer_pending',
  hired: 'hired',
  rejected: 'rejected',
};

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized — sign in as a recruiter or admin.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const rows: unknown[] | null = Array.isArray(body?.candidates) ? body.candidates : null;
  if (!rows || !rows.length) return Response.json({ error: 'No candidates provided' }, { status: 400 });
  if (rows.length > MAX_ROWS) {
    return Response.json({ error: `Too many rows in one request (max ${MAX_ROWS}). Send in batches.` }, { status: 413 });
  }

  const [cands, jobs, apps] = await Promise.all([
    data.candidates.list(),
    data.jobs.list(),
    data.applications.list(),
  ]);
  const candByEmail = new Map(cands.filter((c) => c.email).map((c) => [c.email.toLowerCase(), c]));
  const jobByTitle = new Map(jobs.map((j) => [j.title.toLowerCase(), j]));
  const appPairs = new Set(apps.map((a) => `${a.candidateId}|${a.jobId}`));
  const now = () => new Date().toISOString();

  let createdCandidates = 0;
  let createdApplications = 0;
  let skipped = 0;

  for (const raw of rows as Record<string, unknown>[]) {
    const name = asString(raw?.name, 120) || '';
    const emailIn = asString(raw?.email, 200) || '';
    if (!name && !emailIn) {
      skipped++;
      continue;
    }

    // ---- candidate upsert (by email when we have a real one) ----
    const emailValid = isEmail(emailIn);
    let candidate: Candidate | undefined = emailValid ? candByEmail.get(emailIn.toLowerCase()) : undefined;
    if (!candidate) {
      const email = emailValid
        ? emailIn
        : `${(name || 'candidate').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'candidate'}.${Date.now()}${createdCandidates}@imported.local`;
      candidate = {
        id: `cand-${crypto.randomUUID().slice(0, 8)}`,
        name: name || emailIn.split('@')[0] || 'Candidate',
        email,
        phone: asString(raw?.phone, 40) || undefined,
        location: asString(raw?.location, 120) || undefined,
        title: asString(raw?.role, 160) || undefined,
        skills: asStringArray(raw?.skills, 50).map((s) => s.toLowerCase().trim()),
        resumeSummary: asString(raw?.summary, 2000) || undefined,
        yearsExperience: asNumber(raw?.yearsExperience, 0, 60) ?? undefined,
        resumeName: asString(raw?.resumeName, 260) || undefined,
        resumeType: asString(raw?.resumeType, 120) || undefined,
        resumeData: asDataUrl(raw?.resumeData) || undefined,
        createdAt: now(),
      };
      await data.candidates.add(candidate);
      if (candidate.email) candByEmail.set(candidate.email.toLowerCase(), candidate);
      createdCandidates++;
    }

    // ---- job upsert (by role title) ----
    const roleTitle = asString(raw?.role, 160) || 'General';
    let job: Job | undefined = jobByTitle.get(roleTitle.toLowerCase());
    if (!job) {
      job = {
        id: `job-${crypto.randomUUID().slice(0, 8)}`,
        title: roleTitle,
        company: 'VCG',
        department: asString(raw?.department, 120) || 'General',
        location: asString(raw?.location, 120) || 'Remote',
        remote: true,
        employmentType: 'Full-time',
        currency: 'LPA',
        description: '',
        requirements: [],
        skills: [],
        status: 'active',
        postedBy: user.email,
        createdAt: now(),
        updatedAt: now(),
      };
      await data.jobs.add(job);
      jobByTitle.set(roleTitle.toLowerCase(), job);
    }

    // ---- application (skip duplicate candidate+job) ----
    const pair = `${candidate.id}|${job.id}`;
    if (appPairs.has(pair)) {
      skipped++;
      continue;
    }
    const stageKey = (asString(raw?.stage, 40) || 'applied').toLowerCase().replace(/[\s_-]+/g, '');
    const application: Application = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      candidateId: candidate.id,
      jobId: job.id,
      status: STAGE_TO_STATUS[stageKey] || 'applied',
      matchScore: asNumber(raw?.match, 0, 100) ?? 0,
      createdAt: now(),
      updatedAt: now(),
    };
    await data.applications.add(application);
    appPairs.add(pair);
    createdApplications++;
  }

  return Response.json({
    ok: true,
    createdCandidates,
    createdApplications,
    skipped,
    received: rows.length,
  });
}
