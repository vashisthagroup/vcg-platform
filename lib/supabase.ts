// Supabase client + config detection.
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const isSupabaseConfigured = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
  }
  return client;
}

// The server talks to Supabase with the SERVICE ROLE key (bypasses RLS).
// Fall back to the anon key for local convenience.
export function getSupabaseServer(): SupabaseClient | null {
  if (!process.env.SUPABASE_URL) return null;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!key) return null;
  if (!client) client = createClient(process.env.SUPABASE_URL, key);
  return client;
}
