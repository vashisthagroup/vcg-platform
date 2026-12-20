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
import { githubBackend, isGithubConfigured } from './db-github';
import { postgresBackend, isPostgresConfigured } from './db-postgres';
import { seedJobs, seedCandidates, seedApplications, seedApprovals, seedUsers, coreAdmins } from './seed';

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
    update(id: string, patch: Partial<Candidate>): Promise<void>;
  };
  applications: {
    list(): Promise<Application[]>;
    get(id: string): Promise<Application | undefined>;
    add(a: Application): Promise<void>;
    update(id: string, patch: Partial<Application>): Promise<void>;
    remove(id: string): Promise<void>;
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
    // Password-reset (forgot password) support. Optional so backends that
    // don't implement it simply disable the feature.
    setReset?(email: string, codeHash: string, expiresAt: number): Promise<boolean>;
    getReset?(email: string): Promise<{ codeHash: string; expiresAt: number; attempts: number } | null>;
    bumpResetAttempts?(email: string): Promise<void>;
    resetPassword?(email: string, passwordHash: string): Promise<void>;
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
  // Transient password-reset codes, keyed by email.
  resets: Record<string, { codeHash: string; expiresAt: number; attempts: number }> = {};

  // Core admin accounts always exist with the admin role — created if missing,
  // promoted if the person self-signed-up first (keeping their password).
  ensureCoreAdmins() {
    for (const a of coreAdmins) {
      const existing = this.users.find((u) => u.email === a.email);
      if (existing) existing.role = 'admin';
      else this.users.push({ ...a });
    }
  }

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
          resets: this.resets,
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
      if (d.resets && typeof d.resets === 'object') this.resets = d.resets;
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
    globalThis.__vcgStore.ensureCoreAdmins();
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
    update: async (id: string, patch: Partial<Candidate>): Promise<void> => {
      const s = getStore();
      const i = s.candidates.findIndex((c) => c.id === id);
      if (i >= 0) {
        s.candidates[i] = { ...s.candidates[i], ...patch };
        this.persist();
      }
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
        s.applications[i] = { ...s.applications[i], ...patch, updatedAt: patch.updatedAt ?? new Date().toISOString() };
        this.persist();
      }
    },
    remove: async (id: string): Promise<void> => {
      const s = getStore();
      const i = s.applications.findIndex((a) => a.id === id);
      if (i >= 0) { s.applications.splice(i, 1); this.persist(); }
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
    setReset: async (email: string, codeHash: string, expiresAt: number): Promise<boolean> => {
      const s = getStore();
      const u = s.users.find((x) => x.email === email);
      if (!u) return false;
      s.resets[email] = { codeHash, expiresAt, attempts: 0 };
      this.persist();
      return true;
    },
    getReset: async (email: string) => getStore().resets[email] ?? null,
    bumpResetAttempts: async (email: string): Promise<void> => {
      const s = getStore();
      if (s.resets[email]) {
        s.resets[email].attempts += 1;
        this.persist();
      }
    },
    resetPassword: async (email: string, passwordHash: string): Promise<void> => {
      const s = getStore();
      const u = s.users.find((x) => x.email === email);
      if (u) u.password = passwordHash;
      delete s.resets[email];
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
// Precedence: Postgres (DATABASE_URL) → Supabase → GitHub → memory.
export const data: DataBackend = isPostgresConfigured()
  ? postgresBackend
  : isSupabaseConfigured()
    ? supabaseBackend
    : isGithubConfigured()
      ? githubBackend
      : memoryBackend;
