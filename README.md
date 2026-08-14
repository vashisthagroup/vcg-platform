# VCG Platform — Agentic AI for Hiring

A **unified platform** by Vashistha Consulting Group that brings together three products
behind a single VCG-branded shell, powered by a shared **AI Agent Core**.

| Module | What it is | Agents in play |
|---|---|---|
| **Vitae** | Agentic AI **ATS** (recruiters + candidates) | Screening, Matching, Scheduling, Outreach |
| **Emploi** | Agentic AI **job search** + reverse recruiting | Sourcing, Approval |
| **Admin** | **Approval & governance** for everything | Approval (triages every request) |

Built on **Next.js 16 · TypeScript · Tailwind CSS**, with a **provider-agnostic LLM layer**
(Ollama / OpenAI / Anthropic / Gemini → deterministic rule-engine fallback) and a
**Supabase-ready** data layer (in-memory store by default).

> This is the agentic evolution of the existing `vashisthagroup/Vitae` ATS and the
> `vashisthagroup/VCG2026` "Emploi by VCG" MVP, unified into one platform and connected
> to the VCG brand (vashisthagroup.net).

---

## Auth — login, signup & sessions

- **Login / Sign up** pages (`/login`, `/signup`) with friendly, gradient-themed design.
- Demo accounts (password `demo123`): `recruiter@vcg.com`, `candidate@vcg.com`, `admin@vcg.com`.
- Sessions persist in `localStorage`; the header shows **Log in / Get started** when signed
  out, and your avatar, name, role + **Sign out** when signed in. Your role drives which
  tools you see (candidates → Emploi, admins → Admin, everyone else → Vitae).
- Auth endpoints: `POST /api/auth/login`, `POST /api/auth/signup` (passwords hashed,
  never returned to the client). In production, swap these for **Supabase Auth** (see
  `supabase/README.md`).

## Run it

```bash
npm install
npm run dev
# → http://localhost:3000
```

**Zero config required** — without any API keys the platform uses a deterministic
rule engine for every agent and an in-memory (seeded) data store, so the whole thing
works end to end immediately.

## How the agents work

Every agent extends `BaseAgent` (`lib/agents/core.ts`) and implements a prompt, a parser,
and a rule-based fallback. Agents are registered once and runnable from anywhere via:

```ts
import { runAgent } from "@/lib/agents";
const { result, meta } = await runAgent("matching", { candidateSkills, jobSkills });
```

Or over HTTP (used by the UI):

```
POST /api/agent/run   { "agent": "screening", "input": { ... } }
GET  /api/agents      # list agents + active provider
```

**The application flow** (`POST /api/apply`) chains agents together:

1. **Matching Agent** scores candidate↔job fit (matched/missing skills).
2. **Screening Agent** evaluates responses → score, strengths/weaknesses, HIRE/MAYBE/REJECT.
3. **Scheduling Agent** auto-books an interview when the score clears the role cutoff.
4. **Outreach Agent** drafts a message, queued for **Admin approval**.

**Approvals** are now **opt-in, not everywhere** — everyday actions (posting a job,
referring a candidate, applying) submit instantly with a plain **Submit** button and
no approval gate. The Admin module remains as the governance surface for the things
that genuinely need a human decision (e.g. offer approvals), with the Approval Agent
available to triage and risk-score those when invoked.

## Backend

- **API** — `GET/POST /api/jobs`, `POST /api/apply`, `GET/POST /api/approvals`, `POST /api/agent/run`, `POST /api/source`, `POST /api/refer`, `GET /api/overview`, `GET /api/health`.
- **Input validation** — every route validates and bounds input (`lib/validate.ts`), returning consistent `400` errors instead of crashing.
- **Persistence** — the data layer (`lib/db.ts`) persists to `.data/store.json` so the demo store survives restarts (disable with `PERSIST=false`). Supabase takes over entirely when configured.
- **Agent Core** — provider-agnostic `lib/agents/` with 6 agents; every agent has a deterministic fallback so the platform never breaks.

## UI/UX

