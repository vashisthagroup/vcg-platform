import { registerAllAgents, runAgent } from '@/lib/agents';
import { data } from '@/lib/db';
import { SourcingResult } from '@/lib/agents/sourcing';

// Emploi job search — run the Sourcing Agent to rank active jobs for a
// candidate's skills, returning a personalized, ranked job feed.
export async function POST(request: Request) {
  registerAllAgents();
  const body = await request.json().catch(() => null);
  const skills: string[] = (body?.skills || []).map((s: string) => s.toLowerCase().trim());

  const allJobs = await data.jobs.list();
  const pool = allJobs
    .filter((j) => j.status === 'active' || j.status === 'pending_approval')
    .map((j) => ({ id: j.id, title: j.title, skills: j.skills, location: j.location }));

  if (pool.length === 0) return Response.json({ rankedIds: [], jobs: [], notes: 'No jobs available.' });

  const { result } = (await runAgent('sourcing', {
    mode: 'jobs-for-candidate',
    target: { skills, title: body?.title, location: body?.location },
    pool,
  })) as { result: SourcingResult };

  const byId = new Map(allJobs.map((j) => [j.id, j]));
  const ranked = result.rankedIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .concat(allJobs.filter((j) => !result.rankedIds.includes(j.id)));

  return Response.json({ rankedIds: result.rankedIds, jobs: ranked, notes: result.notes });
}
