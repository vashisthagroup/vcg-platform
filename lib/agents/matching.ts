import { BaseAgent, clampScore, extractJson } from './core';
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

// Catalog placeholders that are not real skills (e.g. "General application").
const PLACEHOLDER_SKILLS = new Set(['your expertise']);
const STOP_WORDS = new Set(['a', 'an', 'and', 'or', 'the', 'of', 'for', 'in', 'on', 'at', 'to', 'with', 'by', 'basics']);
const SUFFIXES = ['ations', 'ation', 'ements', 'ement', 'ments', 'ment', 'ating', 'ated', 'ate', 'ings', 'ing', 'ions', 'ion', 'ers', 'er', 'ors', 'or', 'ies', 'ied', 'y', 'ed', 'es', 's', 'al', 'e'];

function normalize(s: string): string {
  return ` ${s.toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim()} `;
}

// Light stemmer so "manager"/"management", "nurse"/"nursing" and
// "LLMs"/"LLM" compare equal. Short tokens (acronyms) are left alone.
function stem(w: string): string {
  let s = w;
  for (let pass = 0; pass < 2; pass++) {
    if (s.length < 4) break;
    const suf = SUFFIXES.find((x) => s.endsWith(x) && s.length - x.length >= 3);
    if (!suf) break;
    s = s.slice(0, -suf.length);
  }
  return s;
}

/** Pre-processed candidate text: its words, their stems and the raw form. */
export interface TextIndex {
  padded: string;
  words: Set<string>;
  stems: Set<string>;
}

// Join runs of 1–2 letter tokens so "B.Sc", "B Sc" and "BSc" all read "bsc".
function joinShort(toks: string[]): string[] {
  const out: string[] = [];
  let run = '';
  for (const t of toks) {
    if (t.length <= 2) { run += t; continue; }
    if (run) { out.push(run); run = ''; }
    out.push(t);
  }
  if (run) out.push(run);
  return out;
}

export function indexText(text: string): TextIndex {
  const padded = normalize(text || '');
  const toks = padded.trim().split(' ').filter(Boolean);
  const words = new Set([...toks, ...joinShort(toks)]);
  const stems = new Set(Array.from(words, (w) => (w.length >= 4 ? stem(w) : w)));
  return { padded, words, stems };
}

function tokenHit(tok: string, idx: TextIndex): boolean {
  if (tok.length <= 3) return idx.words.has(tok);
  return idx.words.has(tok) || idx.stems.has(stem(tok));
}

// "MD/PG" and "Lubricants / FMCG" mean either; "CAM (Autodesk Fusion)" means
// CAM or Autodesk Fusion. Each alternative matches when all its words appear
// (one may be missing when it has three or more), or when its compact form
// does ("B.Sc" ↔ "BSc").
function alternatives(skill: string): string[] {
  const out: string[] = [];
  const paren = skill.match(/^(.*?)\(([^)]*)\)(.*)$/);
  const parts = paren ? [`${paren[1]} ${paren[3]}`, paren[2]] : [skill];
  for (const p of parts) for (const a of p.split(/\/|\bor\b/i)) if (a.trim()) out.push(a.trim());
  return out;
}

export function skillInText(skill: string, idx: TextIndex): boolean {
  if (!idx.words.size) return false;
  return alternatives(skill).some((alt) => {
    const raw = normalize(alt).trim().split(' ').filter((t) => t && !STOP_WORDS.has(t));
    if (!raw.length) return false;
    const compact = raw.join('');
    if (raw.length > 1 && compact.length >= 3 && idx.words.has(compact)) return true;
    return [raw, joinShort(raw)].some((toks) => {
      const hits = toks.filter((t) => tokenHit(t, idx)).length;
      return hits === toks.length || (toks.length >= 3 && hits >= toks.length - 1);
    });
  });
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
