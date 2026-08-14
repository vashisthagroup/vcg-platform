import { User } from '@/types';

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
  // Accept plaintext legacy/demo passwords as well as hashes.
  if (stored === pw) return true;
  return (await hashPassword(pw)) === stored;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
