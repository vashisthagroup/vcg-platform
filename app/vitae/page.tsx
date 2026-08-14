"use client";

import Link from "next/link";
import AppShell from "../components/AppShell";
import { useFetch } from "@/lib/use-fetch";
import { useApp } from "../providers";
import { StatRow, ListSkeleton } from "../components/Skeleton";
import { Job, Approval, AgentRun, AuditEvent } from "@/types";

interface Overview {
  metrics: Record<string, number>;
  jobs: Job[];
  approvals: Approval[];
  recentAgentRuns: AgentRun[];
  audit: AuditEvent[];
}

const STATUS_COLOR: Record<string, string> = {
  active: "#34d399",
  pending_approval: "#fbbf24",
  paused: "#9a9ab2",
  closed: "#63637e",
  draft: "#63637e",
};

export default function Vitae() {
  const { role } = useApp();
  const { data, loading } = useFetch<Overview>("/api/overview");

  if (role === "candidate") {
    return (
      <AppShell>
        <div className="panel mx-auto max-w-2xl p-8 text-center">
          <h1 className="text-2xl font-bold">Vitae — Candidate view</h1>
          <p className="mt-2 text-[#9a9ab2]">Browse roles and apply — our agents screen and match you instantly.</p>
          <Link href="/vitae/jobs" className="btn btn-primary mt-6">Browse &amp; apply for roles</Link>
        </div>
      </AppShell>
    );
  }

  const m = data?.metrics;
  const stat = (label: string, value: number | string | undefined, accent?: string) => (
    <div className="panel p-5">
      <div className="text-xs font-semibold uppercase tracking-wider text-[#63637e]">{label}</div>
      <div className="mt-1 text-3xl font-bold" style={{ color: accent || "var(--text)" }}>{value ?? "—"}</div>
    </div>
  );

  return (
    <AppShell>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Vitae — Agentic AI ATS</h1>
          <p className="text-sm text-[#9a9ab2]">Recruiter cockpit. Screening, matching and scheduling agents run on every application.</p>
        </div>
        <Link href="/vitae/jobs/new" className="btn btn-primary">+ Post a role</Link>
      </div>

      {loading ? (
        <div className="space-y-6">
          <StatRow cols={6} />
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2"><ListSkeleton rows={4} /></div>
            <div><ListSkeleton rows={3} /></div>
          </div>
        </div>
      ) : (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {stat("Active roles", m?.activeJobs, "#38bdf8")}
            {stat("Applications", m?.totalApplications)}
            {stat("Interviews", m?.interviewsScheduled, "#34d399")}
            {stat("Avg match", `${m?.avgMatchScore ?? 0}%`, "#8b97ff")}
            {stat("Pending approvals", m?.pendingApprovals, "#fbbf24")}
            {stat("Agent runs", m?.agentRuns, "#fb7185")}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            {/* Jobs */}
            <section className="lg:col-span-2">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#63637e]">Open roles</h2>
              <div className="space-y-3">
                {(data?.jobs || []).map((j) => (
                  <Link key={j.id} href={`/vitae/jobs/${j.id}`} className="panel panel-hover flex items-center justify-between gap-4 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{j.title}</span>
                        <span className="chip" style={{ color: STATUS_COLOR[j.status] || "#9a9ab2" }}>
                          {j.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#9a9ab2]">
                        {j.department} · {j.location} {j.remote ? "· Remote" : ""} · {j.salaryMin ? `${j.salaryMin}–${j.salaryMax} ${j.currency}` : "—"}
                      </div>
                    </div>
                    <span className="text-[#63637e]">→</span>
                  </Link>
                ))}
                {!data?.jobs?.length && <div className="panel p-4 text-sm text-[#9a9ab2]">No roles yet.</div>}
              </div>
            </section>

            {/* Agent runs */}
            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#63637e]">Agent activity</h2>
              <div className="panel divide-y divide-[#23233a]">
                {(data?.recentAgentRuns || []).map((r, i) => (
                  <div key={i} className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold capitalize text-[#8b97ff]">{r.agent}</span>
                      <span className="text-[10px] text-[#63637e]">{r.model}</span>
                    </div>
                    <div className="mono-block mt-1 text-[11px] text-[#9a9ab2] line-clamp-2">{r.result}</div>
                  </div>
                ))}
                {!data?.recentAgentRuns?.length && (
                  <div className="p-4 text-sm text-[#9a9ab2]">No agent runs yet — apply to a role to see agents in action.</div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </AppShell>
  );
}
