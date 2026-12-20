// SupabaseBackend — implements DataBackend against hosted Postgres.
// Column names are snake_case in the DB and camelCase in the app; the row
// mappers below translate. The server uses the service-role key (bypasses RLS).

import { getSupabaseServer } from './supabase';
import { DataBackend } from './db';
import {
  Job,
  Candidate,
  Application,
  Approval,
  AuditEvent,
  AgentRun,
  User,
} from '@/types';

// ── Row mappers (snake_case → camelCase) ──────────────────────
/* eslint-disable @typescript-eslint/no-explicit-any */

function mapJob(r: any): Job {
  return {
    id: r.id,
    title: r.title,
    company: r.company ?? 'VCG',
    department: r.department ?? '',
    location: r.location ?? '',
    remote: !!r.remote,
    employmentType: r.employment_type ?? 'Full-time',
    salaryMin: r.salary_min != null ? Number(r.salary_min) : undefined,
    salaryMax: r.salary_max != null ? Number(r.salary_max) : undefined,
    currency: r.currency ?? 'LPA',
    description: r.description ?? '',
    requirements: r.requirements ?? [],
    skills: r.skills ?? [],
    status: r.status,
    postedBy: r.posted_by ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function jobToRow(j: Job): Record<string, unknown> {
  return {
    id: j.id,
    title: j.title,
    company: j.company,
    department: j.department,
    location: j.location,
    remote: j.remote,
    employment_type: j.employmentType,
    salary_min: j.salaryMin,
    salary_max: j.salaryMax,
    currency: j.currency,
    description: j.description,
    requirements: j.requirements,
    skills: j.skills,
    status: j.status,
    posted_by: j.postedBy,
  };
}

function mapCandidate(r: any): Candidate {
  return {
    id: r.id,
    name: r.name,
    email: r.email ?? '',
    phone: r.phone ?? undefined,
    location: r.location ?? undefined,
    title: r.title ?? undefined,
    skills: r.skills ?? [],
    resumeSummary: r.resume_summary ?? undefined,
    linkedinUrl: r.linkedin_url ?? undefined,
    yearsExperience: r.years_experience ?? undefined,
    createdAt: r.created_at,
  };
}

function candidateToRow(c: Candidate): Record<string, unknown> {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    location: c.location,
    title: c.title,
    skills: c.skills,
    resume_summary: c.resumeSummary,
    linkedin_url: c.linkedinUrl,
    years_experience: c.yearsExperience,
  };
}

function mapApplication(r: any): Application {
  return {
    id: r.id,
    candidateId: r.candidate_id,
    jobId: r.job_id,
    status: r.status,
    matchScore: r.match_score ?? 0,
    screening: r.screening ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function applicationToRow(a: Application): Record<string, unknown> {
  return {
    id: a.id,
    candidate_id: a.candidateId,
    job_id: a.jobId,
    status: a.status,
    match_score: a.matchScore,
    screening: a.screening ?? null,
    notes: a.notes,
  };
}

function mapApproval(r: any): Approval {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    description: r.description ?? '',
    entityId: r.entity_id ?? undefined,
    submittedBy: r.submitted_by ?? '',
    status: r.status,
    agentRecommendation: r.agent_recommendation ?? undefined,
    agentReasoning: r.agent_reasoning ?? undefined,
    riskScore: r.risk_score ?? undefined,
    decidedBy: r.decided_by ?? undefined,
    decidedAt: r.decided_at ?? undefined,
    createdAt: r.created_at,
  };
}

function approvalToRow(a: Approval): Record<string, unknown> {
  return {
    id: a.id,
    type: a.type,
    title: a.title,
    description: a.description,
    entity_id: a.entityId,
    submitted_by: a.submittedBy,
    status: a.status,
    agent_recommendation: a.agentRecommendation,
    agent_reasoning: a.agentReasoning,
    risk_score: a.riskScore,
    decided_by: a.decidedBy,
    decided_at: a.decidedAt,
  };
}

function mapUser(r: any): User {
  return { id: r.id, email: r.email, name: r.name, role: r.role, avatarUrl: r.avatar_url ?? undefined };
}

// ── Backend ───────────────────────────────────────────────────
class SupabaseBackend implements DataBackend {
  private get sb() {
    const client = getSupabaseServer();
    if (!client) throw new Error('Supabase is not configured (SUPABASE_URL + key)');
    return client;
  }

  jobs = {
    list: async (): Promise<Job[]> => {
      const { data, error } = await this.sb.from('jobs').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(mapJob);
    },
    get: async (id: string): Promise<Job | undefined> => {
      const { data, error } = await this.sb.from('jobs').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? mapJob(data) : undefined;
    },
    add: async (j: Job): Promise<void> => {
      const { error } = await this.sb.from('jobs').insert(jobToRow(j));
      if (error) throw error;
    },
    update: async (id: string, patch: Partial<Job>): Promise<void> => {
      const { error } = await this.sb.from('jobs').update({ ...jobToRow(patch as Job), updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
  };

  candidates = {
    list: async (): Promise<Candidate[]> => {
      const { data, error } = await this.sb.from('candidates').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(mapCandidate);
    },
    get: async (id: string): Promise<Candidate | undefined> => {
      const { data, error } = await this.sb.from('candidates').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? mapCandidate(data) : undefined;
    },
    add: async (c: Candidate): Promise<void> => {
      const { error } = await this.sb.from('candidates').insert(candidateToRow(c));
      if (error) throw error;
    },
    update: async (id: string, patch: Partial<Candidate>): Promise<void> => {
      const cur = await this.candidates.get(id);
      if (!cur) return;
      const { error } = await this.sb.from('candidates').update(candidateToRow({ ...cur, ...patch } as Candidate)).eq('id', id);
      if (error) throw error;
    },
  };

  applications = {
    list: async (): Promise<Application[]> => {
      const { data, error } = await this.sb.from('applications').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(mapApplication);
    },
    get: async (id: string): Promise<Application | undefined> => {
      const { data, error } = await this.sb.from('applications').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? mapApplication(data) : undefined;
    },
    add: async (a: Application): Promise<void> => {
      const { error } = await this.sb.from('applications').insert(applicationToRow(a));
      if (error) throw error;
    },
    update: async (id: string, patch: Partial<Application>): Promise<void> => {
      // Merge with the stored row first: applicationToRow on a partial patch
      // would write screening = null and wipe the screening result.
      const cur = await this.applications.get(id);
      if (!cur) return;
      const { error } = await this.sb.from('applications').update({ ...applicationToRow({ ...cur, ...patch } as Application), updated_at: patch.updatedAt ?? new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    remove: async (id: string): Promise<void> => {
      const { error } = await this.sb.from('applications').delete().eq('id', id);
      if (error) throw error;
    },
    byJob: async (jobId: string): Promise<Application[]> => {
      const { data, error } = await this.sb.from('applications').select('*').eq('job_id', jobId);
      if (error) throw error;
      return (data || []).map(mapApplication);
    },
  };

  approvals = {
    list: async (): Promise<Approval[]> => {
      const { data, error } = await this.sb.from('approvals').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(mapApproval);
    },
    get: async (id: string): Promise<Approval | undefined> => {
      const { data, error } = await this.sb.from('approvals').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? mapApproval(data) : undefined;
    },
    add: async (a: Approval): Promise<void> => {
      const { error } = await this.sb.from('approvals').insert(approvalToRow(a));
      if (error) throw error;
    },
    decide: async (id: string, status: Approval['status'], actor: string): Promise<void> => {
      const { error } = await this.sb.from('approvals').update({ status, decided_by: actor, decided_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
  };

  users = {
    list: async (): Promise<User[]> => {
      const { data, error } = await this.sb.from('profiles').select('*');
      if (error) throw error;
      return (data || []).map(mapUser);
    },
    byEmail: async (email: string): Promise<User | undefined> => {
      const { data, error } = await this.sb.from('profiles').select('*').eq('email', email).maybeSingle();
      if (error) throw error;
      return data ? mapUser(data) : undefined;
    },
    add: async (user: User): Promise<void> => {
      // In production, users are created via Supabase Auth; profiles rows are
      // inserted here as a best-effort for the demo path.
      const { error } = await this.sb.from('profiles').insert({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar_url: user.avatarUrl,
      });
      if (error) throw error;
    },
  };

  audit = {
    list: async (): Promise<AuditEvent[]> => {
      const { data, error } = await this.sb.from('audit').select('*').order('timestamp', { ascending: false }).limit(200);
      if (error) throw error;
      return (data || []).map((r: any) => ({ id: r.id, actor: r.actor, action: r.action, target: r.target, timestamp: r.timestamp }));
    },
    log: async (actor: string, action: string, target: string): Promise<void> => {
      const { error } = await this.sb.from('audit').insert({ actor, action, target });
      if (error) throw error;
    },
  };

  agentRuns = {
    list: async (): Promise<AgentRun[]> => {
      const { data, error } = await this.sb.from('agent_runs').select('*').order('timestamp', { ascending: false }).limit(200);
      if (error) throw error;
      return (data || []).map((r: any) => ({ id: r.id, agent: r.agent, input: r.input, result: r.result, model: r.model, latencyMs: r.latency_ms, timestamp: r.timestamp }));
    },
    record: async (run: AgentRun): Promise<void> => {
      const { error } = await this.sb.from('agent_runs').insert({
        id: run.id,
        agent: run.agent,
        input: run.input,
        result: run.result,
        model: run.model,
        latency_ms: run.latencyMs,
      });
      if (error) throw error;
    },
  };
}

export const supabaseBackend = new SupabaseBackend();
