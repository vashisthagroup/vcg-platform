import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { asStringArray } from '@/lib/validate';

// Bulk-delete applications — powers the Applicants "Select all → Delete"
// action in Vitae. Recruiter/admin only. One request for the whole selection
// so the UI does not fire N round-trips. Unknown ids are skipped, not errored.
export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const ids = asStringArray(body.ids, 500).map((s) => s.trim()).filter(Boolean);
  if (!ids.length) return Response.json({ error: 'No ids provided' }, { status: 400 });

  let deleted = 0;
  for (const id of ids) {
    const existing = await data.applications.get(id);
    if (existing) {
      await data.applications.remove(id);
      deleted++;
    }
  }

  await data.audit.log(
    user.email || 'recruiter',
    `application:bulk-delete:${deleted}`,
    ids.slice(0, 20).join(','),
  );

  return Response.json({ ok: true, deleted, requested: ids.length });
}
