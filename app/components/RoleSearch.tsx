"use client";

import { useState } from "react";

export interface RoleLite {
  title: string;
  category: string;
  location: string;
  employmentType: string;
  skills: string[];
}

// Same list as BOARD_FILLER in public/emploi/index.html, so counts agree.
const FILLER = new Set(["a", "an", "and", "as", "at", "for", "i", "in", "job", "jobs", "me", "my", "of", "or", "role", "roles", "the", "to", "want", "with", "work"]);

function search(roles: RoleLite[], query: string) {
  const words = query.toLowerCase().split(/[\s,]+/).filter((w) => w && !FILLER.has(w));
  if (!words.length) return null;
  return roles.filter((r) => {
    const hay = [r.title, r.category, r.location, r.employmentType, ...r.skills].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

const EXAMPLES = ["Python remote", "Nurse Bengaluru", "Sales", "Legal"];

/** Job search box. Works without JavaScript too: it is a plain form that opens /emploi?q=… */
export default function RoleSearch({ roles }: { roles: RoleLite[] }) {
  const [query, setQuery] = useState("");
  const hits = search(roles, query);

  return (
    <div className="mx-auto mt-8 max-w-2xl text-left">
      <form action="/emploi" className="flex items-center gap-2 rounded-2xl border !border-[#c3c9d9] bg-white p-2 shadow-[0_18px_44px_-26px_rgba(20,26,53,0.45)] focus-within:!border-[#141a35]">
        <label htmlFor="role-q" className="sr-only">Search open roles</label>
        <input
          id="role-q"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          maxLength={80}
          placeholder="Role, skill or place"
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-base text-[#121735] outline-none placeholder:text-[#6b7288] sm:text-lg"
        />
        <button className="btn btn-accent shrink-0 !px-5 !py-3">Search jobs</button>
      </form>

      <div aria-live="polite">
        {hits ? (
          <div className="mt-3 overflow-hidden rounded-2xl border border-[#e9ebf2] bg-white">
            <p className="px-4 pt-3 text-sm font-semibold text-[#5a6176]">
              {hits.length ? `${hits.length} matching ${hits.length === 1 ? "role" : "roles"}` : "No roles match. Try one skill or one city."}
            </p>
            <ul className="p-2">
              {hits.slice(0, 3).map((r) => (
                <li key={r.title}>
                  <a href={`/emploi?q=${encodeURIComponent(r.title)}`} className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-xl px-2 py-2 hover:bg-[#f6f7fb]">
                    <span className="font-semibold text-[#121735]">{r.title}</span>
                    <span className="text-sm text-[#5a6176]">{r.location}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-[#5a6176]">
            Try
            {EXAMPLES.map((x) => (
              <button key={x} type="button" onClick={() => setQuery(x)} className="rounded-full border border-[#dfe2ec] bg-white px-3 py-1.5 font-medium text-[#121735] hover:!border-[#141a35]">
                {x}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
