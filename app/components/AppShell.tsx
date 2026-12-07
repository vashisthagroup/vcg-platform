"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useApp } from "../providers";

const MODULES = [
  { href: "/vitae", label: "Vitae", sub: "Agentic ATS", color: "#38bdf8", adminOnly: false },
  { href: "/emploi", label: "Emploi", sub: "Job Search", color: "#34d399", adminOnly: false },
  { href: "/admin", label: "Admin", sub: "Approvals", color: "#fbbf24", adminOnly: true },
];

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  recruiter: "Recruiter",
  candidate: "Candidate",
  client: "Client",
  employee: "Employee",
};

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 shrink-0">
      <span className="grid h-9 w-9 shrink-0 place-items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="VCG" className="h-full w-full object-contain" />
      </span>
      <span className="leading-tight">
        <span className="block font-bold text-[15px] tracking-tight">Emploi · Vitae</span>
        <span className="block text-[10px] uppercase tracking-[0.18em] text-[#63637e]">Agentic AI for Hiring</span>
      </span>
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, live, model } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const visibleModules = MODULES.filter((m) => !m.adminOnly || user?.role === "admin");
  const moduleLinks = visibleModules.map((m) => {
    const active = pathname.startsWith(m.href);
    return (
      <Link
        key={m.href}
        href={m.href}
        onClick={() => setMenuOpen(false)}
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
          active ? "bg-[#181828] text-white" : "text-[#9a9ab2] hover:text-white hover:bg-[#12121e]"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
        <span>{m.label}</span>
        <span className="hidden text-[10px] font-normal text-[#63637e] lg:inline">{m.sub}</span>
      </Link>
    );
  });

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "?";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-[#23233a] bg-[#07070d]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo />

          <nav className="ml-4 hidden items-center gap-1 md:flex">{moduleLinks}</nav>

          <div className="ml-auto flex items-center gap-3">
            <span className={`chip hidden sm:inline-flex ${live ? "chip-live" : "chip-fallback"}`}>
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-current" />
              {live ? "Live model" : `Rules · ${model}`}
            </span>

            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden items-center gap-2 sm:flex">
                  <span
                    className="grid h-8 w-8 place-items-center rounded-full text-xs font-bold text-white"
                    style={{ background: "linear-gradient(135deg,#6c7cff,#38bdf8)" }}
                  >
                    {initials}
                  </span>
                  <span className="leading-tight">
                    <span className="block max-w-[140px] truncate text-sm font-semibold">{user.name}</span>
                    <span className="block text-[10px] uppercase tracking-wide text-[#63637e]">
                      {ROLE_LABEL[user.role] || user.role}
                    </span>
                  </span>
                </div>
                <button
                  onClick={logout}
                  className="btn btn-ghost !py-2 text-sm"
                  title="Sign out"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="btn btn-ghost !py-2 text-sm">
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="btn !py-2 text-sm"
                  style={{ background: "linear-gradient(135deg,#6c7cff,#38bdf8)", color: "#06060c" }}
                >
                  Get started
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              className="grid h-9 w-9 place-items-center rounded-lg border border-[#23233a] bg-[#12121e] md:hidden"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                {menuOpen ? <path d="M3 3l10 10M13 3L3 13" /> : <path d="M2 4h12M2 8h12M2 12h12" />}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile nav drawer */}
        {menuOpen && (
          <nav className="border-t border-[#23233a] bg-[#0a0a12] px-4 py-2 md:hidden">
            <div className="flex flex-col gap-1">{moduleLinks}</div>
            <div className="mt-2 border-t border-[#23233a] pt-2">
              {user ? (
                <button onClick={logout} className="btn btn-ghost w-full">Sign out</button>
              ) : (
                <div className="flex gap-2">
                  <Link href="/login" className="btn btn-ghost flex-1">Log in</Link>
                  <Link href="/signup" className="btn flex-1" style={{ background: "linear-gradient(135deg,#6c7cff,#38bdf8)", color: "#06060c" }}>
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-[#23233a]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-[#63637e] sm:flex-row sm:px-6">
          <span>© {new Date().getFullYear()} Vashistha Consulting Group · vashisthagroup.net</span>
          <span className="flex items-center gap-4">
            <Link className="hover:text-[#9a9ab2]" href="/vitae">Vitae</Link>
            <Link className="hover:text-[#9a9ab2]" href="/emploi">Emploi</Link>
            {user?.role === "admin" && (
              <Link className="hover:text-[#9a9ab2]" href="/admin">Admin</Link>
            )}
            <Link className="hover:text-[#9a9ab2]" href="/setup">Go live</Link>
            <Link className="hover:text-[#9a9ab2]" href="https://www.vashisthagroup.net" target="_blank" rel="noopener">
              VCG ↗
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
