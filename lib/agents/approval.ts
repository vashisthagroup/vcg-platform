import { BaseAgent, clampScore, extractJson } from './core';
import { ApprovalType } from '@/types';

export interface ApprovalInput {
  type: ApprovalType;
  title: string;
  description: string;
  submittedBy: string;
  facts?: Record<string, string | number | boolean>;
}

export interface ApprovalRecommendation {
  recommendation: 'approve' | 'reject' | 'review';
  riskScore: number; // 0-100, higher = riskier / needs attention
  reasoning: string;
}

const HIGH_RISK_HINTS = ['urgent', 'immediate', 'unusual', 'exception', 'override', 'conflict', 'out of budget', 'urgently'];

/**
 * Approval Agent — triages approval requests for Admin. Recommends
 * approve / reject / review with a risk score and human-readable reasoning,
 * so admins can one-click approve or escalate.
 */
export class ApprovalAgent extends BaseAgent<ApprovalInput, ApprovalRecommendation> {
  readonly name = 'approval';
  readonly description = 'Triages approval requests with a recommendation and risk score';

  buildPrompt(input: ApprovalInput): string {
    return [
      'You are a governance AI reviewing an approval request for a recruiting platform.',
      `Type: ${input.type}`,
      `Title: ${input.title}`,
      `Description: ${input.description}`,
      `Submitted by: ${input.submittedBy}`,
      `Facts: ${JSON.stringify(input.facts || {})}`,
      '',
      'Return ONLY valid JSON:',
      '{"recommendation": "approve|reject|review", "riskScore": <0-100>, "reasoning": "..."}',
    ].join('\n');
  }

  parse(content: string): ApprovalRecommendation {
    const j = extractJson(content);
    const rec = ['approve', 'reject', 'review'].includes(j.recommendation) ? j.recommendation : 'review';
    return { recommendation: rec, riskScore: clampScore(Number(j.riskScore) || 50), reasoning: j.reasoning || '' };
  }

  fallback(input: ApprovalInput): ApprovalRecommendation {
    const text = `${input.title} ${input.description}`.toLowerCase();
    const risky = HIGH_RISK_HINTS.some((h) => text.includes(h));
    const salaryOutOfRange =
      typeof input.facts?.salaryMax === 'number' && typeof input.facts?.budget === 'number' &&
      (input.facts.salaryMax as number) > (input.facts.budget as number);

    if (salaryOutOfRange) {
      return {
        recommendation: 'review',
        riskScore: 82,
        reasoning: 'Proposed salary exceeds the role budget — requires manual review before approval.',
      };
    }
    if (risky) {
      return {
        recommendation: 'review',
        riskScore: 65,
        reasoning: 'Request contains flagged language (urgency/exception) — recommend human review.',
      };
    }
    // Low-risk routine types auto-approve
    if (input.type === 'job_posting' && input.description.trim().length > 20) {
      return {
        recommendation: 'approve',
        riskScore: 18,
        reasoning: 'Routine job posting with complete description — no red flags detected.',
      };
    }
    if (input.type === 'outreach') {
      return {
        recommendation: 'approve',
        riskScore: 12,
        reasoning: 'Standard outreach draft — safe to approve for sending.',
      };
    }
    return {
      recommendation: 'review',
      riskScore: 40,
      reasoning: 'No automatic rules matched — routing to an admin for review.',
    };
  }
}
