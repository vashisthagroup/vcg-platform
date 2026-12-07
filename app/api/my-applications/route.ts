import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { ApplicationStatus } from '@/types';

// The signed-in candidate's own applications, with a stage index that matches
// the Emploi tracker steps. This is how a recruiter's stage change in Vitae
// becomes visible to the candidate.

// Emploi tracker steps:
// 0 Applied · 1 Screening form · 2 Assessment · 3 R1 · 4 R2 · 5 R3 · 6 Offer · 7 Offer accepted · 8 Joined
const STAGE_IDX: Record<ApplicationStatus, number> = {
  applied: 0,
  screening: 1,
  screened: 2,
  interview_scheduled: 3,
  interview_completed: 4,
  offer_pending: 6,
  offer_extended: 6,
  hired: 8,
  rejected: 1,
};

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user?.email) return Response.json({ applications: [] });

  const [apps, cands, jobs] = await Promise.all([
    data.applications.list(),
    data.candidates.list(),
    data.jobs.list(),
  ]);
  const mine = cands.filter((c) => c.email?.toLowerCase() === user.email.toLowerCase()).map((c) => c.id);
  const jobById = new Map(jobs.map((j) => [j.id, j]));

  const applications = apps
    .filter((a) => mine.includes(a.candidateId))
    .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime())
    .map((a) => ({
      role: jobById.get(a.jobId)?.title || 'Role',
      name: user.name,
      submittedAt: a.createdAt,
      stageIdx: STAGE_IDX[a.status] ?? 0,
      status: a.status,
      rejected: a.status === 'rejected',
      screeningDone: !!a.screening,
    }));

  return Response.json({ applications });
}
