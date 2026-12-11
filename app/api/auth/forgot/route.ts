import { data } from '@/lib/db';
import { hashPassword, normalizeEmail } from '@/lib/auth';
import { isEmail } from '@/lib/validate';
import { isEmailConfigured, sendEmail, resetCodeEmail } from '@/lib/email';

// Request a password-reset code. To avoid leaking which emails have accounts,
// this always responds ok:true regardless of whether the account exists — the
// code is only generated and emailed when it does.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const appName = body.app === 'Vitae' ? 'Vitae' : body.app === 'Emploi' ? 'Emploi' : 'VCG';

  if (!isEmail(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });

  if (!data.users.setReset) {
    return Response.json({ error: 'Password reset is not available right now.' }, { status: 503 });
  }

  // 6-digit code, hashed at rest; valid for 15 minutes.
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + 15 * 60 * 1000;
  const existed = await data.users.setReset(email, await hashPassword(code), expiresAt);

  if (existed && isEmailConfigured()) {
    const { subject, html, text } = resetCodeEmail(code, appName);
    const r = await sendEmail({ to: email, subject, html, text });
    if (!r.ok) {
      // Don't expose account existence, but surface a delivery problem so the
      // user isn't left waiting for an email that will never arrive.
      return Response.json({ ok: true, emailConfigured: true, delivered: false });
    }
    await data.audit.log(email, 'password_reset_requested', appName);
  }

  // Local-dev only: echo the code so the flow can be tested without email.
  // Double-gated — never active in production, and off unless RESET_DEBUG=1.
  const debug =
    process.env.NODE_ENV !== 'production' && process.env.RESET_DEBUG === '1' && existed
      ? { debugCode: code }
      : {};

  // Owner override (works in production): if ADMIN_RESET_SECRET is configured and
  // the request presents the exact secret, return the code directly so the owner
  // can recover a login even before email delivery is set up. The secret is known
  // only to whoever can edit the Vercel environment, so this is not a public path.
  const adminSecret = typeof body.adminSecret === 'string' ? body.adminSecret : '';
  const ADMIN = process.env.ADMIN_RESET_SECRET || '';
  const bootstrap =
    ADMIN && adminSecret && adminSecret.length <= 200 && adminSecret === ADMIN && existed
      ? { bootstrapCode: code }
      : {};

  return Response.json({ ok: true, emailConfigured: isEmailConfigured(), ...debug, ...bootstrap });
}
