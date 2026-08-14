# Supabase — setup & migrations

The platform ships with an in-memory store (JSON-persisted) that works with zero
config. To go to **hosted Postgres + Auth**, point it at Supabase.

## 1. Create the project

1. Create a project at https://supabase.com (free tier is fine).
2. Note `Project URL`, `anon key`, and `service_role key` (Settings → API).

## 2. Apply the schema

Open the **SQL Editor** and run, in order:

1. `supabase/schema.sql` — tables, indexes, `updated_at` triggers, RLS policies.
2. `supabase/seed.sql`  — demo data (optional; matches the in-memory seed).

> Or use the CLI:
> `supabase db push` after `supabase link --project-ref <ref>`.

## 3. Configure the app

Copy `.env.example` → `.env.local` and set:

```
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<secret key>
```

> **New Supabase key naming** — the dashboard now shows:
> - **Publishable key** (`sb_publishable_...`) = the old "anon" key. Subject to RLS,
>   so it can read but not write. Put this in `SUPABASE_ANON_KEY`.
> - **Secret key** (`sb_secret_...`) = the old "service_role" key. Bypasses RLS —
>   the server needs this to write (post jobs, apply, approve). Put it in
>   `SUPABASE_SERVICE_ROLE_KEY`.

The server talks to Supabase with the **secret key** (bypasses RLS). The data
layer (`lib/db.ts` → `lib/db-supabase.ts`) is chosen automatically when
`SUPABASE_URL` is set — no app-code changes required.

## Tables

| Table | Purpose |
|---|---|
| `profiles` | users (linked to `auth.users`), role-based |
| `jobs` | job postings + requirements/skills arrays |
| `candidates` | candidate profiles |
| `applications` | candidate↔job, match score, screening JSON |
| `approvals` | approval queue (agent recommendation + risk score) |
| `audit` | governance audit trail |
| `agent_runs` | agent execution log |

## What's included (and validated against Postgres 17)

- **7 tables** with CHECK constraints (enums), GIN indexes on skills, and
  `updated_at` triggers.
- **Auth → profile sync**: a `handle_new_user` trigger auto-creates a `profiles`
  row (name + role from signup metadata) the moment someone signs up via
  Supabase Auth. Promote an admin with:
  `update public.profiles set role = 'admin' where email = 'admin@vcg.com';`
- **Row-Level Security** — role-aware and safe by default:
  - Anyone (anon) can read *active* jobs; pending/draft are hidden.
  - Users read/update only their own profile; admins read all.
  - Candidates read only their own applications.
  - Approvals / audit / agent runs are admin-only.
  - Table-level grants included for `anon` / `authenticated` / `service_role`.

## Auth (next step)

`profiles` is FK'd to `auth.users`, and the trigger + RLS policies handle the
rest. To finish auth:

1. Enable the Email provider in Supabase Auth.
2. Users who sign up get a profile automatically (trigger above).
3. For the app: swap the demo login (`/api/auth/login`) for Supabase Auth
   sessions — call Supabase directly from the browser and RLS governs access.

> Note: demo *users* are not in `seed.sql` (profiles must reference real
> `auth.users` rows). Create them via Supabase Auth signup/invite instead.

## Migrations

For versioned migrations, `supabase migration new <name>` and commit the
generated `.sql` files. `schema.sql` above is the current baseline.
