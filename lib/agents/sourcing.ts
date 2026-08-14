import { BaseAgent, extractJson } from './core';

export interface SourcingInput {
  mode: 'jobs-for-candidate' | 'candidates-for-job';
  target: {
    skills: string[];
    title?: string;
    location?: string;
  };
  pool: Array<{ id: string; title: string; skills: string[]; location?: string }>;
}

export interface SourcingResult {
  rankedIds: string[]; // pool ids ordered by best fit first
  notes: string;
}

/**
 * Sourcing Agent — given a candidate, ranks available jobs by fit; given a
 * job, ranks candidates. Used by Emploi (job search) and Vitae (sourcing).
 */
export class SourcingAgent extends BaseAgent<SourcingInput, SourcingResult> {
  readonly name = 'sourcing';
  readonly description = 'Ranks jobs for a candidate, or candidates for a job';

  buildPrompt(input: SourcingInput): string {
    const items = input.pool
      .map((p, i) => `${i}: ${p.title} (${(p.skills || []).join(', ')})${p.location ? ' @ ' + p.location : ''}`)
      .join('\n');
    return [
      `You are an AI recruiter ranking ${input.mode === 'jobs-for-candidate' ? 'jobs for a candidate' : 'candidates for a job'}.`,
      `Target: ${input.target.title || ''} — skills: ${(input.target.skills || []).join(', ')}${input.target.location ? ', location: ' + input.target.location : ''}`,
      '',
      'Pool (index: item):',
      items,
      '',
      `Return ONLY valid JSON: {"rankedIds": [<indices best-first>], "notes": "<one line of reasoning>"}`,
    ].join('\n');
  }

  parse(content: string): SourcingResult {
    const j = extractJson(content);
    return { rankedIds: (j.rankedIds || []).map(String), notes: j.notes || '' };
  }

  fallback(input: SourcingInput): SourcingResult {
    const targetSkills = new Set((input.target.skills || []).map((s) => s.toLowerCase().trim()));
    const scored = input.pool.map((p, idx) => {
      const skills = (p.skills || []).map((s) => s.toLowerCase().trim());
      const overlap = skills.filter((s) => targetSkills.has(s)).length;
      const jaccard = targetSkills.size + skills.length - overlap || 1;
      const score = overlap / jaccard;
      return { idx, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return {
      rankedIds: scored.map((s) => input.pool[s.idx].id),
      notes: `Ranked ${input.pool.length} items by skill overlap with target (${input.mode}).`,
    };
  }
}
