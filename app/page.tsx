import Link from "next/link";
import AppShell from "./components/AppShell";
import FestiveBackground from "./components/FestiveBackground";
import MatchChecker from "./components/MatchChecker";
import RoleSearch from "./components/RoleSearch";
import { VCG_ROLES } from "@/lib/vcg-roles";

// "General application" is a catch-all form, not an opening.
const ROLES = VCG_ROLES.filter((r) => r.title !== "General application").map(({ title, category, location, employmentType, skills }) => ({
  title, category, location, employmentType, skills,
}));
const FIELDS = new Set(ROLES.map((r) => r.category)).size;

// Roles offered in the match checker: the first in each field with enough skills to be interesting.
const CHECKER_ROLES = ROLES.filter((r) => r.skills.length >= 4)
  .filter((r, i, all) => all.findIndex((x) => x.category === r.category) === i)
  .map(({ title, skills }) => ({ title, skills }));

const PATHS = [
  {
    who: "Looking for work",
    title: "Find a role on Emploi",
    body: "Search by role, skill or city, apply with your résumé, and follow each stage of your application from one place.",
    cta: "Browse open roles",
    href: "/emploi",
    color: "#e8812b",
  },
  {
    who: "Hiring for your company",
    title: "Post a job for free",
    body: "Sign up with your work email and describe the role. Our team reviews every post before it goes live on Emploi.",
    cta: "Post a job",
    href: "/employer",
    color: "#1c8a4e",
  },
  {
    who: "Recruiting at volume",
    title: "Run your pipeline in Vitae",
    body: "See applicants with their fit scores, screening answers and stage. Partner agencies see only their own candidates.",
    cta: "Open Vitae",
    href: "/vitae",
    color: "#141a35",
  },
];

const SOFTWARE = [
  "Compares each résumé with the skills the role asks for",
  "Scores screening answers and gives its reasons",
  "Moves strong matches to the interview stage",
  "Drafts follow-up messages",
];
const PEOPLE = [
  "Read the reasons behind a score, and overrule it",
  "Hold the interviews",
  "Decide on every offer and every rejection",
  "Approve each employer job post before it goes live",
];

const FAQ = [
  {
    q: "Can software reject my application?",
    a: "No. Only a member of the hiring team can reject an application, and that change is logged with their account. A strong match can be moved to the interview stage automatically.",
  },
  {
    q: "How is the fit score worked out?",
    a: "It compares the skills a role lists with your résumé, your note and your screening answers, then shows which skills were found and which were not. If a skill you have is marked as missing, name it in your résumé using the same words as the job post.",
  },
  {
    q: "What does it cost?",
    a: "Creating an account and posting a job on Emploi are both free.",
  },
  {
    q: "Can I follow my application after I apply?",
    a: "Yes. Sign in on Emploi with the email you applied with and choose Track application to see its current stage.",
  },
  {
    q: "Who checks the jobs that employers post?",
    a: "Employers sign up with a work email, and the VCG team reviews each post before candidates can see it.",
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.vashisthagroup.net/#org",
      name: "Vashistha Consulting Group",
      alternateName: "VCG",
      url: "https://www.vashisthagroup.net/",
      logo: "https://www.vashisthagroup.net/logo.png",
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

const H2 = "text-3xl font-extrabold tracking-tight text-[#121735] sm:text-4xl";

export default function Home() {
  return (
    <AppShell>
      <FestiveBackground />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />

      <section className="festive-surface rounded-[28px] border border-[#e9ebf2] bg-white px-5 py-14 text-center sm:px-10 sm:py-20">
        <div className="mx-auto max-w-3xl">
          {/* Filled by public/festive.js during a festival, empty otherwise */}
          <div data-festive-doodle="VCG" />
          <h1 className="text-balance text-4xl font-extrabold leading-[1.06] tracking-tight text-[#121735] sm:text-6xl">
            Hiring that shows its work
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg leading-relaxed text-[#5a6176]">
            Every applicant gets a fit score that lists the skills found and the skills missing. People make the decisions.
          </p>
          <RoleSearch roles={ROLES} />
          <p className="mt-6 text-[#5a6176]">
            {ROLES.length} open roles in {FIELDS} fields. Hiring instead?{" "}
            <Link href="/employer" className="font-semibold text-[#121735] underline underline-offset-4 hover:text-[#b85c12]">Post a job for free</Link>
          </p>
        </div>
      </section>

      <section className="mt-20 rounded-[28px] bg-[#f1f3f9] p-5 py-12 sm:p-12" aria-labelledby="checker">
        <div className="mb-8 max-w-2xl">
          <h2 id="checker" className={H2}>Check a match yourself</h2>
          <p className="mt-3 text-lg leading-relaxed text-[#5a6176]">
            This is the skill check our platform runs on real applications. Pick a role, change the text and watch the score move.
          </p>
        </div>
        <MatchChecker roles={CHECKER_ROLES} />
      </section>

      <section className="mt-20" aria-labelledby="paths">
        <h2 id="paths" className={H2}>Where do you want to start?</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {PATHS.map((p) => (
            <Link key={p.href} href={p.href} className="panel panel-hover group flex flex-col p-6 sm:p-7">
              <span className="flex items-center gap-2 text-sm font-semibold text-[#5a6176]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                {p.who}
              </span>
              <h3 className="mt-3 text-xl font-bold tracking-tight text-[#121735]">{p.title}</h3>
              <p className="mt-2 flex-1 leading-relaxed text-[#5a6176]">{p.body}</p>
              <span className="mt-6 font-semibold text-[#121735] underline decoration-[#f5923e] decoration-2 underline-offset-[6px]">{p.cta}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-20 rounded-[28px] border border-[#e9ebf2] bg-white p-6 sm:p-12" aria-labelledby="split">
        <h2 id="split" className={H2}>Software sorts. People decide.</h2>
        <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-0">
          {[
            { h: "What the software does", items: SOFTWARE, cls: "md:pr-12" },
            { h: "What people do", items: PEOPLE, cls: "md:border-l md:border-[#e9ebf2] md:pl-12" },
          ].map((col) => (
            <div key={col.h} className={col.cls}>
              <h3 className="text-lg font-bold text-[#121735]">{col.h}</h3>
              <ul className="mt-3 divide-y divide-[#e9ebf2]">
                {col.items.map((t) => (
                  <li key={t} className="py-3.5 leading-relaxed text-[#48506b]">{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-20 grid gap-8 rounded-[28px] bg-white p-6 sm:p-12 md:grid-cols-[1fr_2fr]" aria-labelledby="faq">
        <h2 id="faq" className={H2}>Questions people ask</h2>
        <div className="divide-y divide-[#e9ebf2] border-y border-[#e9ebf2]">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold text-[#121735] [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden="true" className="text-2xl font-normal text-[#5a6176] transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="max-w-prose pb-5 leading-relaxed text-[#5a6176]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mb-8 mt-20 flex flex-col items-start justify-between gap-6 rounded-[28px] bg-[#141a35] p-8 sm:p-12 md:flex-row md:items-center">
        <h2 className="max-w-md text-3xl font-extrabold tracking-tight text-white">Your next role, or your next hire</h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/emploi" className="btn btn-accent !px-6 !py-3">Browse open roles</Link>
          <Link href="/employer" className="btn border !border-white/40 !px-6 !py-3 text-white hover:bg-white/10">Post a job</Link>
        </div>
      </section>
    </AppShell>
  );
}
