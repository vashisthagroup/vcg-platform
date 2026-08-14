-- ============================================================================
-- VCG Platform — Supabase schema (Postgres)
-- ============================================================================
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- Tables are snake_case; the app maps to/from camelCase automatically.
-- ============================================================================

-- ── Extensions ─────────────────────────────────────────────────────────────
create extension if not exists "pgcrypto";

-- ── Enums (as CHECK constraints for easy evolution) ─────────────────────────

-- ── users / profiles (linked to Supabase Auth) ──────────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text unique not null,
  name        text not null default '',
  role        text not null default 'candidate'
              check (role in ('recruiter','candidate','admin','client','employee')),
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ── jobs ────────────────────────────────────────────────────────────────────
create table if not exists public.jobs (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  company         text not null default 'VCG',
  department      text,
  location        text,
  remote          boolean not null default true,
  employment_type text not null default 'Full-time'
                  check (employment_type in ('Full-time','Contract','Part-time','Internship')),
  salary_min      numeric(10,2),
  salary_max      numeric(10,2),
  currency        text not null default 'LPA',
  description     text,
  requirements    text[] not null default '{}',
  skills          text[] not null default '{}',
  status          text not null default 'pending_approval'
                  check (status in ('draft','pending_approval','active','paused','closed')),
  posted_by       text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── candidates ──────────────────────────────────────────────────────────────
create table if not exists public.candidates (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  email            text,
  phone            text,
  location         text,
  title            text,
  skills           text[] not null default '{}',
  resume_summary   text,
  linkedin_url     text,
  years_experience integer,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ── applications ────────────────────────────────────────────────────────────
create table if not exists public.applications (
  id          uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates (id) on delete cascade,
  job_id      uuid not null references public.jobs (id) on delete cascade,
  status      text not null default 'applied'
              check (status in (
                'applied','screening','screened','interview_scheduled',
                'interview_completed','offer_pending','offer_extended',
                'hired','rejected'
              )),
  match_score integer not null default 0,
  screening   jsonb,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ── approvals ───────────────────────────────────────────────────────────────
create table if not exists public.approvals (
  id                    uuid primary key default gen_random_uuid(),
  type                  text not null
                        check (type in ('job_posting','offer','outreach','candidate','integration')),
  title                 text not null,
  description           text,
  entity_id             text,
  submitted_by          text,
  status                text not null default 'pending'
                        check (status in ('pending','approved','rejected','escalated')),
  agent_recommendation  text check (agent_recommendation in ('approve','reject','review')),
  agent_reasoning       text,
  risk_score            integer,
  decided_by            text,
  decided_at            timestamptz,
  created_at            timestamptz not null default now()
);

-- ── audit trail ─────────────────────────────────────────────────────────────
create table if not exists public.audit (
  id        uuid primary key default gen_random_uuid(),
  actor     text,
  action    text not null,
  target    text,
  timestamp timestamptz not null default now()
);

-- ── agent runs ──────────────────────────────────────────────────────────────
create table if not exists public.agent_runs (
  id         uuid primary key default gen_random_uuid(),
  agent      text not null,
  input      text,
  result     text,
  model      text,
  latency_ms integer,
  timestamp  timestamptz not null default now()
);

-- ── Indexes ─────────────────────────────────────────────────────────────────
create index if not exists idx_jobs_status            on public.jobs (status);
create index if not exists idx_jobs_skills            on public.jobs using gin (skills);
create index if not exists idx_candidates_email       on public.candidates (email);
create index if not exists idx_candidates_skills      on public.candidates using gin (skills);
create index if not exists idx_applications_candidate on public.applications (candidate_id);
create index if not exists idx_applications_job       on public.applications (job_id);
create index if not exists idx_applications_status    on public.applications (status);
create index if not exists idx_approvals_status       on public.approvals (status);
create index if not exists idx_agent_runs_agent       on public.agent_runs (agent);

-- ── updated_at trigger ──────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated    on public.profiles;
drop trigger if exists trg_jobs_updated        on public.jobs;
drop trigger if exists trg_candidates_updated  on public.candidates;
drop trigger if exists trg_applications_updated on public.applications;

create trigger trg_profiles_updated    before update on public.profiles    for each row execute function public.set_updated_at();
create trigger trg_jobs_updated        before update on public.jobs        for each row execute function public.set_updated_at();
create trigger trg_candidates_updated  before update on public.candidates  for each row execute function public.set_updated_at();
create trigger trg_applications_updated before update on public.applications for each row execute function public.set_updated_at();

-- ── Row Level Security ──────────────────────────────────────────────────────
-- The Next.js server talks to Supabase with the SERVICE ROLE key, which
-- bypasses RLS entirely. These policies are for future client-direct access
-- (e.g. candidate browsing public jobs) and safe-by-default lockdown.

alter table public.profiles      enable row level security;
alter table public.jobs          enable row level security;
alter table public.candidates    enable row level security;
alter table public.applications  enable row level security;
alter table public.approvals     enable row level security;
alter table public.audit         enable row level security;
alter table public.agent_runs    enable row level security;

-- Helper: is the current user an admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Everyone can read active jobs (public job board)
drop policy if exists jobs_public_read on public.jobs;
create policy jobs_public_read on public.jobs
  for select using (status in ('active', 'paused'));

-- Only admins can write jobs
drop policy if exists jobs_admin_write on public.jobs;
create policy jobs_admin_write on public.jobs
  for all using (public.is_admin()) with check (public.is_admin());

-- Candidates read their own profile; admins read all
drop policy if exists candidates_read on public.candidates;
create policy candidates_read on public.candidates
  for select using (public.is_admin() or id = auth.uid());

-- Profiles: users read/update their own; admins read all
drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles
  for select using (public.is_admin() or id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Applications: admins see all; a candidate sees their own
drop policy if exists applications_read on public.applications;
create policy applications_read on public.applications
  for select using (
    public.is_admin()
    or candidate_id = auth.uid()
  );

-- Approvals + audit + agent runs: admin only
drop policy if exists approvals_admin on public.approvals;
create policy approvals_admin on public.approvals
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists audit_admin on public.audit;
create policy audit_admin on public.audit
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists agent_runs_admin on public.agent_runs;
create policy agent_runs_admin on public.agent_runs
  for all using (public.is_admin()) with check (public.is_admin());

-- ── Grants ─────────────────────────────────────────────────────────────────
-- RLS filters rows, but roles still need table-level grants to reach them.
-- anon/authenticated get SELECT on the read surfaces; writes are gated by
-- the RLS policies above (admins). service_role bypasses RLS for the server.

grant usage on schema public to anon, authenticated, service_role;

grant select on public.jobs, public.profiles, public.candidates,
  public.applications, public.approvals, public.audit, public.agent_runs
  to anon, authenticated;

grant all on public.jobs, public.candidates, public.applications,
  public.approvals, public.audit, public.agent_runs, public.profiles
  to service_role;

-- ============================================================================
-- Auth → profile sync
-- ============================================================================
-- When a user signs up via Supabase Auth, automatically create a matching
-- `profiles` row so the app has a role/name for them immediately.
-- (Admins set the role afterwards; the default is 'candidate'.)

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'candidate')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper to promote a user to admin by email (run manually as needed):
--   update public.profiles set role = 'admin' where email = 'admin@vcg.com';

-- ============================================================================
-- Done. Next: run supabase/seed.sql to load demo data.
-- ============================================================================
