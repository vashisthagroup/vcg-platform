// ─────────────────────────────────────────────────────────────
// Data layer — a single async interface with two backends:
//
//   • MemoryBackend   (default) — in-memory, JSON-file persisted, seeded.
//     Runs with zero config so the platform works immediately.
//   • SupabaseBackend           — hosted Postgres (see lib/db-supabase.ts).
//     Chosen automatically when SUPABASE_URL + a key are set.
//
// Route handlers use `await data.<entity>.<method>()` — identical calls for
// either backend, so switching to Supabase requires no app-code changes.
// ─────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';
import {
  Job,
  Candidate,
  Application,
  Approval,
  AuditEvent,
  AgentRun,
  User,
} from '@/types';
import { isSupabaseConfigured } from './supabase';
import { supabaseBackend } from './db-supabase';

// ── Public async data interface ──────────────────────────────
export interface DataBackend {
  jobs: {
    list(): Promise<Job[]>;
    get(id: string): Promise<Job | undefined>;
    add(job: Job): Promise<void>;
    update(id: string, patch: Partial<Job>): Promise<void>;
  };
  candidates: {
    list(): Promise<Candidate[]>;
    get(id: string): Promise<Candidate | undefined>;
    add(c: Candidate): Promise<void>;
  };
  applications: {
    list(): Promise<Application[]>;
    get(id: string): Promise<Application | undefined>;
    add(a: Application): Promise<void>;
    update(id: string, patch: Partial<Application>): Promise<void>;
    byJob(jobId: string): Promise<Application[]>;
  };
  approvals: {
    list(): Promise<Approval[]>;
    get(id: string): Promise<Approval | undefined>;
    add(a: Approval): Promise<void>;
    decide(id: string, status: Approval['status'], actor: string): Promise<void>;
  };
  users: {
    list(): Promise<User[]>;
    byEmail(email: string): Promise<User | undefined>;
    add(user: User): Promise<void>;
  };
  audit: {
    list(): Promise<AuditEvent[]>;
    log(actor: string, action: string, target: string): Promise<void>;
  };
  agentRuns: {
    list(): Promise<AgentRun[]>;
    record(run: AgentRun): Promise<void>;
  };
}

// ── Seed data (shared shape with supabase/seed.sql) ───────────
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();

const seedJobs: Job[] = [
  {
    id: 'job-1',
    title: 'Senior Frontend Engineer',
    company: 'VCG',
    department: 'Engineering',
    location: 'Bengaluru, India',
    remote: true,
    employmentType: 'Full-time',
    salaryMin: 30,
    salaryMax: 55,
    currency: 'LPA',
    description: 'Build agentic AI interfaces and design systems for our SaaS products. You will own the frontend for Vitae and Emploi.',
    requirements: ['5+ years frontend', 'TypeScript', 'React/Next.js', 'Design systems'],
    skills: ['typescript', 'react', 'next.js', 'tailwind', 'testing', 'design systems'],
    status: 'active',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(12),
    updatedAt: daysAgo(2),
  },
  {
    id: 'job-2',
    title: 'Machine Learning Engineer — Agents',
    company: 'VCG',
    department: 'AI / ML',
    location: 'Remote',
    remote: true,
    employmentType: 'Full-time',
    salaryMin: 35,
    salaryMax: 70,
    currency: 'LPA',
    description: 'Design and ship agentic workflows: LLM orchestration, tool use, evals, and MLOps for our recruiting agents.',
    requirements: ['Python', 'LLMs', 'Agent orchestration', 'MLOps'],
    skills: ['python', 'llm', 'langchain', 'rag', 'mlops', 'vector db', 'prompt engineering'],
    status: 'pending_approval',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(3),
    updatedAt: daysAgo(1),
  },
  {
    id: 'job-3',
    title: 'Product Designer',
    company: 'VCG',
    department: 'Design',
    location: 'Bengaluru, India',
    remote: false,
    employmentType: 'Full-time',
    salaryMin: 18,
    salaryMax: 30,
    currency: 'LPA',
    description: 'Design end-to-end product experiences for an AI-powered recruiting platform.',
    requirements: ['3+ years product design', 'Figma', 'Design systems', 'User research'],
    skills: ['figma', 'ui/ux', 'prototyping', 'user research', 'design systems'],
    status: 'active',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(20),
    updatedAt: daysAgo(5),
  },
  {
    id: 'job-4',
    title: 'DevOps Engineer',
    company: 'VCG',
    department: 'Platform',
    location: 'Hybrid — Bengaluru',
    remote: true,
    employmentType: 'Contract',
    salaryMin: 25,
    salaryMax: 45,
    currency: 'LPA',
    description: 'Own CI/CD, Kubernetes, and cloud infra for our SaaS and AI products.',
    requirements: ['AWS', 'Kubernetes', 'CI/CD', 'Terraform'],
    skills: ['aws', 'kubernetes', 'terraform', 'ci/cd', 'docker', 'observability'],
    status: 'active',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(8),
    updatedAt: daysAgo(1),
  },
];

