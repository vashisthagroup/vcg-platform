import { data } from '@/lib/db';
import {
  safeUser,
  hashPassword,
  normalizeEmail,
  createSessionToken,
  sessionCookieHeader,
} from '@/lib/auth';
import { isEmail } from '@/lib/validate';
import { User } from '@/types';

// Employer self-signup for FREE job posting (Wellfound / Hirist style).
// Restricted to work / company email: common free inbox providers are
// blocked so postings come from real organizations, not throwaway accounts.
const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com',
  'yahoo.com', 'yahoo.co.in', 'yahoo.co.uk', 'yahoo.in', 'ymail.com', 'rocketmail.com',
  'hotmail.com', 'hotmail.co.uk', 'outlook.com', 'outlook.in', 'live.com', 'msn.com',
  'icloud.com', 'me.com', 'mac.com',
  'aol.com', 'gmx.com', 'gmx.net', 'mail.com', 'zoho.com', 'zohomail.com',
  'protonmail.com', 'proton.me', 'pm.me', 'tutanota.com', 'hey.com', 'fastmail.com',
  'yandex.com', 'yandex.ru', 'rediffmail.com', 'rediff.com', 'inbox.com',
  'qq.com', '163.com', '126.com', 'sina.com',
]);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const company = typeof body.company === 'string' ? body.company.trim().slice(0, 160) : '';
  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2) return Response.json({ error: 'Please enter your name.' }, { status: 400 });
  if (company.length < 2) return Response.json({ error: 'Please enter your company name.' }, { status: 400 });
  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
  if (password.length < 6) return Response.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  // Work-email gate: no free / personal inbox providers.
  const domain = email.split('@')[1] || '';
  if (FREE_EMAIL_DOMAINS.has(domain)) {
    return Response.json(
      { error: 'Please sign up with your work email (a company domain). Free inboxes like Gmail, Yahoo or Outlook are not allowed for employer accounts.' },
      { status: 403 },
    );
  }

  const existing = await data.users.byEmail(email);
  if (existing) return Response.json({ error: 'An account with that email already exists. Please sign in instead.' }, { status: 409 });

  const user: User = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    company,
    role: 'employer',
    password: await hashPassword(password),
  };
  await data.users.add(user);

  await data.audit.log(email, 'employer-signup', company);

  const token = await createSessionToken(user);
  const res = Response.json({ user: safeUser(user) }, { status: 201 });
  res.headers.set('Set-Cookie', sessionCookieHeader(token));
  return res;
}
