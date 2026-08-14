import { data } from '@/lib/db';

export async function GET() {
  const [jobs, applications, approvals, runs, candidates, audit] = await Promise.all([
    data.jobs.list(),
    data.applications.list(),
    data.approvals.list(),
    data.agentRuns.list(),
    data.candidates.list(),
    data.audit.list(),
  ]);

  return Response.json({
    metrics: {
      activeJobs: jobs.filter((j) => j.status === 'active').length,
      pendingJobs: jobs.filter((j) => j.status === 'pending_approval').length,
      totalApplications: applications.length,
      candidates: candidates.length,
      interviewsScheduled: applications.filter((a) => a.status === 'interview_scheduled').length,
      hires: applications.filter((a) => a.status === 'hired').length,
      avgMatchScore: applications.length
        ? Math.round(applications.reduce((s, a) => s + a.matchScore, 0) / applications.length)
        : 0,
      pendingApprovals: approvals.filter((a) => a.status === 'pending').length,
      agentRuns: runs.length,
    },
    jobs,
    approvals: approvals.filter((a) => a.status === 'pending'),
    recentAgentRuns: runs.slice(0, 8),
    audit: audit.slice(0, 20),
  });
}
