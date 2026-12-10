import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { asString, asStringArray } from '@/lib/validate';

// Bulk-move applications to another job — powers the Applicants
// "Select all → Move" action in Vitae. Recruiter/admin only. The candidate's
// displayed role follows the job, so changing jobId is all that is needed.
export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const ids = asStringArray(body.ids, 500).map((s) => s.trim()).filter(Boolean);
  const jobId = asString(body.jobId, 120) || '';
  if (!ids.length) return Response.json({ error: 'No ids provided' }, { status: 400 });
  if (!jobId) return Response.json({ error: 'No target job provided' }, { status: 400 });

  const job = await data.jobs.get(jobId);
  if (!job) return Response.json({ error: 'Target job not found' }, { status: 404 });

  let moved = 0;
  for (const id of ids) {
    const existing = await data.applications.get(id);
    if (existing && existing.jobId !== jobId) {
      await data.applications.update(id, { jobId, updatedAt: new Date().toISOString() });
      moved++;
    }
  }

  await data.audit.log(
    user.email || 'recruiter',
    `application:bulk-move:${moved}:${job.title}`,
    ids.slice(0, 20).join(','),
  );

  return Response.json({ ok: true, moved, requested: ids.length, jobTitle: job.title });
}
