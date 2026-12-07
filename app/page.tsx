"use client";

import Link from "next/link";
import AppShell from "./components/AppShell";
import { useApp } from "./providers";

const MODULES = [
  {
    href: "/vitae",
    label: "Vitae",
    tag: "Agentic AI ATS",
    color: "#2563eb",
    desc: "AI screening, candidate↔job matching, and auto-scheduling for recruiters — every stage powered by agents.",
    points: ["Screening Agent", "Matching Agent", "Scheduling Agent"],
  },
  {
    href: "/emploi",
    label: "Emploi",
    tag: "Agentic AI Job Search",
    color: "#059669",
    desc: "Personalized, agent-ranked job search plus reverse recruiting for clients and employee referrals.",
    points: ["Sourcing Agent", "Personalized feed", "Reverse recruiting"],
  },
  {
    href: "/admin",
    label: "Admin",
    tag: "Approval & Governance",
    color: "#d97706",
    desc: "Every action routed through the Approval Agent — approve, reject, escalate, with a full audit trail.",
    points: ["Approval Agent", "Risk scoring", "Audit log"],
  },
];

const STEPS = [
  {
    n: "01",
    title: "Source & apply",
    body: "Candidates get an agent-ranked feed on Emploi; recruiters post roles and let the Sourcing Agent surface matches.",
  },
  {
    n: "02",
    title: "Screen & match",
    body: "Vitae agents run structured screening, score fit against the role, and shortlist — no manual résumé triage.",
  },
  {
    n: "03",
    title: "Schedule & decide",
    body: "The Scheduling Agent books interviews; every advance or reject is logged and governed through Admin approvals.",
  },
];

const STATS = [
  { v: "3", label: "Agentic products, one core" },
  { v: "100%", label: "Actions audit-logged" },
  { v: "24/7", label: "Agents working your pipeline" },
  { v: "1", label: "Platform for seekers & employers" },
];

export default function Home() {
  const { live, provider, model, agents, user } = useApp();

  return (
    <AppShell>
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-[28px] px-6 py-16 text-center sm:px-10 sm:py-20"
        style={{ background: "linear-gradient(160deg,#f97316 0%,#ea580c 55%,#c2410c 100%)" }}>
        {/* soft decorative glows */}
        <span className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-black/10 blur-3xl" />

        <div className="relative mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-white" />
            Emploi · Vitae — Agentic AI for Hiring
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-6xl">
            Hire the right people
            <br />
            <span className="text-white/95">with AI precision.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white/90">
            One platform, three tools — <strong className="font-semibold text-white">Vitae</strong> (ATS),{" "}
            <strong className="font-semibold text-white">Emploi</strong> (job search) and{" "}
            <strong className="font-semibold text-white">Admin</strong> (approvals) — working together through a
            shared AI Agent Core.
          </p>

          {user ? (
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user.role === "candidate" ? "/emploi" : user.role === "admin" ? "/admin" : "/vitae"}
                className="btn bg-white px-6 text-[#c2410c] hover:brightness-[0.97]"
              >
                Continue as {user.name.split(" ")[0]} →
              </Link>
              <Link href="/vitae" className="btn border border-white/40 bg-white/10 px-6 text-white hover:bg-white/20">
                Vitae — ATS
              </Link>
            </div>
          ) : (
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link href="/signup" className="btn bg-white px-6 text-[#c2410c] shadow-lg hover:brightness-[0.97]">
                Get started — it&apos;s free
              </Link>
              <Link href="/emploi" className="btn border border-white/40 bg-white/10 px-6 text-white hover:bg-white/20">
                Browse jobs
              </Link>
              <Link href="/login" className="btn bg-[#15171c] px-6 text-white hover:bg-black">
                Log in
              </Link>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-white/80">
            <span className="inline-flex items-center gap-1.5"><span>✓</span> For candidates</span>
            <span className="inline-flex items-center gap-1.5"><span>✓</span> For recruiters</span>
            <span className="inline-flex items-center gap-1.5"><span>✓</span> For employers</span>
          </div>
        </div>
      </section>

      {/* ── Stat strip ───────────────────────────────────── */}
      <section className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#e8eaed] bg-[#e8eaed] sm:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="bg-white px-5 py-6 text-center">
            <div className="text-3xl font-extrabold tracking-tight text-[#ea580c]">{s.v}</div>
            <div className="mt-1 text-xs font-medium leading-snug text-[#5a616e]">{s.label}</div>
          </div>
        ))}
      </section>

      {/* ── Module cards ─────────────────────────────────── */}
      <section className="mt-14">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">One platform, three tools</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[#5a616e]">
            Seekers, recruiters and employers — each gets a dedicated surface, all sharing the same agent core.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {MODULES.map((m, i) => (
            <Link
              key={m.href}
              href={m.href}
              className="panel panel-hover fade-up group relative overflow-hidden p-6"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span className="absolute inset-x-0 top-0 h-1" style={{ background: m.color }} />
              <div className="flex items-center justify-between">
                <span className="text-xl font-bold" style={{ color: m.color }}>{m.label}</span>
                <span className="text-[#949aa6] transition-transform group-hover:translate-x-1 group-hover:text-[#ea580c]">→</span>
              </div>
              <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#949aa6]">{m.tag}</div>
              <p className="mt-3 text-sm leading-relaxed text-[#5a616e]">{m.desc}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {m.points.map((p) => (
                  <span key={p} className="chip">{p}</span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────── */}
      <section className="mt-16 rounded-3xl bg-[#f8f9fb] p-8 sm:p-10">
        <div className="mb-8 text-center">
          <span className="chip">How it works</span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">From application to offer — on autopilot</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="relative rounded-2xl border border-[#e8eaed] bg-white p-6">
              <div className="text-sm font-extrabold tracking-wider text-[#ea580c]">{s.n}</div>
              <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5a616e]">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Agent Core registry ──────────────────────────── */}
      <section className="mt-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Agent Core</h2>
            <p className="mt-1 text-sm text-[#5a616e]">The shared engine every product runs on.</p>
          </div>
          <span className={`chip ${live ? "chip-live" : "chip-fallback"}`}>
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-current" />
            {live ? `${provider} · ${model}` : `rule-engine fallback · ${model}`}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(agents.length ? agents : []).map((a) => (
            <div key={a.name} className="panel p-4">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[#fff4ed] text-xs text-[#ea580c]">✦</span>
                <span className="font-semibold capitalize">{a.name}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5a616e]">{a.description}</p>
            </div>
          ))}
          {agents.length === 0 && (
            <div className="panel col-span-full p-4 text-sm text-[#5a616e]">
              Loading agent registry…
            </div>
          )}
        </div>
      </section>

      {/* ── Closing CTA ──────────────────────────────────── */}
      <section
        className="relative mt-16 overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-10"
        style={{ background: "linear-gradient(135deg,#15171c,#2a2d35)" }}
      >
        <span className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#ea580c]/30 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Ready to hire on autopilot?</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-white/75">
            Spin up your workspace in minutes. Candidates search and apply on Emploi; your team screens and schedules in Vitae.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href={user ? "/vitae" : "/signup"} className="btn btn-primary px-6">
              {user ? "Open Vitae" : "Create your workspace"}
            </Link>
            <Link href="/emploi" className="btn border border-white/25 bg-white/10 px-6 text-white hover:bg-white/20">
              Explore Emploi →
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
