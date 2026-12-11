import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { evaluateScreening } from '@/lib/screening';
import type { ScreeningResult } from '@/types';

// Run AI text screening on one application, or several.
//
// POST { applicationId }            → screen one
// POST { applicationIds: [...] }     → screen many (bulk, capped)
//
// Internal roles only. The result (score + HIRE/MAYBE/REJECT + strengths/
// weaknesses + reasoning) is stored on the application and also returned.
export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const ids: string[] = Array.isArray(body.applicationIds)
    ? body.applicationIds.filter((x: unknown) => typeof x === 'string').slice(0, 200)
    : typeof body.applicationId === 'string'
      ? [body.applicationId]
      : [];
  if (!ids.length) return Response.json({ error: 'Missing applicationId' }, { status: 400 });

  const results: Record<string, ScreeningResult> = {};
  let screened = 0;
  let failed = 0;

  for (const id of ids) {
    try {
      const app = await data.applications.get(id);
      if (!app) {
        failed++;
        continue;
      }
      // Full candidate read so résumé text is available to the scorer.
      const cand = await data.candidates.get(app.candidateId);
      const job = app.jobId ? await data.jobs.get(app.jobId) : undefined;
      const result = evaluateScreening(cand || {}, job, app.responses || []);
      await data.applications.update(id, { screening: result, matchScore: result.score });
      results[id] = result;
      screened++;
    } catch {
      failed++;
    }
  }

  if (screened) {
    await data.audit.log(
      user.email || 'recruiter',
      'screening:run',
      screened === 1 ? ids[0] : `${screened} applications`,
    );
  }

  // Single-call convenience: surface the one result at the top level too.
  const single = ids.length === 1 ? results[ids[0]] : undefined;
  return Response.json({ ok: screened > 0, screened, failed, results, screening: single });
}
