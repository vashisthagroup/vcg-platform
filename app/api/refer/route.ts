import { data } from '@/lib/db';
import { asString } from '@/lib/validate';
import { Candidate } from '@/types';

// Employee referral — submits the referral directly (no approval gate).
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: 'Invalid body' }, { status: 400 });
  const referralName = asString(body.referralName, 120);
  if (!referralName) return Response.json({ error: 'Missing referral name' }, { status: 400 });

  const referral: Candidate = {
    id: `cand-${crypto.randomUUID().slice(0, 8)}`,
    name: referralName,
    email: asString(body.referralContact, 200) || '',
    title: asString(body.role, 120) || '',
    skills: (typeof body.skills === 'string' ? body.skills : '')
      .split(',')
      .map((s: string) => s.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 30),
    createdAt: new Date().toISOString(),
  };
  await data.candidates.add(referral);

  return Response.json({ referral });
}
