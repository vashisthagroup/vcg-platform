import { data } from '@/lib/db';
import {
  safeUser,
  verifyPassword,
  normalizeEmail,
  createSessionToken,
  sessionCookieHeader,
} from '@/lib/auth';
import { isEmail } from '@/lib/validate';
import { resetPool } from '@/lib/db-postgres';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 20;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (!password) return Response.json({ error: 'Please enter your password.' }, { status: 400 });

  // Look up the account. The database (serverless Postgres) can be cold and time
  // out on the first hit, which previously crashed this route and returned an
  // empty body — the client then failed on res.json(). Retry once, then always
  // return JSON so the UI can show a readable, retryable message.
  let user;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      user = await data.users.byEmail(email);
      lastErr = undefined;
      break;
    } catch (e) {
      lastErr = e;
      // The warm serverless container may be holding a dead connection pool
      // (e.g. the database was paused and has since come back). Tear it down so
      // the NEXT attempt rebuilds a fresh pool instead of reusing the dead one;
      // without this, all retries hit the same broken pool and fail. No-op on
      // the in-memory backend.
      try { resetPool(); } catch { /* ignore */ }
      // Serverless Postgres can take a few seconds to wake from idle; back off.
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
    }
  }
  if (lastErr) {
    console.error('[login] lookup failed:', (lastErr as Error)?.message);
    return Response.json(
      { error: 'Sign-in is temporarily unavailable. Please try again in a moment.' },
      { status: 503 },
    );
  }

  if (!user) return Response.json({ error: 'No account found with that email.' }, { status: 401 });

  const ok = await verifyPassword(password, user.password);
  if (!ok) return Response.json({ error: 'Incorrect password. Try again.' }, { status: 401 });

  try {
    await data.audit.log(email, 'login', user.name);
  } catch {
    /* auditing must never block a valid sign-in */
  }

  const token = await createSessionToken(user);
  const res = Response.json({ user: safeUser(user) });
  res.headers.set('Set-Cookie', sessionCookieHeader(token));
  return res;
}
