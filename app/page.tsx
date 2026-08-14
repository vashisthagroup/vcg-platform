"use client";

import Link from "next/link";
import AppShell from "./components/AppShell";
import { useApp } from "./providers";

const MODULES = [
  {
    href: "/vitae",
    label: "Vitae",
    tag: "Agentic AI ATS",
    color: "#38bdf8",
    desc: "AI screening, candidate↔job matching, and auto-scheduling for recruiters — every stage powered by agents.",
    points: ["Screening Agent", "Matching Agent", "Scheduling Agent"],
  },
  {
    href: "/emploi",
    label: "Emploi",
    tag: "Agentic AI Job Search",
    color: "#34d399",
    desc: "Personalized, agent-ranked job search plus reverse recruiting for clients and employee referrals.",
    points: ["Sourcing Agent", "Personalized feed", "Reverse recruiting"],
  },
  {
    href: "/admin",
    label: "Admin",
    tag: "Approval & Governance",
    color: "#fbbf24",
    desc: "Every action routed through the Approval Agent — approve, reject, escalate, with full audit trail.",
    points: ["Approval Agent", "Risk scoring", "Audit log"],
  },
];

export default function Home() {
  const { live, provider, model, agents, user } = useApp();

  return (
    <AppShell>
      {/* Hero */}
      <section className="glow -mx-4 -mt-8 mb-4 px-4 pb-12 pt-12 text-center sm:-mx-6 sm:px-6">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#23233a] bg-[#12121e] px-4 py-1.5 text-xs font-semibold text-[#9a9ab2]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6c7cff] pulse-dot" />
          Vashistha Consulting Group — Agentic AI for Hiring
        </div>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
          Agents everywhere.
          <br />
          <span className="text-gradient">Hiring on autopilot.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-[#9a9ab2]">
          One friendly platform, three tools — <strong className="text-white">Vitae</strong> (ATS),{" "}
          <strong className="text-white">Emploi</strong> (job search), and{" "}
          <strong className="text-white">Admin</strong> (approvals) — working together through a
          shared AI Agent Core.
        </p>

        {user ? (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href={user.role === "candidate" ? "/emploi" : user.role === "admin" ? "/admin" : "/vitae"} className="btn btn-primary">
              Continue as {user.name.split(" ")[0]} →
            </Link>
            <Link href="/vitae" className="btn btn-ghost">Vitae — ATS</Link>
            <Link href="/emploi" className="btn btn-ghost">Emploi — Job Search</Link>
          </div>
        ) : (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup" className="btn btn-primary">Get started — it&apos;s free</Link>
            <Link href="/login" className="btn btn-ghost">Log in</Link>
            <Link href="/vitae" className="btn btn-ghost">Explore the platform →</Link>
          </div>
        )}
      </section>

      {/* Module cards */}
      <section className="grid gap-5 md:grid-cols-3">
        {MODULES.map((m, i) => (
          <Link
            key={m.href}
            href={m.href}
            className="panel panel-hover fade-up group relative overflow-hidden p-6"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <span
              className="absolute inset-x-0 top-0 h-px opacity-70"
              style={{ background: `linear-gradient(90deg, transparent, ${m.color}, transparent)` }}
            />
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold" style={{ color: m.color }}>{m.label}</span>
              <span className="text-[#63637e] transition-transform group-hover:translate-x-1">→</span>
            </div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#63637e]">{m.tag}</div>
            <p className="mt-3 text-sm text-[#9a9ab2]">{m.desc}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {m.points.map((p) => (
                <span key={p} className="chip">{p}</span>
              ))}
            </div>
          </Link>
        ))}
      </section>

      {/* Agent registry */}
      <section className="mt-12">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Agent Core</h2>
          <span className={`chip ${live ? "chip-live" : "chip-fallback"}`}>
            {live ? `${provider} · ${model}` : `rule-engine fallback · ${model}`}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(agents.length ? agents : []).map((a) => (
            <div key={a.name} className="panel p-4">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[#181828] text-xs">✦</span>
                <span className="font-semibold capitalize">{a.name}</span>
              </div>
              <p className="mt-2 text-xs text-[#9a9ab2]">{a.description}</p>
            </div>
          ))}
          {agents.length === 0 && (
            <div className="panel col-span-full p-4 text-sm text-[#9a9ab2]">
              Loading agent registry…
            </div>
          )}
        </div>
        <p className="mt-4 text-xs text-[#63637e]">
          Agents run through a provider-agnostic core. Set <code className="mono-block inline text-[11px]">OLLAMA_URL</code>{" "}
          (self-hosted), or <code className="mono-block inline text-[11px]">OPENAI_API_KEY</code> /{" "}
          <code className="mono-block inline text-[11px]">ANTHROPIC_API_KEY</code> /{" "}
          <code className="mono-block inline text-[11px]">GEMINI_API_KEY</code> for live inference. Without them, a
          deterministic rule engine keeps the whole platform working.
        </p>
      </section>
    </AppShell>
  );
}
