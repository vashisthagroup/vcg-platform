// ─────────────────────────────────────────────────────────────
// VCG Platform — shared domain types
// ─────────────────────────────────────────────────────────────

export type Role = 'recruiter' | 'candidate' | 'admin' | 'client' | 'employee' | 'employer';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  company?: string; // employer accounts: their organization name
  avatarUrl?: string;
  password?: string; // demo-only; never returned by the API (see safeUser)
}

export interface Job {
  id: string;
  title: string;
  company: string;
  department: string;
  location: string;
  remote?: boolean;
  employmentType: 'Full-time' | 'Contract' | 'Part-time' | 'Internship';
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  description: string;
  requirements: string[];
  skills: string[];
  status: 'draft' | 'pending_approval' | 'active' | 'paused' | 'closed';
  postedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string;
  location?: string;
  title?: string;
  skills: string[];
  resumeSummary?: string;
  linkedinUrl?: string;
  yearsExperience?: number;
  // The actual uploaded resume, captured on apply (Emploi) so Vitae can show it.
  resumeName?: string; // original filename, e.g. "jane-doe-cv.pdf"
  resumeType?: string; // MIME type, e.g. "application/pdf"
  resumeData?: string; // base64 data URL of the file
  resumeText?: string; // extracted plain text of the résumé, for full-text search
  // Set by the lightweight candidates.list() (which omits the heavy resumeData
  // blob for speed) so callers can still tell a resume is on file. On full
  // reads via candidates.get() this is undefined and resumeData is populated.
  hasResume?: boolean;
  createdAt: string;
}

export type ApplicationStatus =
  | 'applied'
  | 'screening'
  | 'screened'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'offer_pending'
  | 'offer_extended'
  | 'hired'
  | 'rejected';

export interface Application {
  id: string;
  candidateId: string;
  jobId: string;
  status: ApplicationStatus;
  matchScore: number; // 0-100 from Matching Agent
  screening?: ScreeningResult;
  responses?: string[]; // raw screening Q&A, stored as "Q: A" strings
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScreeningResult {
  score: number;
  strengths: string[];
  weaknesses: string[];
  recommendation: 'HIRE' | 'MAYBE' | 'REJECT';
  reasoning: string;
  evaluatedAt: string;
  model: string;
}

export interface MatchResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasoning: string;
  model: string;
}

export type ApprovalType = 'job_posting' | 'offer' | 'outreach' | 'candidate' | 'integration';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'escalated';

export interface Approval {
  id: string;
  type: ApprovalType;
  title: string;
  description: string;
  entityId: string;
  submittedBy: string;
  status: ApprovalStatus;
  agentRecommendation?: 'approve' | 'reject' | 'review';
  agentReasoning?: string;
  riskScore?: number; // 0-100, higher = riskier
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface AgentRun {
  id: string;
  agent: string;
  input: string;
  result: string;
  model: string;
  latencyMs: number;
  timestamp: string;
}

export interface AuditEvent {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
}