- **VCG-branded shell** — dark theme, responsive layout, mobile nav drawer, role switcher (Admin / Recruiter / Candidate / Client / Employee).
- **Skeleton loaders** — layout-shaped placeholders instead of "Loading…" text.
- **Toast notifications** — global success/error/info toasts for actions (approvals, submissions).
- **Live model status** — header chip shows whether a real LLM is connected or the rule engine is running.

## Deploy

The app is deployment-ready for **Vercel**, **Netlify**, or **Docker** (self-host).
Configs are included: `vercel.json`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`.
Full instructions (including the "use Supabase on serverless" requirement) are in
**`DEPLOYMENT.md`**.

## Connect a real LLM

Copy `.env.example` → `.env.local` and set **one** of:

**Free, no billing (recommended first):**
- `GROQ_API_KEY` — https://console.groq.com/keys (free tier, very fast, no card)
- `OPENROUTER_API_KEY` — https://openrouter.ai/keys (free `:free` models, no card)
- `OLLAMA_URL` — self-hosted, free, no key

**Paid cloud:**
- `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY`

The Agent Core auto-detects the first available provider (Ollama → Groq → OpenRouter →
OpenAI → Anthropic → Gemini → rule-engine fallback); on any failure it degrades to the
rule engine, so the platform never breaks. Production hardening is built in:
**request timeouts, bounded retries with backoff, JSON repair** (markdown fences,
trailing commas), and a provider-health probe — tune with `LLM_TIMEOUT_MS` / `LLM_RETRIES`.

## Connect Supabase (production DB + auth)

Set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. The data layer
(`lib/db.ts`) exposes a single **async** `DataBackend` interface with two
implementations — `MemoryBackend` (default) and `SupabaseBackend` — chosen
automatically at startup, so switching requires **zero app-code changes**.

To set up Postgres:

1. Create a Supabase project.
2. Run `supabase/schema.sql` (tables, indexes, `updated_at` triggers, auth→profile
   trigger, RLS policies + grants), then `supabase/seed.sql` (demo jobs/candidates).
3. Set the env vars above.

Full walkthrough: **`supabase/README.md`** — the schema has been validated end-to-end
against PostgreSQL 17 (tables, seed, RLS, triggers, constraints).

## Connect the existing GitHub repos

This platform supersedes and unifies the `vashisthagroup` repos:

- `Vitae` — the ATS this module replaces/extends
- `VCG2026` — the "Emploi by VCG" MVP this replaces/extends
- `Emploi`, `Emploi---Kunj`, `employmentKunj`, `vashistha-group` — **private**; grant
  access (PAT or make public) to merge their work into this platform.

## Project structure

```
app/
  page.tsx              # VCG-branded landing + module hub + agent registry
  components/           # AppShell (nav), Skeleton, etc.
  providers.tsx         # role/agent state + toast system
  vitae/                # ATS module (dashboard, jobs, apply, post-role)
  emploi/               # job search + reverse recruiting
  admin/                # approvals + audit
  api/                  # agent runner, jobs, apply, approvals, source, refer, overview, health
lib/
  agents/               # Agent Core + 6 agents (provider-agnostic, hardened LLM)
  db.ts                 # DataBackend interface + MemoryBackend (JSON-persisted)
  db-supabase.ts        # SupabaseBackend (hosted Postgres)
  supabase.ts           # Supabase client + config detection
  validate.ts           # input validation helpers
  use-fetch.ts          # client data hook
types/                  # shared domain types
supabase/
  schema.sql            # tables, indexes, triggers, RLS policies
  seed.sql              # demo data
  README.md             # Supabase setup walkthrough
```

## The 6 agents

| Agent | Description |
|---|---|
| `screening` | Evaluates screening responses against requirements |
| `matching` | Scores candidate↔job fit + matched/missing skills |
| `sourcing` | Ranks jobs for a candidate, or candidates for a job |
| `scheduling` | Proposes and auto-books interview slots |
| `outreach` | Drafts invites, offers, rejections, client updates |
| `approval` | Triages approval requests with a recommendation + risk score |

---

© Vashistha Consulting Group · vashisthagroup.net
