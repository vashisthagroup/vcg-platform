"use client";

import Link from "next/link";
import AppShell from "../../components/AppShell";
import { useFetch } from "@/lib/use-fetch";
import { Job } from "@/types";

export default function Jobs() {
  const { data, loading } = useFetch<{ jobs: Job[] }>("/api/jobs");
  const jobs = (data?.jobs || []).filter((j) => j.status === "active" || j.status === "pending_approval");

  return (
    <AppShell>
      <div className="mb-6">
        <Link href="/vitae" className="text-sm text-[#9a9ab2] hover:text-white">← Vitae</Link>
        <h1 className="mt-2 text-2xl font-bold">Browse roles</h1>
        <p className="text-sm text-[#9a9ab2]">Apply to any role — the Matching and Screening Agents respond instantly.</p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#9a9ab2]">Loading…</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((j) => (
            <Link key={j.id} href={`/vitae/jobs/${j.id}`} className="panel panel-hover p-5">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{j.title}</span>
                {j.status === "pending_approval" && <span className="chip" style={{ color: "#fbbf24" }}>pending</span>}
              </div>
              <div className="mt-1 text-xs text-[#9a9ab2]">{j.department} · {j.location}</div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(j.skills || []).slice(0, 4).map((s) => <span key={s} className="chip">{s}</span>)}
              </div>
              <div className="mt-4 text-xs font-semibold text-[#6c7cff]">Apply →</div>
            </Link>
          ))}
          {jobs.length === 0 && <div className="panel col-span-full p-6 text-sm text-[#9a9ab2]">No roles available.</div>}
        </div>
      )}
    </AppShell>
  );
}
