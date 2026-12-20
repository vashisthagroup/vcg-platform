// Single source of truth for the VCG Global role catalogue (from
// vcg-global.lovable.app). Used to (a) generate public/emploi/jobs-data.js
// for the Emploi careers board and (b) seed the Vitae ATS via
// POST /api/jobs/import. Keep this list as the roles change — regenerate the
// board data with:  node scripts/gen-jobs-data.mjs
//
// pay is left null for roles quoted in LPA / "Competitive" so the Emploi card
// shows "Competitive" rather than a wrong "$/hr" figure; pay detail lives in
// the description instead.

export interface VcgRole {
  title: string;
  company?: string; // hiring client; defaults to 'VCG'
  category: string;
  department: string;
  location: string;
  remote: boolean;
  employmentType: 'Full-time' | 'Contract' | 'Part-time' | 'Internship';
  openings: number | null; // null = rolling / not a fixed headcount
  high?: boolean;
  exp: string;
  payLo: number | null; // USD/hr for hourly expert roles, else null
  payHi: number | null;
  skills: string[];
  requirements: string[];
  description: string;
  // Apply off-site via the VCG expert network. When set, the Emploi board links
  // straight to these instead of the on-site apply flow.
  applyLinks?: { label: string; url: string }[];
}

// Application links for the remote AI-training expert network (shown as VCG).
export const EXPERT_APPLY_LINKS = [
  { label: 'Apply with VCG · Option 1', url: 'https://lnkd.in/dM7euvj3' },
  { label: 'Apply with VCG · Option 2', url: 'https://lnkd.in/dPZ2gCTM' },
];

