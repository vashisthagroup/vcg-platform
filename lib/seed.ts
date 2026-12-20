// ── Shared seed data (used by both MemoryBackend and GitHubBackend) ──
import { Job, Candidate, Application, Approval, User } from '@/types';

// ── Seed data (shared shape with supabase/seed.sql) ───────────
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();

export const seedJobs: Job[] = [
  {
    id: 'job-1',
    title: 'Senior Frontend Engineer',
    company: 'VCG',
    department: 'Engineering',
    location: 'Bengaluru, India',
    remote: true,
    employmentType: 'Full-time',
    salaryMin: 30,
    salaryMax: 55,
    currency: 'LPA',
    description: 'Build agentic AI interfaces and design systems for our SaaS products. You will own the frontend for Vitae and Emploi.',
    requirements: ['5+ years frontend', 'TypeScript', 'React/Next.js', 'Design systems'],
    skills: ['typescript', 'react', 'next.js', 'tailwind', 'testing', 'design systems'],
    status: 'active',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(12),
    updatedAt: daysAgo(2),
  },
  {
    id: 'job-2',
    title: 'Machine Learning Engineer — Agents',
    company: 'VCG',
    department: 'AI / ML',
    location: 'Remote',
    remote: true,
    employmentType: 'Full-time',
    salaryMin: 35,
    salaryMax: 70,
    currency: 'LPA',
    description: 'Design and ship agentic workflows: LLM orchestration, tool use, evals, and MLOps for our recruiting agents.',
    requirements: ['Python', 'LLMs', 'Agent orchestration', 'MLOps'],
    skills: ['python', 'llm', 'langchain', 'rag', 'mlops', 'vector db', 'prompt engineering'],
    status: 'pending_approval',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(3),
    updatedAt: daysAgo(1),
  },
  {
    id: 'job-3',
    title: 'Product Designer',
    company: 'VCG',
    department: 'Design',
    location: 'Bengaluru, India',
    remote: false,
    employmentType: 'Full-time',
    salaryMin: 18,
    salaryMax: 30,
    currency: 'LPA',
    description: 'Design end-to-end product experiences for an AI-powered recruiting platform.',
    requirements: ['3+ years product design', 'Figma', 'Design systems', 'User research'],
    skills: ['figma', 'ui/ux', 'prototyping', 'user research', 'design systems'],
    status: 'active',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(20),
    updatedAt: daysAgo(5),
  },
  {
    id: 'job-4',
    title: 'DevOps Engineer',
    company: 'VCG',
    department: 'Platform',
    location: 'Hybrid — Bengaluru',
    remote: true,
    employmentType: 'Contract',
    salaryMin: 25,
    salaryMax: 45,
    currency: 'LPA',
    description: 'Own CI/CD, Kubernetes, and cloud infra for our SaaS and AI products.',
    requirements: ['AWS', 'Kubernetes', 'CI/CD', 'Terraform'],
    skills: ['aws', 'kubernetes', 'terraform', 'ci/cd', 'docker', 'observability'],
    status: 'active',
    postedBy: 'recruiter@vcg.com',
    createdAt: daysAgo(8),
    updatedAt: daysAgo(1),
  },
];

