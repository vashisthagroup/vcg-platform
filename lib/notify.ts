// Candidate notifications — the "email the candidate automatically via Vitae"
// side of the approval loop. When an admin approves an interview-invite or an
// offer, this composes the message (Outreach + Scheduling agents) and sends it
// to the candidate through Resend. Interview scheduling stays automated: the
// Scheduling agent proposes slots, and the chosen slot is written into the
// invite.

import { data } from './db';
import { runAgent } from './agents';
import { isEmailConfigured, sendEmail, wrapEmail } from './email';
import type { Approval } from '@/types';

export interface NotifyResult {
  action: 'interview_invite' | 'offer' | 'none';
  status: 'sent' | 'not_configured' | 'no_recipient' | 'skipped' | 'error';
  to?: string;
  subject?: string;
  slot?: string;
  error?: string;
}

const RECRUITER_FROM = 'VCG Talent Team';

// Default recruiter availability used to auto-propose interview slots. Produces
// concrete upcoming weekday slots so the invite always carries real options.
function upcomingSlots(count = 3): string[] {
  const out: string[] = [];
  const times = ['10:00 AM', '2:00 PM', '11:30 AM'];
  const d = new Date();
  let added = 0;
  while (out.length < count && added < 14) {
    d.setDate(d.getDate() + 1);
    added++;
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue; // skip weekends
    const label = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    out.push(`${label} at ${times[out.length % times.length]}`);
  }
  return out;
}

/**
 * Send the candidate email that an approved approval implies.
 * Only 'outreach' (interview invite) and 'offer' approvals email the candidate.
 */
export async function notifyOnApproval(approval: Approval): Promise<NotifyResult> {
  if (approval.type !== 'outreach' && approval.type !== 'offer') {
    return { action: 'none', status: 'skipped' };
  }

  // The approval's entity is the application.
  const application = approval.entityId ? await data.applications.get(approval.entityId) : undefined;
  if (!application) return { action: 'none', status: 'skipped' };

  const candidate = await data.candidates.get(application.candidateId);
  const job = await data.jobs.get(application.jobId);
  if (!candidate?.email) return { action: approval.type === 'offer' ? 'offer' : 'interview_invite', status: 'no_recipient' };

  const jobTitle = job?.title || candidate.title || 'the role';
  const company = job?.company || 'VCG';

  try {
    if (approval.type === 'outreach') {
      // Scheduling Agent proposes slots; the top one goes into the invite.
      const slots = upcomingSlots(3);
      const scheduling = await runAgent('scheduling', {
        candidateName: candidate.name,
        jobTitle,
        recruiterAvailability: slots,
        matchScore: application.matchScore || 0,
        autoScheduleCutoff: 70,
      });
      const chosen = scheduling.result.proposedSlot || slots[0];
      const offered = (scheduling.result.slots && scheduling.result.slots.length ? scheduling.result.slots : slots).slice(0, 3);
      const nextSteps =
        `We'd like to schedule a first-round interview. Proposed time: ${chosen}.\n\n` +
        `If that doesn't suit you, here are a few alternatives — just reply with the one that works:\n` +
        offered.map((s: string) => `  • ${s}`).join('\n') +
        `\n\nThe interview will be a video call; we'll send the meeting link once you confirm.`;

      const outreach = await runAgent('outreach', {
        kind: 'invite',
        to: candidate.email,
        from: RECRUITER_FROM,
        context: { jobTitle, company, candidateName: candidate.name, nextSteps, score: application.matchScore },
      });

      const subject = outreach.result.subject || `Interview invitation — ${jobTitle} at ${company}`;
      if (!isEmailConfigured()) {
        return { action: 'interview_invite', status: 'not_configured', to: candidate.email, subject, slot: chosen };
      }
      const r = await sendEmail({
        to: candidate.email,
        subject,
        html: wrapEmail(outreach.result.body, { heading: `Interview invitation · ${jobTitle}` }),
        text: outreach.result.body,
      });
      if (!r.ok) return { action: 'interview_invite', status: 'error', to: candidate.email, subject, slot: chosen, error: r.error };

      await data.applications.update(application.id, { status: 'interview_scheduled' });
      await data.audit.log('vitae', 'interview_invite_sent', `${candidate.name} <${candidate.email}>`);
      return { action: 'interview_invite', status: 'sent', to: candidate.email, subject, slot: chosen };
    }

    // Offer email
    const nextSteps = `Your formal offer letter and onboarding details will follow shortly. Please reply to confirm you'd like to proceed.`;
    const outreach = await runAgent('outreach', {
      kind: 'offer',
      to: candidate.email,
      from: RECRUITER_FROM,
      context: { jobTitle, company, candidateName: candidate.name, nextSteps, score: application.matchScore },
    });
    const subject = outreach.result.subject || `Offer — ${jobTitle} at ${company}`;
    if (!isEmailConfigured()) {
      return { action: 'offer', status: 'not_configured', to: candidate.email, subject };
    }
    const r = await sendEmail({
      to: candidate.email,
      subject,
      html: wrapEmail(outreach.result.body, { heading: `Offer · ${jobTitle}` }),
      text: outreach.result.body,
    });
    if (!r.ok) return { action: 'offer', status: 'error', to: candidate.email, subject, error: r.error };

    await data.audit.log('vitae', 'offer_email_sent', `${candidate.name} <${candidate.email}>`);
    return { action: 'offer', status: 'sent', to: candidate.email, subject };
  } catch (e) {
    return { action: approval.type === 'offer' ? 'offer' : 'interview_invite', status: 'error', error: String((e as Error)?.message || e).slice(0, 200) };
  }
}
