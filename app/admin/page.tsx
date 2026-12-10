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

interface TeamUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  recruiter: "Recruiter",
  employee: "Team member",
  client: "Agency partner",
};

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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const isAdmin = user?.role === "admin";

  const { data, loading, refresh } = useFetch<{ approvals: Approval[] }>("/api/approvals", {
    skip: !isAdmin,
  });
  const ov = useFetch<Overview>("/api/overview");

  // Team & Agencies: onboard internal members and agency partners.
  const team = useFetch<{ users: TeamUser[] }>("/api/admin/users", { skip: !isAdmin });
  const [nu, setNu] = useState({ name: "", email: "", password: "", role: "client" });
  const [nuBusy, setNuBusy] = useState(false);
  const [nuMsg, setNuMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setNuBusy(true);
    setNuMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nu),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not create account.");
      setNuMsg({ ok: true, text: `Created ${ROLE_LABEL[json.user.role] || json.user.role} account for ${json.user.name}.` });
      toast("Account created", "success");
      setNu({ name: "", email: "", password: "", role: nu.role });
      team.refresh();
    } catch (err) {
      setNuMsg({ ok: false, text: String(err instanceof Error ? err.message : err) });
      toast("Could not create account", "error");
    } finally {
      setNuBusy(false);
    }
  }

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
      // Surface the automatic candidate email result, when one was sent.
      const n = json.notification as
        | { action: string; status: string; to?: string; slot?: string }
        | null;
      let emailLine = "";
      if (n && n.action !== "none") {
        const what = n.action === "offer" ? "Offer email" : "Interview invite";
        if (n.status === "sent")
          emailLine = ` · 📧 ${what} emailed to ${n.to}${n.slot ? ` (proposed ${n.slot})` : ""}`;
        else if (n.status === "not_configured")
          emailLine = ` · ✉️ ${what} ready for ${n.to} — add RESEND_API_KEY in Vercel to send`;
        else if (n.status === "no_recipient") emailLine = ` · ⚠️ ${what} not sent (candidate has no email)`;
        else if (n.status === "error") emailLine = ` · ⚠️ ${what} could not be sent`;
      }
      setNote(`✅ ${status.toUpperCase()} — ${json.agentNote}${emailLine}`);
      if (n?.status === "sent") toast(`Approved — candidate emailed`, "success");
      else toast(`Approval ${status}`, status === "approved" ? "success" : status === "rejected" ? "error" : "info");
      refresh();
      ov.refresh();
    } catch (e) {
      setNote("Error: " + String(e));
      toast(String(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  // Bulk decide a set of approvals (select-all / multi-select). Runs the same
  // /api/approvals POST per id, sequentially so the server isn't hammered, then
  // refreshes once at the end.
  async function decideMany(ids: string[], status: "approved" | "rejected") {
    if (!ids.length) return;
    setBulkBusy(true);
    setNote(null);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        const res = await fetch("/api/approvals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status }),
        });
        if (res.ok) ok++;
        else fail++;
      } catch {
        fail++;
      }
    }
    setNote(`✅ ${status === "approved" ? "Approved" : "Rejected"} ${ok} item${ok === 1 ? "" : "s"}${fail ? ` · ${fail} failed` : ""}.`);
    toast(`${status === "approved" ? "Approved" : "Rejected"} ${ok} item${ok === 1 ? "" : "s"}`, status === "approved" ? "success" : "error");
    setSelected(new Set());
    setBulkBusy(false);
    refresh();
    ov.refresh();
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // While the session hydrates, don't flash the panel.
  if (!hydrated) {
    return (
      <AppShell>
        <div className="py-20 text-center text-[#5a616e]">Checking access…</div>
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
          <p className="mt-2 text-sm text-[#5a616e]">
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
          <p className="text-sm text-[#5a616e]">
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
          ["Active roles", ov.data?.metrics?.activeJobs, "#0f1430"],
        ].map(([label, value, color]) => (
          <div key={label as string} className="panel p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#949aa6]">{label}</div>
            <div className="mt-1 text-2xl font-bold" style={{ color: color as string }}>{value ?? "—"}</div>
          </div>
        ))}
      </div>

      {note && <div className="panel mt-4 border-[#d6d9de] p-4 text-sm text-[#34d399] fade-up">{note}</div>}

      {/* Team & Agencies — onboard internal members and agency partners */}
      <section className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="panel p-5 lg:col-span-1">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#949aa6]">Onboard an account</h2>
          <p className="mt-1 text-xs text-[#5a616e]">
            Create an <b>agency partner</b> or an <b>internal team member</b>. Agency partners sign in on Vitae and only
            ever see their own candidates. Internal staff can also self-sign-up with a <b>@vashisthagroup.net</b> email.
          </p>
          <form onSubmit={createAccount} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5a616e]">Account type</label>
              <select
                className="input w-full"
                value={nu.role}
                onChange={(e) => setNu({ ...nu, role: e.target.value })}
              >
                <option value="client">Agency partner</option>
                <option value="recruiter">Internal — Recruiter</option>
                <option value="employee">Internal — Team member</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5a616e]">
                {nu.role === "client" ? "Agency / contact name" : "Full name"}
              </label>
              <input
                className="input w-full"
                required
                placeholder={nu.role === "client" ? "TalentBridge Partners" : "Aarav Sharma"}
                value={nu.name}
                onChange={(e) => setNu({ ...nu, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5a616e]">Email (their login)</label>
              <input
                className="input w-full"
                type="email"
                required
                placeholder={nu.role === "client" ? "contact@agency.com" : "name@vashisthagroup.net"}
                value={nu.email}
                onChange={(e) => setNu({ ...nu, email: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5a616e]">Temporary password</label>
              <input
                className="input w-full"
                type="text"
                required
                minLength={6}
                placeholder="Share this with them securely"
                value={nu.password}
                onChange={(e) => setNu({ ...nu, password: e.target.value })}
              />
            </div>
            <button className="btn btn-primary w-full" disabled={nuBusy}>
              {nuBusy ? "Creating…" : "Create account"}
            </button>
            {nuMsg && (
              <div className={`text-xs ${nuMsg.ok ? "text-[#1c8a4e]" : "text-[#c0392b]"}`}>{nuMsg.text}</div>
            )}
          </form>
        </div>

        <div className="panel p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#949aa6]">Team &amp; agencies</h2>
            <span className="chip">{team.data?.users?.length ?? 0} accounts</span>
          </div>
          {team.loading ? (
            <div className="mt-4"><ListSkeleton rows={3} /></div>
          ) : (
            <div className="mt-3 divide-y divide-[#e8eaed]">
              {(team.data?.users || []).map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{u.name}</div>
                    <div className="truncate text-xs text-[#949aa6]">{u.email}</div>
                  </div>
                  <span
                    className="chip shrink-0"
                    style={{ color: u.role === "client" ? "#b4791c" : u.role === "admin" ? "#141a35" : "#2f5bea" }}
                  >
                    {ROLE_LABEL[u.role] || u.role}
                  </span>
                </div>
              ))}
              {!team.data?.users?.length && (
                <div className="py-6 text-sm text-[#5a616e]">No team or agency accounts yet. Create the first one.</div>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Approvals queue */}
        <section className="lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#949aa6]">
              Approval queue {pending.length > 0 && <span className="text-[#5a616e]">({pending.length})</span>}
            </h2>
            {pending.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#5a616e]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#141a35]"
                    checked={selected.size === pending.length && pending.length > 0}
                    ref={(el) => {
                      if (el) el.indeterminate = selected.size > 0 && selected.size < pending.length;
                    }}
                    onChange={(e) =>
                      setSelected(e.target.checked ? new Set(pending.map((p) => p.id)) : new Set())
                    }
                  />
                  Select all
                </label>
                <button
                  className="btn btn-primary !py-1.5 text-xs"
                  disabled={bulkBusy || selected.size === 0}
                  onClick={() => decideMany([...selected], "approved")}
                >
                  {bulkBusy ? "Working…" : `Approve selected${selected.size ? ` (${selected.size})` : ""}`}
                </button>
                <button
                  className="btn btn-danger !py-1.5 text-xs"
                  disabled={bulkBusy || selected.size === 0}
                  onClick={() => decideMany([...selected], "rejected")}
                >
                  Reject selected
                </button>
              </div>
            )}
          </div>
          {loading ? (
            <ListSkeleton rows={3} />
          ) : (
            <div className="space-y-3">
              {pending.map((a) => (
                <div key={a.id} className={`panel p-4 ${selected.has(a.id) ? "ring-2 ring-[#141a35]" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#141a35]"
                        checked={selected.has(a.id)}
                        onChange={() => toggleOne(a.id)}
                        aria-label={`Select ${a.title}`}
                      />
                      <span className="text-xl">{TYPE_ICON[a.type] || "📋"}</span>
                      <div>
                        <div className="font-semibold">{a.title}</div>
                        <p className="mt-0.5 text-xs text-[#5a616e]">{a.description}</p>
                        <div className="mt-1 text-[11px] text-[#949aa6]">
                          {a.type.replace("_", " ")} · by {a.submittedBy} · {new Date(a.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <span className="chip shrink-0" style={{ color: REC_COLOR[a.agentRecommendation || "review"] }}>
                      agent: {a.agentRecommendation || "review"}
                    </span>
                  </div>

                  {/* Agent reasoning */}
                  <div className="mt-3 rounded-lg border border-[#e8eaed] bg-[#f3f4f6] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-[#949aa6]">Approval Agent</span>
                      <span className="text-[10px] text-[#fbbf24]">risk {a.riskScore ?? "—"}/100</span>
                    </div>
                    <p className="mt-1 text-xs text-[#5a616e]">{a.agentReasoning || "—"}</p>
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
              {pending.length === 0 && <div className="panel p-6 text-sm text-[#5a616e]">Queue is clear 🎉</div>}
            </div>
          )}

          {decided.length > 0 && (
            <>
              <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wider text-[#949aa6]">Decided</h2>
              <div className="space-y-2">
                {decided.map((a) => (
                  <div key={a.id} className="panel flex items-center justify-between gap-3 p-3 opacity-70">
                    <div className="flex items-center gap-2 text-sm">
                      <span>{TYPE_ICON[a.type] || "📋"}</span>
                      <span className="line-through decoration-[#949aa6]">{a.title}</span>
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
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#949aa6]">Audit trail</h2>
          <div className="panel divide-y divide-[#e8eaed]">
            {(ov.data?.audit || []).map((e) => (
              <div key={e.id} className="p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0f1430]">{e.action}</span>
                  <span className="text-[10px] text-[#949aa6]">{new Date(e.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="mt-0.5 text-xs text-[#5a616e]">{e.target}</p>
                <p className="text-[10px] text-[#949aa6]">by {e.actor}</p>
              </div>
            ))}
            {!ov.data?.audit?.length && <div className="p-4 text-sm text-[#5a616e]">No activity yet.</div>}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
