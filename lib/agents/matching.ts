import { BaseAgent, clampScore, extractJson } from './core';
import { MatchResult } from '@/types';

export interface MatchingInput {
  candidateName: string;
  candidateSkills: string[];
  candidateSummary?: string;
  jobTitle: string;
  jobSkills: string[];
  jobRequirements?: string[];
}

/**
 * Matching Agent — scores how well a candidate fits a job by comparing
 * skills and requirements, and returns matched vs. missing skills.
 */
export class MatchingAgent extends BaseAgent<MatchingInput, MatchResult> {
  readonly name = 'matching';
  readonly description = 'Scores candidate-to-job fit and surfaces matched/missing skills';

  buildPrompt(input: MatchingInput): string {
    return [
      'You are an AI recruiter matching candidates to jobs.',
      `Job: ${input.jobTitle}`,
      `Required skills: ${(input.jobSkills || []).join(', ')}`,
      `Candidate: ${input.candidateName}`,
      `Candidate skills: ${(input.candidateSkills || []).join(', ')}`,
      `Candidate summary: ${input.candidateSummary || ''}`,
      '',
      'Return ONLY valid JSON:',
      '{"score": <0-100>, "matchedSkills": ["..."], "missingSkills": ["..."], "reasoning": "..."}',
    ].join('\n');
  }

  parse(content: string): MatchResult {
    const j = extractJson(content);
    return {
      score: clampScore(Number(j.score) || 0),
      matchedSkills: j.matchedSkills || [],
      missingSkills: j.missingSkills || [],
      reasoning: j.reasoning || '',
      model: 'llm',
    };
  }

  fallback(input: MatchingInput): MatchResult {
    const cand = new Set((input.candidateSkills || []).map((s) => s.toLowerCase().trim()));
    const job = input.jobSkills || [];
    const matched: string[] = [];
    const missing: string[] = [];

    for (const skill of job) {
      const s = skill.toLowerCase().trim();
      if (!s) continue;
      const hit = Array.from(cand).some((c) => c === s || (c.length > 2 && s.length > 2 && (c.includes(s) || s.includes(c))));
      if (hit) matched.push(skill);
      else missing.push(skill);
    }

    const ratio = job.length ? matched.length / job.length : 0;
    const score = clampScore(ratio * 100);
    return {
      score,
      matchedSkills: matched,
      missingSkills: missing,
      reasoning:
        `Matched ${matched.length} of ${job.length} required skills (${Math.round(ratio * 100)}%). ` +
        (missing.length ? `Missing: ${missing.join(', ')}.` : 'No critical gaps detected.'),
      model: 'rule-engine',
    };
  }
}
