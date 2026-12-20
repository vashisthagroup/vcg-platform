# VCG Hiring Platform — Project Handoff & Resume Guide

> Keep this file. To resume in a new chat, start a session on the
> `vashisthagroup/vcg-platform` repo and paste this document (or say
> "read HANDOFF.md"). It captures everything built so far, how the system
> works, credentials, and what's still pending.

_Last updated: 2026-12-07_

---

## 1. What this is

A two-sided hiring platform, live before client onboarding, with three surfaces
that share one account system:

| Surface | Who it's for | What it does |
|---|---|---|
| **Emploi** | Job seekers | Public careers site — browse roles, apply, track application status |
| **Vitae** | Internal team + agency partners | Applicant Tracking System (ATS). Internal staff see everything; agency partners see **only their own candidates** (isolated) |
| **Admin** | Gaurav (admin) | Approvals, onboarding agency/team accounts, governance |

**Goal:** replace spreadsheet-based candidate/agency tracking with a self-serve
ATS where internal team and agencies all work in one place.

---

## 2. Live URLs, hosting & repo

- **Live site:** https://www.vashisthagroup.net
  - Emploi: https://www.vashisthagroup.net/emploi
  - Vitae: https://www.vashisthagroup.net/vitae
  - Admin: https://www.vashisthagroup.net/admin
  - Health/diagnostics: https://www.vashisthagroup.net/api/health
- **Hosting:** Vercel — project **`vcg-platform-x9uv`**, auto-deploys from the
  `main` branch of GitHub.
- **Repo:** `github.com/vashisthagroup/vcg-platform` (branch `main`).
- **Database:** Neon Postgres (storage name **`neon-blue-island`**), connected to
  the Vercel project. **Shared** with another app, so VCG lives in its own
  `vcg` Postgres schema (see §5).

> Env vars only apply to **new** deployments — after changing any Vercel env var
> you must **redeploy**.

---

## 3. Credentials & admin

- **Admin account (approves everything):** `gaurav@vashisthagroup.net`.
  This account is force-created/promoted to `admin` on every DB init, so it
  always exists with admin rights. The code sets no password for it (the repo
  is public); if it is ever re-created, use **Forgot password** to set one.
  The old default password is in this repo's git history, so if the account
  still uses it, change it in Vitae with **🔑 Password** (top bar).
- **Demo accounts:** `admin@vcg.com`, `recruiter@vcg.com`, `candidate@vcg.com`
  exist only in local development (in-memory store). They are never written to
  the live database, and a one-time cleanup removed them from it.
- **Sessions:** signed with `SESSION_SECRET`. If it is not set in Vercel, the
  key is derived from the database URL instead of a public default; setting
  `SESSION_SECRET` is still recommended.
- **One-time data fixes** run at startup and are recorded in the
  `maintenance_runs` table (see `runMaintenance` in `lib/db-postgres.ts`).

**Login model:** email + password. One account works across Emploi, Vitae and
Admin (shared signed httpOnly cookie `vcg_session`, 7-day). Role decides access:
`admin` / `recruiter` / `employee` = internal Vitae; `client` = agency (isolated);
`candidate` = Emploi only.

---

## 4. Tech stack & key files

- **Framework:** Next.js 16 (App Router), React 19, Tailwind v4, TypeScript.
  - ⚠️ `AGENTS.md` note: this Next.js has breaking changes vs. training data —
    read `node_modules/next/dist/docs/` before writing framework code.
- **Emploi & Vitae** are self-contained static HTML in `public/emploi/index.html`
  and `public/vitae/index.html` (served via Next rewrites for clean URLs).
- **Admin** is a React page: `app/admin/page.tsx`.
- **Data layer:** `lib/db.ts` — pluggable backends, precedence:
  **Postgres (DATABASE_URL) → Supabase → GitHub → Memory**. Live uses Postgres.
- **Postgres backend:** `lib/db-postgres.ts`.
- **Auth:** `lib/auth.ts` (hashing, session cookie); routes under `app/api/auth/`.
- **Agents:** `lib/agents/` (matching, screening, scheduling, outreach, approval).
- **Email:** `lib/email.ts` (Resend). **Candidate notifications:** `lib/notify.ts`.
- **Seed data:** `lib/seed.ts`.

### Key API routes (`app/api/`)
`auth/login`, `auth/signup`, `auth/logout`, `auth/forgot`, `auth/reset`,
`session`, `apply`, `approvals`, `admin/users`, `vitae-pipeline`, `health`,
`jobs`, `applications/[id]`, `my-applications`, `overview`, `agent/run`.

---

## 5. Important fix: Postgres schema isolation (why/what)

The connected Neon DB is **shared** with another app that already had a `users`
table with an incompatible shape (integer id, no `name` column). This caused live
500s. Fix (in `lib/db-postgres.ts`):

- All VCG tables are created in a dedicated **`vcg` schema**.
- Table names are **schema-qualified** in SQL via a `qualify()` rewriter (a
  `pool.query` proxy + a `cq()` wrapper for the init connection), because Neon's
  pooler rejects the `search_path` startup option.
- An idempotent `ADD COLUMN IF NOT EXISTS` migration repairs partial tables.
- Nothing in the shared `public` schema is read or altered.

