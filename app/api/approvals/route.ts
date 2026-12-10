import { registerAllAgents, runAgent } from '@/lib/agents';
import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { notifyOnApproval } from '@/lib/notify';

// Every approval route requires an ADMIN session. Approvals are internal
// governance — candidates/recruiters/clients must never read or act on them.

async function requireAdmin(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return { ok: false as const, res: Response.json({ error: 'Sign in required.' }, { status: 401 }) };
  if (user.role !== 'admin') return { ok: false as const, res: Response.json({ error: 'Admin access required.' }, { status: 403 }) };
  return { ok: true as const, user };
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.res;
  return Response.json({ approvals: await data.approvals.list() });
}

// Admin decides an approval. On approval, the linked entity is activated.
export async function POST(request: Request) {
  registerAllAgents();
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.res;

  const body = await request.json().catch(() => null);
  if (!body?.id || !['approved', 'rejected', 'escalated'].includes(body.status)) {
    return Response.json({ error: 'Need id + status (approved|rejected|escalated)' }, { status: 400 });
  }

  const approval = await data.approvals.get(body.id);
  if (!approval) return Response.json({ error: 'Not found' }, { status: 404 });

  const actor = auth.user.email;
  await data.approvals.decide(body.id, body.status, actor);

  // Activate the linked entity on approval
  let notification = null;
  if (body.status === 'approved') {
    if (approval.type === 'job_posting' && approval.entityId) {
      await data.jobs.update(approval.entityId, { status: 'active' });
    }
    if (approval.type === 'offer' && approval.entityId) {
      await data.applications.update(approval.entityId, { status: 'offer_extended' });
    }
    // Automatically email the candidate for interview invites and offers.
    // Scheduling stays automated — the invite carries a proposed slot.
    notification = await notifyOnApproval(approval);
  }

  // On rejection, take a pending employer job posting off the board.
  if (body.status === 'rejected' && approval.type === 'job_posting' && approval.entityId) {
    await data.jobs.update(approval.entityId, { status: 'closed' });
  }

  // Ask the Approval Agent to sanity-check manual decisions (governance).
  const check = await runAgent('approval', {
    type: approval.type,
    title: approval.title,
    description: approval.description,
    submittedBy: approval.submittedBy,
  });

  await data.audit.log(actor, `approval_${body.status}`, approval.title);

  return Response.json({
    approval: await data.approvals.get(body.id),
    agentNote: check.result.reasoning,
    notification,
  });
}

// Re-run the Approval Agent over a pending request (refresh recommendation).
export async function PUT(request: Request) {
  registerAllAgents();
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.res;

  const body = await request.json().catch(() => null);
  const approval = body?.id ? await data.approvals.get(body.id) : undefined;
  if (!approval) return Response.json({ error: 'Not found' }, { status: 404 });

  const { result } = await runAgent('approval', {
    type: approval.type,
    title: approval.title,
    description: approval.description,
    submittedBy: approval.submittedBy,
  });

  return Response.json({ recommendation: result });
}
