// ─────────────────────────────────────────────────────────────
// GitHubBackend — persists the whole store as a single JSON file
// in a private GitHub repo via the Contents API.
//
// Why: Vercel serverless has no persistent disk, so the in-memory store
// resets on redeploy. A private GitHub repo gives real persistence using
// only a GitHub token — no database to provision.
//
// Enable with: GITHUB_TOKEN=<token>  GITHUB_DATA_REPO=owner/repo
// (defaults to vashisthagroup/vcg-platform-data)
// ─────────────────────────────────────────────────────────────

import { DataBackend } from './db';
import { Job, Candidate, Application, Approval, AuditEvent, AgentRun, User } from '@/types';
import { seedJobs, seedCandidates, seedApplications, seedApprovals, seedUsers } from './seed';

const TOKEN = process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_DATA_REPO || 'vashisthagroup/vcg-platform-data';
const FILE = 'store.json';

export const isGithubConfigured = () => Boolean(TOKEN);

interface StoreShape {
  jobs: Job[];
  candidates: Candidate[];
  applications: Application[];
  approvals: Approval[];
  users: User[];
  audit: AuditEvent[];
  agentRuns: AgentRun[];
}

function seedStore(): StoreShape {
  return {
    jobs: [...seedJobs],
    candidates: [...seedCandidates],
    applications: [...seedApplications],
    approvals: [...seedApprovals],
    users: [...seedUsers],
    audit: [],
    agentRuns: [],
  };
}

// Module-level cache (survives within a warm instance).
let cache: StoreShape | null = null;

async function api(method: 'GET' | 'PUT', url: string, body?: unknown): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function loadStore(): Promise<StoreShape> {
  if (cache) return cache;
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
  const res = await api('GET', url);
  if (res.status === 404) {
    // First boot — write the seed to GitHub.
    cache = seedStore();
    try {
      await persist(cache);
    } catch {
      /* non-fatal: we can still serve from memory */
    }
    return cache;
  }
  if (!res.ok) {
    throw new Error(`GitHub load failed: HTTP ${res.status}`);
  }
  const data = await res.json();
  try {
    const raw = Buffer.from(data.content, 'base64').toString('utf8');
    cache = JSON.parse(raw) as StoreShape;
  } catch {
    cache = seedStore();
  }
  return cache;
}

async function persist(store: StoreShape): Promise<void> {
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
  // GitHub requires the current SHA to *update* an existing file but must NOT
  // receive one to *create* it. Concurrent writes can race, so retry with a
  // fresh SHA on conflict (422/409).
  for (let attempt = 0; attempt < 3; attempt++) {
    const getRes = await api('GET', url);
    let sha: string | undefined;
    if (getRes.ok) {
      const d = await getRes.json();
      sha = d.sha;
    }

    const body: Record<string, unknown> = {
      message: `data update ${new Date().toISOString()}`,
      content: Buffer.from(JSON.stringify(store, null, 2)).toString('base64'),
    };
    if (sha) body.sha = sha;

    const putRes = await api('PUT', url, body);
    if (putRes.ok) return;

    // Conflict — retry with fresh SHA. Other errors bubble up.
    if (putRes.status === 422 || putRes.status === 409) {
      await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
      continue;
    }
    const err = await putRes.text();
    throw new Error(`GitHub persist failed: HTTP ${putRes.status} ${err.slice(0, 200)}`);
  }
  throw new Error('GitHub persist failed after retries');
}

// Helper to ensure the cache is loaded and return a working copy reference.
async function ensure(): Promise<StoreShape> {
  if (!cache) await loadStore();
  return cache!;
}

function now(): string {
  return new Date().toISOString();
}

class GitHubBackend implements DataBackend {
  private async commit() {
    if (cache) await persist(cache);
  }