export const VCG_ROLES: VcgRole[] = [
  // ---------------- AI & Technology ----------------
  {
    title: 'Production AI Engineer (Agentic AI)',
    category: 'AI & Technology', department: 'Engineering',
    location: 'Remote · Travel required', remote: true, employmentType: 'Full-time',
    openings: 40, high: true, exp: '2–6 years', payLo: null, payHi: null,
    skills: ['Agentic AI', 'LangGraph', 'CrewAI', 'AutoGen', 'AI agents', 'LLMs'],
    requirements: [
      'Experience building and deploying production-grade AI agents.',
      'Hands-on work with agent frameworks such as LangGraph, CrewAI or AutoGen.',
      'Good communication skills for client-facing discussions.',
      '2 to 6 years of experience. BE / B.Tech or M.Tech preferred.',
    ],
    description: 'VCG is hiring AI Engineers with hands-on Agentic AI experience for one of our clients. 2 to 6 years of experience; BE / B.Tech or M.Tech preferred. Fill out the 5-minute screening form: https://lnkd.in/daVBhwFr',
  },
  {
    title: 'Walk-In Drive: Developers (4–8 yrs)',
    category: 'AI & Technology', department: 'Engineering',
    location: 'Bengaluru · Walk-in', remote: false, employmentType: 'Full-time',
    openings: 10, exp: '4–8 years', payLo: null, payHi: null,
    skills: ['Python', 'UniVerse', 'UniBasic'],
    requirements: ['4–8 years of development experience.', 'Hands-on Python, UniVerse and UniBasic.'],
    description: 'Walk-in hiring drive for experienced developers (4–8 years) skilled in Python, UniVerse and UniBasic.',
  },
  {
    title: 'M365 Engineer',
    category: 'AI & Technology', department: 'IT',
    location: 'Pune', remote: false, employmentType: 'Full-time',
    openings: 2, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['Exchange Online', 'SharePoint', 'Intune', 'Azure AD'],
    requirements: ['Microsoft 365 administration experience.', 'Exchange Online, SharePoint, Intune and Azure AD.'],
    description: 'Administer and support Microsoft 365 across Exchange Online, SharePoint, Intune and Azure AD.',
  },
  {
    title: 'Operations Engineer',
    category: 'AI & Technology', department: 'IT',
    location: 'Pune', remote: false, employmentType: 'Full-time',
    openings: 2, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['Patch management', 'Vulnerability management', 'CrowdStrike', 'ITSM'],
    requirements: ['Patch and vulnerability management experience.', 'CrowdStrike and ITSM tooling.'],
    description: 'Own patch and vulnerability management, endpoint protection with CrowdStrike, and ITSM operations.',
  },
  {
    title: 'Data Engineer Lead',
    category: 'AI & Technology', department: 'Data',
    location: 'Remote', remote: true, employmentType: 'Full-time',
    openings: 1, exp: 'Lead', payLo: null, payHi: null,
    skills: ['Azure Databricks', 'ADF', 'PySpark', 'dbt'],
    requirements: ['Lead-level data engineering experience.', 'Azure Databricks, ADF, PySpark and dbt.'],
    description: 'Lead data engineering on Azure Databricks, Azure Data Factory, PySpark and dbt.',
  },
  {
    title: 'Data Quality Analyst',
    category: 'AI & Technology', department: 'Data',
    location: 'Remote', remote: true, employmentType: 'Full-time',
    openings: 1, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['Databricks', 'SQL', 'Python', 'Unity Catalog'],
    requirements: ['Data quality / analysis experience.', 'Databricks, SQL, Python and Unity Catalog.'],
    description: 'Own data quality across Databricks using SQL, Python and Unity Catalog.',
  },
  {
    title: 'D&C Operations Executive',
    category: 'AI & Technology', department: 'Operations',
    location: 'Pune', remote: false, employmentType: 'Full-time',
    openings: 1, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['PO governance', 'Recruitment tracking', 'Reporting'],
    requirements: ['Operations experience with PO governance.', 'Recruitment tracking and reporting.'],
    description: 'Support delivery & capability operations: PO governance, recruitment tracking and reporting.',
  },

  // ---------------- Recruitment & HR ----------------
  {
    title: 'Senior Recruiter (IC)',
    category: 'Recruitment & HR', department: 'Talent',
    location: 'Bangalore · Work from office', remote: false, employmentType: 'Full-time',
    openings: 1, exp: 'Senior', payLo: null, payHi: null,
    skills: ['In-house recruiting', 'Talent mapping', 'Compensation benchmarking', 'Pipeline building'],
    requirements: [
      'In-house recruiting experience at a Series B or later startup.',
      'Strong Product & Strategy and startup hiring track record.',
      'Confidence to work independently with senior leaders.',
    ],
    description: "Own hiring end-to-end and partner directly with Business Heads and the HRBP across IT and Non-IT roles. Hire for Product, Strategy, Engineering and B2B Operations; build talent maps and compensation benchmarks; create hiring strategy decks; and build pipelines for new, experimental roles.",
  },
  {
    title: 'Senior HR Business Partner (IC)',
    category: 'Recruitment & HR', department: 'HR',
    location: 'Bengaluru · Work from office', remote: false, employmentType: 'Full-time',
    openings: 1, exp: '5–8 years', payLo: null, payHi: null,
    skills: ['HRBP', 'Workforce planning', 'Performance management', 'Employee relations'],
    requirements: ['5–8 years in HR with strong HRBP ownership.', 'MBA/PGDM in HR preferred.', 'Performance-management heavy.'],
    description: 'Partner with leadership and own the people agenda end-to-end: workforce planning, performance and talent, manager coaching, employee relations and culture.',
  },
  {
    title: 'Freelance Recruiter',
    category: 'Recruitment & HR', department: 'Talent',
    location: 'Remote · Commission per hire', remote: true, employmentType: 'Contract',
    openings: 10, exp: 'Any', payLo: null, payHi: null,
    skills: ['Sourcing', 'Hindi', 'English', 'Kannada', 'Telugu', 'Marathi', 'Tamil'],
    requirements: ['Strong sourcing network.', 'Fluent in one or more of Hindi/English/Kannada/Telugu/Marathi/Tamil.'],
    description: 'Source and place candidates on a commission-per-hire basis. Bring a strong sourcing network and multilingual reach.',
  },

  // ---------------- Remote Expert Roles (AI training) ----------------
  {
    title: 'Intelligence & Military Expert',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'UK · EU · South Korea', remote: true, employmentType: 'Contract',
    openings: 2, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['Intelligence & Surveillance', 'Military Operations'],
    requirements: ['Deep domain expertise in intelligence, surveillance or military operations.', 'Fully remote AI-training engagement.'],
    description: 'Specialist roles: Intelligence & Surveillance Expert, Military Operations Expert. Bring real-world expertise to train and evaluate next-generation AI.',
    applyLinks: EXPERT_APPLY_LINKS,
  },
  {
    title: 'Medical & Healthcare Expert',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'Global · Inpatient Coder: US', remote: true, employmentType: 'Contract',
    openings: 3, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['Oncology', 'OB/GYN', 'Inpatient Coding'],
    requirements: ['Clinical/coding expertise (Oncologist, OB/GYN Physician, or US Inpatient Coder).', 'Fully remote AI-training engagement.'],
    description: 'Specialist roles: Oncologist, OB/GYN Physician, Inpatient Coder (US). Bring real-world medical expertise to train and evaluate next-generation AI.',
    applyLinks: EXPERT_APPLY_LINKS,
  },
  {
    title: 'Government & Public Sector Expert',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'United States', remote: true, employmentType: 'Contract',
    openings: 6, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['Federal procurement', 'Program analysis', 'Budget analysis', 'Audit', 'EEO'],
    requirements: ['US federal/state government expertise.', 'Fully remote AI-training engagement.'],
    description: 'Specialist roles: Government Expert (Federal & State), Federal Procurement Specialist, Program Analyst, Federal Budget Analyst, Federal Government Auditor, State HR & EEO Specialist.',
    applyLinks: EXPERT_APPLY_LINKS,
  },
  {
    title: 'Legal Expert',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'US · Canada · UK · France · Germany · Switzerland', remote: true, employmentType: 'Contract',
    openings: 3, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['Law', 'General Counsel', 'Transactional'],
    requirements: ['Qualified legal professional (Lawyer, General Counsel, or Transactional Attorney).', 'Fully remote AI-training engagement.'],
    description: 'Specialist roles: Lawyer, General Counsel, Transactional Attorney. Bring real-world legal expertise to train and evaluate next-generation AI.',
    applyLinks: EXPERT_APPLY_LINKS,
  },
  {
    title: 'Engineering, Field & Trades Expert',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'Global', remote: true, employmentType: 'Contract',
    openings: 4, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['CAM (Autodesk Fusion)', 'Field service', 'Machining', 'Industrial quoting'],
    requirements: ['Hands-on engineering / skilled-trades expertise.', 'Fully remote AI-training engagement.'],
    description: 'Specialist roles: 5-Axis & Mill-Turn CAM Expert (Autodesk Fusion), Senior Field Service Technician, Senior Machinist / Construction & Field Ops Lead, Industrial Parts & Quoting Specialist.',
    applyLinks: EXPERT_APPLY_LINKS,
  },
  {
    title: 'Claims & Inspection Expert',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'Global', remote: true, employmentType: 'Contract',
    openings: 10, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['Insurance claims', 'Property inspection', 'Vehicle damage', 'Cargo claims'],
    requirements: ['Claims handling or inspection expertise.', 'Fully remote AI-training engagement.'],
    description: 'Specialist roles: Insurance Claims Expert (Liability & Property), Property Claims & Disaster Inspector, Property Damage & Restoration Expert, Vehicle Damage Expert, Vehicle & Equipment Auction Inspector, Cargo & Parcel Claims Examiner, Loading Supervisor & Cargo Inspector, Specialty Inspection Expert, Parking Compliance Specialist, Fleet Safety / Dashcam Reviewer.',
    applyLinks: EXPERT_APPLY_LINKS,
  },
  {
    title: 'AI Training Expert (Specialist Fields)',
    category: 'Remote Expert Roles', department: 'Expert Network',
    location: 'Remote · Part-time', remote: true, employmentType: 'Part-time',
    openings: null, exp: 'Domain expert', payLo: null, payHi: null,
    skills: ['Engineering', 'Data', 'Finance', 'Healthcare', 'Writing', 'Research'],
    requirements: [
      'Strong domain expertise in Engineering, Data, Finance, Healthcare, Writing, Research or another specialist field.',
      'Remote and part-time: you choose when and how much you work.',
    ],
    description: "At VCG, we help professionals in our network find meaningful work. If you have strong domain expertise, there's an opportunity to help leading AI teams train and evaluate AI models, on your own schedule. Create your profile, complete the quick onboarding and get matched to projects that fit your background.",
    applyLinks: EXPERT_APPLY_LINKS,
  },

  // ---------------- Healthcare & Hospitals ----------------
  {
    title: 'Staff Nurse (ICU/OT/Ward)',
    category: 'Healthcare & Hospitals', department: 'Nursing',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 20, exp: '0–6 years', payLo: null, payHi: null,
    skills: ['GNM', 'B.Sc Nursing', 'ICU', 'OT', 'Ward'],
    requirements: ['GNM or B.Sc Nursing.', '0–6 years of experience.'],
    description: 'Staff nurse roles across ICU, OT and Ward. GNM/B.Sc Nursing, 0–6 years.',
  },
  {
    title: 'Lab Technician / Radiographer',
    category: 'Healthcare & Hospitals', department: 'Diagnostics',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: '0–5 years', payLo: null, payHi: null,
    skills: ['DMLT', 'B.Sc', 'Radiography', 'Lab'],
    requirements: ['DMLT or B.Sc qualification.', '0–5 years of experience.'],
    description: 'Lab Technician / Radiographer roles. DMLT/B.Sc, 0–5 years.',
  },
  {
    title: 'Front Office & Patient Care Executive',
    category: 'Healthcare & Hospitals', department: 'Patient Care',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: '0–3 years', payLo: null, payHi: null,
    skills: ['Front office', 'Patient care', 'Communication'],
    requirements: ['Patient-facing front-office aptitude.', 'Good communication skills.'],
    description: 'Patient-facing front office and patient-care role in hospitals.',
  },
  {
    title: 'Hospital Administrator / Dept Manager',
    category: 'Healthcare & Hospitals', department: 'Administration',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 3, exp: '5–12 years', payLo: null, payHi: null,
    skills: ['Hospital administration', 'Operations', 'Team management'],
    requirements: ['5–12 years in hospital administration or department management.'],
    description: 'Hospital Administrator / Department Manager. 5–12 years.',
  },
  {
    title: 'Doctor, Home Healthcare',
    category: 'Healthcare & Hospitals', department: 'Clinical',
    location: 'Bengaluru', remote: false, employmentType: 'Full-time',
    openings: 2, exp: '3+ years post-PG', payLo: null, payHi: null,
    skills: ['MBBS', 'MD/PG', 'Home healthcare'],
    requirements: ['MBBS; MD/PG preferred.', '3+ years post-PG experience.'],
    description: 'Doctor for home healthcare services. MBBS, MD/PG preferred, 3+ years post-PG.',
  },

  // ---------------- Hospitality & Hotels ----------------
  {
    title: 'Front Office Executive / Guest Relations',
    category: 'Hospitality & Hotels', department: 'Front Office',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Guest relations', 'Front office', 'Hospitality'],
    requirements: ['Freshers welcome.', 'Strong guest-facing communication.'],
    description: 'Front Office Executive / Guest Relations in hotels. Freshers welcome.',
  },
  {
    title: 'Chef / Kitchen Staff',
    category: 'Hospitality & Hotels', department: 'Kitchen',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: 'Commis to Sous Chef', payLo: null, payHi: null,
    skills: ['Cooking', 'Kitchen operations', 'Food safety'],
    requirements: ['Experience from Commis to Sous Chef level.'],
    description: 'Chef / Kitchen Staff roles, Commis to Sous Chef.',
  },
  {
    title: 'Steward / Waiter / F&B Service',
    category: 'Hospitality & Hotels', department: 'F&B Service',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 15, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['F&B service', 'Customer service', 'Hospitality'],
    requirements: ['Freshers welcome.', 'Service-oriented attitude.'],
    description: 'Steward / Waiter / F&B Service roles. Freshers welcome.',
  },
  {
    title: 'F&B Manager / Hotel Operations Manager',
    category: 'Hospitality & Hotels', department: 'Operations',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 3, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['F&B management', 'Hotel operations', 'Leadership'],
    requirements: ['Hotel operations leadership experience.'],
    description: 'F&B Manager / Hotel Operations Manager. Hotel operations leadership.',
  },

  // ---------------- Retail & Supermarkets ----------------
  {
    title: 'Store Manager',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Store operations', 'Team management', 'Retail'],
    requirements: ['Freshers welcome.', 'Ownership of store operations.'],
    description: 'Store Manager roles in retail & supermarkets. Freshers welcome.',
  },
  {
    title: 'Cashier / Billing Executive',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 15, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Billing', 'POS', 'Cash handling'],
    requirements: ['Freshers welcome.', 'Accuracy with billing and cash handling.'],
    description: 'Cashier / Billing Executive roles. Freshers welcome.',
  },
  {
    title: 'Retail Sales Associate',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 20, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Sales', 'Customer service', 'Retail'],
    requirements: ['Freshers welcome.', 'Customer-first attitude.'],
    description: 'Retail Sales Associate roles. Freshers welcome.',
  },
  {
    title: 'Warehouse Executive',
    category: 'Retail & Supermarkets', department: 'Supply Chain',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Warehouse', 'Inventory', 'Logistics'],
    requirements: ['Freshers welcome.', 'Comfortable with inventory and logistics.'],
    description: 'Warehouse Executive roles. Freshers welcome.',
  },
  {
    title: 'Eyewear Associate (Fresher)',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 10, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Eyewear consulting', 'Store sales', 'Optometry basics'],
    requirements: ['Freshers welcome.', 'Interest in eyewear retail / optometry.'],
    description: 'Eyewear Associate (Fresher): Eyewear Consultant, Store Sales, Optometry.',
  },
  {
    title: 'Optometrist / Eyewear Consultant / Store Manager',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 6, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['Optometry', 'Eyewear retail', 'Store management'],
    requirements: ['Optometry or eyewear-retail experience.'],
    description: 'Optometrist / Eyewear Consultant / Store Manager in eyewear retail.',
  },

  // ---------------- Sales ----------------
  {
    title: 'Business Development Associate (Field Sales)',
    category: 'Sales', department: 'Sales',
    location: 'Hyderabad', remote: false, employmentType: 'Full-time',
    openings: 5, exp: 'Field sales', payLo: null, payHi: null,
    skills: ['Field sales', 'Lead generation', 'Negotiation'],
    requirements: ['Field sales aptitude.', 'Comfortable with on-ground client meetings.'],
    description: 'Business Development Associate for field sales in Hyderabad.',
  },
  {
    title: 'Revenue & Growth Executive',
    category: 'Sales', department: 'Sales',
    location: 'Bengaluru · Whitefield (Hybrid)', remote: true, employmentType: 'Full-time',
    openings: 5, high: true, exp: '2–3+ years inside / customer-facing sales', payLo: null, payHi: null,
    skills: ['Inside Sales', 'Growth', 'Lead Conversion', 'Incentive-driven Sales', 'English'],
    requirements: [
      '2 to 3+ years in inside or customer-facing sales, with an incentive slab and earnings history.',
      'Strong English.',
      'Startup background: edtech, consumer apps, D2C, home services or subscription businesses.',
      'Experienced candidates only (no freshers). Immediate joiners preferred.',
    ],
    description: 'Full-time role at a fast-growing home services startup (3 to 5 openings). Drive revenue and growth through inside / customer-facing sales. CTC up to ₹8 LPA. 6 days a week, 11 AM to 8 PM. Work from home for now, on your own laptop; from January, hybrid at the Whitefield office (3 days in office, 3 days from home). Preference for candidates living in or near Whitefield.',
  },

  // ---------------- Operations ----------------
  {
    title: 'Supply & Sourcing Executive',
    category: 'Operations', department: 'Operations',
    location: 'Bengaluru · Whitefield (Hybrid)', remote: true, employmentType: 'Full-time',
    openings: 5, exp: '2–3+ years vendor / blue-collar onboarding', payLo: null, payHi: null,
    skills: ['Vendor Management', 'Sourcing', 'Onboarding', 'Marketplace Ops'],
    requirements: [
      '2 to 3+ years onboarding and managing blue-collar workers or vendors (e.g. Urban Company, Pronto, Snabbit, or logistics vendor management).',
      'English plus one of Kannada, Hindi, Tamil or Telugu.',
      'Experienced candidates only (no freshers). Immediate joiners preferred.',
    ],
    description: 'Full-time role at a fast-growing home services startup (3 to 5 openings). Onboard and manage blue-collar workers and vendors. CTC ₹5–5.5 LPA. 6 days a week, 11 AM to 8 PM. Work from home for now, on your own laptop; from January, hybrid at the Whitefield office (3 days in office, 3 days from home). Preference for candidates living in or near Whitefield.',
  },
  {
    title: 'Operations Executive (Customer Experience)',
    category: 'Operations', department: 'Operations',
    location: 'Bengaluru · Whitefield (Hybrid)', remote: true, employmentType: 'Full-time',
    openings: 5, exp: '2–3+ years customer service / CX', payLo: null, payHi: null,
    skills: ['Customer Experience', 'Escalation Handling', 'Customer Support'],
    requirements: [
      '2 to 3+ years in customer service or customer experience, including handling escalations.',
      'English plus one of Kannada, Hindi, Tamil or Telugu.',
      'Customer-facing support experience at startups.',
      'Experienced candidates only (no freshers). Immediate joiners preferred.',
    ],
    description: 'Full-time role at a fast-growing home services startup (3 to 5 openings). Run customer experience and escalations. CTC ₹5–5.5 LPA. 6 days a week, 11 AM to 8 PM. Work from home for now, on your own laptop; from January, hybrid at the Whitefield office (3 days in office, 3 days from home). Preference for candidates living in or near Whitefield.',
  },

  // ---------------- Client roles (hiring partners) ----------------
  {
    title: 'MI Technician — EDF (Smart Metering)',
    company: 'EDF International Networks India',
    category: 'Field & Technician Roles', department: 'Field Operations',
    location: 'Gujarat · Multiple circles', remote: false, employmentType: 'Full-time',
    openings: 1550, high: true, exp: 'ITI / Diploma · Freshers welcome', payLo: null, payHi: null,
    skills: ['Smart metering', 'Meter installation', 'Field technician', 'Electrical'],
    requirements: [
      'ITI / Diploma.',
      'Freshers welcome.',
    ],
    description: 'MI Technician roles with EDF International Networks India on a smart-metering programme across multiple circles in Gujarat. ITI / Diploma; freshers welcome.',
  },
  {
    title: 'Eyewear Consultant (EC) — Titan Eye+',
    company: 'Titan Eye+',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Bengaluru · Hyderabad · Kerala', remote: false, employmentType: 'Full-time',
    openings: 20, high: true, exp: '0–4 years', payLo: null, payHi: null,
    skills: ['Eyewear retail', 'Customer consulting', 'Store sales', 'Optometry basics'],
    requirements: [
      '0–4 years of experience.',
    ],
    description: 'Eyewear Consultant roles at Titan Eye+ in Bengaluru, Hyderabad and Kerala. 0–4 years of experience.',
  },
  {
    title: 'Store Manager — Titan Eye+',
    company: 'Titan Eye+',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Bengaluru · Hyderabad · Trivandrum', remote: false, employmentType: 'Full-time',
    openings: 6, exp: '3+ years retail', payLo: null, payHi: null,
    skills: ['Store operations', 'Retail management', 'Team leadership', 'Sales targets'],
    requirements: [
      '3+ years of retail experience.',
    ],
    description: 'Store Manager roles at Titan Eye+ in Bengaluru, Hyderabad and Trivandrum. 3+ years of retail experience.',
  },
  {
    title: 'Optometrist — Titan Eye+',
    company: 'Titan Eye+',
    category: 'Retail & Supermarkets', department: 'Retail',
    location: 'Bengaluru · Kerala', remote: false, employmentType: 'Full-time',
    openings: 6, exp: 'B.Optom / D.Optom', payLo: null, payHi: null,
    skills: ['Optometry', 'Eye testing', 'Patient care'],
    requirements: [
      'B.Optom or D.Optom.',
    ],
    description: 'Optometrist roles at Titan Eye+ in Bengaluru and Kerala. B.Optom / D.Optom.',
  },
  {
    title: 'Staff Nurse — Zypheal',
    company: 'Zypheal',
    category: 'Healthcare & Hospitals', department: 'Nursing',
    location: 'Bengaluru', remote: false, employmentType: 'Full-time',
    openings: 10, exp: '0–5 years', payLo: null, payHi: null,
    skills: ['GNM', 'B.Sc Nursing', 'Patient care', 'Ward'],
    requirements: [
      'GNM or B.Sc Nursing.',
      '0–5 years of experience.',
    ],
    description: 'Staff Nurse roles at Zypheal in Bengaluru. GNM / B.Sc Nursing, 0–5 years.',
  },
  {
    title: 'Doctor (Permanent) — Zypheal',
    company: 'Zypheal',
    category: 'Healthcare & Hospitals', department: 'Clinical',
    location: 'Bengaluru', remote: false, employmentType: 'Full-time',
    openings: 3, exp: 'Post-PG', payLo: null, payHi: null,
    skills: ['MBBS', 'MD/PG', 'Clinical care'],
    requirements: [
      'MBBS with MD/PG (post-PG).',
    ],
    description: 'Permanent doctor roles at Zypheal in Bengaluru. MBBS, MD/PG.',
  },
  {
    title: 'Sales Executive — Z V Steels',
    company: 'Z V Steels Pvt. Ltd.',
    category: 'Sales', department: 'Sales',
    location: 'Mumbai · Contractual', remote: false, employmentType: 'Contract',
    openings: 4, exp: 'Field sales', payLo: null, payHi: null,
    skills: ['B2B sales', 'Industrial / steel sales', 'Client acquisition'],
    requirements: [
      'Field sales background.',
    ],
    description: 'Contractual Sales Executive roles at Z V Steels Pvt. Ltd. in Mumbai: B2B industrial / steel sales and client acquisition.',
  },
  {
    title: 'Territory Sales Representative — Gulf Oil',
    company: 'Gulf Oil',
    category: 'Sales', department: 'Sales',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 5, exp: 'Field sales', payLo: null, payHi: null,
    skills: ['Territory sales', 'Distributor management', 'Lubricants / FMCG'],
    requirements: [
      'Field sales background.',
    ],
    description: 'Territory Sales Representative roles at Gulf Oil across India: territory sales and distributor management.',
  },
  {
    title: 'Advertising Executive — Bajaj Electricals',
    company: 'Bajaj Electricals',
    category: 'Marketing & Advertising', department: 'Marketing',
    location: 'India', remote: false, employmentType: 'Full-time',
    openings: 2, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['Advertising', 'Brand marketing', 'Campaign management'],
    requirements: [
      'Advertising / brand-marketing experience.',
    ],
    description: 'Advertising Executive roles at Bajaj Electricals: advertising, brand marketing and campaign management.',
  },
  {
    title: 'Executive – Administration — JCB India',
    company: 'JCB India',
    category: 'Operations', department: 'Administration',
    location: 'India', remote: false, employmentType: 'Full-time',
    openings: 1, exp: 'Experienced', payLo: null, payHi: null,
    skills: ['Administration', 'Office operations', 'Coordination'],
    requirements: [
      'Administration / office-operations experience.',
    ],
    description: 'Administration Executive role at JCB India: administration, office operations and coordination.',
  },
  {
    title: 'Travel Packages Sales (SOTC) — Digitide',
    company: 'Digitide Solutions',
    category: 'BPO & Customer Experience', department: 'Sales',
    location: 'Airoli · Navi Mumbai', remote: false, employmentType: 'Full-time',
    openings: 30, high: true, exp: 'Freshers & experienced', payLo: null, payHi: null,
    skills: ['Travel sales', 'Domestic & international packages', 'Upselling', 'Customer handling'],
    requirements: [
      'Freshers and experienced candidates welcome.',
    ],
    description: 'Travel package sales for the SOTC process at Digitide Solutions in Airoli, Navi Mumbai: domestic and international packages, upselling and customer handling.',
  },
  {
    title: 'Outbound Sales (Kotak Process) — Digitide',
    company: 'Digitide Solutions',
    category: 'BPO & Customer Experience', department: 'Sales',
    location: 'Pan India', remote: false, employmentType: 'Full-time',
    openings: 25, exp: 'Freshers welcome', payLo: null, payHi: null,
    skills: ['Outbound sales', 'Tele-sales', 'Banking process', 'Customer service'],
    requirements: [
      'Freshers welcome.',
    ],
    description: 'Outbound tele-sales for the Kotak banking process at Digitide Solutions. Freshers welcome.',
  },

  // ---------------- General ----------------
  {
    title: 'General application',
    category: "Don't see your role?", department: 'General',
    location: 'Any location', remote: true, employmentType: 'Full-time',
    openings: 100, exp: 'Any', payLo: null, payHi: null,
    skills: ['Your expertise'],
    requirements: ['Tell us about your expertise and we will match you to the right role.'],
    description: "Don't see your role? Tell us about your expertise and we'll match you to the right role.",
  },
];
