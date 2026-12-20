import { data } from '@/lib/db';
import { getSessionUser, hashPassword, verifyPassword } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Passwords that have been published in this repo's history. Never accept
// them as a new password.
const PUBLISHED = new Set(['vcg@admin2026', 'demo123']);

// Change the signed-in user's own password. Requires the current password
// (unless the account has none yet, e.g. it was created without one).
export async function POST(request: Request) {
  const session = await getSessionUser(request);
  if (!session) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const current = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const next = typeof body?.newPassword === 'string' ? body.newPassword : '';

  if (next.length < 10) return Response.json({ error: 'Use at least 10 characters for the new password.' }, { status: 400 });
  if (next.length > 200) return Response.json({ error: 'That password is too long.' }, { status: 400 });
  if (PUBLISHED.has(next.toLowerCase())) {
    return Response.json({ error: 'That password is publicly known. Choose a different one.' }, { status: 400 });
  }
  if (!data.users.resetPassword) {
    return Response.json({ error: 'Changing passwords is not available right now.' }, { status: 503 });
  }

  const user = await data.users.byEmail(session.email);
  if (!user) return Response.json({ error: 'Account not found.' }, { status: 404 });
  if (user.password && !(await verifyPassword(current, user.password))) {
    await data.audit.log(user.email, 'password_change_failed', user.email);
    return Response.json({ error: 'Your current password is incorrect.' }, { status: 400 });
  }
  if (current && current === next) {
    return Response.json({ error: 'The new password must be different from the current one.' }, { status: 400 });
  }

  await data.users.resetPassword(user.email, await hashPassword(next));
  await data.audit.log(user.email, 'password_change', user.email);
  return Response.json({ ok: true });
}
