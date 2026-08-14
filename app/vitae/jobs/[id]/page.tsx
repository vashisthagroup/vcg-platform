"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import AppShell from "../../../components/AppShell";
import { useFetch } from "@/lib/use-fetch";

interface Job {
  id: string;
  title: string;
  company: string;
  department: string;
  location: string;
  remote: boolean;
  employmentType: string;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  description: string;
  requirements: string[];
  skills: string[];
  status: string;
}

interface ApplyResult {
  application: { id: string; status: string; matchScore: number };
  match: { score: number; matchedSkills: string[]; missingSkills: string[]; reasoning: string; model: string };
  screening?: { score: number; strengths: string[]; weaknesses: string[]; recommendation: string; reasoning: string };
  outreachDraft: { subject: string; body: string };
  timeline: string[];
}

export default function JobDetail() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data, loading } = useFetch<{ jobs: Job[] }>(`/api/jobs`);

  const job = data?.jobs?.find((j) => j.id === id);

  const [form, setForm] = useState({ name: "", email: "", skills: "", summary: "" });
  const [responses, setResponses] = useState<string[]>(["", "", ""]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const QUESTIONS = [
    "Walk us through the most relevant project you've shipped.",
    "How do you approach a problem you've never seen before?",
    "Why are you a great fit for this role?",
  ];

  async function submit() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: id,
          name: form.name,
          email: form.email,
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
          summary: form.summary,
          responses,
        }),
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

  if (loading) return <AppShell><div className="py-20 text-center text-[#9a9ab2]">Loading…</div></AppShell>;
  if (!job) return <AppShell><div className="py-20 text-center text-[#9a9ab2]">Job not found.</div></AppShell>;

  const input = (label: string, value: string, onChange: (v: string) => void, placeholder?: string, textarea?: boolean) => (
    <div>
      <label className="label">{label}</label>
      {textarea ? (
        <textarea className="input min-h-[90px]" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      )}
    </div>
  );

  return (
    <AppShell>
      <div className="mb-6">
        <Link href="/vitae" className="text-sm text-[#9a9ab2] hover:text-white">← Vitae</Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{job.title}</h1>
            <p className="mt-1 text-sm text-[#9a9ab2]">
              {job.company} · {job.department} · {job.location} {job.remote ? "· Remote" : ""} · {job.employmentType}
            </p>
          </div>
          {job.salaryMin ? (
            <div className="chip">{job.salaryMin}–{job.salaryMax} {job.currency}</div>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Job description */}
        <div className="space-y-5">
          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">About the role</h2>
            <p className="mt-2 text-sm text-[#9a9ab2] leading-relaxed">{job.description}</p>
          </section>
          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">Requirements</h2>
            <ul className="mt-2 space-y-1.5">
              {job.requirements.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-[#9a9ab2]">
                  <span className="mt-1 text-[#6c7cff]">•</span>{r}
                </li>
              ))}
            </ul>
          </section>
          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">Skills</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {job.skills.map((s) => <span key={s} className="chip">{s}</span>)}
            </div>
          </section>
        </div>

        {/* Apply form */}
        <div className="space-y-5">
          <section className="panel p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">Apply</h2>
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {input("Full name", form.name, (v) => setForm({ ...form, name: v }), "Aarav Mehta")}
                {input("Email", form.email, (v) => setForm({ ...form, email: v }), "you@example.com")}
              </div>
              {input("Skills (comma-separated)", form.skills, (v) => setForm({ ...form, skills: v }), "typescript, react, next.js")}
              {input("Summary", form.summary, (v) => setForm({ ...form, summary: v }), "A sentence about you…", true)}

              <div className="border-t border-[#23233a] pt-4">
                <p className="label">Screening questions (answered by the Screening Agent)</p>
                <div className="space-y-3">
                  {QUESTIONS.map((q, i) => (
                    <div key={i}>
                      <p className="mb-1.5 text-xs text-[#9a9ab2]">{i + 1}. {q}</p>
                      <textarea
                        className="input min-h-[70px]"
                        value={responses[i]}
                        onChange={(e) => setResponses((r) => r.map((x, j) => (j === i ? e.target.value : x)))}
                        placeholder="Your answer…"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button className="btn btn-primary w-full" onClick={submit} disabled={busy}>
                {busy ? "Running agents…" : "Submit"}
              </button>
              {error && <p className="text-sm text-[#fb7185]">{error}</p>}
            </div>
          </section>

          {/* Agent result */}
          {result && (
            <section className="panel fade-up p-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#63637e]">Agent pipeline</h2>

              <ol className="mt-3 space-y-2">
                {result.timeline.map((t, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#9a9ab2]">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#181828] text-[9px] text-[#8b97ff]">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#181828] p-3 text-center">
                  <div className="text-xs text-[#63637e]">Match score</div>
                  <div className="text-2xl font-bold text-[#8b97ff]">{result.match.score}%</div>
                  <div className="text-[10px] text-[#63637e]">{result.match.model}</div>
                </div>
                {result.screening && (
                  <div className="rounded-lg bg-[#181828] p-3 text-center">
                    <div className="text-xs text-[#63637e]">Screening</div>
                    <div className="text-2xl font-bold text-[#38bdf8]">{result.screening.score}%</div>
                    <div className="text-[10px] text-[#63637e]">{result.screening.recommendation}</div>
                  </div>
                )}
              </div>

              {result.match.missingSkills.length > 0 && (
                <p className="mt-3 text-xs text-[#9a9ab2]">
                  <span className="text-[#fb7185]">Missing:</span> {result.match.missingSkills.join(", ")}
                </p>
              )}

              {result.screening && (
                <div className="mt-3 space-y-2 text-xs text-[#9a9ab2]">
                  <p className="mono-block">{result.screening.reasoning}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.screening.strengths.map((s) => <span key={s} className="chip chip-live">{s}</span>)}
                    {result.screening.weaknesses.map((w) => <span key={w} className="chip" style={{ color: "#fb7185" }}>{w}</span>)}
                  </div>
                </div>
              )}

              <div className="mt-4 rounded-lg border border-[#23233a] bg-[#12121e] p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#63637e]">Outreach Agent drafted</p>
                <p className="mt-1 text-xs font-semibold">{result.outreachDraft.subject}</p>
                <p className="mono-block mt-1 text-[11px] text-[#9a9ab2] line-clamp-4">{result.outreachDraft.body}</p>
              </div>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
