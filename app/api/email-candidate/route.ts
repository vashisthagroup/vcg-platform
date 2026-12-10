import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { asString } from '@/lib/validate';
import { isEmailConfigured, sendEmail, wrapEmail } from '@/lib/email';

// Send an email to a candidate directly from Vitae (the "Send via Vitae"
// button in the Email candidate modal). Recruiter/admin only. The recipient is
// resolved server-side from the application, never trusted from the client.
//
// Delivery note: Resend only delivers to arbitrary inboxes once the sending
// domain is verified (RESEND_FROM = you@your-verified-domain). Until then
// Resend returns a 403, which this route surfaces so the UI can explain it.
export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isEmailConfigured()) {
    return Response.json(
      { ok: false, configured: false, error: 'Email is not configured — add RESEND_API_KEY in Vercel.' },
      { status: 400 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const applicationId = asString(body.applicationId, 120) || '';
  const subject = asString(body.subject, 200) || '';
  const message = asString(body.message, 8000) || '';
  if (!applicationId) return Response.json({ error: 'Missing applicationId' }, { status: 400 });
  if (!subject || !message) return Response.json({ error: 'Subject and message are required' }, { status: 400 });

  const app = await data.applications.get(applicationId);
  if (!app) return Response.json({ error: 'Application not found' }, { status: 404 });
  const cand = await data.candidates.get(app.candidateId);
  if (!cand?.email) return Response.json({ error: 'No email on file for this candidate' }, { status: 400 });

  const res = await sendEmail({ to: cand.email, subject, html: wrapEmail(message), text: message });
  if (!res.ok) {
    return Response.json({ ok: false, error: res.error || 'send_failed', to: cand.email }, { status: 502 });
  }

  await data.audit.log(user.email || 'recruiter', 'email:candidate', applicationId);
  return Response.json({ ok: true, to: cand.email });
}
