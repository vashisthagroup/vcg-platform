import { registerAllAgents, detectProvider } from '@/lib/agents';
import { isSupabaseConfigured } from '@/lib/supabase';
import { isGithubConfigured } from '@/lib/db-github';

// Connection status for the "Go live" setup page — reports what's wired up
// (LLM provider + database) so a non-technical user can see what's connected.
export async function GET() {
  registerAllAgents();
  const { provider, model } = detectProvider();

  let backend = 'memory';
  let dbDescription = 'Built-in demo store — works now, but data lives on this server only.';
  if (isSupabaseConfigured()) {
    backend = 'supabase';
    dbDescription = 'Hosted Postgres (Supabase) — data persists across users/devices.';
  } else if (isGithubConfigured()) {
    backend = 'github';
    dbDescription = 'GitHub-backed store — data persists across redeploys.';
  }

  return Response.json({
    llm: {
      configured: provider !== 'fallback',
      provider,
      model,
      live: provider !== 'fallback',
    },
    database: {
      configured: backend !== 'memory',
      backend,
      description: dbDescription,
    },
  });
}
