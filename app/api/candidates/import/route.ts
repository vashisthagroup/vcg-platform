import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { isEmail, asString, asStringArray, asNumber, asDataUrl } from '@/lib/validate';
import { extractResumeText } from '@/lib/resume-text';
import { Application, ApplicationStatus, Candidate, Job } from '@/types';

// Bulk candidate import used by Vitae's "Import candidates" modal (CSV, pasted
// rows, and parsed resumes). Unlike the old client-only flow, this PERSISTS to
// the database: it upserts a candidate (by email), ensures the job exists (by
// role title), and creates an application so the candidate shows in the
// pipeline. Idempotent per candidate+job. Gated to recruiters/admins.
//
// Large uploads (the modal advertises ~1 lakh rows) must be sent in batches —
// the server caps one request at MAX_ROWS and the client loops.
const MAX_ROWS = 2000;

const STAGE_TO_STATUS: Record<string, ApplicationStatus> = {
  applied: 'applied',
  screening: 'screening',
  screened: 'screening',
  tr1: 'interview_scheduled',
  tr2: 'interview_completed',
  interview: 'interview_scheduled',
  offer: 'offer_pending',
  hired: 'hired',
  rejected: 'rejected',
};

// Last 10 digits — normalizes +91, spaces and dashes so the same mobile from
// two agencies is recognized as one person.
function normPhone(p?: string): string {
  const d = (p || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : d;
}

// Canonical skills per role family — used to score candidate-to-role fit when
// an imported job has no explicit skills yet.
const ROLE_SKILLS: { re: RegExp; skills: string[] }[] = [
  { re: /(ai|ml|machine learning|data scien|llm|genai|agent)/i, skills: ['Python', 'Machine Learning', 'Deep Learning', 'LLMs', 'NLP', 'PyTorch', 'TensorFlow', 'RAG', 'SQL', 'AWS'] },
  { re: /(front[- ]?end|react|ui engineer)/i, skills: ['JavaScript', 'TypeScript', 'React', 'CSS', 'HTML', 'Node'] },
  { re: /(back[- ]?end|\bjava\b|spring|node|api)/i, skills: ['Java', 'Spring', 'Node', 'SQL', 'REST', 'AWS', 'Docker'] },
  { re: /(devops|sre|platform|cloud)/i, skills: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Linux'] },
  { re: /(recruit|talent|\bta\b|hrbp|\bhr\b|sourc)/i, skills: ['Sourcing', 'Screening', 'ATS', 'Stakeholder Management', 'Boolean Search', 'Communication'] },
];
function roleSkills(title: string): string[] {
  for (const r of ROLE_SKILLS) if (r.re.test(title)) return r.skills;
  return [];
}
const SKILL_BANK = ['Python', 'Java', 'JavaScript', 'TypeScript', 'React', 'Node', 'SQL', 'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'LLMs', 'RAG', 'Agents', 'Machine Learning', 'Deep Learning', 'NLP', 'PyTorch', 'TensorFlow', 'Rust', 'Go', 'C++', 'Django', 'Spring', 'Spark', 'Databricks', 'Terraform', 'Kafka', 'MongoDB', 'PostgreSQL'];
function deriveSkills(text: string): string[] {
  if (!text) return [];
  return SKILL_BANK.filter((s) => new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(text));
}
// Fit score: share of the role's skills the candidate demonstrably has.
function scoreMatch(candSkills: string[], jobSkills: string[]): number {
  if (!jobSkills.length) return 0;
  const have = candSkills.map((s) => s.toLowerCase().trim());
  let m = 0;
  for (const js of jobSkills) {
    const s = js.toLowerCase().trim();
    if (!s) continue;
    if (have.some((h) => h === s || (h.length > 2 && s.length > 2 && (h.includes(s) || s.includes(h))))) m++;
  }
  return Math.round((m / jobSkills.length) * 100);
}
// True when a stored name is just an auto-derived email local-part, so a proper
// name from a later import should replace it.
function looksAutoName(name: string, email: string): boolean {
  if (!name) return true;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const local = norm(email.split('@')[0] || '');
  return !!local && norm(name) === local;
}

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee', 'client'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized — sign in as a recruiter, agency or admin.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const rows: unknown[] | null = Array.isArray(body?.candidates) ? body.candidates : null;
  if (!rows || !rows.length) return Response.json({ error: 'No candidates provided' }, { status: 400 });
  if (rows.length > MAX_ROWS) {
    return Response.json({ error: `Too many rows in one request (max ${MAX_ROWS}). Send in batches.` }, { status: 413 });
  }

  const [cands, jobs, apps] = await Promise.all([
    data.candidates.list(),
    data.jobs.list(),
    data.applications.list(),
  ]);
  const candByEmail = new Map(cands.filter((c) => c.email).map((c) => [c.email.toLowerCase(), c]));
  const candByPhone = new Map(cands.filter((c) => c.phone && normPhone(c.phone)).map((c) => [normPhone(c.phone), c]));
  const jobByTitle = new Map(jobs.map((j) => [j.title.toLowerCase(), j]));
  const appPairs = new Set(apps.map((a) => `${a.candidateId}|${a.jobId}`));
  const now = () => new Date().toISOString();

  let createdCandidates = 0;
  let createdApplications = 0;
  let enriched = 0;
  let duplicates = 0;
  let skipped = 0;

  for (const raw of rows as Record<string, unknown>[]) {
    const name = asString(raw?.name, 160) || '';
    const emailIn = asString(raw?.email, 200) || '';
    const phoneIn = asString(raw?.phone, 40) || '';
    if (!name && !emailIn && !phoneIn) {
      skipped++;
      continue;
    }

    const linkedin = asString(raw?.linkedin, 300) || '';
    const resumeLink = asString(raw?.resumeLink, 500) || '';
    const responses: string[] = Array.isArray(raw?.responses)
      ? (raw.responses as unknown[]).filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 4000)).slice(0, 60)
      : [];
    const roleTitle = asString(raw?.role, 160) || 'General';
    const location = asString(raw?.location, 160) || '';
    const summary = asString(raw?.summary, 2000) || '';
    const emailValid = isEmail(emailIn);
    const phoneKey = normPhone(phoneIn);

    // Skills = explicit column + anything recognizable in the free text.
    const freeText = [summary, responses.join(' '), asString(raw?.skills, 2000) || ''].join(' ');
    const explicitSkills = asStringArray(raw?.skills, 50).map((s) => s.toLowerCase().trim());
    const skills = Array.from(new Set([...explicitSkills, ...deriveSkills(freeText).map((s) => s.toLowerCase())]));

    // ---- candidate upsert by email OR phone: one person per platform ----
    let candidate: Candidate | undefined =
      (emailValid ? candByEmail.get(emailIn.toLowerCase()) : undefined) ||
      (phoneKey ? candByPhone.get(phoneKey) : undefined);

    if (candidate) {
      // Same person already on the platform (incl. submitted by another agency):
      // never duplicate — enrich blanks, upgrade an auto-derived name, merge skills.
      const patch: Partial<Candidate> = {};
      if (name && looksAutoName(candidate.name, candidate.email)) patch.name = name;
      if (!candidate.phone && phoneIn) patch.phone = phoneIn;
      if (!candidate.location && location) patch.location = location;
      if (!candidate.title && roleTitle) patch.title = roleTitle;
      if (!candidate.linkedinUrl && linkedin) patch.linkedinUrl = linkedin;
      if (!candidate.resumeSummary && (resumeLink || summary))
        patch.resumeSummary = [resumeLink ? `Resume: ${resumeLink}` : '', summary].filter(Boolean).join('\n');
      // Attach the uploaded resume file (e.g. from a ZIP) if the record has none.
      const newResume = asDataUrl(raw?.resumeData);
      if (!candidate.resumeData && !candidate.hasResume && newResume) {
        patch.resumeData = newResume;
        patch.resumeName = asString(raw?.resumeName, 260) || candidate.resumeName;
        patch.resumeType = asString(raw?.resumeType, 120) || candidate.resumeType;
        const rt = extractResumeText(newResume);
        if (rt) patch.resumeText = rt;
      }
      const merged = Array.from(new Set([...(candidate.skills || []), ...skills]));
      if (merged.length !== (candidate.skills || []).length) patch.skills = merged;
      if (Object.keys(patch).length) {
        await data.candidates.update(candidate.id, patch);
        candidate = { ...candidate, ...patch };
        enriched++;
      } else {
        duplicates++;
      }
    } else {
      const email = emailValid
        ? emailIn
        : `${(name || 'candidate').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'candidate'}.${Date.now()}${createdCandidates}@imported.local`;
      candidate = {
        id: `cand-${crypto.randomUUID().slice(0, 8)}`,
        name: name || (emailIn ? emailIn.split('@')[0] : '') || 'Candidate',
        email,
        phone: phoneIn || undefined,
        location: location || undefined,
        title: roleTitle || undefined,
        skills,
        resumeSummary: [resumeLink ? `Resume: ${resumeLink}` : '', summary].filter(Boolean).join('\n') || undefined,
        linkedinUrl: linkedin || undefined,
        yearsExperience: asNumber(raw?.yearsExperience, 0, 60) ?? undefined,
        resumeName: asString(raw?.resumeName, 260) || undefined,
        resumeType: asString(raw?.resumeType, 120) || undefined,
        resumeData: asDataUrl(raw?.resumeData) || undefined,
        resumeText: extractResumeText(asDataUrl(raw?.resumeData) || undefined) || undefined,
        createdAt: now(),
      };
      await data.candidates.add(candidate);
      createdCandidates++;
    }
    if (candidate.email) candByEmail.set(candidate.email.toLowerCase(), candidate);
    if (phoneKey) candByPhone.set(phoneKey, candidate);

    // ---- job upsert (by role title) ----
    let job: Job | undefined = jobByTitle.get(roleTitle.toLowerCase());
    if (!job) {
      job = {
        id: `job-${crypto.randomUUID().slice(0, 8)}`,
        title: roleTitle,
        company: 'VCG',
        department: asString(raw?.department, 120) || 'General',
        location: location || 'Remote',
        remote: true,
        employmentType: 'Full-time',
        currency: 'LPA',
        description: '',
        requirements: [],
        skills: roleSkills(roleTitle),
        status: 'active',
        postedBy: user.email,
        createdAt: now(),
        updatedAt: now(),
      };
      await data.jobs.add(job);
      jobByTitle.set(roleTitle.toLowerCase(), job);
    }
    const jobSkills = job.skills && job.skills.length ? job.skills : roleSkills(job.title);

    // ---- application (one per candidate+job) — AI fit score computed here ----
    const pair = `${candidate.id}|${job.id}`;
    if (appPairs.has(pair)) {
      continue;
    }
    const stageKey = (asString(raw?.stage, 40) || 'applied').toLowerCase().replace(/[\s_-]+/g, '');
    const matchScore = asNumber(raw?.match, 0, 100) ?? scoreMatch(candidate.skills || [], jobSkills);
    const application: Application = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      candidateId: candidate.id,
      jobId: job.id,
      status: STAGE_TO_STATUS[stageKey] || 'applied',
      matchScore,
      responses: responses.length ? responses : undefined,
      createdAt: now(),
      updatedAt: now(),
    };
    await data.applications.add(application);
    appPairs.add(pair);
    createdApplications++;
  }

  return Response.json({
    ok: true,
    createdCandidates,
    createdApplications,
    enriched,
    duplicates,
    skipped,
    received: rows.length,
  });
}
