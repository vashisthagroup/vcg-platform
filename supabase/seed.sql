-- ============================================================================
-- VCG Platform — demo seed data
-- ============================================================================
-- Matches the in-memory seed so the app looks identical whether running on
-- the in-memory store or Supabase. Idempotent: clears then re-inserts.
-- ============================================================================

begin;

-- NOTE: demo *users* are intentionally NOT seeded here. `profiles.id` is a
-- foreign key to `auth.users`, and users should be created through Supabase
-- Auth (the `handle_new_user` trigger in schema.sql auto-creates their
-- profile row on signup). To create a demo admin after auth is enabled:
--   1. Invite admin@vcg.com in Supabase Auth (or sign up via the app).
--   2. Promote: update public.profiles set role = 'admin' where email = 'admin@vcg.com';

-- Jobs
insert into public.jobs (id, title, company, department, location, remote, employment_type, salary_min, salary_max, currency, description, requirements, skills, status, posted_by) values
(
  '00000000-0000-0000-0000-000000000001',
  'Senior Frontend Engineer', 'VCG', 'Engineering', 'Bengaluru, India', true, 'Full-time',
  30, 55, 'LPA',
  'Build agentic AI interfaces and design systems for our SaaS products. You will own the frontend for Vitae and Emploi.',
  array['5+ years frontend','TypeScript','React/Next.js','Design systems'],
  array['typescript','react','next.js','tailwind','testing','design systems'],
  'active', 'recruiter@vcg.com'
),
(
  '00000000-0000-0000-0000-000000000002',
  'Machine Learning Engineer — Agents', 'VCG', 'AI / ML', 'Remote', true, 'Full-time',
  35, 70, 'LPA',
  'Design and ship agentic workflows: LLM orchestration, tool use, evals, and MLOps for our recruiting agents.',
  array['Python','LLMs','Agent orchestration','MLOps'],
  array['python','llm','langchain','rag','mlops','vector db','prompt engineering'],
  'pending_approval', 'recruiter@vcg.com'
),
(
  '00000000-0000-0000-0000-000000000003',
  'Product Designer', 'VCG', 'Design', 'Bengaluru, India', false, 'Full-time',
  18, 30, 'LPA',
  'Design end-to-end product experiences for an AI-powered recruiting platform.',
  array['3+ years product design','Figma','Design systems','User research'],
  array['figma','ui/ux','prototyping','user research','design systems'],
  'active', 'recruiter@vcg.com'
),
(
  '00000000-0000-0000-0000-000000000004',
  'DevOps Engineer', 'VCG', 'Platform', 'Hybrid — Bengaluru', true, 'Contract',
  25, 45, 'LPA',
  'Own CI/CD, Kubernetes, and cloud infra for our SaaS and AI products.',
  array['AWS','Kubernetes','CI/CD','Terraform'],
  array['aws','kubernetes','terraform','ci/cd','docker','observability'],
  'active', 'recruiter@vcg.com'
)
on conflict (id) do nothing;

-- Candidates
insert into public.candidates (id, name, email, location, title, skills, resume_summary, years_experience) values
(
  '00000000-0000-0000-0000-000000000011',
  'Aarav Mehta', 'aarav.mehta@example.com', 'Bengaluru, India', 'Senior Frontend Engineer',
  array['typescript','react','next.js','tailwind','testing'],
  '6 years building design systems and AI product interfaces at SaaS companies. Led a team of 4.', 6
),
(
  '00000000-0000-0000-0000-000000000012',
  'Priya Nair', 'priya.nair@example.com', 'Remote', 'ML Engineer',
  array['python','llm','langchain','rag','mlops'],
  'Built agentic retrieval pipelines and eval harnesses for LLM products. Strong MLOps background.', 4
),
(
  '00000000-0000-0000-0000-000000000013',
  'Rohan Iyer', 'rohan.iyer@example.com', 'Bengaluru, India', 'Product Designer',
  array['figma','ui/ux','prototyping','user research'],
  'Product designer with 4 years across B2B SaaS and fintech.', 4
),
(
  '00000000-0000-0000-0000-000000000014',
  'Sanya Kapoor', 'sanya.kapoor@example.com', 'Pune, India', 'Frontend Engineer',
  array['javascript','react','css'],
  '2 years of frontend experience, eager to grow into design systems.', 2
)
on conflict (id) do nothing;

-- Applications
insert into public.applications (id, candidate_id, job_id, status, match_score, screening) values
(
  '00000000-0000-0000-0000-000000000021',
  '00000000-0000-0000-0000-000000000011',
  '00000000-0000-0000-0000-000000000001',
  'screened', 92,
  '{"score":88,"strengths":["Deep React/Next.js experience","Led design-system migrations"],"weaknesses":["Could quantify impact more"],"recommendation":"HIRE","reasoning":"Strong alignment across required skills.","model":"rule-engine"}'
),
(
  '00000000-0000-0000-0000-000000000022',
  '00000000-0000-0000-0000-000000000012',
  '00000000-0000-0000-0000-000000000002',
  'interview_scheduled', 95,
  '{"score":91,"strengths":["Direct agent-orchestration experience","Strong MLOps"],"weaknesses":[],"recommendation":"HIRE","reasoning":"Excellent fit for the agentic AI role.","model":"rule-engine"}'
),
(
  '00000000-0000-0000-0000-000000000023',
  '00000000-0000-0000-0000-000000000013',
  '00000000-0000-0000-0000-000000000003',
  'applied', 78, null
),
(
  '00000000-0000-0000-0000-000000000024',
  '00000000-0000-0000-0000-000000000014',
  '00000000-0000-0000-0000-000000000001',
  'screening', 45, null
)
on conflict (id) do nothing;

-- Approvals
insert into public.approvals (id, type, title, description, entity_id, submitted_by, status, agent_recommendation, agent_reasoning, risk_score) values
(
  '00000000-0000-0000-0000-000000000031',
  'job_posting', 'Approve job posting — ML Engineer (Agents)',
  'New role: Machine Learning Engineer — Agents, salary 35–70 LPA.',
  '00000000-0000-0000-0000-000000000002', 'recruiter@vcg.com',
  'pending', 'approve', 'Routine job posting with complete description — no red flags detected.', 18
),
(
  '00000000-0000-0000-0000-000000000032',
  'offer', 'Offer approval — Priya Nair (ML Engineer)',
  'Extend offer at 62 LPA for the ML Engineer — Agents role. Budget for role is 70 LPA.',
  '00000000-0000-0000-0000-000000000022', 'recruiter@vcg.com',
  'pending', 'review', 'High-value offer — recommend senior admin confirmation.', 55
),
(
  '00000000-0000-0000-0000-000000000033',
  'outreach', 'Approve outreach — interview invite to Aarav Mehta',
  'Drafted interview invitation for Senior Frontend Engineer.',
  '00000000-0000-0000-0000-000000000021', 'recruiter@vcg.com',
  'pending', 'approve', 'Standard outreach draft — safe to approve for sending.', 12
)
on conflict (id) do nothing;

commit;
