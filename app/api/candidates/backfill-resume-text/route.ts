import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { extractResumeText } from '@/lib/resume-text';
import { asNumber } from '@/lib/validate';

// One-time (resumable) backfill: extract plain text from résumés already stored
// in the database so they become full-text searchable. Processes a bounded slice
// per call (the client loops with the returned nextOffset) to stay within
// serverless time limits. Recruiter / admin / team only.

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const offset = asNumber(body?.offset, 0, 1_000_000) ?? 0;
  const limit = asNumber(body?.limit, 1, 60) ?? 25;

  // Lightweight list (no blobs): tells us who has a résumé and whether text is
  // already present, in a stable created_at order.
  const all = await data.candidates.list();
  const total = all.length;
  const slice = all.slice(offset, offset + limit);

  let processed = 0;
  let updated = 0;
  let skippedNoText = 0;
  for (const lite of slice) {
    processed++;
    // Already has indexed text, or never had a résumé file → nothing to do.
    if (!lite.hasResume) continue;
    if (lite.resumeText && lite.resumeText.trim().length > 0) continue;
    const full = await data.candidates.get(lite.id);
    if (!full?.resumeData) continue;
    const text = extractResumeText(full.resumeData);
    if (text && text.trim().length > 0) {
      await data.candidates.update(lite.id, { resumeText: text });
      updated++;
    } else {
      skippedNoText++;
    }
  }

  const nextOffset = offset + slice.length;
  return Response.json({
    ok: true,
    processed,
    updated,
    skippedNoText,
    offset,
    nextOffset,
    total,
    done: nextOffset >= total,
  });
}
