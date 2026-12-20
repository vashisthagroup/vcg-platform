import { data } from '@/lib/db';
import { getSessionUser, STAFF_ROLES } from '@/lib/auth';
import { ApplicationStatus, Application, Candidate, Job } from '@/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Feeds the Vitae ATS board with REAL applications (candidate ↔ job ↔ status),
// mapped to the shape Vitae's client renders. This is what makes an Emploi
// application show up for recruiters.

const STAGE: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  screening: 'Screening',
  screened: 'Screening',
  interview_scheduled: 'TR1',
  interview_completed: 'TR2',
  offer_pending: 'Offer',
  offer_extended: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected',
};

function rel(iso?: string): string {
  if (!iso) return 'recently';
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d <= 0) {
    const h = Math.floor(diff / 3600000);
    if (h <= 0) return 'just now';
    return `${h} hour${h > 1 ? 's' : ''} ago`;
  }
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  return `${m} month${m > 1 ? 's' : ''} ago`;
}

export async function GET(request: Request) {
  // Applicant PII (emails, phones, resumes, answers): signed-in staff only.
  const user = await getSessionUser(request);
  if (!user) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const isStaff = STAFF_ROLES.includes(user.role);
  if (!isStaff && user.role !== 'client') {
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  }

  // Resilience: the Vitae ATS board must never go blank just because one query
  // hiccups. Each list is guarded independently; a failure degrades that slice
  // to empty and is reported in `_diag` instead of 500-ing the whole board.
  const diag: Record<string, string> = {};
  const safe = async <T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch (e) {
      diag[label] = (e as Error)?.message || String(e);
      return fallback;
    }
  };
  const [apps, cands, jobs] = await Promise.all([
    safe('applications', () => data.applications.list(), [] as Application[]),
    safe('candidates', () => data.candidates.list(), [] as Candidate[]),
    safe('jobs', () => data.jobs.list(), [] as Job[]),
  ]);
  const candById = new Map(cands.map((c) => [c.id, c]));
  const jobById = new Map(jobs.map((j) => [j.id, j]));

  const candidates = apps
    .map((a) => {
      const c = candById.get(a.candidateId);
      const j = jobById.get(a.jobId);
      const stage = STAGE[a.status] || 'Applied';
      // Distinguish bulk-imported/sourced candidates from people who applied via
      // Emploi, so the Source filter and the row tag are meaningful.
      const em = (c?.email || '').toLowerCase();
      const isImported = em.endsWith('@imported.local') || em.includes('@import') ||
        /parsed from resume|imported/i.test(c?.resumeSummary || '');
      const source = isImported ? 'Imported' : 'Direct';
      const timeline: [string, string, string][] = [
        ['Applied', rel(a.createdAt), `via Emploi → ${j?.title || 'role'}`],
      ];
      if (a.screening) {
        timeline.unshift([
          a.screening.recommendation === 'REJECT' ? 'Screening — needs review' : 'Screening passed',
          rel(a.updatedAt),
          `Match ${a.matchScore}% · ${a.screening.recommendation}`,
        ]);
      }
      if (stage !== 'Applied' && stage !== 'Screening') {
        timeline.unshift([`Moved to ${stage}`, rel(a.updatedAt), 'Stage updated.']);
      }
      return {
        id: a.id,
        name: c?.name || 'Candidate',
        email: c?.email || '',
        phone: c?.phone || '',
        role: j?.title || '—',
        stage,
        match: a.matchScore || 0,
        rating: 0,
        exp: c?.yearsExperience != null ? `${c.yearsExperience} years` : '—',
        location: c?.location || '—',
        linkedin: c?.linkedinUrl || '',
        applied: rel(a.createdAt),
        summary: c?.resumeSummary || a.screening?.reasoning || 'New application via Emploi.',
        candidateId: c?.id || '',
        jobId: a.jobId || '',
        screening: a.screening || null,
        resumeName: c?.resumeName || '',
        resumeType: c?.resumeType || '',
        hasResume: !!(c?.resumeData || c?.hasResume),
        responses: a.responses || [],
        skills: c?.skills || [],
        resumeText: c?.resumeText || '',
        interviews: [],
        source,
        timeline,
        _real: true,
        createdAt: a.createdAt,
      };
    })
    .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());

  const mappedJobs = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    department: j.department,
    location: j.location,
    type: j.employmentType,
    status: j.status === 'active' ? 'active' : j.status === 'paused' ? 'paused' : 'active',
    openings: '—',
    desc: j.description || '',
    skills: j.skills || [],
    responsibilities: [],
    requirements: j.requirements || [],
  }));

  return Response.json({
    candidates: isStaff ? candidates : [],
    jobs: mappedJobs,
    ...(Object.keys(diag).length ? { _diag: diag } : {}),
  });
}
