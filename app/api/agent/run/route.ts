import { registerAllAgents, runAgent } from '@/lib/agents';

// Generic agent runner — the single execution path for every agent in the
// platform. UI and other services call this with { agent, input }.
// (Executions are logged centrally inside `runAgent`.)
export async function POST(request: Request) {
  registerAllAgents();
  const body = await request.json().catch(() => null);
  if (!body || typeof body.agent !== 'string') {
    return Response.json({ error: 'Missing "agent"' }, { status: 400 });
  }

  try {
    const { result, meta } = await runAgent(body.agent, body.input ?? {});
    return Response.json({ result, meta });
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
}
