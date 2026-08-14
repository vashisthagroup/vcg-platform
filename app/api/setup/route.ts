import { registerAllAgents, detectProvider } from '@/lib/agents';
import { isSupabaseConfigured } from '@/lib/supabase';

// Connection status for the "Go live" setup page — reports what's wired up
// (LLM provider + database) so a non-technical user can see exactly what's
// left to connect.
export async function GET() {
  registerAllAgents();
  const { provider, model } = detectProvider();

  return Response.json({
    llm: {
      configured: provider !== 'fallback',
      provider,
      model,
      live: provider !== 'fallback',
    },
    database: {
      configured: isSupabaseConfigured(),
      backend: isSupabaseConfigured() ? 'supabase' : 'memory',
      description: isSupabaseConfigured()
        ? 'Hosted Postgres (Supabase) — data persists across users/devices.'
        : 'Built-in demo store — works now, but data lives on this server only.',
    },
  });
}
