"use client";

import { useMemo, useState } from "react";
import { indexText, skillInText } from "@/lib/skill-match";

const SAMPLE =
  "Four years as a backend developer in Python. Built two AI agents for customer support with LangGraph, and moved our LLMs from prototype to production.";

/** Runs the Matching Agent's own skill check in the browser. Nothing typed here is sent anywhere. */
export default function MatchChecker({ roles }: { roles: { title: string; skills: string[] }[] }) {
  const [title, setTitle] = useState(roles[0].title);
  const [text, setText] = useState(SAMPLE);
  const role = roles.find((r) => r.title === title) ?? roles[0];

  const checked = useMemo(() => {
    const idx = indexText(text);
    return role.skills.map((skill) => ({ skill, found: skillInText(skill, idx) }));
  }, [role, text]);
  const found = checked.filter((c) => c.found).length;
  const score = Math.round((found / checked.length) * 100);

  return (
    <div className="grid overflow-hidden rounded-3xl border border-[#dfe2ec] bg-white md:grid-cols-2">
      <div className="p-6 sm:p-8">
        <label htmlFor="mc-role" className="label">Role</label>
        <select id="mc-role" className="input" value={title} onChange={(e) => setTitle(e.target.value)}>
          {roles.map((r) => (
            <option key={r.title}>{r.title}</option>
          ))}
        </select>
        <label htmlFor="mc-text" className="label mt-5">Résumé text (sample shown, paste your own)</label>
        <textarea id="mc-text" className="input resize-y leading-relaxed" rows={7} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} />
        <p className="mt-2 text-sm text-[#5a6176]">This runs in your browser. Your text isn&apos;t uploaded or saved.</p>
      </div>

      <div className="bg-[#141a35] p-6 text-white sm:p-8">
        <div className="flex items-baseline justify-between gap-4" aria-live="polite">
          <span className="text-5xl font-extrabold tracking-tight">{score}<span className="text-2xl font-bold text-white/70">/100</span></span>
          <span className="text-sm text-white/80">{found} of {checked.length} skills found</span>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-[#f5923e] transition-[width] duration-300" style={{ width: `${score}%` }} />
        </div>
        <ul className="mt-6 divide-y divide-white/10">
          {checked.map((c) => (
            <li key={c.skill} className="flex items-center justify-between gap-4 py-2.5 !border-white/15">
              <span className={c.found ? "font-semibold" : "text-white/75"}>{c.skill}</span>
              <span className={`shrink-0 text-sm font-semibold ${c.found ? "text-[#7fdca4]" : "text-[#ffc08a]"}`}>{c.found ? "✓ Found" : "Not found"}</span>
            </li>
          ))}
        </ul>
        <a href={`/emploi?q=${encodeURIComponent(role.title)}`} className="btn btn-accent mt-6">See this role</a>
      </div>
    </div>
  );
}