  jobs = {
    list: async (): Promise<Job[]> => (await ensure()).jobs,
    get: async (id: string): Promise<Job | undefined> => (await ensure()).jobs.find((j) => j.id === id),
    add: async (j: Job): Promise<void> => {
      const s = await ensure();
      s.jobs.unshift(j);
      s.audit.unshift({ id: crypto.randomUUID(), actor: 'system', action: 'job_created', target: j.title, timestamp: now() });
      await this.commit();
    },
    update: async (id: string, patch: Partial<Job>): Promise<void> => {
      const s = await ensure();
      const i = s.jobs.findIndex((j) => j.id === id);
      if (i >= 0) {
        s.jobs[i] = { ...s.jobs[i], ...patch, updatedAt: now() };
        await this.commit();
      }
    },
  };

  candidates = {
    list: async (): Promise<Candidate[]> => (await ensure()).candidates,
    get: async (id: string): Promise<Candidate | undefined> => (await ensure()).candidates.find((c) => c.id === id),
    add: async (c: Candidate): Promise<void> => {
      const s = await ensure();
      s.candidates.unshift(c);
      await this.commit();
    },
    update: async (id: string, patch: Partial<Candidate>): Promise<void> => {
      const s = await ensure();
      const i = s.candidates.findIndex((c) => c.id === id);
      if (i >= 0) {
        s.candidates[i] = { ...s.candidates[i], ...patch };
        await this.commit();
      }
    },
  };

  applications = {
    list: async (): Promise<Application[]> => (await ensure()).applications,
    get: async (id: string): Promise<Application | undefined> => (await ensure()).applications.find((a) => a.id === id),
    add: async (a: Application): Promise<void> => {
      const s = await ensure();
      s.applications.unshift(a);
      await this.commit();
    },
    update: async (id: string, patch: Partial<Application>): Promise<void> => {
      const s = await ensure();
      const i = s.applications.findIndex((a) => a.id === id);
      if (i >= 0) {
        s.applications[i] = { ...s.applications[i], ...patch, updatedAt: patch.updatedAt ?? now() };
        await this.commit();
      }
    },
    remove: async (id: string): Promise<void> => {
      const s = await ensure();
      const i = s.applications.findIndex((a) => a.id === id);
      if (i >= 0) { s.applications.splice(i, 1); await this.commit(); }
    },
    byJob: async (jobId: string): Promise<Application[]> => (await ensure()).applications.filter((a) => a.jobId === jobId),
  };

  approvals = {
    list: async (): Promise<Approval[]> => (await ensure()).approvals,
    get: async (id: string): Promise<Approval | undefined> => (await ensure()).approvals.find((a) => a.id === id),
    add: async (a: Approval): Promise<void> => {
      const s = await ensure();
      s.approvals.unshift(a);
      await this.commit();
    },
    decide: async (id: string, status: Approval['status'], actor: string): Promise<void> => {
      const s = await ensure();
      const i = s.approvals.findIndex((a) => a.id === id);
      if (i >= 0) {
        s.approvals[i] = { ...s.approvals[i], status, decidedBy: actor, decidedAt: now() };
        s.audit.unshift({ id: crypto.randomUUID(), actor, action: `approval_${status}`, target: s.approvals[i].title, timestamp: now() });
        await this.commit();
      }
    },
  };

  users = {
    list: async (): Promise<User[]> => (await ensure()).users,
    byEmail: async (email: string): Promise<User | undefined> => (await ensure()).users.find((u) => u.email === email),
    add: async (user: User): Promise<void> => {
      const s = await ensure();
      s.users.push(user);
      await this.commit();
    },
  };

  audit = {
    list: async (): Promise<AuditEvent[]> => (await ensure()).audit,
    log: async (actor: string, action: string, target: string): Promise<void> => {
      const s = await ensure();
      s.audit.unshift({ id: crypto.randomUUID(), actor, action, target, timestamp: now() });
      if (s.audit.length > 200) s.audit.pop();
      await this.commit();
    },
  };

  agentRuns = {
    list: async (): Promise<AgentRun[]> => (await ensure()).agentRuns,
    record: async (run: AgentRun): Promise<void> => {
      const s = await ensure();
      s.agentRuns.unshift(run);
      if (s.agentRuns.length > 200) s.agentRuns.pop();
      await this.commit();
    },
  };
}

export const githubBackend = new GitHubBackend();
