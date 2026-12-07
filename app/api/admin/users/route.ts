import { data } from '@/lib/db';
import { getSessionUser, hashPassword, normalizeEmail, safeUser } from '@/lib/auth';
import { isEmail } from '@/lib/validate';
import { Role, User } from '@/types';

// Admin-only: onboard internal team members and agency partners.
// This is where agency (client) accounts are created — they are never
// self-served, which keeps each agency isolated to its own candidates.

async function requireAdmin(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return { ok: false as const, res: Response.json({ error: 'Sign in required.' }, { status: 401 }) };
  if (user.role !== 'admin')
    return { ok: false as const, res: Response.json({ error: 'Admin access required.' }, { status: 403 }) };
  return { ok: true as const, user };
}

// Roles an admin may provision here. (Admins are not created through the UI.)
const CREATABLE_ROLES: Role[] = ['recruiter', 'employee', 'client'];

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.res;

  // Only team + agency accounts; candidates live in Emploi and are excluded.
  const users = (await data.users.list())
    .filter((u) => u.role !== 'candidate')
    .map(safeUser)
    .sort((a, b) => a.name.localeCompare(b.name));
  return Response.json({ users });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.res;

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';
  const role: Role = CREATABLE_ROLES.includes(body.role) ? body.role : 'client';

  if (name.length < 2) return Response.json({ error: 'Please enter a name.' }, { status: 400 });
  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (password.length < 6) return Response.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
  if (!CREATABLE_ROLES.includes(body.role))
    return Response.json({ error: 'Role must be recruiter, employee or client (agency).' }, { status: 400 });

  const existing = await data.users.byEmail(email);
  if (existing) return Response.json({ error: 'An account with that email already exists.' }, { status: 409 });

  const user: User = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    role,
    password: await hashPassword(password),
  };
  await data.users.add(user);
  await data.audit.log(auth.user.email, `create ${role} account`, `${name} <${email}>`);

  return Response.json({ user: safeUser(user) }, { status: 201 });
}
