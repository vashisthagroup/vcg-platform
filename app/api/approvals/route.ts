import { registerAllAgents, runAgent } from '@/lib/agents';
import { data } from '@/lib/db';

export async function GET() {
  return Response.json({ approvals: await data.approvals.list() });
}

// Admin decides an approval. On approval, the linked entity is activated.
export async function POST(request: Request) {
  registerAllAgents();
  const body = await request.json().catch(() => null);
  if (!body?.id || !['approved', 'rejected', 'escalated'].includes(body.status)) {
    return Response.json({ error: 'Need id + status (approved|rejected|escalated)' }, { status: 400 });
  }

  const approval = await data.approvals.get(body.id);
  if (!approval) return Response.json({ error: 'Not found' }, { status: 404 });

  const actor = body.actor || 'admin@vcg.com';
  await data.approvals.decide(body.id, body.status, actor);

  // Activate the linked entity on approval
  if (body.status === 'approved') {
    if (approval.type === 'job_posting' && approval.entityId) {
      await data.jobs.update(approval.entityId, { status: 'active' });
    }
    if (approval.type === 'offer' && approval.entityId) {
      await data.applications.update(approval.entityId, { status: 'offer_extended' });
    }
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
  });
}

// Re-run the Approval Agent over a pending request (refresh recommendation).
export async function PUT(request: Request) {
  registerAllAgents();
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
