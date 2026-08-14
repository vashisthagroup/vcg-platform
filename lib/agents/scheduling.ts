import { BaseAgent, extractJson } from './core';

export interface SchedulingInput {
  candidateName: string;
  jobTitle: string;
  recruiterAvailability: string[]; // e.g. ISO datetimes or "Mon 10:00-12:00"
  candidateAvailability?: string[];
  matchScore: number;
  autoScheduleCutoff?: number; // threshold above which we auto-book
}

export interface SchedulingResult {
  shouldAutoSchedule: boolean;
  proposedSlot?: string;
  slots: string[];
  notes: string;
}

/**
 * Scheduling Agent — proposes interview slots, and auto-books when the
 * candidate's match score clears the role's auto-schedule threshold.
 */
export class SchedulingAgent extends BaseAgent<SchedulingInput, SchedulingResult> {
  readonly name = 'scheduling';
  readonly description = 'Proposes and auto-books interview slots';

  buildPrompt(input: SchedulingInput): string {
    return [
      'You are an AI scheduling coordinator.',
      `Candidate: ${input.candidateName}`,
      `Job: ${input.jobTitle}`,
      `Recruiter availability: ${(input.recruiterAvailability || []).join('; ')}`,
      `Candidate availability: ${(input.candidateAvailability || []).join('; ') || 'unknown'}`,
      `Match score: ${input.matchScore}`,
      '',
      'Return ONLY valid JSON:',
      '{"shouldAutoSchedule": <bool>, "proposedSlot": "<slot or null>", "slots": ["..."], "notes": "..."}',
    ].join('\n');
  }

  parse(content: string): SchedulingResult {
    const j = extractJson(content);
    return {
      shouldAutoSchedule: !!j.shouldAutoSchedule,
      proposedSlot: j.proposedSlot || undefined,
      slots: j.slots || [],
      notes: j.notes || '',
    };
  }

  fallback(input: SchedulingInput): SchedulingResult {
    const slots = input.recruiterAvailability?.length
      ? input.recruiterAvailability.slice(0, 3)
      : ['Mon 10:00', 'Tue 14:00', 'Wed 11:00'];
    const cutoff = input.autoScheduleCutoff ?? 75;
    const should = input.matchScore >= cutoff;
    return {
      shouldAutoSchedule: should,
      proposedSlot: should ? slots[0] : undefined,
      slots,
      notes: should
        ? `Match score ${input.matchScore} ≥ cutoff ${cutoff} — auto-scheduled at ${slots[0]}.`
        : `Match score ${input.matchScore} < cutoff ${cutoff} — manual scheduling recommended.`,
    };
  }
}
