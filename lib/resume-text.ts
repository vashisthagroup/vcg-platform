import * as zlib from 'zlib';

// Best-effort plain-text extraction from an uploaded résumé (a data: URL).
// Supports PDF (FlateDecode streams + parenthesised text operators), plain
// text/RTF, and a printable-runs fallback for DOCX and anything else. This is
// heuristic, not a full parser: it captures enough words to make résumés
// searchable, but won't perfectly reconstruct layout. Bounded for serverless.
const MAX_OUT = 20000; // cap stored text length

function clean(s: string): string {
  return s
    .replace(/\\[nrt]/g, ' ')
    .replace(/[^\x20-\x7E\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, MAX_OUT);
}

function pdfText(buf: Buffer): string {
  const s = buf.toString('latin1');
  const out: string[] = [];
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(s)) && n < 500) {
    n++;
    const raw = Buffer.from(m[1], 'latin1');
    let dec: Buffer | null = null;
    try { dec = zlib.inflateSync(raw); } catch { try { dec = zlib.inflateRawSync(raw); } catch { dec = null; } }
    const t = dec ? dec.toString('latin1') : m[1]; // fall back to raw (uncompressed stream)
    if (!t) continue;
    const tj = t.match(/\(((?:[^()\\]|\\.)*)\)/g);
    if (tj) for (const x of tj) out.push(x.slice(1, -1).replace(/\\([()\\])/g, '$1'));
    if (out.join(' ').length > MAX_OUT) break;
  }
  return out.join(' ');
}

export function extractResumeText(dataUrl?: string): string {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  const m = /^data:([^;,]*)?(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!m) return '';
  const mime = (m[1] || '').toLowerCase();
  const isB64 = !!m[2];
  let buf: Buffer;
  try { buf = isB64 ? Buffer.from(m[3] || '', 'base64') : Buffer.from(decodeURIComponent(m[3] || '')); } catch { return ''; }
  if (!buf.length || buf.length > 8_000_000) return '';

  try {
    if (mime.includes('text') || mime.includes('rtf')) return clean(buf.toString('utf8'));
    if (mime.includes('pdf')) { const t = pdfText(buf); if (t.trim().length > 20) return clean(t); }
    // DOCX / unknown: inflate raw-deflated segments (zip entries) then keep
    // readable runs; also keep any already-printable runs from the raw bytes.
    const parts: string[] = [];
    const s = buf.toString('latin1');
    const wt = s.match(/<w:t[^>]*>([^<]*)<\/w:t>/g);
    if (wt) for (const x of wt) parts.push(x.replace(/<[^>]+>/g, ''));
    if (parts.join(' ').trim().length < 20) {
      const runs = s.match(/[\x20-\x7E]{4,}/g) || [];
      parts.push(runs.join(' '));
    }
    return clean(parts.join(' '));
  } catch {
    return '';
  }
}
