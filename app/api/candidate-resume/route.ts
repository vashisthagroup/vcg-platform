import { data } from '@/lib/db';
import { asString } from '@/lib/validate';
import { requireStaff } from '@/lib/auth';

// Serves a candidate's uploaded resume file (captured on apply).
// Vitae links/iframes to /api/candidate-resume?id=<candidateId> so the
// Applicants list never has to download every resume up front.
export async function GET(request: Request) {
  const auth = await requireStaff(request);
  if (!auth.ok) return auth.res;
  const id = asString(new URL(request.url).searchParams.get('id'), 80);
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 });

  const candidate = await data.candidates.get(id);
  if (!candidate?.resumeData) {
    return Response.json({ error: 'No resume on file' }, { status: 404 });
  }

  // Parse the stored data URL: data:<mime>;base64,<payload>
  const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(candidate.resumeData);
  if (!m) return Response.json({ error: 'Corrupt resume data' }, { status: 422 });

  const mime = candidate.resumeType || m[1] || 'application/octet-stream';
  const bytes = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
  const safeName = (candidate.resumeName || 'resume').replace(/[^\w.\- ]+/g, '_');

  return new Response(bytes, {
    headers: {
      'Content-Type': mime,
      // inline so PDFs/images preview in an iframe; browser still allows "save as".
      'Content-Disposition': `inline; filename="${safeName}"`,
      'Cache-Control': 'private, max-age=60',
    },
  });
}
