// ─────────────────────────────────────────────────────────────
// PostgresBackend — generic Postgres via a single DATABASE_URL.
// Works with Neon (free), Supabase (direct connection string), and any
// hosted Postgres. Uses raw SQL (no PostgREST), so it needs only a
// connection string — no Supabase-specific client.
//
// Enable with: DATABASE_URL=postgresql://user:pass@host:5432/db
// Tables are created automatically on first run (see ensureSchema).
// ─────────────────────────────────────────────────────────────

import { Pool } from 'pg';
import { DataBackend } from './db';
import { Job, Candidate, Application, Approval, AuditEvent, AgentRun, User } from '@/types';
import { seedJobs, seedCandidates, seedApplications, seedApprovals, coreAdmins } from './seed';
import { VCG_ROLES } from './vcg-roles';

// Accept the common Postgres connection-string env names so a one-click
// Vercel/Neon integration works without renaming (it sets POSTGRES_URL).
export function postgresUrl(): string | undefined {
  // Standard names first, then Vercel's native integration (any prefix it was
  // given, e.g. POSTGRES_* or STORAGE_*), then a last-resort scan for any
  // *_URL / *_POSTGRES_URL env var holding a postgres connection string.
  const named =
    // PRIMARY_DATABASE_URL wins over everything so we can repoint the app at a
    // new database without fighting a managed/locked DATABASE_URL (e.g. one set
    // by the Vercel–Neon integration). Set it in Vercel to switch databases.
    process.env.PRIMARY_DATABASE_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.STORAGE_URL ||
    process.env.STORAGE_PRISMA_URL ||
    process.env.STORAGE_URL_NON_POOLING;
  if (named) return named;
  for (const [k, v] of Object.entries(process.env)) {
    if (!v) continue;
    if (/_URL$/.test(k) && /^postgres(ql)?:\/\//.test(v)) return v;
  }
  return undefined;
}

export const isPostgresConfigured = () => Boolean(postgresUrl());

let pool: Pool | null = null;

// All VCG tables live in their own schema so they never collide with whatever
// else is in `public` — the connected database may be shared with another app
// that already has an incompatible `users` table (integer id, no name column).
// We can't set search_path via a startup option (Neon's pooler rejects it), and
// a per-connection SET is unreliable through a transaction pooler, so instead we
// schema-qualify every table name in the SQL itself. `qualify()` rewrites the
// bare table names to `<schema>.<table>`; it's applied centrally so call sites
// stay unchanged. pg_catalog built-ins are untouched.
const DB_SCHEMA = (process.env.PG_SCHEMA || 'vcg').replace(/[^a-zA-Z0-9_]/g, '') || 'vcg';
const TABLES = ['jobs', 'candidates', 'applications', 'approvals', 'audit', 'agent_runs', 'users', 'maintenance_runs'];

function qualify(sql: string): string {
  if (DB_SCHEMA === 'public') return sql;
  const names = TABLES.join('|');
  return sql
    // from/into/update/join <table>
    .replace(new RegExp(`\\b(from|into|update|join)\\s+(${names})\\b`, 'gi'), (_m, kw, t) => `${kw} ${DB_SCHEMA}.${t}`)
    // create table [if not exists] <table> / alter table <table>
    .replace(new RegExp(`\\btable\\s+(if\\s+not\\s+exists\\s+)?(${names})\\b`, 'gi'), (_m, ine, t) => `table ${ine || ''}${DB_SCHEMA}.${t}`)
    // create index ... on <table> ( ... )  — `on conflict (` never matches
    // because "conflict" isn't a table name, and join `on t.col` has no paren.
    .replace(new RegExp(`\\bon\\s+(${names})\\s*\\(`, 'gi'), (_m, t) => `on ${DB_SCHEMA}.${t} (`);
}

export function getPool(): Pool {
  if (!pool) {
    const p = new Pool({
      connectionString: postgresUrl(),
      ssl: process.env.DATABASE_SSL !== 'false' ? { rejectUnauthorized: false } : undefined,
      max: 5,
      // Fail fast instead of hanging forever when the database is unreachable
      // (e.g. paused/restarting). Without this, connect() blocks until the
      // serverless function itself times out, which surfaces as an opaque 503.
      connectionTimeoutMillis: 8000,
      // Recycle idle connections so a client that died while the DB was away
      // (paused, restarted) is dropped rather than handed out dead on the next
      // request. This is what makes a warm serverless container recover on its
      // own after the database comes back.
      idleTimeoutMillis: 10000,
      keepAlive: true,
    });
    // CRITICAL: node-postgres emits 'error' on idle clients when the backend or
    // network drops (exactly what happens when Supabase pauses/restarts). With
    // no listener, that error is thrown and can take down the whole process —
    // and every subsequent request with it. Here we swallow it and tear the
    // pool down so the very next call rebuilds a fresh one against the (now
    // healthy) database. This is the self-heal that avoids a manual redeploy.
    p.on('error', (err) => {
      console.error('[db] idle pool client error, resetting pool:', (err as Error)?.message);
      if (pool === p) {
        pool = null;
        schemaReady = null; // re-run schema/seed against the rebuilt pool
      }
      // Best-effort drain of the dead pool; ignore errors.
      p.end().catch(() => {});
    });
    // Transparently schema-qualify every statement run through the pool.
    const orig = p.query.bind(p);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    p.query = ((text: any, ...rest: any[]) => {
      if (typeof text === 'string') return (orig as any)(qualify(text), ...rest);
      if (text && typeof text.text === 'string') return (orig as any)({ ...text, text: qualify(text.text) }, ...rest);
      return (orig as any)(text, ...rest);
    }) as typeof p.query;
    pool = p;
  }
  return pool;
}

// Force the next getPool() to build a brand-new pool. Call this after a
// connection failure so a warm serverless container recovers on the next
// request instead of reusing a dead pool.
export function resetPool(): void {
  if (pool) {
    const p = pool;
    pool = null;
    schemaReady = null;
    p.end().catch(() => {});
  }
}

// ── Schema (idempotent) ───────────────────────────────────────
const SCHEMA = `
create schema if not exists ${DB_SCHEMA};
create table if not exists jobs (
  id text primary key,
  title text not null,
  company text not null default 'VCG',
  department text,
  location text,
  remote boolean not null default true,
  employment_type text not null default 'Full-time',
  salary_min numeric,
  salary_max numeric,
  currency text not null default 'LPA',
  description text,
  requirements text[] not null default '{}',
  skills text[] not null default '{}',
  status text not null default 'active',
  posted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists candidates (
  id text primary key,
  name text not null,
  email text,
  phone text,
  location text,
  title text,
  skills text[] not null default '{}',
  resume_summary text,
  linkedin_url text,
  years_experience integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists applications (
  id text primary key,
  candidate_id text not null,
  job_id text not null,
  status text not null default 'applied',
  match_score integer not null default 0,
  screening jsonb,
  responses jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists approvals (
  id text primary key,
  type text not null,
  title text not null,
  description text,
  entity_id text,
  submitted_by text,
  status text not null default 'pending',
  agent_recommendation text,
  agent_reasoning text,
  risk_score integer,
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists audit (
  id text primary key,
  actor text,
  action text not null,
  target text,
  timestamp timestamptz not null default now()
);
create table if not exists agent_runs (
  id text primary key,
  agent text not null,
  input text,
  result text,
  model text,
  latency_ms integer,
  timestamp timestamptz not null default now()
);
create table if not exists users (
  id text primary key,
  email text unique not null,
  name text not null default '',
  role text not null default 'candidate',
  password text,
  avatar_url text,
  reset_code text,
  reset_expires bigint,
  reset_attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
`;

// Idempotent migration: bring any pre-existing (older or foreign) tables up to
// the current schema by adding missing columns. ADD COLUMN IF NOT EXISTS is
// non-destructive — it never drops or rewrites existing data — which matters
// because the connected database may already hold a differently-shaped `users`
// table (or be shared with another app).
const MIGRATE = `
alter table jobs add column if not exists title text;
alter table jobs add column if not exists company text;
alter table jobs add column if not exists department text;
alter table jobs add column if not exists location text;
alter table jobs add column if not exists remote boolean;
alter table jobs add column if not exists employment_type text;
alter table jobs add column if not exists salary_min numeric;
alter table jobs add column if not exists salary_max numeric;
alter table jobs add column if not exists currency text;
alter table jobs add column if not exists description text;
alter table jobs add column if not exists requirements text[] default '{}';
alter table jobs add column if not exists skills text[] default '{}';
alter table jobs add column if not exists status text;
alter table jobs add column if not exists posted_by text;
alter table jobs add column if not exists created_at timestamptz default now();
alter table jobs add column if not exists updated_at timestamptz default now();
alter table candidates add column if not exists name text;
alter table candidates add column if not exists email text;
alter table candidates add column if not exists phone text;
alter table candidates add column if not exists location text;
alter table candidates add column if not exists title text;
alter table candidates add column if not exists skills text[] default '{}';
alter table candidates add column if not exists resume_summary text;
alter table candidates add column if not exists linkedin_url text;
alter table candidates add column if not exists years_experience integer;
alter table candidates add column if not exists resume_name text;
alter table candidates add column if not exists resume_type text;
alter table candidates add column if not exists resume_data text;
alter table candidates add column if not exists resume_text text;
alter table candidates add column if not exists created_at timestamptz default now();
alter table candidates add column if not exists updated_at timestamptz default now();
alter table applications add column if not exists candidate_id text;
alter table applications add column if not exists job_id text;
alter table applications add column if not exists status text;
alter table applications add column if not exists match_score integer;
alter table applications add column if not exists screening jsonb;
alter table applications add column if not exists responses jsonb;
alter table applications add column if not exists notes text;
alter table applications add column if not exists created_at timestamptz default now();
alter table applications add column if not exists updated_at timestamptz default now();
alter table approvals add column if not exists type text;
alter table approvals add column if not exists title text;
alter table approvals add column if not exists description text;
alter table approvals add column if not exists entity_id text;
alter table approvals add column if not exists submitted_by text;
alter table approvals add column if not exists status text;
alter table approvals add column if not exists agent_recommendation text;
alter table approvals add column if not exists agent_reasoning text;
alter table approvals add column if not exists risk_score integer;
alter table approvals add column if not exists decided_by text;
alter table approvals add column if not exists decided_at timestamptz;
alter table approvals add column if not exists created_at timestamptz default now();
alter table audit add column if not exists actor text;
alter table audit add column if not exists action text;
alter table audit add column if not exists target text;
alter table audit add column if not exists timestamp timestamptz default now();
alter table agent_runs add column if not exists agent text;
alter table agent_runs add column if not exists input text;
alter table agent_runs add column if not exists result text;
alter table agent_runs add column if not exists model text;
alter table agent_runs add column if not exists latency_ms integer;
alter table agent_runs add column if not exists timestamp timestamptz default now();
alter table users add column if not exists email text;
alter table users add column if not exists name text not null default '';
alter table users add column if not exists role text not null default 'candidate';
alter table users add column if not exists password text;
alter table users add column if not exists avatar_url text;
alter table users add column if not exists reset_code text;
alter table users add column if not exists reset_expires bigint;
alter table users add column if not exists reset_attempts integer not null default 0;
alter table users add column if not exists created_at timestamptz default now();
alter table users add column if not exists updated_at timestamptz default now();
create index if not exists idx_candidates_created_at on candidates (created_at desc);
create index if not exists idx_applications_created_at on applications (created_at desc);
create index if not exists idx_applications_job_id on applications (job_id);
create index if not exists idx_applications_candidate_id on applications (candidate_id);
create table if not exists maintenance_runs (
  name text primary key,
  note text,
  ran_at timestamptz not null default now()
);
`;

// Run the schema + seed + core-admin upsert once per process. Memoizing it
// avoids re-running the DDL and the admin upsert on every single query.
let schemaReady: Promise<void> | null = null;
function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = doEnsureSchema().catch((e) => {
      schemaReady = null; // allow a later retry if the first init failed
      // Do NOT rethrow: schema setup is DDL/writes. If the database is slow,
      // read-only (over quota) or a step fails, reads like login must still be
      // attempted against the existing tables rather than crashing every call.
      console.error('[db] ensureSchema failed (continuing):', (e as Error)?.message);
    });
  }
  return schemaReady;
}

