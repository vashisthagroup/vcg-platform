import { registerAllAgents, listAgents, detectProvider } from '@/lib/agents';

export async function GET() {
  registerAllAgents();
  const { provider, model } = detectProvider();
  return Response.json({
    agents: listAgents(),
    provider,
    model,
    live: provider !== 'fallback',
  });
}
