"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp, ROLES } from "../providers";
import { Role } from "@/types";

const ROLE_HINTS: Record<Role, string> = {
  candidate: "I'm looking for my next role",
  recruiter: "I'm hiring and managing candidates",
  client: "I want to post jobs and find talent",
  employee: "I want to refer great people",
  admin: "I manage approvals and governance",
  employer: "I want to post jobs for free",
};

export default function Signup() {
  const { signup, toast } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("candidate");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await signup(name, email, password, role);
    setBusy(false);
    if (res.ok) {
      toast(`Account created — welcome, ${res.user.name.split(" ")[0]}! 🎉`);
      router.push(role === "candidate" ? "/emploi" : role === "admin" ? "/admin" : "/vitae");
    } else {
      setError(res.error);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full opacity-30 blur-3xl" style={{ background: "radial-gradient(closest-side,#141a35,transparent)" }} />
        <div className="absolute bottom-0 left-0 h-[360px] w-[520px] rounded-full opacity-20 blur-3xl" style={{ background: "radial-gradient(closest-side,#34d399,transparent)" }} />
      </div>

      <div className="relative w-full max-w-md fade-up">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="VCG" className="h-full w-full object-contain" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-lg font-bold">Emploi · Vitae</span>
              <span className="block text-[11px] uppercase tracking-[0.18em] text-[#949aa6]">Agentic AI for Hiring</span>
            </span>
          </Link>
          <h1 className="mt-6 text-2xl font-bold">Create your account ✨</h1>
          <p className="mt-1 text-sm text-[#5a616e]">Join in under a minute — it&apos;s free.</p>
        </div>

        <div className="panel p-6">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Full name</label>
              <input className="input" autoComplete="name" placeholder="Aarav Mehta" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" autoComplete="new-password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>

            <div>
              <label className="label">I am a…</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ROLES.filter((r) => r.id !== "admin").map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors ${
                      role === r.id
                        ? "border-[#141a35] bg-[#141a35]/10 text-[#0f1430]"
                        : "border-[#e8eaed] bg-[#f3f4f6] text-[#5a616e] hover:border-[#d6d9de]"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-[#949aa6]">{ROLE_HINTS[role]}</p>
            </div>

            {error && (
              <p className="rounded-lg border border-[#fb7185]/30 bg-[#fb7185]/10 px-3 py-2 text-sm text-[#fb7185]">{error}</p>
            )}

            <button
              type="submit"
              className="btn w-full !py-3 text-base"
              style={{ background: "linear-gradient(135deg,#1e2748,#141a35)", color: "#ffffff" }}
              disabled={busy}
            >
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#5a616e]">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#0f1430] hover:text-[#141a35]">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
