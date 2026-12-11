import { data } from '@/lib/db';
import { safeUser, normalizeEmail, createSessionToken, sessionCookieHeader } from '@/lib/auth';

// Tell the browser whether Google sign-in is available and, if so, the public
// OAuth client ID (client IDs are not secret — they ship in every page that
// uses Google sign-in). Never exposes any secret.
export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  return Response.json({ enabled: Boolean(clientId), clientId });
}

// Sign in with Google (Google Identity Services).
//
// The browser obtains a Google ID token (a signed JWT) and POSTs it here as
// `credential`. We verify it with Google's tokeninfo endpoint and confirm the
// audience matches our own OAuth client, then sign the user in.
//
// SECURITY: this never creates accounts. A Google login only works for an email
// that already has a VCG account — so a stranger with any Google account cannot
// get in. New users must be added by an admin first. Requires GOOGLE_CLIENT_ID
// in the environment; without it the route is disabled.
export async function POST(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return Response.json(
      { error: 'Google sign-in isn’t set up yet. Ask your VCG admin to add GOOGLE_CLIENT_ID.' },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const credential = body && typeof body.credential === 'string' ? body.credential : '';
  if (!credential || credential.length > 4096) {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Verify the ID token with Google (checks signature + expiry server-side).
  let info: Record<string, string> | null = null;
  try {
    const r = await fetch(
      'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential),
      { cache: 'no-store' },
    );
    if (r.ok) info = (await r.json().catch(() => null)) as Record<string, string> | null;
  } catch {
    info = null;
  }
  if (!info || !info.email) {
    return Response.json({ error: 'Could not verify your Google sign-in. Please try again.' }, { status: 401 });
  }

  // The token must be issued by Google, for OUR client, to a verified email.
  const audOk = info.aud === clientId;
  const issOk = info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com';
  const emailVerified = info.email_verified === 'true' || (info.email_verified as unknown) === true;
  const expOk = !info.exp || Number(info.exp) * 1000 > Date.now();
  if (!audOk || !issOk || !emailVerified || !expOk) {
    return Response.json({ error: 'This Google sign-in could not be accepted.' }, { status: 401 });
  }

  const email = normalizeEmail(info.email);
  const user = await data.users.byEmail(email);
  if (!user) {
    // No account — do not auto-provision. Admin must add the user first.
    return Response.json(
      { error: 'No VCG account is linked to this Google address. Ask your admin to add you first.' },
      { status: 403 },
    );
  }

  await data.audit.log(email, 'login:google', user.name);

  const token = await createSessionToken(user);
  const res = Response.json({ user: safeUser(user) });
  res.headers.set('Set-Cookie', sessionCookieHeader(token));
  return res;
}
