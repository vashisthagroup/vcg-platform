import { BaseAgent, extractJson } from './core';

export type OutreachKind = 'invite' | 'offer' | 'rejection' | 'client_update' | 'referral_thanks';

export interface OutreachInput {
  kind: OutreachKind;
  to: string;
  from: string;
  context: {
    jobTitle?: string;
    company?: string;
    candidateName?: string;
    nextSteps?: string;
    score?: number;
    reason?: string;
  };
}

export interface OutreachResult {
  subject: string;
  body: string;
}

/**
 * Outreach Agent — drafts candidate invitations, offers, rejections, and
 * client updates. Every draft is queued for Admin approval before sending.
 */
export class OutreachAgent extends BaseAgent<OutreachInput, OutreachResult> {
  readonly name = 'outreach';
  readonly description = 'Drafts outreach emails (invites, offers, rejections, updates)';

  buildPrompt(input: OutreachInput): string {
    return [
      'You are a professional recruiter writing a concise, warm email.',
      `Type: ${input.kind}`,
      `From: ${input.from}`,
      `Context: ${JSON.stringify(input.context)}`,
      '',
      'Return ONLY valid JSON: {"subject": "...", "body": "..."}',
    ].join('\n');
  }

  parse(content: string): OutreachResult {
    // body may contain \n
    const j = extractJson(content);
    return { subject: j.subject || '', body: j.body || '' };
  }

  fallback(input: OutreachInput): OutreachResult {
    const c = input.context;
    switch (input.kind) {
      case 'invite':
        return {
          subject: `Interview invitation — ${c.jobTitle} at ${c.company || 'VCG'}`,
          body:
            `Hi ${c.candidateName || 'there'},\n\n` +
            `We were impressed by your profile for the ${c.jobTitle} role. We'd love to invite you to a first-round interview.\n\n` +
            `${c.nextSteps || 'Please reply with your availability and we will confirm a slot.'}\n\nBest regards,\n${input.from}`,
        };
      case 'offer':
        return {
          subject: `Offer — ${c.jobTitle} at ${c.company || 'VCG'}`,
          body:
            `Hi ${c.candidateName || 'there'},\n\nCongratulations! We're delighted to extend an offer for the ${c.jobTitle} role.\n\n` +
            `${c.nextSteps || 'Your offer letter and next steps will follow shortly.'}\n\nBest regards,\n${input.from}`,
        };
      case 'rejection':
        return {
          subject: `Update on your application — ${c.jobTitle}`,
          body:
            `Hi ${c.candidateName || 'there'},\n\nThank you for your interest in the ${c.jobTitle} role. After careful review, we've decided to move forward with other candidates at this time.\n\n` +
            `${c.reason ? 'Feedback: ' + c.reason + '\n\n' : ''}We appreciate your time and wish you the best.\n\nBest regards,\n${input.from}`,
        };
      case 'client_update':
        return {
          subject: `Hiring update — ${c.jobTitle}`,
          body:
            `Hi ${c.candidateName || 'team'},\n\nQuick update on the ${c.jobTitle} search: ${c.nextSteps || 'we have shortlisted candidates and are scheduling interviews.'}\n\nBest regards,\n${input.from}`,
        };
      case 'referral_thanks':
        return {
          subject: 'Thanks for your referral!',
          body: `Hi ${c.candidateName || 'there'},\n\nThanks for referring a candidate — our team will review their profile shortly.\n\nBest regards,\n${input.from}`,
        };
    }
  }
}
