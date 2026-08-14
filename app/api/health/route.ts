import { registerAllAgents, listAgents, detectProvider } from '@/lib/agents';
import { data } from '@/lib/db';

// Health / status — shows what's live without poking internals.
export async function GET() {
  registerAllAgents();
  const { provider, model } = detectProvider();
  const [jobs, candidates, applications, approvals, agentRuns] = await Promise.all([
    data.jobs.list(),
    data.candidates.list(),
    data.applications.list(),
    data.approvals.list(),
    data.agentRuns.list(),
  ]);
  return Response.json({
    ok: true,
    timestamp: new Date().toISOString(),
    agents: listAgents().length,
    model: { provider, model, live: provider !== 'fallback' },
    counts: {
      jobs: jobs.length,
      candidates: candidates.length,
      applications: applications.length,
      approvals: approvals.length,
      agentRuns: agentRuns.length,
    },
  });
}
