import { registerAllAgents, listAgents, detectProvider } from '@/lib/agents';
import { data } from '@/lib/db';
import { postgresUrl } from '@/lib/db-postgres';

// Health / status — shows what's live without poking internals.
export async function GET() {
  registerAllAgents();
  const { provider, model } = detectProvider();

  const hasPostgres = !!postgresUrl();
  const backend = hasPostgres
    ? 'postgres'
    : process.env.SUPABASE_URL
      ? 'supabase'
      : process.env.GITHUB_TOKEN
        ? 'github'
        : 'memory';

  // Try the data layer, but never 500 the health check — report the error so
  // we can diagnose a misconfigured database without taking the route down.
  let counts: Record<string, number> | null = null;
  let dbError: { message: string; code?: string } | null = null;
  try {
    const [jobs, candidates, applications, approvals, agentRuns] = await Promise.all([
      data.jobs.list(),
      data.candidates.list(),
      data.applications.list(),
      data.approvals.list(),
      data.agentRuns.list(),
    ]);
    counts = {
      jobs: jobs.length,
      candidates: candidates.length,
      applications: applications.length,
      approvals: approvals.length,
      agentRuns: agentRuns.length,
    };
  } catch (e: unknown) {
    const err = e as { message?: string; code?: string };
    // Message only — the connection string / password is never included here.
    dbError = { message: String(err?.message || e).slice(0, 300), code: err?.code };
  }

  return Response.json({
    ok: !dbError,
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
    counts,
    dbError,
  });
}
