"use client";

import { useEffect, useState } from "react";
import FieldArt, { type ArtName } from "./FieldArt";

export interface Field {
  name: string;
  art: ArtName;
  count: number;
  examples: string[];
}

// Position for each step away from the centre card: [x shift in card widths, scale].
const STEPS: Record<number, [number, number]> = { 0: [0, 1], 1: [0.98, 0.7], 2: [1.82, 0.84] };
const CONTROL = "grid h-11 w-11 place-items-center rounded-lg bg-[#eef0f6] text-[#141a35] hover:bg-[#dfe3ee]";

/** Sliding cards of the fields with open roles. Pauses on hover or focus, and never autoplays for reduced motion. */
export default function FieldCarousel({ fields }: { fields: Field[] }) {
  const n = fields.length;
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const go = (by: number) => setActive((a) => (a + by + n) % n);

  useEffect(() => {
    if (!playing || held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((a) => (a + 1) % n), 4500);
    return () => clearInterval(t);
  }, [playing, held, n]);

  return (
    <section aria-roledescription="carousel" aria-labelledby="fields" className="festive-panel rise mt-10" style={{ animationDelay: "360ms" }}>
      <div className="text-center">
        <h2 id="fields" className="text-2xl font-bold tracking-tight text-[#121735] sm:text-3xl">Where we&apos;re hiring now</h2>
      </div>

      <div
        className="relative mt-6 h-[390px] overflow-hidden [--card:270px] sm:h-[400px] sm:[--card:274px]"
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        {fields.map((field, i) => {
          let off = (i - active + n) % n;
          if (off > n / 2) off -= n;
          const dist = Math.abs(off);
          const [shift, scale] = STEPS[dist] ?? [2.6, 0.7];
          const centre = off === 0;
          return (
            <a
              key={field.name}
              href={`/emploi?field=${encodeURIComponent(field.name)}`}
              aria-hidden={!centre}
              tabIndex={centre ? 0 : -1}
              onClick={(e) => {
                if (centre) return;
                e.preventDefault();
                setActive(i);
              }}
              className="absolute left-1/2 top-0 h-full w-[var(--card)] overflow-hidden rounded-2xl transition-[transform,opacity] duration-700 ease-out motion-reduce:transition-none"
              style={{
                transform: `translateX(calc(-50% + var(--card) * ${Math.sign(off) * shift})) scale(${scale})`,
                opacity: dist > 2 ? 0 : 1,
                zIndex: 10 - dist,
                pointerEvents: dist > 2 ? "none" : undefined,
              }}
            >
              <span className={`absolute inset-0 ${centre ? "art-drift" : ""}`}><FieldArt name={field.art} /></span>
              <span className={`absolute inset-x-4 bottom-4 rounded-2xl bg-white/90 p-4 backdrop-blur transition-opacity duration-500 ${centre ? "opacity-100" : "opacity-0"}`}>
                <span className="block text-sm font-semibold text-[#5a6176]">{field.count} open {field.count === 1 ? "role" : "roles"}</span>
                <span className="mt-0.5 block text-xl font-bold leading-tight text-[#121735]">{field.name}</span>
                <span className="mt-1.5 block text-sm leading-snug text-[#5a6176]">{field.examples.join(", ")}</span>
              </span>
            </a>
          );
        })}
      </div>

      <div className="mt-5 flex justify-center gap-2">
        <button type="button" className={CONTROL} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause slides" : "Play slides"}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{playing ? <path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" /> : <path d="M4 2l10 6-10 6z" />}</svg>
        </button>
        <button type="button" className={CONTROL} onClick={() => go(-1)} aria-label="Previous field">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
        </button>
        <button type="button" className={CONTROL} onClick={() => go(1)} aria-label="Next field">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
        </button>
      </div>
    </section>
  );
}
