"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { Role, User } from "@/types";

export interface Toast {
  id: number;
  message: string;
  type: "success" | "error" | "info";
}

type AuthResult = { ok: true; user: User } | { ok: false; error: string };

interface AppState {
  user: User | null;
  role: Role;
  hydrated: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (name: string, email: string, password: string, role: Role) => Promise<AuthResult>;
  logout: () => void;
  provider: string;
  model: string;
  live: boolean;
  agents: { name: string; description: string }[];
  toast: (message: string, type?: Toast["type"]) => void;
}

const Ctx = createContext<AppState>({
  user: null,
  role: "candidate",
  hydrated: false,
  login: async () => ({ ok: false, error: "not ready" }),
  signup: async () => ({ ok: false, error: "not ready" }),
  logout: () => {},
  provider: "fallback",
  model: "rule-engine",
  live: false,
  agents: [],
  toast: () => {},
});

export function useApp() {
  return useContext(Ctx);
}

const ROLES: { id: Role; label: string }[] = [
  { id: "candidate", label: "Candidate" },
  { id: "recruiter", label: "Recruiter" },
  { id: "client", label: "Client" },
  { id: "employee", label: "Employee" },
  { id: "admin", label: "Admin" },
];

export { ROLES };

const TOAST_STYLE: Record<Toast["type"], { border: string; icon: string }> = {
  success: { border: "rgba(52,211,153,0.35)", icon: "✓" },
  error: { border: "rgba(251,113,133,0.35)", icon: "✕" },
  info: { border: "rgba(108,124,255,0.35)", icon: "ℹ" },
};

function Toaster({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((t) => {
        const s = TOAST_STYLE[t.type];
        return (
          <div
            key={t.id}
            className="fade-up pointer-events-auto flex items-start gap-3 rounded-xl border bg-[#12121e] px-4 py-3 text-sm shadow-xl"
            style={{ borderColor: s.border }}
          >
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold" style={{ background: "rgba(255,255,255,0.06)" }}>
              {s.icon}
            </span>
            <span className="text-[#e7e7f0]">{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}

function loadUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("vcg_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  // Start with no user so the server and first client render match
  // (avoids a hydration mismatch); the session is loaded from localStorage
  // right after mount.
  const [user, setUser] = useState<User | null>(null);
  const [provider, setProvider] = useState("fallback");
  const [model, setModel] = useState("rule-engine");
  const [live, setLive] = useState(false);
  const [agents, setAgents] = useState<{ name: string; description: string }[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const toastId = useRef(0);

  const persistUser = useCallback((u: User | null) => {
    setUser(u);
    if (typeof window !== "undefined") {
      if (u) window.localStorage.setItem("vcg_user", JSON.stringify(u));
      else window.localStorage.removeItem("vcg_user");
    }
  }, []);

  // Reconcile the session with the server once on the client. The server
  // session cookie is the source of truth — if it's gone (or the user isn't
  // really signed in), clear any stale localStorage copy.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/session");
        const d = await r.json();
        if (cancelled) return;
        if (d.user) persistUser(d.user);
        else {
          const local = loadUser();
          if (local) persistUser(null); // stale/forged localStorage → clear
        }
      } catch {
        if (cancelled) return;
        const local = loadUser(); // server unreachable → dev fallback
        persistUser(local);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [persistUser]);

  const login = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({} as { error?: string; user?: unknown }));
      if (!res.ok) return { ok: false, error: json.error || "Sign-in is temporarily unavailable. Please try again." };
      persistUser(json.user);
      return { ok: true, user: json.user };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }, [persistUser]);

  const signup = useCallback(async (name: string, email: string, password: string, role: Role): Promise<AuthResult> => {
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const json = await res.json().catch(() => ({} as { error?: string; user?: unknown }));
      if (!res.ok) return { ok: false, error: json.error || "Sign up failed" };
      persistUser(json.user);
      return { ok: true, user: json.user };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }, [persistUser]);

  const logout = useCallback(() => {
    persistUser(null);
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  }, [persistUser]);

  const toast = useCallback((message: string, type: Toast["type"] = "success") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  // Fetch agent registry / provider status
  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((d) => {
        setProvider(d.provider);
        setModel(d.model);
        setLive(d.live);
        setAgents(d.agents || []);
      })
      .catch(() => {});
  }, []);

  const role: Role = user?.role ?? "candidate";

  return (
    <Ctx.Provider value={{ user, role, hydrated, login, signup, logout, provider, model, live, agents, toast }}>
      {children}
      <Toaster toasts={toasts} />
    </Ctx.Provider>
  );
}
