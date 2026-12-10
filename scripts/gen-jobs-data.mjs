// Regenerates public/emploi/jobs-data.js (window.VCG_JOBS) from the single
// source of truth in lib/vcg-roles.ts. Run:  node scripts/gen-jobs-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'lib/vcg-roles.ts'), 'utf8');

// Extract the array literal (trusted, first-party file) and evaluate it.
const eq = src.indexOf('= [', src.indexOf('export const VCG_ROLES'));
if (eq < 0) throw new Error('VCG_ROLES not found');
const arrText = src.slice(eq + 2).trim().replace(/;\s*$/, '');
const roles = eval(arrText); // eslint-disable-line no-eval

const jobs = roles.map((r) => ({
  title: r.title,
  company: 'VCG',
  openings: r.openings,
  payLo: r.payLo,
  payHi: r.payHi,
  high: !!r.high,
  skills: r.skills,
  moreSkills: Math.max(0, (r.skills?.length || 0) - 3),
  category: r.category,
  location: r.location,
  exp: r.exp,
}));

const out = 'window.VCG_JOBS=' + JSON.stringify(jobs) + ';\n';
writeFileSync(join(root, 'public/emploi/jobs-data.js'), out);
console.log(`Wrote ${jobs.length} roles to public/emploi/jobs-data.js (${out.length} bytes)`);
