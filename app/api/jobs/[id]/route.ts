import { data } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { asString } from '@/lib/validate';
import { Job } from '@/types';

// Open, pause or close a job from Vitae. Closing keeps the job and its
// applications (nothing is deleted); a closed job takes no new Emploi
// applications and can be reopened. Staff only.
const SETTABLE: Job['status'][] = ['active', 'paused', 'closed'];

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(request);
  if (!auth.ok) return auth.res;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const status = asString(body?.status, 20) as Job['status'] | undefined;
  if (!status || !SETTABLE.includes(status)) {
    return Response.json({ error: 'status must be active, paused or closed' }, { status: 400 });
  }

  const job = await data.jobs.get(id);
  if (!job) return Response.json({ error: 'Job not found' }, { status: 404 });
  await data.jobs.update(id, { status });
  await data.audit.log(auth.user.email, `job:${status}`, id);
  return Response.json({ ok: true, id, status });
}
