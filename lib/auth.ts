import { User } from '@/types';
import { data } from './db';
import { postgresUrl } from './db-postgres';

// Strip the demo password (and any sensitive field) before returning a user
// to the client.
export function safeUser(u: User): Omit<User, "password"> {
  const rest = { ...u };
  delete rest.password;
  return rest;
}

// Very light password hashing so we never persist plaintext even in the demo
// store. Not a substitute for a real auth provider in production (Supabase Auth).
export async function hashPassword(pw: string): Promise<string> {
  const data = new TextEncoder().encode(`vcg::${pw}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPassword(pw: string, stored: string | undefined): Promise<boolean> {
  if (!stored) return false;
  // Accept plaintext legacy passwords as well as hashes, but never accept the
  // stored hash itself as the password.
  if (stored === pw && !/^[0-9a-f]{64}$/.test(stored)) return true;
  return (await hashPassword(pw)) === stored;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// ── Session (signed httpOnly cookie) ─────────────────────────
// A real server-side session so sensitive routes (e.g. Admin) can verify the
// caller's identity and role — the client's localStorage copy is NOT trusted
// for authorization. Set SESSION_SECRET in production.

// Never sign sessions with a key that is published in this repo: without
// SESSION_SECRET, derive the key from a secret that exists only on the server
// (the database URL), so a missing env var can't let anyone forge a session.
// The public fallback is used only when there is no server secret at all
// (local development with the in-memory store).
const SERVER_SECRET = postgresUrl() || process.env.GITHUB_TOKEN;
const SESSION_SECRET =
  process.env.SESSION_SECRET || (SERVER_SECRET ? `vcg-session-key::${SERVER_SECRET}` : 'vcg-dev-secret-change-me');
const COOKIE_NAME = 'vcg_session';
const SESSION_TTL_MS = 7 * 86400_000; // 7 days

function toBase64(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64url');
}
function fromBase64(s: string): string {
  return Buffer.from(s, 'base64url').toString('utf8');
}

async function sign(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return Buffer.from(sig).toString('base64url');
}

export async function createSessionToken(user: User): Promise<string> {
  const payload = toBase64(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Date.now() + SESSION_TTL_MS,
    }),
  );
  const sig = await sign(payload);
  return `${payload}.${sig}`;
}

async function verifySessionToken(
  token: string,
): Promise<{ id: string; email: string; name: string; role: string } | null> {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = await sign(payload);
  // Constant-ish comparison
  if (expected !== sig) return null;
  try {
    const data = JSON.parse(fromBase64(payload));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

// Internal VCG staff (Vitae). Agencies are 'client'; job seekers 'candidate'.
export const STAFF_ROLES = ['admin', 'recruiter', 'employee'];

/** Require a signed-in internal staff member. Returns the user, or a 401/403 response. */
export async function requireStaff(
  request: Request,
): Promise<{ ok: true; user: User } | { ok: false; res: Response }> {
  const user = await getSessionUser(request);
  if (!user) return { ok: false, res: Response.json({ error: 'Sign in required.' }, { status: 401 }) };
  if (!STAFF_ROLES.includes(user.role)) {
    return { ok: false, res: Response.json({ error: 'Not allowed.' }, { status: 403 }) };
  }
  return { ok: true, user };
}

/** Resolve the authenticated user from the request's session cookie. */
export async function getSessionUser(request: Request): Promise<User | null> {
  const cookies = parseCookies(request.headers.get('cookie'));
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload) return null;
  const user = await data.users.byEmail(payload.email);
  return user ? safeUser(user) : null;
}

export function sessionCookieHeader(token: string, clear = false): string {
  const parts = [
    `${COOKIE_NAME}=${clear ? '' : token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (!clear && process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}
