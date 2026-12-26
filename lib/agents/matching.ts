import { BaseAgent, clampScore, extractJson } from './core';
import { PLACEHOLDER_SKILLS, indexText, skillInText } from '@/lib/skill-match';
import { MatchResult } from '@/types';

export interface MatchingInput {
  candidateName: string;
  candidateSkills: string[];
  candidateSummary?: string;
  // Free text about the candidate (résumé text, cover note, screening
  // answers). Emploi applicants never send a skills list, so this is what
  // the rule engine matches job skills against.
  candidateText?: string;
  jobTitle: string;
  jobSkills: string[];
  jobRequirements?: string[];
}

/**
 * Text the rule engine matches against: résumé text, the candidate's own
 * note and their screening answers. Only the answers are used, never the
 * questions, so a question that names a skill doesn't count as having it.
 */
export function candidateMatchText(parts: { resumeText?: string; summary?: string; responses?: string[] }): string {
  const answers = (parts.responses || []).map((r) => {
    const q = r.indexOf('?: ');
    if (q >= 0) return r.slice(q + 3);
    const c = r.indexOf(': ');
    return c >= 0 ? r.slice(c + 2) : r;
  });
  return [parts.resumeText || '', parts.summary || '', ...answers].join('\n').slice(0, 60000);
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
      `Requirements: ${(input.jobRequirements || []).join('; ')}`,
      `Candidate: ${input.candidateName}`,
      `Candidate skills: ${(input.candidateSkills || []).join(', ')}`,
      `Candidate summary: ${input.candidateSummary || ''}`,
      `Résumé and answers (excerpt): ${(input.candidateText || '').slice(0, 6000)}`,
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
    const cand = new Set((input.candidateSkills || []).map((s) => s.toLowerCase().trim()).filter(Boolean));
    const text = indexText([input.candidateText || '', input.candidateSummary || ''].join('\n'));
    const job = (input.jobSkills || []).filter((s) => s.trim() && !PLACEHOLDER_SKILLS.has(s.toLowerCase().trim()));
    const matched: string[] = [];
    const missing: string[] = [];

    for (const skill of job) {
      const s = skill.toLowerCase().trim();
      const listed = Array.from(cand).some((c) => c === s || (c.length > 2 && s.length > 2 && (c.includes(s) || s.includes(c))));
      if (listed || skillInText(skill, text)) matched.push(skill);
      else missing.push(skill);
    }

    if (!job.length) {
      return {
        score: 0,
        matchedSkills: [],
        missingSkills: [],
        reasoning: 'This job lists no skills to match against, so no fit score was computed.',
        model: 'rule-engine',
      };
    }

    const ratio = matched.length / job.length;
    const score = clampScore(ratio * 100);
    const source = text.words.size ? 'the résumé, skills and answers' : 'the listed skills';
    return {
      score,
      matchedSkills: matched,
      missingSkills: missing,
      reasoning:
        `Matched ${matched.length} of ${job.length} job skills in ${source} (${Math.round(ratio * 100)}%). ` +
        (missing.length ? `Not found: ${missing.join(', ')}.` : 'No critical gaps detected.'),
      model: 'rule-engine',
    };
  }
}