const seedCandidates: Candidate[] = [
  {
    id: 'cand-1',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    location: 'Bengaluru, India',
    title: 'Senior Frontend Engineer',
    skills: ['typescript', 'react', 'next.js', 'tailwind', 'testing'],
    resumeSummary: '6 years building design systems and AI product interfaces at SaaS companies. Led a team of 4.',
    yearsExperience: 6,
    createdAt: daysAgo(10),
  },
  {
    id: 'cand-2',
    name: 'Priya Nair',
    email: 'priya.nair@example.com',
    location: 'Remote',
    title: 'ML Engineer',
    skills: ['python', 'llm', 'langchain', 'rag', 'mlops'],
    resumeSummary: 'Built agentic retrieval pipelines and eval harnesses for LLM products. Strong MLOps background.',
    yearsExperience: 4,
    createdAt: daysAgo(6),
  },
  {
    id: 'cand-3',
    name: 'Rohan Iyer',
    email: 'rohan.iyer@example.com',
    location: 'Bengaluru, India',
    title: 'Product Designer',
    skills: ['figma', 'ui/ux', 'prototyping', 'user research'],
    resumeSummary: 'Product designer with 4 years across B2B SaaS and fintech.',
    yearsExperience: 4,
    createdAt: daysAgo(4),
  },
  {
    id: 'cand-4',
    name: 'Sanya Kapoor',
    email: 'sanya.kapoor@example.com',
    location: 'Pune, India',
    title: 'Frontend Engineer',
    skills: ['javascript', 'react', 'css'],
    resumeSummary: '2 years of frontend experience, eager to grow into design systems.',
    yearsExperience: 2,
    createdAt: daysAgo(2),
  },
];

