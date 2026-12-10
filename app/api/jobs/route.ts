import { data } from '@/lib/db';
import { asString, asStringArray, asNumber } from '@/lib/validate';
import { getSessionUser } from '@/lib/auth';
import { registerAllAgents, runAgent } from '@/lib/agents';
import { Job, Approval } from '@/types';

export async function GET() {
  return Response.json({ jobs: await data.jobs.list() });
}

// Create a job.
// - Internal posts (recruiters / admin / unauthenticated internal tools) go
//   live immediately.
// - EMPLOYER self-serve posts are held as `pending_approval` and routed to the
//   Admin approval queue; they only go live once an admin approves them.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const title = asString(body.title, 160);
  if (!title) return Response.json({ error: 'Missing title' }, { status: 400 });

  const user = await getSessionUser(request);
  // Security: posting a job requires a signed-in account with a posting role.
  // (Previously an anonymous request could create a live job.)
  if (!user || !['admin', 'recruiter', 'employee', 'employer'].includes(user.role)) {
    return Response.json({ error: 'Sign in as a recruiter, admin or employer to post a job.' }, { status: 401 });
  }
  const isEmployer = user.role === 'employer';

  const job: Job = {
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    title,
    company: asString(body.company, 120) || (isEmployer ? 'Employer' : 'VCG'),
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
    status: isEmployer ? 'pending_approval' : 'active',
    postedBy: isEmployer ? user!.email : asString(body.postedBy, 160) || 'recruiter@vcg.com',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await data.jobs.add(job);

  // Employer posts need admin sign-off: create an approval for Gaurav's queue.
  if (isEmployer) {
    registerAllAgents();
    let rec: { recommendation?: Approval['agentRecommendation']; riskScore?: number; reasoning?: string } | null = null;
    try {
      rec = (
        await runAgent('approval', {
          type: 'job_posting',
          title,
          description: job.description,
          submittedBy: job.postedBy,
        })
      ).result;
    } catch {
      rec = null;
    }

    const pay =
      job.salaryMin || job.salaryMax
        ? ` · ${job.salaryMin || ''}${job.salaryMax ? '–' + job.salaryMax : ''} ${job.currency}`
        : '';
    const approval: Approval = {
      id: `apr-${crypto.randomUUID().slice(0, 8)}`,
      type: 'job_posting',
      title: `Approve job posting — ${title}`,
      description: `${job.company} · ${job.location} · ${job.employmentType}${pay}. ${job.description.slice(0, 220)}`,
      entityId: job.id,
      submittedBy: job.postedBy,
      status: 'pending',
      agentRecommendation: rec?.recommendation,
      agentReasoning: rec?.reasoning,
      riskScore: rec?.riskScore,
      createdAt: new Date().toISOString(),
    };
    await data.approvals.add(approval);
    await data.audit.log(job.postedBy, 'job_submitted_for_approval', title);

    return Response.json({ job, pendingApproval: true });
  }

  return Response.json({ job });
}
