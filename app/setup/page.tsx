"use client";

import Link from "next/link";
import AppShell from "../components/AppShell";
import { useFetch } from "@/lib/use-fetch";

interface SetupStatus {
  llm: { configured: boolean; provider: string; model: string; live: boolean };
  database: { configured: boolean; backend: string; description: string };
}

function StatusDot({ on }: { on: boolean }) {
  return (
    <span
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold"
      style={{
        background: on ? "rgba(52,211,153,0.15)" : "rgba(251,191,36,0.15)",
        color: on ? "#34d399" : "#fbbf24",
      }}
    >
      {on ? "✓" : "!"}
    </span>
  );
}

export default function Setup() {
  const { data, loading } = useFetch<SetupStatus>("/api/setup");

  return (
    <AppShell>
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Go live</h1>
        <p className="mt-1 text-sm text-[#5a616e]">
          Two optional connections take the platform from demo to production. Everything works without them.
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#5a616e]">Loading…</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* AI card */}
          <section className="panel p-6">
            <div className="flex items-center gap-3">
              <StatusDot on={!!data?.llm.configured} />
              <div>
                <h2 className="text-lg font-bold">1 · Connect an AI model</h2>
                <p className="text-xs text-[#5a616e]">Powers the screening, matching &amp; sourcing agents with real reasoning.</p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[#e8eaed] bg-[#f3f4f6] p-3 text-sm">
              Status:{" "}
              {data?.llm.configured ? (
                <span className="font-semibold text-[#34d399]">Live — {data.llm.provider} · {data.llm.model}</span>
              ) : (
                <span className="font-semibold text-[#fbbf24]">Rule engine (no AI connected)</span>
              )}
            </div>

            <div className="mt-4 space-y-3 text-sm text-[#5a616e]">
              <p><strong className="text-[#15171c]">Free, no billing — Groq (fastest):</strong></p>
              <ol className="list-decimal space-y-1 pl-5 text-[#5a616e]">
                <li>Open <span className="text-[#0f1430]">console.groq.com/keys</span> (free signup, no card)</li>
                <li>Create a key, copy it</li>
                <li>Paste in <code className="mono-block inline text-[12px]">.env.local</code> as <code className="mono-block inline text-[12px]">GROQ_API_KEY=gsk_…</code></li>
              </ol>

              <p className="pt-1"><strong className="text-[#15171c]">Also free — OpenRouter:</strong></p>
              <ol className="list-decimal space-y-1 pl-5 text-[#5a616e]">
                <li>Open <span className="text-[#0f1430]">openrouter.ai/keys</span> (free signup, no card)</li>
                <li>Set <code className="mono-block inline text-[12px]">OPENROUTER_API_KEY=sk-or-v1-…</code></li>
              </ol>

              <p className="pt-1"><strong className="text-[#15171c]">Free &amp; local — Ollama:</strong></p>
              <ol className="list-decimal space-y-1 pl-5 text-[#5a616e]">
                <li>Run <code className="mono-block inline text-[12px]">ollama run mistral</code>, set <code className="mono-block inline text-[12px]">OLLAMA_URL=http://localhost:11434</code></li>
              </ol>

              <p className="pt-1 text-xs text-[#949aa6]">
                Also supported: <code className="mono-block inline text-[11px]">OPENAI_API_KEY</code>,{" "}
                <code className="mono-block inline text-[11px]">ANTHROPIC_API_KEY</code>,{" "}
                <code className="mono-block inline text-[11px]">GEMINI_API_KEY</code>. Set one and restart — the
                header chip flips to “Live model”.
              </p>
            </div>
          </section>

          {/* Database card */}
          <section className="panel p-6">
            <div className="flex items-center gap-3">
              <StatusDot on={!!data?.database.configured} />
              <div>
                <h2 className="text-lg font-bold">2 · Connect a database</h2>
                <p className="text-xs text-[#5a616e]">Persists jobs, candidates &amp; approvals in hosted Postgres.</p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[#e8eaed] bg-[#f3f4f6] p-3 text-sm">
              Status:{" "}
              {data?.database.configured ? (
                <span className="font-semibold text-[#34d399]">Supabase (Postgres)</span>
              ) : (
                <span className="font-semibold text-[#fbbf24]">Demo store (in-memory)</span>
              )}
            </div>
            <p className="mt-2 text-xs text-[#5a616e]">{data?.database.description}</p>

            <div className="mt-4 space-y-3 text-sm text-[#5a616e]">
              <p><strong className="text-[#15171c]">Supabase (free tier):</strong></p>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Create a project at <span className="text-[#0f1430]">supabase.com</span></li>
                <li>In <strong className="text-[#15171c]">SQL Editor</strong>, run <code className="mono-block inline text-[12px]">supabase/schema.sql</code> then <code className="mono-block inline text-[12px]">supabase/seed.sql</code></li>
                <li>In <strong className="text-[#15171c]">Settings → API</strong>, copy the URL + service_role key</li>
                <li>Add to <code className="mono-block inline text-[12px]">.env.local</code>:</li>
              </ol>
              <pre className="mono-block overflow-x-auto rounded-lg bg-[#ffffff] p-3 text-[11px] leading-relaxed text-[#5a616e]">
{`SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...`}
              </pre>
              <p className="text-xs text-[#949aa6]">The app switches to Postgres automatically — no code changes.</p>
            </div>
          </section>
        </div>
      )}

      <div className="mt-6 flex items-center gap-3 rounded-xl border border-[#e8eaed] bg-[#f8f9fb] p-4 text-sm text-[#5a616e]">
        <span className="text-lg">🔐</span>
        <span>
          Keep keys out of chat — paste them into <code className="mono-block inline text-[12px]">vcg-platform/.env.local</code>{" "}
          (gitignored, never committed). Full guide in <code className="mono-block inline text-[12px]">README.md</code>.
        </span>
      </div>

      <div className="mt-6 flex gap-3">
        <Link href="/vitae" className="btn btn-primary">Back to Vitae</Link>
        <Link href="/emploi" className="btn btn-ghost">Emploi</Link>
        <Link href="/admin" className="btn btn-ghost">Admin</Link>
      </div>
    </AppShell>
  );
}
