// Transactional email via Resend (https://resend.com).
//
// Configure in the hosting dashboard (Vercel → Settings → Environment
// Variables) — never commit the key:
//   RESEND_API_KEY   your Resend API key (secret)
//   RESEND_FROM      verified sender, e.g. "VCG <no-reply@vashisthagroup.net>"
//                    (defaults to Resend's onboarding sender for first tests)
//
// Until RESEND_API_KEY is set, isEmailConfigured() is false and send attempts
// return { ok:false, configured:false } so callers can degrade gracefully.

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

function fromAddress(): string {
  return process.env.RESEND_FROM || 'VCG <onboarding@resend.dev>';
}

const DEFAULT_FROM = 'VCG <onboarding@resend.dev>';

async function sendVia(from: string, opts: { to: string; subject: string; html: string; text?: string }) {
  const res = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      ...(opts.text ? { text: opts.text } : {}),
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    return { ok: false as const, status: res.status, error: `resend_${res.status}: ${body.slice(0, 200)}` };
  }
  return { ok: true as const, status: res.status };
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  if (!isEmailConfigured()) return { ok: false, configured: false, error: 'email_not_configured' };
  try {
    const from = fromAddress();
    let r = await sendVia(from, opts);
    // If a custom sender is rejected (403 = domain not verified / test mode), fall
    // back once to Resend's default sender so test-mode mail can still go out (it
    // delivers to the Resend account's own address). Pure reliability — no bypass.
    if (!r.ok && r.status === 403 && from !== DEFAULT_FROM) {
      r = await sendVia(DEFAULT_FROM, opts);
    }
    if (!r.ok) return { ok: false, configured: true, error: r.error };
    return { ok: true, configured: true };
  } catch (e) {
    return { ok: false, configured: true, error: String((e as Error)?.message || e).slice(0, 200) };
  }
}

// Wrap plain-text (with newlines) in the branded VCG email shell.
export function wrapEmail(bodyText: string, opts?: { heading?: string }): string {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
  const paragraphs = esc(bodyText)
    .split(/\n{2,}/)
    .map((p) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
  return `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0f172a">
    <div style="font-weight:700;font-size:18px;letter-spacing:.3px">Vashistha Consulting Group</div>
    ${opts?.heading ? `<div style="color:#64748b;font-size:13px;margin-top:2px">${esc(opts.heading)}</div>` : ''}
    <div style="height:1px;background:#e2e8f0;margin:16px 0"></div>
    ${paragraphs}
    <div style="height:1px;background:#e2e8f0;margin:18px 0"></div>
    <div style="font-size:12px;color:#94a3b8">Sent via Vitae — VCG's applicant tracking system.</div>
  </div>`;
}

// ── Branded password-reset email ─────────────────────────────
export function resetCodeEmail(code: string, appName: string): { subject: string; html: string; text: string } {
  const subject = `Your ${appName} password reset code`;
  const text = `Your ${appName} password reset code is ${code}. It expires in 15 minutes. If you didn't request this, you can ignore this email.`;
  const html = `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0f172a">
    <div style="font-weight:700;font-size:18px;letter-spacing:.3px">Vashistha Consulting Group</div>
    <div style="height:1px;background:#e2e8f0;margin:16px 0"></div>
    <p style="font-size:15px;line-height:1.5">We received a request to reset your <strong>${appName}</strong> password. Enter this code to continue:</p>
    <div style="font-size:34px;font-weight:800;letter-spacing:8px;background:#f1f5f9;border-radius:12px;padding:18px;text-align:center;margin:18px 0">${code}</div>
    <p style="font-size:13px;color:#64748b;line-height:1.5">This code expires in 15 minutes. If you didn't request a password reset, you can safely ignore this email — your password won't change.</p>
  </div>`;
  return { subject, html, text };
}
