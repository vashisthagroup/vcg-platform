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
  // Which data backend is actually active, and whether a persistent store is
  // configured. Booleans only — never the secret values themselves.
  const hasPostgres = !!(
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING
  );
  const backend = hasPostgres
    ? 'postgres'
    : process.env.SUPABASE_URL
      ? 'supabase'
      : process.env.GITHUB_TOKEN
        ? 'github'
        : 'memory';

  return Response.json({
    ok: true,
    timestamp: new Date().toISOString(),
    agents: listAgents().length,
    model: { provider, model, live: provider !== 'fallback' },
    backend,
    persistent: backend !== 'memory',
    env: {
      databaseUrl: hasPostgres,
      supabase: !!process.env.SUPABASE_URL,
      githubToken: !!process.env.GITHUB_TOKEN,
    },
    counts: {
      jobs: jobs.length,
      candidates: candidates.length,
      applications: applications.length,
      approvals: approvals.length,
      agentRuns: agentRuns.length,
    },
  });
}