async function doEnsureSchema(): Promise<void> {
  const client = await getPool().connect();
  // The pooled client bypasses the pool.query proxy, so qualify here too.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cq = (text: string, params?: any[]) => client.query(qualify(text), params);
  try {
    await cq(SCHEMA);
    // Upgrade any pre-existing tables that predate the current schema
    // (e.g. a `users` table created by another app without a `name` column).
    // Best-effort: a column that already exists or a migration quirk must never
    // crash the whole init (and therefore every login) — the base tables above
    // are what auth needs.
    // Run migrations one statement at a time. Sent as a single multi-statement
    // string they execute in one implicit transaction, so a single failing
    // statement (e.g. an index whose table couldn't be resolved) rolls back the
    // column additions the read paths depend on — which is exactly how
    // candidates.resume_* went missing. Per-statement, each ADD COLUMN applies
    // independently and only the genuinely failing statement is skipped.
    for (const raw of MIGRATE.split(';')) {
      const stmt = raw.trim();
      if (!stmt) continue;
      try {
        await cq(stmt);
      } catch (e) {
        console.error('[db] migrate stmt skipped (continuing):', stmt.slice(0, 48), '—', (e as Error)?.message);
      }
    }

    // Seed demo data on first run (when tables are empty). Best-effort.
    try {
    const { rows } = await cq('select count(*)::int as n from users');
    if (rows[0].n === 0) {
      // Demo sign-ins (seedUsers) are deliberately not inserted: their
      // passwords are in this public repo.
      for (const j of seedJobs) {
        await cq(
          `insert into jobs (id, title, company, department, location, remote, employment_type, salary_min, salary_max, currency, description, requirements, skills, status, posted_by)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict (id) do nothing`,
          [j.id, j.title, j.company, j.department, j.location, j.remote, j.employmentType, j.salaryMin, j.salaryMax, j.currency, j.description, j.requirements, j.skills, j.status, j.postedBy],
        );
      }
      for (const c of seedCandidates) {
        await cq(
          `insert into candidates (id, name, email, location, title, skills, resume_summary, years_experience)
           values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (id) do nothing`,
          [c.id, c.name, c.email, c.location, c.title, c.skills, c.resumeSummary, c.yearsExperience],
        );
      }
      for (const a of seedApplications) {
        await cq(
          `insert into applications (id, candidate_id, job_id, status, match_score, screening)
           values ($1,$2,$3,$4,$5,$6) on conflict (id) do nothing`,
          [a.id, a.candidateId, a.jobId, a.status, a.matchScore, a.screening || null],
        );
      }
      for (const ap of seedApprovals) {
        await cq(
          `insert into approvals (id, type, title, description, entity_id, submitted_by, status, agent_recommendation, agent_reasoning, risk_score)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (id) do nothing`,
          [ap.id, ap.type, ap.title, ap.description, ap.entityId, ap.submittedBy, ap.status, ap.agentRecommendation, ap.agentReasoning, ap.riskScore],
        );
      }
    }
    } catch (e) {
      console.error('[db] seed step failed (continuing):', (e as Error)?.message);
    }

    // Always ensure core admin accounts exist with the admin role — even on an
    // already-seeded database, and even if the person self-signed-up first
    // (then this just promotes them to admin and keeps their password).
    // Best-effort so it can never block login.
    try {
      for (const u of coreAdmins) {
        await cq(
          `insert into users (id, email, name, role, password)
           values ($1,$2,$3,$4,$5)
           on conflict (email) do update set role = 'admin'`,
          [u.id, u.email, u.name, u.role, u.password || null],
        );
      }
    } catch (e) {
      console.error('[db] core-admin upsert failed (continuing):', (e as Error)?.message);
    }

    await runMaintenance(cq);
  } finally {
    client.release();
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = (text: string, params?: any[]) => Promise<{ rows: any[]; rowCount: number | null }>;

// One-time data fixes. Each runs once per database (recorded in
// maintenance_runs) and is safe to run twice, so two cold starts racing
// through one is harmless. A step that fails is retried on a later start and
// never blocks the app.
async function runMaintenance(cq: Query): Promise<void> {
  const once = async (name: string, step: () => Promise<string>) => {
    try {
      const { rows } = await cq('select 1 from maintenance_runs where name = $1', [name]);
      if (rows.length) return;
      const note = await step();
      await cq('insert into maintenance_runs (name, note) values ($1, $2) on conflict (name) do nothing', [name, note]);
      console.info(`[db] maintenance ${name}: ${note}`);
    } catch (e) {
      console.error(`[db] maintenance ${name} failed (will retry):`, (e as Error)?.message);
    }
  };

  // Demo sign-ins seeded on first run. Their passwords are in this public
  // repo, and vcg.com is someone else's domain, so "Forgot password" would
  // mail a reset code outside the company. Remove the accounts.
  await once('2026-12-remove-demo-accounts', async () => {
    const r = await cq(`delete from users where email in ('admin@vcg.com', 'recruiter@vcg.com', 'candidate@vcg.com')`);
    return `${r.rowCount ?? 0} accounts removed`;
  });

  // The Childcare roles were taken off Emploi; close the leftover job.
  await once('2026-12-close-childcare-job', async () => {
    const r = await cq(
      `update jobs set status = 'closed', updated_at = now() where title = 'Operations Executive (Childcare)' and status <> 'closed'`,
    );
    return `${r.rowCount ?? 0} jobs closed`;
  });

  // Client roles are listed under VCG, without the client's name. Rename the
  // jobs imported before that (by id, so the names stay out of this public
  // repo) to their catalog title and description.
  await once('2026-12-hide-client-names', async () => {
    const renamed: [string, string][] = [
      ['job-1ac72fc8', 'MI Technician (Smart Metering)'],
      ['job-70dfef9d', 'Eyewear Consultant (EC)'],
      ['job-4071aee8', 'Store Manager (Eyewear Retail)'],
      ['job-679f388c', 'Optometrist'],
      ['job-da369041', 'Staff Nurse (Bengaluru)'],
      ['job-a7c27a46', 'Doctor (Permanent)'],
      ['job-b2babbfe', 'Sales Executive (Steel / B2B)'],
      ['job-53a4ac47', 'Territory Sales Representative'],
      ['job-d8d4692e', 'Advertising Executive'],
      ['job-0b514b69', 'Executive – Administration'],
      ['job-6e370942', 'Travel Packages Sales'],
      ['job-bbb8d96f', 'Outbound Sales (Banking Process)'],
    ];
    let n = 0;
    for (const [id, title] of renamed) {
      const role = VCG_ROLES.find((r) => r.title === title);
      if (!role) continue;
      const r = await cq(
        `update jobs set title = $2, company = 'VCG', description = $3, updated_at = now() where id = $1`,
        [id, title, role.description],
      );
      n += r.rowCount ?? 0;
    }
    return `${n} jobs renamed`;
  });

  // The AI Engineer role moved from "Remote · Travel required" to Bangalore /
  // Remote. Update both open jobs for it (the Emploi "AI Engineer" job and the
  // imported catalog job) to the catalog location.
  await once('2026-12-ai-engineer-location', async () => {
    const role = VCG_ROLES.find((r) => r.title === 'Production AI Engineer (Agentic AI)');
    if (!role) return 'catalog role missing, nothing changed';
    const r = await cq(
      `update jobs set location = $1, updated_at = now()
        where title in ('AI Engineer', 'Production AI Engineer (Agentic AI)') and status <> 'closed'`,
      [role.location],
    );
    return `${r.rowCount ?? 0} jobs updated`;
  });

  // The AI Engineer role is a contract (long-term or short-term). Set the
  // employment type on both open jobs for it to the catalog's.
  await once('2026-12-ai-engineer-contract', async () => {
    const role = VCG_ROLES.find((r) => r.title === 'Production AI Engineer (Agentic AI)');
    if (!role) return 'catalog role missing, nothing changed';
    const r = await cq(
      `update jobs set employment_type = $1, updated_at = now()
        where title in ('AI Engineer', 'Production AI Engineer (Agentic AI)') and status <> 'closed'`,
      [role.employmentType],
    );
    return `${r.rowCount ?? 0} jobs updated`;
  });

  // "Al Engineer" (lower-case L) was created by a mistyped link. Move its
  // applications to "AI Engineer", skipping anyone who already applied there,
  // and close it.
  await once('2026-12-merge-al-engineer', async () => {
    const t = await cq(`select id from jobs where title = 'AI Engineer' order by created_at limit 1`);
    const target: string | undefined = t.rows[0]?.id;
    let moved = 0;
    if (target) {
      const m = await cq(
        `update applications a set job_id = $1
          where a.job_id in (select id from jobs where title = 'Al Engineer')
            and not exists (select 1 from applications b where b.job_id = $1 and b.candidate_id = a.candidate_id)`,
        [target],
      );
      moved = m.rowCount ?? 0;
    }
    const c = await cq(`update jobs set status = 'closed', updated_at = now() where title = 'Al Engineer' and status <> 'closed'`);
    return `${moved} applications moved, ${c.rowCount ?? 0} jobs closed`;
  });

  // Re-score existing applications with the résumé-aware matcher, giving
  // jobs that have no skills their catalog skills first. Scores only go up,
  // and updated_at is left alone (it shows when an application last moved).
  // Same logic as POST /api/applications/rescore, which can't be called from
  // here because the data layer is still starting up.
  await once('2026-12-rescore-matches', async () => {
    const { MatchingAgent, candidateMatchText } = await import('./agents/matching');
    const { findCatalogRole } = await import('./job-catalog');
    const jobs = new Map<string, { title: string; skills: string[]; requirements: string[] }>();
    let filled = 0;
    for (const j of (await cq('select id, title, skills, requirements from jobs')).rows) {
      let skills: string[] = j.skills || [];
      let requirements: string[] = j.requirements || [];
      const role = skills.some((x) => x.trim()) ? undefined : findCatalogRole(j.title);
      if (role && role.skills.length) {
        skills = role.skills.map((x) => x.toLowerCase().trim()).filter(Boolean);
        if (!requirements.length) requirements = role.requirements;
        await cq(
          `update jobs set skills = $2, requirements = $3, description = coalesce(nullif(description, ''), $4), updated_at = now() where id = $1`,
          [j.id, skills, requirements, role.description],
        );
        filled++;
      }
      jobs.set(j.id, { title: j.title, skills, requirements });
    }

    const matcher = new MatchingAgent();
    const { rows } = await cq(
      `select a.id, a.job_id, a.match_score, a.responses, c.name, c.skills, c.resume_summary, c.resume_text
         from applications a join candidates c on c.id = a.candidate_id`,
    );
    let raised = 0;
    for (const a of rows) {
      const job = jobs.get(a.job_id);
      if (!job) continue;
      const { score } = matcher.fallback({
        candidateName: a.name || '',
        candidateSkills: a.skills || [],
        candidateSummary: a.resume_summary || undefined,
        jobTitle: job.title,
        jobSkills: job.skills,
        jobRequirements: job.requirements,
        candidateText: candidateMatchText({
          resumeText: a.resume_text || '',
          summary: a.resume_summary || '',
          responses: Array.isArray(a.responses) ? a.responses : [],
        }),
      });
      if (score > (a.match_score || 0)) {
        await cq('update applications set match_score = $2 where id = $1', [a.id, score]);
        raised++;
      }
    }
    return `${filled} jobs given skills, ${raised} of ${rows.length} scores raised`;
  });
}

// ── Row mappers ───────────────────────────────────────────────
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
function mapCandidate(r: any): Candidate {
  return {
    id: r.id, name: r.name, email: r.email ?? '', phone: r.phone ?? undefined,
    location: r.location ?? undefined, title: r.title ?? undefined,
    skills: r.skills ?? [], resumeSummary: r.resume_summary ?? undefined,
    linkedinUrl: r.linkedin_url ?? undefined, yearsExperience: r.years_experience ?? undefined,
    resumeName: r.resume_name ?? undefined, resumeType: r.resume_type ?? undefined,
    resumeData: r.resume_data ?? undefined,
    resumeText: r.resume_text ?? undefined,
    createdAt: r.created_at,
  };
}
function mapApplication(r: any): Application {
  return {
    id: r.id, candidateId: r.candidate_id, jobId: r.job_id, status: r.status,
    matchScore: r.match_score ?? 0, screening: r.screening ?? undefined,
    responses: Array.isArray(r.responses) ? r.responses : undefined,
    notes: r.notes ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
function mapApproval(r: any): Approval {
  return {
    id: r.id, type: r.type, title: r.title, description: r.description ?? '',
    entityId: r.entity_id ?? undefined, submittedBy: r.submitted_by ?? '', status: r.status,
    agentRecommendation: r.agent_recommendation ?? undefined,
    agentReasoning: r.agent_reasoning ?? undefined, riskScore: r.risk_score ?? undefined,
    decidedBy: r.decided_by ?? undefined, decidedAt: r.decided_at ?? undefined,
    createdAt: r.created_at,
  };
}
function mapUser(r: any): User {
  return { id: r.id, email: r.email, name: r.name, role: r.role, avatarUrl: r.avatar_url ?? undefined, password: r.password ?? undefined };
}

class PostgresBackend implements DataBackend {
  private async ready() {
    await ensureSchema();
  }

  jobs = {
    list: async (): Promise<Job[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from jobs order by created_at desc');
      return rows.map(mapJob);
    },
    get: async (id: string): Promise<Job | undefined> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from jobs where id = $1', [id]);
      return rows[0] ? mapJob(rows[0]) : undefined;
    },
    add: async (j: Job): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into jobs (id, title, company, department, location, remote, employment_type, salary_min, salary_max, currency, description, requirements, skills, status, posted_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [j.id, j.title, j.company || 'VCG', j.department, j.location, j.remote ?? true, j.employmentType || 'Full-time', j.salaryMin ?? null, j.salaryMax ?? null, j.currency || 'LPA', j.description, j.requirements || [], j.skills || [], j.status || 'active', j.postedBy],
      );
    },
    update: async (id: string, patch: Partial<Job>): Promise<void> => {
      await ensureSchema();
      const cur = await this.jobs.get(id);
      if (!cur) return;
      const m = { ...cur, ...patch };
      await getPool().query(
        `update jobs set title=$2, status=$3, description=$4, requirements=$5, skills=$6, updated_at=now() where id=$1`,
        [id, m.title, m.status, m.description, m.requirements || [], m.skills || []],
      );
    },
  };

  candidates = {
    list: async (): Promise<Candidate[]> => {
      await ensureSchema();
      // Lightweight list: omit the heavy base64 resume_data blob (can be MBs per
      // row) and return only whether a resume exists. This is the hot path for
      // the Vitae pipeline; the full resume is fetched on demand via get().
      const { rows } = await getPool().query(
        `select id, name, email, phone, location, title, skills, resume_summary,
                linkedin_url, years_experience, resume_name, resume_type,
                (resume_data is not null and resume_data <> '') as has_resume,
                left(resume_text, 1600) as resume_text,
                created_at
         from candidates order by created_at desc`
      );
      return rows.map((r: any) => ({ ...mapCandidate(r), resumeData: undefined, hasResume: !!r.has_resume }));
    },
    get: async (id: string): Promise<Candidate | undefined> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from candidates where id = $1', [id]);
      return rows[0] ? mapCandidate(rows[0]) : undefined;
    },
    add: async (c: Candidate): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into candidates (id, name, email, phone, location, title, skills, resume_summary, linkedin_url, years_experience, resume_name, resume_type, resume_data, resume_text)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [c.id, c.name, c.email, c.phone, c.location, c.title, c.skills, c.resumeSummary, c.linkedinUrl, c.yearsExperience, c.resumeName ?? null, c.resumeType ?? null, c.resumeData ?? null, c.resumeText ?? null],
      );
    },
    update: async (id: string, patch: Partial<Candidate>): Promise<void> => {
      await ensureSchema();
      const cur = await this.candidates.get(id);
      if (!cur) return;
      const m = { ...cur, ...patch };
      await getPool().query(
        `update candidates set name=$2, phone=$3, location=$4, title=$5, skills=$6, resume_summary=$7, linkedin_url=$8, years_experience=$9, resume_name=$10, resume_type=$11, resume_data=$12, resume_text=$13 where id=$1`,
        [id, m.name, m.phone ?? null, m.location ?? null, m.title ?? null, m.skills, m.resumeSummary ?? null, m.linkedinUrl ?? null, m.yearsExperience ?? null, m.resumeName ?? null, m.resumeType ?? null, m.resumeData ?? null, m.resumeText ?? null],
      );
    },
  };

  applications = {
    list: async (): Promise<Application[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from applications order by created_at desc');
      return rows.map(mapApplication);
    },
    get: async (id: string): Promise<Application | undefined> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from applications where id = $1', [id]);
      return rows[0] ? mapApplication(rows[0]) : undefined;
    },
    add: async (a: Application): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into applications (id, candidate_id, job_id, status, match_score, screening, responses, notes)
         values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
        [a.id, a.candidateId, a.jobId, a.status, a.matchScore, a.screening || null, a.responses ? JSON.stringify(a.responses) : null, a.notes],
      );
    },
    update: async (id: string, patch: Partial<Application>): Promise<void> => {
      await ensureSchema();
      const cur = await this.applications.get(id);
      if (!cur) return;
      const m = { ...cur, ...patch };
      await getPool().query(
        // updated_at moves to now unless the caller passes its own (a
        // re-score keeps the old one so the "last moved" time stays true).
        `update applications set status=$2, match_score=$3, job_id=$4, screening=$5, responses=$6, notes=$7, updated_at=coalesce($8::timestamptz, now()) where id=$1`,
        [
          id,
          m.status,
          m.matchScore,
          m.jobId,
          m.screening ? JSON.stringify(m.screening) : null,
          m.responses ? JSON.stringify(m.responses) : null,
          m.notes ?? null,
          patch.updatedAt ?? null,
        ],
      );
    },
    remove: async (id: string): Promise<void> => {
      await ensureSchema();
      await getPool().query('delete from applications where id = $1', [id]);
    },
    byJob: async (jobId: string): Promise<Application[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from applications where job_id = $1', [jobId]);
      return rows.map(mapApplication);
    },
  };

  approvals = {
    list: async (): Promise<Approval[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from approvals order by created_at desc');
      return rows.map(mapApproval);
    },
    get: async (id: string): Promise<Approval | undefined> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from approvals where id = $1', [id]);
      return rows[0] ? mapApproval(rows[0]) : undefined;
    },
    add: async (a: Approval): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into approvals (id, type, title, description, entity_id, submitted_by, status, agent_recommendation, agent_reasoning, risk_score)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [a.id, a.type, a.title, a.description, a.entityId, a.submittedBy, a.status, a.agentRecommendation, a.agentReasoning, a.riskScore],
      );
    },
    decide: async (id: string, status: Approval['status'], actor: string): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `update approvals set status=$2, decided_by=$3, decided_at=now() where id=$1`,
        [id, status, actor],
      );
      await this.audit.log(actor, `approval_${status}`, id);
    },
  };

  users = {
    list: async (): Promise<User[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from users');
      return rows.map(mapUser);
    },
    byEmail: async (email: string): Promise<User | undefined> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from users where email = $1', [email]);
      return rows[0] ? mapUser(rows[0]) : undefined;
    },
    add: async (user: User): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into users (id, email, name, role, password) values ($1,$2,$3,$4,$5) on conflict (email) do nothing`,
        [user.id, user.email, user.name, user.role, user.password || null],
      );
    },
    setReset: async (email: string, codeHash: string, expiresAt: number): Promise<boolean> => {
      await ensureSchema();
      const { rowCount } = await getPool().query(
        `update users set reset_code=$2, reset_expires=$3, reset_attempts=0, updated_at=now() where email=$1`,
        [email, codeHash, expiresAt],
      );
      return (rowCount ?? 0) > 0;
    },
    getReset: async (email: string) => {
      await ensureSchema();
      const { rows } = await getPool().query(
        `select reset_code, reset_expires, reset_attempts from users where email=$1`,
        [email],
      );
      const r = rows[0];
      if (!r || !r.reset_code || r.reset_expires == null) return null;
      return { codeHash: r.reset_code as string, expiresAt: Number(r.reset_expires), attempts: Number(r.reset_attempts ?? 0) };
    },
    bumpResetAttempts: async (email: string): Promise<void> => {
      await ensureSchema();
      await getPool().query(`update users set reset_attempts = reset_attempts + 1 where email=$1`, [email]);
    },
    resetPassword: async (email: string, passwordHash: string): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `update users set password=$2, reset_code=null, reset_expires=null, reset_attempts=0, updated_at=now() where email=$1`,
        [email, passwordHash],
      );
    },
  };

  audit = {
    list: async (): Promise<AuditEvent[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from audit order by timestamp desc limit 200');
      return rows.map((r: any) => ({ id: r.id, actor: r.actor, action: r.action, target: r.target, timestamp: r.timestamp }));
    },
    log: async (actor: string, action: string, target: string): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into audit (id, actor, action, target) values ($1,$2,$3,$4)`,
        [crypto.randomUUID(), actor, action, target],
      );
    },
  };

  agentRuns = {
    list: async (): Promise<AgentRun[]> => {
      await ensureSchema();
      const { rows } = await getPool().query('select * from agent_runs order by timestamp desc limit 200');
      return rows.map((r: any) => ({ id: r.id, agent: r.agent, input: r.input, result: r.result, model: r.model, latencyMs: r.latency_ms, timestamp: r.timestamp }));
    },
    record: async (run: AgentRun): Promise<void> => {
      await ensureSchema();
      await getPool().query(
        `insert into agent_runs (id, agent, input, result, model, latency_ms) values ($1,$2,$3,$4,$5,$6)`,
        [run.id, run.agent, run.input, run.result, run.model, run.latencyMs],
      );
    },
  };
}

export const postgresBackend = new PostgresBackend();