**Verified:** `/api/health` returns `backend: "postgres"`, real counts, no
`dbError`. Data persists across redeploys and flows Emploi → Vitae.

---

## 6. What's been built (done)

- ✅ Emploi: logout, detailed application tracking stages, screening form on apply.
- ✅ Vitae: email + password login (replaced OTP); logout; avatar shows user
  initials; email-templates modal.
- ✅ Vitae role gating: internal (admin/recruiter/employee) vs agency (`client`,
  isolated to own candidates, no agency names shown to others).
- ✅ Vitae internal **self-signup** (company `@vashisthagroup.net` email only).
- ✅ **Admin → Onboard an account**: admin creates agency partner + team accounts
  (replaces the spreadsheet). API `app/api/admin/users` (admin-session gated).
- ✅ Hardened signup API: agencies/admins can't self-register; internal roles need
  company email.
- ✅ `gaurav@vashisthagroup.net` is the permanent admin (idempotent).
- ✅ "Remember me" — session persists across reloads on Emploi & Vitae; browser
  autofill enabled.
- ✅ Removed homepage header chips ("rule-engine") and the logged-out Log in /
  Get started buttons.
- ✅ **Data persistence fixed** (Neon Postgres + `vcg` schema). Emploi applications
  now appear in Vitae; live Emploi jobs are shared with Vitae
  (`/emploi/jobs-data.js`, 241 roles, single source of truth).
- ✅ **Job-scoped applicants** in Vitae: opening a job's Applicants shows that
  job's name in the heading and filters to its candidates, with "View all".
- ✅ **Forgot password / reset code** on Emploi & Vitae: `/api/auth/forgot` emails
  a 15-min, hashed 6-digit code; `/api/auth/reset` verifies (attempt-limited),
  sets the new password, and signs the user in. No account-existence leak.
- ✅ **Automated interview scheduling + candidate emails:** approving an interview
  or offer approval in Admin **auto-emails the candidate** (Resend), with a
  Scheduling-agent-proposed slot in the invite. Every new Emploi application
  auto-creates a pending interview-invite approval. Admin UI shows the result.

---

## 7. PENDING — do next

1. **⚠️ Set up Resend (unlocks all email) — IN PROGRESS.**
   - Email features (forgot-password codes AND candidate interview/offer emails)
     are built but **won't actually send until a Resend key is configured**.
     Until then they report `not_configured` and the UI says "ready — add
     RESEND_API_KEY in Vercel to send."
   - Steps:
     1. In Resend, create an API key (starts `re_`).
     2. Vercel → project `vcg-platform-x9uv` → Settings → Environment Variables:
        add `RESEND_API_KEY = re_…` (all environments).
     3. To email **anyone** (candidates/agencies), verify domain
        `vashisthagroup.net` in Resend (add its DNS records), then add
        `RESEND_FROM = VCG <no-reply@vashisthagroup.net>`. Without domain
        verification, Resend only delivers to your own Resend account email.
     4. **Redeploy.**
     5. Verify: approve a test interview invite in Admin (candidate gets email);
        try Forgot password on Vitae/Emploi (code email arrives).

2. **Change the admin password** if it is still the old default: sign in to
   Vitae and use **🔑 Password** in the top bar.

3. **Clear demo data before real clients:** the `@vcg.com` accounts are gone;
   still remove the seeded sample candidates/approvals (Aarav Mehta, Priya Nair, etc.).

4. **Vitae placeholder buttons:** resume download / mark accepted / download
   letter currently show `alert('Preview')` — wire to real actions.

---

## 8. How the approval → email loop works (reference)

- Applicant applies on Emploi → `/api/apply` creates candidate + application,
  runs Matching/Screening agents, and **queues an outreach approval**.
- Admin opens `/admin`, sees "Approve outreach — interview invite to [Name]".
- On **Approve** → `/api/approvals` calls `notifyOnApproval()` (`lib/notify.ts`):
  Scheduling agent proposes a slot → Outreach agent drafts the email → sent via
  Resend → application set to `interview_scheduled`. Offer approvals email an
  offer and set `offer_extended`.

---

## 9. Local dev notes

- Install & run: `npm install`, then `npx next dev -p 4123`.
- Force the **Memory** backend locally: prefix with `env -u GITHUB_TOKEN`
  (the container sets `GITHUB_TOKEN`, which would select the GitHub backend).
- Test reset/email flows locally without a real email provider:
  set `RESET_DEBUG=1` (non-production only) — `/api/auth/forgot` then returns the
  code in `debugCode` so the flow can be completed. This is double-gated and never
  active in production.
- Playwright (Chromium) is pre-installed; launch with `--no-sandbox`.
- Build check: `npx next build`.

---

## 10. Standing constraints (keep these in mind)

- `gaurav@vashisthagroup.net` is THE admin for every approval (job postings,
  agency onboarding, offers, outreach).
- Agencies (role `client`) must only ever see their own candidates — never
  internal data or other agencies. Agency names aren't shown to everyone.
- Secrets (DATABASE_URL, RESEND_API_KEY, etc.) are added by **you** in the Vercel
  dashboard — never committed to the repo.
- Only you can set Vercel env vars / redeploy; Claude cannot.
