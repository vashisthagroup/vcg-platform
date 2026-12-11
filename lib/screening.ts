// AI text screening engine.
//
// Evaluates a candidate's text (résumé text, summary, skills, title, and their
// screening question answers) against a job (required skills, requirements,
// description) and returns a structured ScreeningResult: a 0–100 fit score,
// strengths, weaknesses, a HIRE / MAYBE / REJECT recommendation and a short
// reasoning paragraph.
//
// Deterministic and self-contained — it needs no external API or key, so it runs
// instantly and privately on the server. It is written so an LLM-backed scorer
// can be layered on later behind the same return shape.

import type { Candidate, Job, ScreeningResult } from '@/types';

const STOP = new Set(
  'the a an and or of to in for with on at as is are be by from you your we our role job jobs experience years year work working skill skills knowledge strong good excellent ability able must should will would required requirement requirements responsibilities responsibility candidate candidates looking join team company plus etc who what this that have has had need needs across using use used able etc including include per within'.split(
    ' ',
  ),
);

function norm(s: string): string {
  return (s || '').toLowerCase();
}

function tokens(s: string): string[] {
  return norm(s)
    .replace(/[^a-z0-9.+#\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

// Candidate's searchable corpus.
function corpusOf(c: Partial<Candidate>, responses: string[]): string {
  return norm(
    [
      (c.skills || []).join(' '),
      c.resumeSummary || '',
      c.resumeText || '',
      c.title || '',
      (responses || []).join(' '),
    ].join(' \n '),
  );
}

// Does the corpus contain this skill/phrase? Multi-word skills match as a phrase
// OR when all their words appear.
function corpusHas(corpus: string, needle: string): boolean {
  const n = norm(needle).trim();
  if (!n) return false;
  if (corpus.includes(n)) return true;
  const parts = n.split(/\s+/).filter((w) => w.length >= 3);
  return parts.length > 1 && parts.every((p) => corpus.includes(p));
}

// Quality of a single screening answer: 0..1 from length + specificity.
function answerQuality(answer: string): number {
  const a = (answer || '').trim();
  if (!a) return 0;
  const words = a.split(/\s+/).filter(Boolean).length;
  let q = Math.min(1, words / 40); // ~40 words = full marks for length
  if (/\d/.test(a)) q += 0.15; // concrete numbers/metrics
  if (words >= 8 && /[.,;]/.test(a)) q += 0.1; // structured sentence
  return Math.min(1, q);
}

function splitQA(line: string): { q: string; a: string } {
  const idx = line.indexOf(':');
  if (idx < 0) return { q: '', a: line.trim() };
  return { q: line.slice(0, idx).trim(), a: line.slice(idx + 1).trim() };
}

export function evaluateScreening(
  candidate: Partial<Candidate>,
  job: Partial<Job> | undefined,
  responses: string[],
): ScreeningResult {
  const corpus = corpusOf(candidate, responses);
  const jobSkills = [...new Set((job?.skills || []).map((s) => norm(s).trim()).filter(Boolean))];

  // 1) Required-skill coverage.
  const matched: string[] = [];
  const missing: string[] = [];
  for (const s of jobSkills) (corpusHas(corpus, s) ? matched : missing).push(s);
  const skillScore = jobSkills.length ? matched.length / jobSkills.length : 0;

  // 2) Keyword coverage from requirements + title (fills in when a job lists few
  //    explicit skills).
  const kw = [
    ...new Set([...tokens((job?.requirements || []).join(' ')), ...tokens(job?.title || '')]),
  ].slice(0, 40);
  const kwHits = kw.filter((w) => corpus.includes(w));
  const kwScore = kw.length ? kwHits.length / kw.length : 0;

  // 3) Screening-answer quality.
  const answers = (responses || []).map(splitQA).filter((qa) => qa.a);
  const answered = answers.length;
  const avgAnswer = answered ? answers.reduce((s, qa) => s + answerQuality(qa.a), 0) / answered : 0;

  // 4) Résumé presence signal.
  const hasResumeText = Boolean((candidate.resumeText || '').trim().length > 40);

  // Weighted blend → 0..100. Skills dominate; keywords and answers refine.
  const hasSkillSignal = jobSkills.length > 0;
  const wSkill = hasSkillSignal ? 0.55 : 0;
  const wKw = hasSkillSignal ? 0.2 : 0.55;
  const wAns = 0.15;
  const wResume = 0.1;
  const raw =
    wSkill * skillScore +
    wKw * kwScore +
    wAns * avgAnswer +
    wResume * (hasResumeText ? 1 : 0);
  const score = Math.max(0, Math.min(100, Math.round(raw * 100)));

  // Strengths.
  const strengths: string[] = [];
  if (matched.length) strengths.push(`Matches ${matched.length}/${jobSkills.length} required skills: ${matched.slice(0, 8).join(', ')}`);
  if (!hasSkillSignal && kwHits.length) strengths.push(`Covers key terms from the JD: ${kwHits.slice(0, 8).join(', ')}`);
  if (candidate.yearsExperience != null) strengths.push(`${candidate.yearsExperience} years of experience on file`);
  if (answered && avgAnswer >= 0.6) strengths.push(`Gave ${answered} substantive screening answer${answered === 1 ? '' : 's'}`);
  if (hasResumeText) strengths.push('Full résumé text available for review');
  if (!strengths.length) strengths.push('Basic profile on file');

  // Weaknesses.
  const weaknesses: string[] = [];
  if (missing.length) weaknesses.push(`Missing required skills: ${missing.slice(0, 8).join(', ')}`);
  if (!answered) weaknesses.push('No screening questions answered');
  else if (avgAnswer < 0.4) weaknesses.push('Screening answers are brief or lack specifics');
  if (!hasResumeText) weaknesses.push('No résumé text on file to verify claims');
  if (candidate.yearsExperience == null) weaknesses.push('Experience not stated');
  if (!weaknesses.length) weaknesses.push('No major gaps detected');

  const recommendation: ScreeningResult['recommendation'] =
    score >= 70 ? 'HIRE' : score >= 45 ? 'MAYBE' : 'REJECT';

  const verb =
    recommendation === 'HIRE'
      ? 'Strong fit — recommend advancing'
      : recommendation === 'MAYBE'
        ? 'Partial fit — worth a closer look'
        : 'Weak fit on the current evidence';
  const reasoning =
    `${verb} for ${job?.title || 'this role'} (${score}% match). ` +
    (jobSkills.length
      ? `Skills matched ${matched.length}/${jobSkills.length}${missing.length ? `; gaps in ${missing.slice(0, 4).join(', ')}` : ''}. `
      : '') +
    (answered ? `Based on ${answered} screening answer${answered === 1 ? '' : 's'}${hasResumeText ? ' and résumé text' : ''}.` : hasResumeText ? 'Based on résumé text.' : 'Limited evidence on file.');

  return {
    score,
    strengths,
    weaknesses,
    recommendation,
    reasoning,
    evaluatedAt: new Date().toISOString(),
    model: 'vcg-rubric-v1',
  };
}
