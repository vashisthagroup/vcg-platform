import { data } from '@/lib/db';
import {
  hashPassword,
  normalizeEmail,
  safeUser,
  createSessionToken,
  sessionCookieHeader,
} from '@/lib/auth';
import { isEmail } from '@/lib/validate';

const MAX_ATTEMPTS = 5;

// Verify a reset code and set a new password. On success the user is logged in
// (session cookie set) so they land straight in the app.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const code = (typeof body.code === 'string' ? body.code : '').trim();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (!/^\d{6}$/.test(code)) return Response.json({ error: 'Enter the 6-digit code from your email.' }, { status: 400 });
  if (password.length < 6) return Response.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  if (!data.users.getReset || !data.users.resetPassword) {
    return Response.json({ error: 'Password reset is not available right now.' }, { status: 503 });
  }

  const rec = await data.users.getReset(email);
  // Generic message either way — never reveal whether the account exists.
  if (!rec) return Response.json({ error: 'That code is invalid or has expired. Request a new one.' }, { status: 400 });
  if (rec.attempts >= MAX_ATTEMPTS)
    return Response.json({ error: 'Too many attempts. Request a new code.' }, { status: 429 });
  if (Date.now() > rec.expiresAt)
    return Response.json({ error: 'That code has expired. Request a new one.' }, { status: 400 });

  const match = (await hashPassword(code)) === rec.codeHash;
  if (!match) {
    await data.users.bumpResetAttempts?.(email);
    return Response.json({ error: 'Incorrect code. Check your email and try again.' }, { status: 400 });
  }

  await data.users.resetPassword(email, await hashPassword(password));
  await data.audit.log(email, 'password_reset', email);

  const user = await data.users.byEmail(email);
  if (!user) return Response.json({ ok: true });

  const token = await createSessionToken(user);
  const res = Response.json({ ok: true, user: safeUser(user) });
  res.headers.set('Set-Cookie', sessionCookieHeader(token));
  return res;
}
