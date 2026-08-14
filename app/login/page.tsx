"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "../providers";

export default function Login() {
  const { login, toast } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await login(email, password);
    setBusy(false);
    if (res.ok) {
      toast(`Welcome back, ${res.user.name.split(" ")[0]}! 👋`);
      router.push(res.user.role === "admin" ? "/admin" : res.user.role === "candidate" ? "/emploi" : "/vitae");
    } else {
      setError(res.error);
    }
  }

  function fillDemo(email: string, password: string) {
    setEmail(email);
    setPassword(password);
    setError(null);
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      {/* gradient glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full opacity-30 blur-3xl" style={{ background: "radial-gradient(closest-side,#6c7cff,transparent)" }} />
        <div className="absolute bottom-0 right-0 h-[360px] w-[520px] rounded-full opacity-20 blur-3xl" style={{ background: "radial-gradient(closest-side,#38bdf8,transparent)" }} />
      </div>

      <div className="relative w-full max-w-md fade-up">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="VCG" className="h-full w-full object-contain" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-lg font-bold">VCG Platform</span>
              <span className="block text-[11px] uppercase tracking-[0.18em] text-[#63637e]">Vashistha Consulting Group</span>
            </span>
          </Link>
          <h1 className="mt-6 text-2xl font-bold">Welcome back 👋</h1>
          <p className="mt-1 text-sm text-[#9a9ab2]">Log in to your workspace.</p>
        </div>

        <div className="panel p-6">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input
                className="input"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Password</label>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <p className="rounded-lg border border-[#fb7185]/30 bg-[#fb7185]/10 px-3 py-2 text-sm text-[#fb7185]">{error}</p>
            )}

            <button
              type="submit"
              className="btn w-full !py-3 text-base"
              style={{ background: "linear-gradient(135deg,#6c7cff,#38bdf8)", color: "#06060c" }}
              disabled={busy}
            >
              {busy ? "Logging in…" : "Log in"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#9a9ab2]">
            New here?{" "}
            <Link href="/signup" className="font-semibold text-[#8b97ff] hover:text-white">
              Create an account
            </Link>
          </p>
        </div>

        {/* Demo accounts */}
        <div className="mt-5 rounded-xl border border-[#23233a] bg-[#0d0d16] p-4">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-[#63637e]">Try a demo account</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { label: "Recruiter", email: "recruiter@vcg.com" },
              { label: "Candidate", email: "candidate@vcg.com" },
              { label: "Admin", email: "admin@vcg.com" },
            ].map((d) => (
              <button
                key={d.email}
                onClick={() => fillDemo(d.email, "demo123")}
                className="rounded-lg border border-[#23233a] bg-[#12121e] px-3 py-2 text-xs font-medium text-[#9a9ab2] transition-colors hover:border-[#30304d] hover:text-white"
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-center text-[11px] text-[#63637e]">All demo accounts use password <span className="text-[#9a9ab2]">demo123</span></p>
        </div>
      </div>
    </div>
  );
}
