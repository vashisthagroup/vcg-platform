"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Lightweight fetch hook with loading/error state + manual refresh.
// All setState happens after `await`, so it's safe to call `load()` from an
// effect without triggering setState-in-effect warnings.
export function useFetch<T>(url: string, opts?: { skip?: boolean }) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    try {
      const res = await fetch(url);
      const json = await res.json();
      if (id !== reqId.current) return;
      if (!res.ok) {
        setError(json?.error || `Request failed (${res.status})`);
      } else {
        setData(json as T);
        setError(null);
      }
    } catch (e) {
      if (id !== reqId.current) return;
      setError(String(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    if (opts?.skip) return;
    // `load` only calls setState after `await` (never synchronously), so this
    // does not cause the cascading renders the rule warns about.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load, opts?.skip]);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    load();
  }, [load]);

  return { data, loading, error, refresh, setData };
}
