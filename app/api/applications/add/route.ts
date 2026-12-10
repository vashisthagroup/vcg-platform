import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { asStringArray } from '@/lib/validate';
import { Application } from '@/types';

// Add candidates to one OR MORE jobs without removing their existing
// applications — powers Vitae's "Add to job(s)" action (incl. the AI JD search
// results and a single candidate into several roles). Idempotent per
// candidate+job. Recruiter / admin / team / agency only.
function scoreMatch(candSkills: string[], jobSkills: string[]): number {
  if (!jobSkills.length) return 0;
  const have = candSkills.map((s) => s.toLowerCase().trim());
  let m = 0;
  for (const js of jobSkills) {
    const s = js.toLowerCase().trim();
    if (!s) continue;
    if (have.some((h) => h === s || (h.length > 2 && s.length > 2 && (h.includes(s) || s.includes(h))))) m++;
  }
  return Math.round((m / jobSkills.length) * 100);
}

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee', 'client'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const candidateIds = asStringArray(body.candidateIds, 1000).map((s) => s.trim()).filter(Boolean);
  const jobIds = asStringArray(body.jobIds, 50).map((s) => s.trim()).filter(Boolean);
  if (!candidateIds.length) return Response.json({ error: 'No candidates provided' }, { status: 400 });
  if (!jobIds.length) return Response.json({ error: 'No jobs provided' }, { status: 400 });

  const [cands, jobs, apps] = await Promise.all([
    data.candidates.list(),
    data.jobs.list(),
    data.applications.list(),
  ]);
  const candById = new Map(cands.map((c) => [c.id, c]));
  const jobById = new Map(jobs.map((j) => [j.id, j]));
  const pairs = new Set(apps.map((a) => `${a.candidateId}|${a.jobId}`));
  const now = () => new Date().toISOString();

  let created = 0;
  let skipped = 0;
  for (const cid of candidateIds) {
    const cand = candById.get(cid);
    if (!cand) { skipped++; continue; }
    for (const jid of jobIds) {
      const job = jobById.get(jid);
      if (!job) { skipped++; continue; }
      const pair = `${cid}|${jid}`;
      if (pairs.has(pair)) { skipped++; continue; }
      const application: Application = {
        id: `app-${crypto.randomUUID().slice(0, 8)}`,
        candidateId: cid,
        jobId: jid,
        status: 'applied',
        matchScore: scoreMatch(cand.skills || [], job.skills || []),
        createdAt: now(),
        updatedAt: now(),
      };
      await data.applications.add(application);
      pairs.add(pair);
      created++;
    }
  }

  await data.audit.log(user.email || 'recruiter', `application:add:${created}`, jobIds.join(','));
  return Response.json({ ok: true, created, skipped });
}
