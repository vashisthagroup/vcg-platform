import { data } from '@/lib/db';
import { getSessionUser, requireStaff } from '@/lib/auth';
import { ApplicationStatus } from '@/types';
import { asString } from '@/lib/validate';

// Recruiter actions in Vitae (advance stage, reject, etc.) persist here so the
// change is durable and flows back to the candidate's Emploi tracker.

const STAGE_TO_STATUS: Record<string, ApplicationStatus> = {
  Applied: 'applied',
  Screening: 'screening',
  TR1: 'interview_scheduled',
  TR2: 'interview_completed',
  Offer: 'offer_extended',
  Hired: 'hired',
  Rejected: 'rejected',
};

const VALID: ApplicationStatus[] = [
  'applied', 'screening', 'screened', 'interview_scheduled',
  'interview_completed', 'offer_pending', 'offer_extended', 'hired', 'rejected',
];

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(request);
  if (!auth.ok) return auth.res;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const stage = asString(body.stage, 40);
  const rawStatus = asString(body.status, 40);
  const status: ApplicationStatus | undefined =
    (stage && STAGE_TO_STATUS[stage]) ||
    (rawStatus && VALID.includes(rawStatus as ApplicationStatus) ? (rawStatus as ApplicationStatus) : undefined);

  if (!status) return Response.json({ error: 'Missing or invalid stage/status' }, { status: 400 });

  const existing = await data.applications.get(id);
  if (!existing) return Response.json({ error: 'Application not found' }, { status: 404 });

  await data.applications.update(id, { status, updatedAt: new Date().toISOString() });
  await data.audit.log(auth.user.email, `stage:${status}`, id);

  const updated = await data.applications.get(id);
  return Response.json({ application: updated });
}

// Delete a single application (recruiter/admin). Used by the Applicants
// bulk-select → Delete action and single-row delete.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const existing = await data.applications.get(id);
  if (!existing) return Response.json({ error: 'Application not found' }, { status: 404 });
  await data.applications.remove(id);
  await data.audit.log(user.email || 'recruiter', 'application:delete', id);
  return Response.json({ ok: true, deleted: id });
}
