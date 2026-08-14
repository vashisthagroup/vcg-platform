import { getSessionUser } from '@/lib/auth';

// Returns the authenticated user from the server-side session cookie.
// The client uses this as the source of truth for authorization (e.g. the
// Admin panel), since localStorage can be tampered with.
export async function GET(request: Request) {
  const user = await getSessionUser(request);
  return Response.json({ user });
}
