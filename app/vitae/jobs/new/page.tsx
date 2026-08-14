"use client";

import { useState } from "react";
import Link from "next/link";
import AppShell from "../../../components/AppShell";

interface FormState {
  title: string;
  department: string;
  location: string;
  salaryMin: string;
  salaryMax: string;
  skills: string;
  requirements: string;
  description: string;
}

export default function NewJob() {
  const [form, setForm] = useState<FormState>({
    title: "",
    department: "",
    location: "",
    salaryMin: "",
    salaryMax: "",
    skills: "",
    requirements: "",
    description: "",
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ job: { title: string } } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof FormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          department: form.department || "General",
          location: form.location || "Remote",
          salaryMin: form.salaryMin ? Number(form.salaryMin) : undefined,
          salaryMax: form.salaryMax ? Number(form.salaryMax) : undefined,
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
          requirements: form.requirements.split("\n").map((s) => s.trim()).filter(Boolean),
          description: form.description,
          postedBy: "recruiter@vcg.com",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setDone(json);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  const field = (label: string, key: keyof FormState, placeholder?: string, textarea?: boolean) => (
    <div>
      <label className="label">{label}</label>
      {textarea ? (
        <textarea className="input min-h-[90px]" value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} />
      ) : (
        <input className="input" value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} />
      )}
    </div>
  );

  if (done) {
    return (
      <AppShell>
        <div className="panel mx-auto max-w-xl p-8 text-center fade-up">
          <div className="text-4xl">✅</div>
          <h1 className="mt-3 text-xl font-bold">Role posted</h1>
          <p className="mt-2 text-sm text-[#9a9ab2]">
            “{done.job.title}” is now live and open for applications.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/vitae" className="btn btn-primary">Back to Vitae</Link>
            <Link href="/vitae/jobs" className="btn btn-ghost">View all roles</Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mb-6">
        <Link href="/vitae" className="text-sm text-[#9a9ab2] hover:text-white">← Vitae</Link>
        <h1 className="mt-2 text-2xl font-bold">Post a role</h1>
        <p className="text-sm text-[#9a9ab2]">Your role goes live as soon as you submit.</p>
      </div>

      <div className="panel max-w-2xl p-6">
        <div className="space-y-4">
          {field("Job title *", "title", "Senior Frontend Engineer")}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Department", "department", "Engineering")}
            {field("Location", "location", "Bengaluru, India")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Salary min (LPA)", "salaryMin", "30")}
            {field("Salary max (LPA)", "salaryMax", "55")}
          </div>
          {field("Skills (comma-separated)", "skills", "typescript, react, next.js")}
          {field("Requirements (one per line)", "requirements", "5+ years frontend\nTypeScript\nReact/Next.js", true)}
          {field("Description", "description", "What will this person do?", true)}
          <button className="btn btn-primary w-full" onClick={submit} disabled={busy}>
            {busy ? "Submitting…" : "Submit"}
          </button>
          {error && <p className="text-sm text-[#fb7185]">{error}</p>}
        </div>
      </div>
    </AppShell>
  );
}
