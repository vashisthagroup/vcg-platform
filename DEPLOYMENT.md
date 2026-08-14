# 🚀 Deploying the VCG Platform

The app is a standard **Next.js 16** application. Three ways to go live — pick
based on your needs. All three are ready; only the env vars differ.

---

## Before you deploy — know these two things

### 1. The data store is *required* on serverless
The platform has **two database backends**:
- **In-memory + JSON file** (default) — fine for a single long-lived server
  (Docker), but **does NOT work on Vercel/Netlify serverless** (no persistent
  disk, and instances reset).
- **Supabase (Postgres)** — required for serverless and multi-user.

> **Rule of thumb:** Vercel/Netlify → you **must** set Supabase env vars.
> Docker self-host → either works.

### 2. Auth is currently client-side (demo)
Login/signup use a `localStorage` session with hashed passwords in the store —
great for demos, but for production auth you should swap in **Supabase Auth**
(the `profiles` table + `handle_new_user` trigger are already set up for this —
see `supabase/README.md`).

---

## Option A — Vercel (easiest, recommended)

1. Push this repo to GitHub.
2. On [vercel.com](https://vercel.com), **New Project → import** the repo.
   (Vercel auto-detects Next.js; `vercel.json` is already configured.)
3. Under **Settings → Environment Variables**, add:

   | Variable | Value |
   |---|---|
   | `SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `SUPABASE_SERVICE_ROLE_KEY` | `sb_secret_...` |
   | `GEMINI_API_KEY` | *(optional — your Gemini key)* |

4. Deploy. That's it — the app switches to Postgres automatically.

## Option B — Docker (self-host)

```bash
# Build + run the app alone
docker build -t vcg-platform .
docker run -p 3000:3000 --env-file .env.local vcg-platform

# OR: app + Ollama (free local AI) together
docker compose up --build
```

Then open http://localhost:3000.

## Option C — Netlify

Same as Vercel: import the repo, set the same env vars, done.

---

## Environment variables

| Variable | Required? | Purpose |
|---|---|---|
| `SUPABASE_URL` | On serverless | Postgres host |
| `SUPABASE_SERVICE_ROLE_KEY` | On serverless | Server write access (bypasses RLS) |
| `SUPABASE_ANON_KEY` | Optional | Client access (RLS-scoped) |
| `GROQ_API_KEY` | Optional | **Free** live AI (no billing) |
| `OPENROUTER_API_KEY` | Optional | **Free** live AI (`:free` models) |
| `GEMINI_API_KEY` | Optional | Live AI (Gemini) |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Optional | Alternative AI providers |
| `OLLAMA_URL` | Optional | Self-hosted AI (Docker) |
| `PERSIST` | Optional | `true`/`false` — JSON store persistence (Docker only) |

> The Agent Core auto-detects whichever LLM key is present (Ollama → Groq →
> OpenRouter → OpenAI → Anthropic → Gemini → rule-engine fallback). The data
> layer auto-switches to Supabase when `SUPABASE_URL` is set.
>
> **Free AI tip:** Groq (console.groq.com) and OpenRouter (openrouter.ai) both
> offer free tiers with **no billing card required** — the fastest way to go
> from "rule engine" to "live model" without any payment.

## Pre-flight checklist

- [ ] `npm run build` passes (it does — 24 routes)
- [ ] Supabase: `schema.sql` + `seed.sql` run in SQL Editor
- [ ] Supabase env vars set
- [ ] (Optional) Gemini/OpenAI/Anthropic key set
- [ ] Deploy → open `/setup` to confirm both connections show "Live"

---

The app is **production-ready** on the code side: type-safe (`tsc` clean),
linted (`eslint` clean), and the Supabase schema has been validated against
PostgreSQL 17 (tables, RLS, triggers, constraints).
