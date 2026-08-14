import { data } from '@/lib/db';
import { asString, asStringArray, asNumber } from '@/lib/validate';
import { Job } from '@/types';

export async function GET() {
  return Response.json({ jobs: await data.jobs.list() });
}

// Create a job. Posts go live immediately — no approval gate.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const title = asString(body.title, 160);
  if (!title) return Response.json({ error: 'Missing title' }, { status: 400 });

  const job: Job = {
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    title,
    company: asString(body.company, 120) || 'VCG',
    department: asString(body.department, 120) || 'General',
    location: asString(body.location, 120) || 'Remote',
    remote: body.remote ?? true,
    employmentType: body.employmentType || 'Full-time',
    salaryMin: asNumber(body.salaryMin, 0, 1e6) ?? undefined,
    salaryMax: asNumber(body.salaryMax, 0, 1e6) ?? undefined,
    currency: asString(body.currency, 10) || 'LPA',
    description: asString(body.description, 5000) || '',
    requirements: asStringArray(body.requirements, 30),
    skills: asStringArray(body.skills, 50).map((s) => s.toLowerCase().trim()),
    status: 'active',
    postedBy: asString(body.postedBy, 160) || 'recruiter@vcg.com',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await data.jobs.add(job);

  return Response.json({ job });
}
