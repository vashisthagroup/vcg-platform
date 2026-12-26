import HomePage, { type Field } from "./components/HomePage";
import { FAQ } from "@/lib/home-faq";
import { VCG_ROLES } from "@/lib/vcg-roles";

// "General application" is a catch-all form, not an opening.
const ROLES = VCG_ROLES.filter((r) => r.title !== "General application").map(({ title, category, location, employmentType, skills }) => ({
  title, category, location, employmentType, skills,
}));

// Roles offered in the match checker: the first in each field with enough skills to be interesting.
const CHECKER_ROLES = ROLES.filter((r) => r.skills.length >= 4)
  .filter((r, i, all) => all.findIndex((x) => x.category === r.category) === i)
  .map(({ title, skills }) => ({ title, skills }));

// Carousel cards, in display order. A field with no open roles drops out by itself.
const FIELDS: Field[] = (
  [
    ["AI & Technology", "tech"],
    ["Healthcare & Hospitals", "health"],
    ["Retail & Supermarkets", "retail"],
    ["Remote Expert Roles", "remote"],
    ["Hospitality & Hotels", "hotel"],
    ["Sales", "sales"],
  ] as const
)
  .map(([name, art]) => {
    const roles = ROLES.filter((r) => r.category === name);
    return { name, art, count: roles.length, examples: roles.slice(0, 2).map((r) => r.title) };
  })
  .filter((f) => f.count > 0);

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

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <HomePage roles={ROLES} checkerRoles={CHECKER_ROLES} fields={FIELDS} />
    </>
  );
}
