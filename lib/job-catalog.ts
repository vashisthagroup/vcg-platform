import { data } from '@/lib/db';
import { VCG_ROLES, VcgRole } from '@/lib/vcg-roles';
import { Job } from '@/types';

// Short role names the Emploi pages send (apply.html JOBS keys and links
// shared on social posts) mapped to their catalog title in lib/vcg-roles.ts.
const ALIASES: Record<string, string> = {
  'ai engineer': 'Production AI Engineer (Agentic AI)',
  // Misspelling ("Al" with a lower-case L) from a shared link; real applicants use it.
  'al engineer': 'Production AI Engineer (Agentic AI)',
  'senior hr business partner': 'Senior HR Business Partner (IC)',
  'intelligence & military': 'Intelligence & Military Expert',
  'medical & healthcare': 'Medical & Healthcare Expert',
  'government & public sector': 'Government & Public Sector Expert',
  legal: 'Legal Expert',
  'engineering, field & trades': 'Engineering, Field & Trades Expert',
  'claims & inspection': 'Claims & Inspection Expert',
  other: 'General application',
};

// Client roles were renamed to drop the client's name. Links already shared
// with the old titles still reach the role: the old titles are kept here only
// as roleHash() values, so the names stay off the site. public/emploi/apply.html
// holds the same table.
const RENAMED_ROLES: Record<string, string> = {
  be382d1c: 'MI Technician (Smart Metering)',
  '9ae13d3f': 'Eyewear Consultant (EC)',
  '8fd902be': 'Store Manager (Eyewear Retail)',
  '449b0e06': 'Optometrist',
  eed655b: 'Staff Nurse (Bengaluru)',
  '271e088d': 'Doctor (Permanent)',
  '97458a9b': 'Sales Executive (Steel / B2B)',
  '4136853c': 'Territory Sales Representative',
  '4b38985c': 'Advertising Executive',
  '3d633119': 'Executive – Administration',
  '69c08330': 'Travel Packages Sales',
  '34288cef': 'Outbound Sales (Banking Process)',
};

/** FNV-1a of the title's letters and digits, lower-cased (same as apply.html). */
export function roleHash(title: string): string {
  let h = 0x811c9dc5;
  for (const c of title.toLowerCase().replace(/[^a-z0-9]/g, '')) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

export const GENERAL_APPLICATION = 'General application';

const key = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** The catalog role for a job or Emploi role title, if there is one. */
export function findCatalogRole(title: string): VcgRole | undefined {
  const k = key(title || '');
  if (!k) return undefined;
  const exact = VCG_ROLES.find((r) => key(r.title) === k);
  if (exact) return exact;
  const alias = ALIASES[k] ?? RENAMED_ROLES[roleHash(k)];
  return alias ? VCG_ROLES.find((r) => r.title === alias) : undefined;
}

const catalogSkills = (r: VcgRole) => r.skills.map((s) => s.toLowerCase().trim()).filter(Boolean);

/** A new ATS job built from a catalog role (same shape as /api/jobs/import). */
export function jobFromRole(r: VcgRole, postedBy: string): Job {
  const now = new Date().toISOString();
  return {
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    title: r.title,
    company: r.company ?? 'VCG',
    department: r.department,
    location: r.location,
    remote: r.remote,
    employmentType: r.employmentType,
    currency: 'LPA',
    description: r.description,
    requirements: r.requirements,
    skills: catalogSkills(r),
    status: 'active',
    postedBy,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Jobs auto-created from Emploi before this fix have no skills or
 * requirements, so every applicant scored 0. Fill them in from the catalog
 * when the title is known. Returns the job as it now stands.
 */
export async function ensureJobSkills(job: Job): Promise<Job> {
  if ((job.skills || []).some((s) => s.trim())) return job;
  const r = findCatalogRole(job.title);
  if (!r || !r.skills.length) return job;
  const patch: Partial<Job> = {
    skills: catalogSkills(r),
    requirements: job.requirements?.length ? job.requirements : r.requirements,
    description: job.description || r.description,
  };
  await data.jobs.update(job.id, patch);
  return { ...job, ...patch };
}

/**
 * The job an Emploi application for `roleTitle` belongs to. Public visitors
 * can send any title, so new jobs are only ever created from the catalog:
 *   1. an open job with exactly this title;
 *   2. the catalog role this title names (created once if missing);
 *   3. otherwise the "General application" job.
 * A job closed in Vitae is skipped, and is never re-created: applications
 * for it go to "General application" instead.
 */
export async function resolveJobForRole(roleTitle: string): Promise<Job> {
  const all = await data.jobs.list();
  const byTitle = (t: string) => all.find((j) => key(j.title) === key(t) && j.status !== 'closed');
  const closed = (t: string) => all.some((j) => key(j.title) === key(t) && j.status === 'closed');

  const exact = byTitle(roleTitle);
  if (exact) return ensureJobSkills(exact);

  const general = VCG_ROLES.find((r) => r.title === GENERAL_APPLICATION);
  let role = findCatalogRole(roleTitle) ?? general;
  if (role && role !== general && !byTitle(role.title) && closed(role.title)) role = general;
  if (!role) throw new Error('General application role missing from the catalog');
  const existing = byTitle(role.title) ?? all.find((j) => key(j.title) === key(role.title));
  if (existing) return ensureJobSkills(existing);

  const job = jobFromRole(role, 'emploi');
  await data.jobs.add(job);
  return job;
}