export const seedCandidates: Candidate[] = [
  {
    id: 'cand-1',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    location: 'Bengaluru, India',
    title: 'Senior Frontend Engineer',
    skills: ['typescript', 'react', 'next.js', 'tailwind', 'testing'],
    resumeSummary: '6 years building design systems and AI product interfaces at SaaS companies. Led a team of 4.',
    yearsExperience: 6,
    createdAt: daysAgo(10),
  },
  {
    id: 'cand-2',
    name: 'Priya Nair',
    email: 'priya.nair@example.com',
    location: 'Remote',
    title: 'ML Engineer',
    skills: ['python', 'llm', 'langchain', 'rag', 'mlops'],
    resumeSummary: 'Built agentic retrieval pipelines and eval harnesses for LLM products. Strong MLOps background.',
    yearsExperience: 4,
    createdAt: daysAgo(6),
  },
  {
    id: 'cand-3',
    name: 'Rohan Iyer',
    email: 'rohan.iyer@example.com',
    location: 'Bengaluru, India',
    title: 'Product Designer',
    skills: ['figma', 'ui/ux', 'prototyping', 'user research'],
    resumeSummary: 'Product designer with 4 years across B2B SaaS and fintech.',
    yearsExperience: 4,
    createdAt: daysAgo(4),
  },
  {
    id: 'cand-4',
    name: 'Sanya Kapoor',
    email: 'sanya.kapoor@example.com',
    location: 'Pune, India',
    title: 'Frontend Engineer',
    skills: ['javascript', 'react', 'css'],
    resumeSummary: '2 years of frontend experience, eager to grow into design systems.',
    yearsExperience: 2,
    createdAt: daysAgo(2),
  },
];

export const seedApplications: Application[] = [
  {
    id: 'app-1',
    candidateId: 'cand-1',
    jobId: 'job-1',
    status: 'screened',
    matchScore: 92,
    screening: {
      score: 88,
      strengths: ['Deep React/Next.js experience', 'Led design-system migrations'],
      weaknesses: ['Could quantify impact more'],
      recommendation: 'HIRE',
      reasoning: 'Strong alignment across required skills.',
      evaluatedAt: daysAgo(2),
      model: 'rule-engine',
    },
    createdAt: daysAgo(9),
    updatedAt: daysAgo(2),
  },
  {
    id: 'app-2',
    candidateId: 'cand-2',
    jobId: 'job-2',
    status: 'interview_scheduled',
    matchScore: 95,
    screening: {
      score: 91,
      strengths: ['Direct agent-orchestration experience', 'Strong MLOps'],
      weaknesses: [],
      recommendation: 'HIRE',
      reasoning: 'Excellent fit for the agentic AI role.',
      evaluatedAt: daysAgo(1),
      model: 'rule-engine',
    },
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
  },
  {
    id: 'app-3',
    candidateId: 'cand-3',
    jobId: 'job-3',
    status: 'applied',
    matchScore: 78,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
  {
    id: 'app-4',
    candidateId: 'cand-4',
    jobId: 'job-1',
    status: 'screening',
    matchScore: 45,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

export const seedApprovals: Approval[] = [
  {
    id: 'apr-1',
    type: 'job_posting',
    title: 'Approve job posting — ML Engineer (Agents)',
    description: 'New role: Machine Learning Engineer — Agents, salary 35–70 LPA.',
    entityId: 'job-2',
    submittedBy: 'recruiter@vcg.com',
    status: 'pending',
    agentRecommendation: 'approve',
    agentReasoning: 'Routine job posting with complete description — no red flags detected.',
    riskScore: 18,
    createdAt: daysAgo(1),
  },
  // Only job-posting (and new-account) approvals belong in the admin queue —
  // offers, outreach and interview invites are automated and need no admin
  // sign-off, so no offer/outreach seed approvals are created.
];

// Demo sign-ins for local development only (in-memory / GitHub stores). They
// are never written to the Postgres database the live site uses.
export const seedUsers: User[] = [
  { id: 'u-admin', email: 'admin@vcg.com', name: 'VCG Admin', role: 'admin', password: 'demo123' },
  { id: 'u-rec', email: 'recruiter@vcg.com', name: 'Aarav Sharma', role: 'recruiter', password: 'demo123' },
  { id: 'u-cand', email: 'candidate@vcg.com', name: 'Priya Verma', role: 'candidate', password: 'demo123' },
];

// Core admin accounts that must always exist and always have the admin role.
// They are upserted on every startup: created if missing, and promoted to
// admin if the person self-signed-up first — their chosen password is kept.
// No password is set here (this repo is public): a newly created core admin
// signs in once with "Forgot password" to choose one.
export const coreAdmins: User[] = [
  { id: 'u-gaurav', email: 'gaurav@vashisthagroup.net', name: 'Gaurav', role: 'admin' },
];

