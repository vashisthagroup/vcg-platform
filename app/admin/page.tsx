"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "../components/AppShell";
import { useFetch } from "@/lib/use-fetch";
import { useApp } from "../providers";
import { ListSkeleton } from "../components/Skeleton";

interface Approval {
  id: string;
  type: string;
  title: string;
  description: string;
  entityId: string;
  submittedBy: string;
  status: string;
  agentRecommendation?: string;
  agentReasoning?: string;
  riskScore?: number;
  createdAt: string;
}

interface Overview {
  metrics: Record<string, number>;
  audit: { id: string; actor: string; action: string; target: string; timestamp: string }[];
}

const REC_COLOR: Record<string, string> = {
  approve: "#34d399",
  reject: "#fb7185",
  review: "#fbbf24",
};

const TYPE_ICON: Record<string, string> = {
  job_posting: "💼",
  offer: "💸",
  outreach: "✉️",
  candidate: "👤",
  integration: "🔌",
};

export default function Admin() {
  const { user, hydrated, toast } = useApp();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const isAdmin = user?.role === "admin";

  const { data, loading, refresh } = useFetch<{ approvals: Approval[] }>("/api/approvals", {
    skip: !isAdmin,
  });
  const ov = useFetch<Overview>("/api/overview");

  // Lock the panel to signed-in admins. The server independently enforces
  // this on every /api/approvals call — this is just the UX guard.
  useEffect(() => {
    if (hydrated && user && user.role !== "admin") router.replace("/login");
  }, [hydrated, user, router]);

  async function decide(id: string, status: "approved" | "rejected" | "escalated") {
    setBusyId(id);
    setNote(null);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "failed");
      setNote(`✅ ${status.toUpperCase()} — ${json.agentNote}`);
      toast(`Approval ${status}`, status === "approved" ? "success" : status === "rejected" ? "error" : "info");
      refresh();
      ov.refresh();
    } catch (e) {
      setNote("Error: " + String(e));
      toast(String(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  // While the session hydrates, don't flash the panel.
  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-20 text-center text-[#9a9ab2]">Checking access…</div>
      </AppShell>
    );
  }

  // Not signed in → a friendly gate instead of the admin UI.
  if (!user || !isAdmin) {
    return (
      <AppShell>
        <div className="panel mx-auto max-w-md p-8 text-center">
          <div className="text-4xl">🔒</div>
          <h1 className="mt-3 text-xl font-bold">Admin access only</h1>
          <p className="mt-2 text-sm text-[#9a9ab2]">
            This area is private. Sign in with an admin account to manage approvals.
          </p>
          <Link href="/login" className="btn btn-primary mt-6">Log in as Admin</Link>
        </div>
      </AppShell>
    );
  }

  const approvals = data?.approvals || [];
  const pending = approvals.filter((a) => a.status === "pending");
  const decided = approvals.filter((a) => a.status !== "pending");

  return (
    <AppShell>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Admin — Approval &amp; Governance</h1>
          <p className="text-sm text-[#9a9ab2]">
            Every job posting, offer, outreach and referral is triaged by the Approval Agent before an admin decides.
          </p>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Pending approvals", ov.data?.metrics?.pendingApprovals, "#fbbf24"],
          ["Approvals done", (ov.data?.metrics?.pendingApprovals ?? 0) - pending.length + decided.length, "#34d399"],
          ["Agent runs", ov.data?.metrics?.agentRuns, "#38bdf8"],
          ["Active roles", ov.data?.metrics?.activeJobs, "#8b97ff"],
        ].map(([label, value, color]) => (
          <div key={label as string} className="panel p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#63637e]">{label}</div>
            <div className="mt-1 text-2xl font-bold" style={{ color: color as string }}>{value ?? "—"}</div>
          </div>
        ))}
      </div>

      {note && <div className="panel mt-4 border-[#30304d] p-4 text-sm text-[#34d399] fade-up">{note}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Approvals queue */}
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#63637e]">Approval queue</h2>
          {loading ? (
            <ListSkeleton rows={3} />
          ) : (
            <div className="space-y-3">
              {pending.map((a) => (
                <div key={a.id} className="panel p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="text-xl">{TYPE_ICON[a.type] || "📋"}</span>
                      <div>
                        <div className="font-semibold">{a.title}</div>
                        <p className="mt-0.5 text-xs text-[#9a9ab2]">{a.description}</p>
                        <div className="mt-1 text-[11px] text-[#63637e]">
                          {a.type.replace("_", " ")} · by {a.submittedBy} · {new Date(a.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <span className="chip shrink-0" style={{ color: REC_COLOR[a.agentRecommendation || "review"] }}>
                      agent: {a.agentRecommendation || "review"}
                    </span>
                  </div>

                  {/* Agent reasoning */}
                  <div className="mt-3 rounded-lg border border-[#23233a] bg-[#12121e] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-[#63637e]">Approval Agent</span>
                      <span className="text-[10px] text-[#fbbf24]">risk {a.riskScore ?? "—"}/100</span>
                    </div>
                    <p className="mt-1 text-xs text-[#9a9ab2]">{a.agentReasoning || "—"}</p>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button className="btn btn-primary !py-2 text-sm" disabled={busyId === a.id} onClick={() => decide(a.id, "approved")}>
                      Approve
                    </button>
                    <button className="btn btn-danger !py-2 text-sm" disabled={busyId === a.id} onClick={() => decide(a.id, "rejected")}>
                      Reject
                    </button>
                    <button className="btn btn-ghost !py-2 text-sm" disabled={busyId === a.id} onClick={() => decide(a.id, "escalated")}>
                      Escalate
                    </button>
                  </div>
                </div>
              ))}
              {pending.length === 0 && <div className="panel p-6 text-sm text-[#9a9ab2]">Queue is clear 🎉</div>}
            </div>
          )}

          {decided.length > 0 && (
            <>
              <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wider text-[#63637e]">Decided</h2>
              <div className="space-y-2">
                {decided.map((a) => (
                  <div key={a.id} className="panel flex items-center justify-between gap-3 p-3 opacity-70">
                    <div className="flex items-center gap-2 text-sm">
                      <span>{TYPE_ICON[a.type] || "📋"}</span>
                      <span className="line-through decoration-[#63637e]">{a.title}</span>
                    </div>
                    <span className="chip" style={{ color: a.status === "approved" ? "#34d399" : a.status === "rejected" ? "#fb7185" : "#fbbf24" }}>
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Audit log */}
        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#63637e]">Audit trail</h2>
          <div className="panel divide-y divide-[#23233a]">
            {(ov.data?.audit || []).map((e) => (
              <div key={e.id} className="p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#8b97ff]">{e.action}</span>
                  <span className="text-[10px] text-[#63637e]">{new Date(e.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="mt-0.5 text-xs text-[#9a9ab2]">{e.target}</p>
                <p className="text-[10px] text-[#63637e]">by {e.actor}</p>
              </div>
            ))}
            {!ov.data?.audit?.length && <div className="p-4 text-sm text-[#9a9ab2]">No activity yet.</div>}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
