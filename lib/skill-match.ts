// Pure skill-matching helpers, free of server imports: used by the Matching
// Agent and by the match checker on the homepage.

// Catalog placeholders that are not real skills (e.g. "General application").
export const PLACEHOLDER_SKILLS = new Set(['your expertise']);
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
