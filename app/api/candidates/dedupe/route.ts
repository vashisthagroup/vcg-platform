import { data } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { Candidate } from '@/types';

// Collapse duplicate candidates that share a real email OR phone number into a
// single primary record — powers the Vitae "Run de-duplication" action.
// Candidate rows have no delete in the data layer, so we MERGE: the most
// complete record is kept, the others' data is folded in, their applications
// are re-pointed to the primary, and redundant same-job applications are
// removed. Orphaned duplicate rows then no longer surface in the pipeline
// (which joins applications -> candidates). Recruiter / admin / team only.

function normPhone(p?: string): string {
  const d = (p || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : '';
}
// Synthetic emails minted on import (name.<digits>@imported.local) are unique
// per row and must NOT be used to match — treat them as "no email".
function normEmail(e?: string): string {
  const s = (e || '').trim().toLowerCase();
  if (!s || !s.includes('@')) return '';
  if (/@(imported\.local|import\.local|placeholder\.|example\.)/.test(s)) return '';
  return s;
}

function completeness(c: Candidate): number {
  let s = 0;
  if ((c as { resumeData?: string }).resumeData || c.hasResume) s += 8;
  if (c.resumeName) s += 1;
  s += Math.min((c.skills || []).length, 10);
  if (c.phone) s += 2;
  if ((c as { linkedinUrl?: string }).linkedinUrl) s += 1;
  if (c.location) s += 1;
  if (c.title) s += 1;
  if ((c as { resumeSummary?: string }).resumeSummary) s += 1;
  return s;
}

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user || !['admin', 'recruiter', 'employee'].includes(user.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [cands, apps] = await Promise.all([
    data.candidates.list(),
    data.applications.list(),
  ]);

  // Union-find over candidates linked by shared email or phone.
  const parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; let c = x; while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  for (const c of cands) parent.set(c.id, c.id);

  const byEmail = new Map<string, string>();
  const byPhone = new Map<string, string>();
  for (const c of cands) {
    const e = normEmail(c.email);
    const p = normPhone(c.phone);
    if (e) { const prev = byEmail.get(e); if (prev) union(prev, c.id); else byEmail.set(e, c.id); }
    if (p) { const prev = byPhone.get(p); if (prev) union(prev, c.id); else byPhone.set(p, c.id); }
  }

  // Build groups.
  const groups = new Map<string, Candidate[]>();
  const candById = new Map(cands.map((c) => [c.id, c]));
  for (const c of cands) { const r = find(c.id); if (!groups.has(r)) groups.set(r, []); groups.get(r)!.push(c); }

  const appsByCand = new Map<string, typeof apps>();
  for (const a of apps) { if (!appsByCand.has(a.candidateId)) appsByCand.set(a.candidateId, []); appsByCand.get(a.candidateId)!.push(a); }

  let mergedGroups = 0, mergedRecords = 0, appsRepointed = 0, appsRemoved = 0;

  for (const grp of groups.values()) {
    if (grp.length < 2) continue;
    grp.sort((a, b) => completeness(b) - completeness(a) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    const primary = grp[0];
    mergedGroups++;

    // Track which jobs the primary already has an application for.
    const primaryJobs = new Set((appsByCand.get(primary.id) || []).map((a) => a.jobId));
    const pAny = primary as unknown as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    const mergedSkills = new Set((primary.skills || []).map((s) => s.toLowerCase()));
    const skillList = [...(primary.skills || [])];

    for (const dup of grp.slice(1)) {
      mergedRecords++;
      const dAny = dup as unknown as Record<string, unknown>;
      // Fill blank primary fields from the duplicate.
      if (!primary.phone && dup.phone) patch.phone = dup.phone;
      if (!primary.location && dup.location) patch.location = dup.location;
      if (!primary.title && dup.title) patch.title = dup.title;
      if (!pAny.linkedinUrl && dAny.linkedinUrl) patch.linkedinUrl = dAny.linkedinUrl;
      if (!pAny.resumeSummary && dAny.resumeSummary) patch.resumeSummary = dAny.resumeSummary;
      if (!pAny.yearsExperience && dAny.yearsExperience) patch.yearsExperience = dAny.yearsExperience;
      // Give the primary a resume if it has none and the duplicate does. The
      // list omits resume_data for speed, so fetch the full duplicate on demand.
      const primaryHasResume = !!patch.resumeData || !!pAny.resumeData || !!primary.hasResume;
      if (!primaryHasResume && (dAny.resumeData || dup.hasResume)) {
        const full = dAny.resumeData ? dup : await data.candidates.get(dup.id);
        if (full && full.resumeData) { patch.resumeData = full.resumeData; patch.resumeName = full.resumeName; patch.resumeType = full.resumeType; }
      }
      for (const s of (dup.skills || [])) { const k = s.toLowerCase(); if (!mergedSkills.has(k)) { mergedSkills.add(k); skillList.push(s); } }

      // Re-point the duplicate's applications to the primary; drop same-job dupes.
      for (const a of (appsByCand.get(dup.id) || [])) {
        if (primaryJobs.has(a.jobId)) { await data.applications.remove(a.id); appsRemoved++; }
        else { await data.applications.update(a.id, { candidateId: primary.id }); primaryJobs.add(a.jobId); appsRepointed++; }
      }
    }
    if (skillList.length !== (primary.skills || []).length) patch.skills = skillList;
    if (Object.keys(patch).length) await data.candidates.update(primary.id, patch as Partial<Candidate>);
  }

  await data.audit.log(user.email || 'recruiter', `candidates:dedupe:${mergedRecords}`, `${mergedGroups} groups`);
  return Response.json({ ok: true, mergedGroups, mergedRecords, appsRepointed, appsRemoved });
}
