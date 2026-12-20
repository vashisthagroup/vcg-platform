import { data } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { MatchingAgent, candidateMatchText } from '@/lib/agents/matching';
import { ensureJobSkills } from '@/lib/job-catalog';
import { extractResumeText } from '@/lib/resume-text';
import { asNumber } from '@/lib/validate';
import { Job } from '@/types';

// Re-score existing applications with the résumé-aware matcher. Before this,
// Emploi applicants sent no skills list and many of their jobs had no skills,
// so most scores were 0. Fills a job's missing skills from the role catalog,
// then recomputes the fit. A score is only ever raised, never lowered, so a
// score set by a screening run is kept. Resumable: processes one slice per
// call and the client loops on nextOffset. Staff only.
export async function POST(request: Request) {
  const auth = await requireStaff(request);
  if (!auth.ok) return auth.res;

  const body = await request.json().catch(() => ({}));
  const offset = asNumber(body?.offset, 0, 1_000_000) ?? 0;
  const limit = asNumber(body?.limit, 1, 40) ?? 20;

  const apps = await data.applications.list();
  const total = apps.length;
  const slice = apps.slice(offset, offset + limit);
  const jobs = new Map<string, Job>((await data.jobs.list()).map((j) => [j.id, j]));
  // Called directly rather than through runAgent so a re-score doesn't add
  // one activity-log entry per application.
  const matcher = new MatchingAgent();

  let raised = 0;
  let jobsFilled = 0;
  let skipped = 0;
  for (const a of slice) {
    let job = jobs.get(a.jobId);
    const cand = job ? await data.candidates.get(a.candidateId) : undefined;
    if (!job || !cand) {
      skipped++;
      continue;
    }
    if (!job.skills?.some((s) => s.trim())) {
      job = await ensureJobSkills(job);
      jobs.set(job.id, job);
      if (job.skills?.some((s) => s.trim())) jobsFilled++;
    }

    const { result } = await matcher.run({
      candidateName: cand.name,
      candidateSkills: cand.skills || [],
      candidateSummary: cand.resumeSummary,
      jobTitle: job.title,
      jobSkills: job.skills || [],
      jobRequirements: job.requirements,
      candidateText: candidateMatchText({
        resumeText: cand.resumeText || extractResumeText(cand.resumeData),
        summary: cand.resumeSummary,
        responses: a.responses,
      }),
    });

    if (result.score > (a.matchScore || 0)) {
      // Keep updatedAt: it is shown as when the application last moved stage.
      await data.applications.update(a.id, { matchScore: result.score, updatedAt: a.updatedAt });
      raised++;
    }
  }

  const nextOffset = offset + slice.length;
  return Response.json({
    ok: true,
    processed: slice.length,
    raised,
    jobsFilled,
    skipped,
    offset,
    nextOffset,
    total,
    done: nextOffset >= total,
  });
}