const seedApplications: Application[] = [
  {
    id: 'app-1',
    candidateId: 'cand-1',
    jobId: 'job-1',
    status: 'screened',
    matchScore: 92,
    screening: {
      score: 88,
      strengths: ['Deep React/Next.js experience', 'Led design-system migrations'],
      weaknesses: ['Could quantify impact more'],
      recommendation: 'HIRE',
      reasoning: 'Strong alignment across required skills.',
      evaluatedAt: daysAgo(2),
      model: 'rule-engine',
    },
    createdAt: daysAgo(9),
    updatedAt: daysAgo(2),
  },
  {
    id: 'app-2',
    candidateId: 'cand-2',
    jobId: 'job-2',
    status: 'interview_scheduled',
    matchScore: 95,
    screening: {
      score: 91,
      strengths: ['Direct agent-orchestration experience', 'Strong MLOps'],
      weaknesses: [],
      recommendation: 'HIRE',
      reasoning: 'Excellent fit for the agentic AI role.',
      evaluatedAt: daysAgo(1),
      model: 'rule-engine',
    },
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
  },
  {
    id: 'app-3',
    candidateId: 'cand-3',
    jobId: 'job-3',
    status: 'applied',
    matchScore: 78,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
  {
    id: 'app-4',
    candidateId: 'cand-4',
    jobId: 'job-1',
    status: 'screening',
    matchScore: 45,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

const seedApprovals: Approval[] = [
  {
    id: 'apr-1',
    type: 'job_posting',
    title: 'Approve job posting — ML Engineer (Agents)',
    description: 'New role: Machine Learning Engineer — Agents, salary 35–70 LPA.',
    entityId: 'job-2',
    submittedBy: 'recruiter@vcg.com',
    status: 'pending',
    agentRecommendation: 'approve',
    agentReasoning: 'Routine job posting with complete description — no red flags detected.',
    riskScore: 18,
    createdAt: daysAgo(1),
  },
  {
    id: 'apr-2',
    type: 'offer',
    title: 'Offer approval — Priya Nair (ML Engineer)',
    description: 'Extend offer at 62 LPA for the ML Engineer — Agents role. Budget for role is 70 LPA.',
    entityId: 'app-2',
    submittedBy: 'recruiter@vcg.com',
    status: 'pending',
    agentRecommendation: 'review',
    agentReasoning: 'High-value offer — recommend senior admin confirmation.',
    riskScore: 55,
    createdAt: daysAgo(1),
  },
  {
    id: 'apr-3',
    type: 'outreach',
    title: 'Approve outreach — interview invite to Aarav Mehta',
    description: 'Drafted interview invitation for Senior Frontend Engineer.',
    entityId: 'app-1',
    submittedBy: 'recruiter@vcg.com',
    status: 'pending',
    agentRecommendation: 'approve',
    agentReasoning: 'Standard outreach draft — safe to approve for sending.',
    riskScore: 12,
    createdAt: daysAgo(2),
  },
];

const seedUsers: User[] = [
  { id: 'u-admin', email: 'admin@vcg.com', name: 'VCG Admin', role: 'admin', password: 'Vcg@Admin2026' },
  { id: 'u-rec', email: 'recruiter@vcg.com', name: 'Aarav Sharma', role: 'recruiter', password: 'demo123' },
  { id: 'u-cand', email: 'candidate@vcg.com', name: 'Priya Verma', role: 'candidate', password: 'demo123' },
];

// ── In-memory store with JSON-file persistence ────────────────
const PERSIST = process.env.PERSIST !== 'false';
const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

class MemoryStore {
  jobs: Job[] = [...seedJobs];
  candidates: Candidate[] = [...seedCandidates];
  applications: Application[] = [...seedApplications];
  approvals: Approval[] = [...seedApprovals];
  users: User[] = [...seedUsers];
  audit: AuditEvent[] = [];
  agentRuns: AgentRun[] = [];

  log(actor: string, action: string, target: string) {
    this.audit.unshift({ id: crypto.randomUUID(), actor, action, target, timestamp: new Date().toISOString() });
    if (this.audit.length > 200) this.audit.pop();
  }

  recordAgentRun(run: AgentRun) {
    this.agentRuns.unshift(run);
    if (this.agentRuns.length > 200) this.agentRuns.pop();
  }

  save() {
    if (!PERSIST) return;
    try {
      if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
      writeFileSync(
        DATA_FILE,
        JSON.stringify({
          jobs: this.jobs,
          candidates: this.candidates,
          applications: this.applications,
          approvals: this.approvals,
          users: this.users,
          audit: this.audit,
          agentRuns: this.agentRuns,
        }),
      );
    } catch {
      /* non-fatal */
    }
  }

  load() {
    if (!PERSIST) return;
    try {
      if (!existsSync(DATA_FILE)) return;
      const d = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
      if (Array.isArray(d.jobs)) this.jobs = d.jobs;
      if (Array.isArray(d.candidates)) this.candidates = d.candidates;
      if (Array.isArray(d.applications)) this.applications = d.applications;
      if (Array.isArray(d.approvals)) this.approvals = d.approvals;
      if (Array.isArray(d.users)) this.users = d.users;
      if (Array.isArray(d.audit)) this.audit = d.audit;
      if (Array.isArray(d.agentRuns)) this.agentRuns = d.agentRuns;
    } catch {
      /* non-fatal */
    }
  }
}

declare global {
  var __vcgStore: MemoryStore | undefined;
}

function getStore(): MemoryStore {
  if (!globalThis.__vcgStore) {
    globalThis.__vcgStore = new MemoryStore();
    globalThis.__vcgStore.load();
  }
  return globalThis.__vcgStore;
}

// ── MemoryBackend (default) ───────────────────────────────────
class MemoryBackend implements DataBackend {
  private persist() {
    const s = getStore();
    if (typeof s.save === 'function') s.save();
  }

  jobs = {
    list: async (): Promise<Job[]> => getStore().jobs,
    get: async (id: string): Promise<Job | undefined> => getStore().jobs.find((j) => j.id === id),
    add: async (j: Job): Promise<void> => {
      getStore().jobs.unshift(j);
      getStore().log('system', 'job_created', j.title);
      this.persist();
    },
    update: async (id: string, patch: Partial<Job>): Promise<void> => {
      const s = getStore();
      const i = s.jobs.findIndex((j) => j.id === id);
      if (i >= 0) {
        s.jobs[i] = { ...s.jobs[i], ...patch, updatedAt: new Date().toISOString() };
        this.persist();
      }
    },
  };

  candidates = {
    list: async (): Promise<Candidate[]> => getStore().candidates,
    get: async (id: string): Promise<Candidate | undefined> => getStore().candidates.find((c) => c.id === id),
    add: async (c: Candidate): Promise<void> => {
      getStore().candidates.unshift(c);
      this.persist();
    },
  };

  applications = {
    list: async (): Promise<Application[]> => getStore().applications,
    get: async (id: string): Promise<Application | undefined> => getStore().applications.find((a) => a.id === id),
    add: async (a: Application): Promise<void> => {
      getStore().applications.unshift(a);
      this.persist();
    },
    update: async (id: string, patch: Partial<Application>): Promise<void> => {
      const s = getStore();
      const i = s.applications.findIndex((a) => a.id === id);
      if (i >= 0) {
        s.applications[i] = { ...s.applications[i], ...patch, updatedAt: new Date().toISOString() };
        this.persist();
      }
    },
    byJob: async (jobId: string): Promise<Application[]> => getStore().applications.filter((a) => a.jobId === jobId),
  };

  approvals = {
    list: async (): Promise<Approval[]> => getStore().approvals,
    get: async (id: string): Promise<Approval | undefined> => getStore().approvals.find((a) => a.id === id),
    add: async (a: Approval): Promise<void> => {
      getStore().approvals.unshift(a);
      this.persist();
    },
    decide: async (id: string, status: Approval['status'], actor: string): Promise<void> => {
      const s = getStore();
      const i = s.approvals.findIndex((a) => a.id === id);
      if (i >= 0) {
        s.approvals[i] = { ...s.approvals[i], status, decidedBy: actor, decidedAt: new Date().toISOString() };
        s.log(actor, `approval_${status}`, s.approvals[i].title);
        this.persist();
      }
    },
  };

  users = {
    list: async (): Promise<User[]> => getStore().users,
    byEmail: async (email: string): Promise<User | undefined> => getStore().users.find((u) => u.email === email),
    add: async (user: User): Promise<void> => {
      getStore().users.push(user);
      this.persist();
    },
  };

  audit = {
    list: async (): Promise<AuditEvent[]> => getStore().audit,
    log: async (actor: string, action: string, target: string): Promise<void> => {
      getStore().log(actor, action, target);
      this.persist();
    },
  };

  agentRuns = {
    list: async (): Promise<AgentRun[]> => getStore().agentRuns,
    record: async (run: AgentRun): Promise<void> => {
      getStore().recordAgentRun(run);
      this.persist();
    },
  };
}

export const memoryBackend = new MemoryBackend();

// ── Facade: pick the backend once ─────────────────────────────
export const data: DataBackend = isSupabaseConfigured() ? supabaseBackend : memoryBackend;
