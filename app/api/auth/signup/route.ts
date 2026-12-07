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

// Roles a visitor may self-assign at public signup. 'client' (agency) and
// 'admin' are NEVER self-served — those accounts are created by an admin in
// the Admin portal, which is what keeps agency isolation enforceable.
const SELF_SIGNUP_ROLES: Role[] = ['candidate', 'recruiter', 'employee'];
// Internal roles may self-register only with a company email.
const INTERNAL_ROLES: Role[] = ['recruiter', 'employee'];
const COMPANY_DOMAIN = '@vashisthagroup.net';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';
  const role: Role = SELF_SIGNUP_ROLES.includes(body.role) ? body.role : 'candidate';

  if (name.length < 2) return Response.json({ error: 'Please enter your name.' }, { status: 400 });
  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (password.length < 6) return Response.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  // Agency and admin accounts cannot be self-created.
  if (body.role === 'client' || body.role === 'admin') {
    return Response.json(
      { error: 'Agency and admin accounts are created by VCG. Contact your VCG admin to be onboarded.' },
      { status: 403 },
    );
  }
  // Internal team signup is restricted to the company domain.
  if (INTERNAL_ROLES.includes(role) && !email.endsWith(COMPANY_DOMAIN)) {
    return Response.json(
      { error: `Internal access is for ${COMPANY_DOMAIN} emails only. Use your company email, or ask your admin to create your account.` },
      { status: 403 },
    );
  }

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
