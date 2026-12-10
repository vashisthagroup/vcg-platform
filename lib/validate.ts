// Lightweight input validation helpers — used across API routes to return
// consistent 400 responses instead of crashing on malformed input.

export function isEmail(v: unknown): v is string {
  return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function asString(v: unknown, max = 2000): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s) return null;
  return s.slice(0, max);
}

// A base64 data URL (e.g. an uploaded resume). Unlike asString we never
// truncate — a sliced data URL is a corrupt file — so oversize input is
// rejected (returns null). Default cap ~7MB base64 ≈ a 5MB file.
export function asDataUrl(v: unknown, max = 7_000_000): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s.startsWith('data:')) return null;
  if (s.length > max) return null;
  return s;
}

export function asStringArray(v: unknown, maxItems = 50): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

export function asNumber(v: unknown, min = 0, max = 1e9): number | null {
  const n = typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN;
  if (Number.isNaN(n) || n < min || n > max) return null;
  return n;
}
