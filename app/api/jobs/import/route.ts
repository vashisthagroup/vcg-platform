import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { VCG_ROLES } from '@/lib/vcg-roles';
import { Job } from '@/types';

// Seeds the VCG Global role catalogue (lib/vcg-roles.ts) into the ATS so the
// same roles shown on Emploi also appear in Vitae for recruiters. Idempotent:
// a role whose title already exists is skipped, so it is safe to re-run.
export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const existing = await data.jobs.list();
  const byTitle = new Set(existing.map((j) => j.title.toLowerCase()));
  const now = new Date().toISOString();
  let created = 0;
  let skipped = 0;

  for (const r of VCG_ROLES) {
    if (byTitle.has(r.title.toLowerCase())) {
      skipped++;
      continue;
    }
    const job: Job = {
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
      skills: r.skills.map((s) => s.toLowerCase().trim()),
      status: 'active',
      postedBy: user.email,
      createdAt: now,
      updatedAt: now,
    };
    await data.jobs.add(job);
    byTitle.add(r.title.toLowerCase());
    created++;
  }

  return Response.json({ ok: true, created, skipped, total: VCG_ROLES.length });
}
