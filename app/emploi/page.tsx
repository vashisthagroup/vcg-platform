"use client";

import { useState } from "react";
import Link from "next/link";
import AppShell from "../components/AppShell";

interface Job {
  id: string;
  title: string;
  department: string;
  location: string;
  remote: boolean;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  skills: string[];
  status: string;
}

interface SourceResult {
  jobs: Job[];
  notes: string;
}

export default function Emploi() {
  const [skills, setSkills] = useState("python, llm, mlops");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SourceResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // reverse recruiting forms
  const [client, setClient] = useState({ title: "", department: "", location: "", description: "" });
  const [refer, setRefer] = useState({ employeeName: "", employeeEmail: "", referralName: "", role: "", skills: "" });
  const [notice, setNotice] = useState<string | null>(null);

  async function search() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/source", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills: skills.split(",").map((s) => s.trim()).filter(Boolean) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setResult(json);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function postJob() {
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...client, postedBy: "client@vcg.com", employmentType: "Full-time" }),
    });
    const json = await res.json();
    if (!res.ok) return setNotice("Error: " + (json.error || "failed"));
    setNotice(`Role "${client.title}" posted successfully.`);
    setClient({ title: "", department: "", location: "", description: "" });
  }

  async function referCandidate() {
    const res = await fetch("/api/refer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(refer),
    });
    const json = await res.json();
    if (!res.ok) return setNotice("Error: " + (json.error || "failed"));
    setNotice(`Referral for ${refer.referralName} submitted successfully.`);
    setRefer({ employeeName: "", employeeEmail: "", referralName: "", role: "", skills: "" });
  }

  const field = (label: string, value: string, onChange: (v: string) => void, placeholder?: string) => (
    <div>
      <label className="label">{label}</label>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Emploi — Agentic AI Job Search</h1>
        <p className="text-sm text-[#9a9ab2]">
          The Sourcing Agent ranks roles for your skills. Clients post roles; employees refer candidates — submit and it&apos;s done.
        </p>
      </div>

      {/* Job search */}
      <section className="panel p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label">Your skills (comma-separated)</label>
            <input className="input" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="python, llm, mlops" />
          </div>
          <button className="btn btn-primary" onClick={search} disabled={busy}>
            {busy ? "Ranking…" : "⚡ Rank jobs for me"}
          </button>
        </div>

        {result && (
          <div className="mt-5 fade-up">
            <p className="text-xs text-[#9a9ab2]">🧠 Sourcing Agent: {result.notes}</p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {result.jobs.map((j, i) => (
                <Link key={j.id} href={`/vitae/jobs/${j.id}`} className="panel panel-hover p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#34d399]">#{i + 1}</span>
                    <span className="font-semibold">{j.title}</span>
                  </div>
                  <div className="mt-1 text-xs text-[#9a9ab2]">
                    {j.department} · {j.location} {j.remote ? "· Remote" : ""} · {j.salaryMin ? `${j.salaryMin}–${j.salaryMax} ${j.currency}` : "—"}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {j.skills.slice(0, 5).map((s) => <span key={s} className="chip">{s}</span>)}
                  </div>
                </Link>
              ))}
              {result.jobs.length === 0 && <div className="text-sm text-[#9a9ab2]">No matching roles.</div>}
            </div>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-[#fb7185]">{error}</p>}
      </section>

      {/* Reverse recruiting */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">For clients — post a role</h2>
          <div className="mt-4 space-y-3">
            {field("Job title", client.title, (v) => setClient({ ...client, title: v }), "Data Engineer")}
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Department", client.department, (v) => setClient({ ...client, department: v }), "Data")}
              {field("Location", client.location, (v) => setClient({ ...client, location: v }), "Remote")}
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="input min-h-[80px]" value={client.description} onChange={(e) => setClient({ ...client, description: e.target.value })} placeholder="What are you hiring for?" />
            </div>
            <button className="btn btn-primary w-full" onClick={postJob}>Submit</button>
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">For employees — refer a candidate</h2>
          <div className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Your name", refer.employeeName, (v) => setRefer({ ...refer, employeeName: v }))}
              {field("Your email", refer.employeeEmail, (v) => setRefer({ ...refer, employeeEmail: v }))}
            </div>
            {field("Candidate name", refer.referralName, (v) => setRefer({ ...refer, referralName: v }))}
            {field("Role they'd fit", refer.role, (v) => setRefer({ ...refer, role: v }), "Frontend Engineer")}
            {field("Candidate skills", refer.skills, (v) => setRefer({ ...refer, skills: v }), "typescript, react")}
            <button className="btn btn-primary w-full" onClick={referCandidate}>Submit</button>
          </div>
        </section>
      </div>

      {notice && (
        <div className="panel mt-6 flex items-center gap-3 border-[#30304d] p-4 text-sm text-[#34d399] fade-up">
          <span>✅</span>{notice}
        </div>
      )}
    </AppShell>
  );
}
