import { BaseAgent, clampScore, extractJson, tokenize } from './core';
import { ScreeningResult } from '@/types';

export interface ScreeningInput {
  candidateName: string;
  jobTitle: string;
  requirements: string[];
  responses: string[]; // candidate answers to screening questions
  questions?: string[];
}

const STRENGTH_PHRASES = [
  'Clear communication in responses',
  'Relevant experience demonstrated',
  'Strong problem-solving approach',
  'Alignment with role requirements',
];
const WEAKNESS_PHRASES = [
  'Could provide more specific examples',
  'Limited mention of measurable results',
  'Some requirements not clearly addressed',
];

/**
 * Screening Agent — evaluates candidate responses against a job's
 * requirements and returns a score, strengths/weaknesses, and a
 * HIRE / MAYBE / REJECT recommendation.
 */
export class ScreeningAgent extends BaseAgent<ScreeningInput, ScreeningResult> {
  readonly name = 'screening';
  readonly description = 'Evaluates candidate screening responses against job requirements';

  buildPrompt(input: ScreeningInput): string {
    return [
      'You are an expert technical recruiter. Evaluate this candidate for the role.',
      `Job: ${input.jobTitle}`,
      `Requirements: ${(input.requirements || []).join(', ')}`,
      `Candidate: ${input.candidateName}`,
      '',
      'Responses:',
      ...(input.responses || []).map((r, i) => `Q${i + 1}: ${r}`),
      '',
      'Return ONLY valid JSON (no markdown):',
      '{"score": <0-100>, "strengths": ["..."], "weaknesses": ["..."], "recommendation": "HIRE|MAYBE|REJECT", "reasoning": "..."}',
    ].join('\n');
  }

  parse(content: string): ScreeningResult {
    const j = extractJson(content);
    return {
      score: clampScore(Number(j.score) || 0),
      strengths: j.strengths || [],
      weaknesses: j.weaknesses || [],
      recommendation: ['HIRE', 'MAYBE', 'REJECT'].includes(j.recommendation) ? j.recommendation : 'MAYBE',
      reasoning: j.reasoning || '',
      evaluatedAt: new Date().toISOString(),
      model: 'llm',
    };
  }

  fallback(input: ScreeningInput): ScreeningResult {
    // Deterministic scoring. Three signals:
    //   1) response substance (length across answers)
    //   2) specificity (numbers, metrics, tool names, action verbs)
    //   3) requirement keyword coverage
    const responses = input.responses || [];
    const all = responses.join(' ');

    const totalLen = responses.reduce((a, r) => a + (r?.length || 0), 0);
    const substance = Math.min(1, totalLen / 420); // ~3 substantive answers

    const specificity =
      (/\d/.test(all) ? 1 : 0) + // mentions numbers/metrics
      (/\b(percent|%|users|revenue|cost|time|faster|improved|led|built|shipped|reduced|scaled)\b/i.test(all) ? 1 : 0) +
      (/\b(typescript|react|python|next|node|aws|kubernetes|figma|sql|java|golang|rust)\b/i.test(all) ? 1 : 0);
    const specScore = Math.min(1, specificity / 2);

    const reqTokens = tokenize((input.requirements || []).join(' '));
    const answerTokens = tokenize(all);
    let covered = 0;
    for (const t of reqTokens) if (answerTokens.has(t)) covered++;
    const coverage = reqTokens.size ? covered / reqTokens.size : 0.5;

    const score = clampScore(40 + substance * 34 + specScore * 16 + coverage * 10);

    const recommendation = score >= 72 ? 'HIRE' : score >= 50 ? 'MAYBE' : 'REJECT';
    const substanceLabel = substance > 0.6 ? 'substantive' : substance > 0.25 ? 'moderate' : 'limited';
    return {
      score,
      strengths: STRENGTH_PHRASES.slice(0, score >= 60 ? 3 : 2),
      weaknesses: WEAKNESS_PHRASES.slice(0, score >= 60 ? 1 : 2),
      recommendation,
      reasoning:
        `Rule-based evaluation: ${substanceLabel} response detail, ${specificity >= 1 ? 'specific examples/metrics present' : 'limited specific evidence'}, and ${Math.round(coverage * 100)}% requirement-keyword coverage. ` +
        (recommendation === 'HIRE' ? 'Candidate looks well-aligned — recommend interview.' : recommendation === 'MAYBE' ? 'Candidate is borderline — review responses manually.' : 'Candidate may not meet the bar yet.'),
      evaluatedAt: new Date().toISOString(),
      model: 'rule-engine',
    };
  }
}
