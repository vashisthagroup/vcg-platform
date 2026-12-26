"use client";

import Link from "next/link";
import AppShell from "./components/AppShell";
import FestiveBackground from "./components/FestiveBackground";
import { useApp } from "./providers";

const MODULES = [
  {
    href: "/vitae",
    label: "Vitae",
    tag: "Agentic AI ATS",
    color: "#141a35",
    desc: "AI screening, candidate↔job matching, and auto-scheduling for recruiters — every stage powered by agents.",
    points: ["Screening Agent", "Matching Agent", "Scheduling Agent"],
  },
  {
    href: "/emploi",
    label: "Emploi",
    tag: "Agentic AI Job Search",
    color: "#e8812b",
    desc: "Personalized, agent-ranked job search plus reverse recruiting for clients and employee referrals.",
    points: ["Sourcing Agent", "Personalized feed", "Reverse recruiting"],
  },
  {
    href: "/employer",
    label: "Employers",
    tag: "Post a job — free",
    color: "#1c8a4e",
    desc: "Hiring? Post your roles on Emploi for free. Sign up with your work email and reach AI-screened candidates.",
    points: ["Free job posting", "Work-email signup", "AI-screened applicants"],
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
    body: "The Scheduling Agent books interviews; every advance or reject is logged and governed with a full audit trail.",
  },
];

const STATS = [
  { v: "2", label: "Flagship products" },
  { v: "100%", label: "Actions audit-logged" },
  { v: "24/7", label: "Agents working your pipeline" },
  { v: "1", label: "Shared Agent Core" },
];

export default function Home() {
  const { live, provider, model, agents, user } = useApp();

  return (
    <AppShell>
      <FestiveBackground />
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="festive-surface relative overflow-hidden rounded-[28px] border border-[#e9ebf2] bg-white px-6 py-16 text-center sm:px-10 sm:py-24">
        {/* animated background */}
        <div className="hero-anim" aria-hidden="true">
          <div className="hero-grid" />
          <span className="hero-blob blob-navy anim-a" style={{ width: 340, height: 340, left: "-80px", top: "-90px" }} />
          <span className="hero-blob blob-orange anim-b" style={{ width: 300, height: 300, right: "-70px", top: "10px" }} />
          <span className="hero-blob blob-soft anim-c" style={{ width: 260, height: 260, left: "40%", bottom: "-120px" }} />
        </div>

        <div className="relative mx-auto max-w-3xl">
          {/* Filled by public/festive.js during a festival, empty otherwise */}
          <div data-festive-doodle="VCG" />
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e9ebf2] bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#5a6176] backdrop-blur">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[#f5923e]" />
            Emploi · Vitae — Agentic AI for Hiring
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-[#121735] sm:text-6xl">
            Hire the right people
            <br />
            <span className="text-gradient">with AI precision.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[#5a6176]">
            Two products, one Agent Core — <strong className="font-semibold text-[#121735]">Vitae</strong>, the agentic ATS for
            recruiters, and <strong className="font-semibold text-[#121735]">Emploi</strong>, agent-ranked job search for
            seekers — working together end to end.
          </p>

          {user ? (
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user.role === "candidate" ? "/emploi" : user.role === "admin" ? "/admin" : "/vitae"}
                className="btn btn-primary px-6"
              >
                Continue as {user.name.split(" ")[0]} →
              </Link>
              <Link href="/vitae" className="btn btn-ghost px-6">Vitae — ATS</Link>
            </div>
          ) : (
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link href="/signup" className="btn btn-primary px-6">Get started — it&apos;s free</Link>
              <Link href="/emploi" className="btn btn-accent px-6">Browse jobs</Link>
              <Link href="/login" className="btn btn-ghost px-6">Log in</Link>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-[#5a6176]">
            <span className="inline-flex items-center gap-1.5 text-[#e8812b]">✓ <span className="text-[#5a6176]">For candidates</span></span>
            <span className="inline-flex items-center gap-1.5 text-[#e8812b]">✓ <span className="text-[#5a6176]">For recruiters</span></span>
            <span className="inline-flex items-center gap-1.5 text-[#e8812b]">✓ <span className="text-[#5a6176]">For employers</span></span>
          </div>
        </div>
      </section>

      {/* ── Stat strip ───────────────────────────────────── */}
      <section className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#e9ebf2] bg-[#e9ebf2] sm:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="bg-white px-5 py-6 text-center">
            <div className="text-3xl font-extrabold tracking-tight text-[#e8812b]">{s.v}</div>
            <div className="mt-1 text-xs font-medium leading-snug text-[#5a6176]">{s.label}</div>
          </div>
        ))}
      </section>

      {/* ── Module cards ─────────────────────────────────── */}
      <section className="mt-14">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-[#121735] sm:text-3xl">Two products, one Agent Core</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[#5a6176]">
            Recruiters hire in Vitae, seekers apply in Emploi — both powered by the same agents, end to end.
          </p>
        </div>
        <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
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
                <span className="text-[#8b92a7] transition-transform group-hover:translate-x-1 group-hover:text-[#e8812b]">→</span>
              </div>
              <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b92a7]">{m.tag}</div>
              <p className="mt-3 text-sm leading-relaxed text-[#5a6176]">{m.desc}</p>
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
      <section className="mt-16 rounded-3xl bg-[#f6f7fb] p-8 sm:p-10">
        <div className="mb-8 text-center">
          <span className="chip">How it works</span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#121735] sm:text-3xl">From application to offer — on autopilot</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="relative rounded-2xl border border-[#e9ebf2] bg-white p-6">
              <div className="text-sm font-extrabold tracking-wider text-[#e8812b]">{s.n}</div>
              <h3 className="mt-2 text-lg font-bold text-[#121735]">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5a6176]">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Agent Core registry ──────────────────────────── */}
      <section className="mt-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#121735]">Agent Core</h2>
            <p className="mt-1 text-sm text-[#5a6176]">The shared engine every product runs on.</p>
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
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[#fef3e7] text-xs text-[#e8812b]">✦</span>
                <span className="font-semibold capitalize text-[#121735]">{a.name}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5a6176]">{a.description}</p>
            </div>
          ))}
          {agents.length === 0 && (
            <div className="panel col-span-full p-4 text-sm text-[#5a6176]">
              Loading agent registry…
            </div>
          )}
        </div>
      </section>

      {/* ── Closing CTA ──────────────────────────────────── */}
      <section
        className="relative mt-16 overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-10"
        style={{ background: "linear-gradient(135deg,#141a35,#1e2748)" }}
      >
        <span className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#f5923e]/30 blur-3xl" />
        <span className="pointer-events-none absolute -left-16 bottom-[-80px] h-56 w-56 rounded-full bg-[#2f5bea]/25 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Ready to hire on autopilot?</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-white/75">
            Spin up your workspace in minutes. Candidates search and apply on Emploi; your team screens and schedules in Vitae.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href={user ? "/vitae" : "/signup"} className="btn btn-accent px-6">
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
