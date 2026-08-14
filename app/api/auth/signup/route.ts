import { data } from '@/lib/db';
import {
  safeUser,
  hashPassword,
  normalizeEmail,
  createSessionToken,
  sessionCookieHeader,
} from '@/lib/auth';
import { isEmail } from '@/lib/validate';
import { Role } from '@/types';

const ROLES: Role[] = ['candidate', 'recruiter', 'client', 'employee'];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';
  const role: Role = ROLES.includes(body.role) ? body.role : 'candidate';

  if (name.length < 2) return Response.json({ error: 'Please enter your name.' }, { status: 400 });
  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (password.length < 6) return Response.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  const existing = await data.users.byEmail(email);
  if (existing) return Response.json({ error: 'An account with that email already exists.' }, { status: 409 });

  const user = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    role,
    password: await hashPassword(password),
  };
  await data.users.add(user);

  await data.audit.log(email, 'signup', name);

  const token = await createSessionToken(user);
  const res = Response.json({ user: safeUser(user) }, { status: 201 });
  res.headers.set('Set-Cookie', sessionCookieHeader(token));
  return res;
}
