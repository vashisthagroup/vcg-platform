// Regenerates public/emploi/jobs-data.js (window.VCG_JOBS) from the single
// source of truth in lib/vcg-roles.ts. Run:  node scripts/gen-jobs-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'lib/vcg-roles.ts'), 'utf8');

// Extract the array literals (trusted, first-party file) and evaluate them.
// Shared constants referenced by VCG_ROLES must be defined first.
function arrayAfter(name) {
  const at = src.indexOf('export const ' + name);
  if (at < 0) throw new Error(name + ' not found');
  const eq = src.indexOf('= [', at);
  const end = src.indexOf('\n];', eq);
  return src.slice(eq + 2, end + 2);
}
const EXPERT_APPLY_LINKS = eval(arrayAfter('EXPERT_APPLY_LINKS')); // eslint-disable-line no-eval
const roles = new Function('EXPERT_APPLY_LINKS', 'return ' + arrayAfter('VCG_ROLES'))(EXPERT_APPLY_LINKS);

const jobs = roles.map((r) => ({
  title: r.title,
  company: r.company ?? 'VCG',
  openings: r.openings,
  payLo: r.payLo,
  payHi: r.payHi,
  high: !!r.high,
  skills: r.skills,
  moreSkills: Math.max(0, (r.skills?.length || 0) - 3),
  category: r.category,
  employmentType: r.employmentType,
  location: r.location,
  exp: r.exp,
  ...(r.applyLinks?.length ? { applyLinks: r.applyLinks } : {}),
}));

const out = 'window.VCG_JOBS=' + JSON.stringify(jobs) + ';\n';
writeFileSync(join(root, 'public/emploi/jobs-data.js'), out);
console.log(`Wrote ${jobs.length} roles to public/emploi/jobs-data.js (${out.length} bytes)`);
