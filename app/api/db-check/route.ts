import { getPool, postgresUrl, resetPool } from '@/lib/db-postgres';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 15;

// Lightweight database probe for diagnosing connectivity without heavy queries.
// Runs a single `select 1` with a short statement timeout and always returns
// JSON (never crashes), so the exact driver error/code is visible.
export async function GET() {
  if (!postgresUrl()) {
    return Response.json({ ok: false, backend: 'non-postgres', note: 'DATABASE_URL not set' });
  }
  const started = Date.now();
  let client;
  try {
    client = await getPool().connect();
    await client.query('set statement_timeout = 4000');
    const r = await client.query('select 1 as ok');
    return Response.json({ ok: true, result: r.rows[0]?.ok ?? null, ms: Date.now() - started });
  } catch (e: unknown) {
    const err = e as { message?: string; code?: string };
    // Drop the (likely dead) pool so the next request rebuilds a fresh one —
    // lets a warm serverless container recover without a redeploy.
    try { resetPool(); } catch { /* ignore */ }
    // Message/code only — never the connection string or password.
    return Response.json(
      { ok: false, error: String(err?.message || e).slice(0, 300), code: err?.code, ms: Date.now() - started },
      { status: 200 },
    );
  } finally {
    try {
      client?.release();
    } catch {
      /* ignore */
    }
  }
}
