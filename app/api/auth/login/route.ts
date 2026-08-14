import { data } from '@/lib/db';
import {
  safeUser,
  verifyPassword,
  normalizeEmail,
  createSessionToken,
  sessionCookieHeader,
} from '@/lib/auth';
import { isEmail } from '@/lib/validate';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (!password) return Response.json({ error: 'Please enter your password.' }, { status: 400 });

  const user = await data.users.byEmail(email);
  if (!user) return Response.json({ error: 'No account found with that email.' }, { status: 401 });

  const ok = await verifyPassword(password, user.password);
  if (!ok) return Response.json({ error: 'Incorrect password. Try again.' }, { status: 401 });

  await data.audit.log(email, 'login', user.name);

  const token = await createSessionToken(user);
  const res = Response.json({ user: safeUser(user) });
  res.headers.set('Set-Cookie', sessionCookieHeader(token));
  return res;
}
