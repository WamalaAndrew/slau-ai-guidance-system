export interface CareerPathSpec {
  id: string;
  title: string;
  cluster: string;
  sector: string;
  faculties: string[];
  minCgpa: number;
  riasecIdeal: Record<'R' | 'I' | 'A' | 'S' | 'E' | 'C', number>;
  requiredSkills: Record<string, number>;
  keywords: string[];
  ubosDemandIndex: number; // 0-100 UBOS (2024) labour demand indicator
  moesPlacementRate: number; // % MoES (2023) graduate absorption rate within 12 months
  medianStarterUgx: string;
  description: string;
}

export interface WorkPlacementOpportunity {
  id: string;
  title: string;
  organization: string;
  location: string;
  sector: string;
  type: 'Internship' | 'Graduate Trainee' | 'Industrial Training' | 'Entry-Level Role';
  careerPathIds: string[];
  duration: string;
  stipendUgx: string;
  minCgpa: number;
  requiredSkills: string[];
  applicationWindow: string;
  applicationDeadline?: string;
  approvalStatus?: string;
  employerContactEmail?: string;
  source?: string;
  portalUrl: string;
  summary: string;
}

export interface FacultyQuota {
  faculty: string;
  population: number;
  sampleSize: number;
  programmes: string[];
  placementRate2024: number;
}

export const SLAU_FACULTIES: FacultyQuota[] = [
  {
    faculty: 'Faculty of Computing & Information Technology',
    population: 1180,
    sampleSize: 87,
    programmes: [
      'BSc in Computer Science',
      'BSc in Information Technology',
      'Bachelor of Software Engineering',
      'Diploma in Information Technology',
    ],
    placementRate2024: 74,
  },
  {
    faculty: 'Faculty of Business & Management Sciences',
    population: 1450,
    sampleSize: 107,
    programmes: [
      'Bachelor of Business Administration',
      'Bachelor of Procurement & Logistics',
      'Bachelor of Human Resource Management',
      'BSc in Accounting & Finance',
    ],
    placementRate2024: 68,
  },
  {
    faculty: 'Faculty of Arts & Social Sciences',
    population: 920,
    sampleSize: 68,
    programmes: [
      'Bachelor of Development Studies',
      'Bachelor of Journalism & Communication',
      'Bachelor of Social Work & Social Administration',
      'Bachelor of Public Administration',
    ],
    placementRate2024: 61,
  },
  {
    faculty: 'Faculty of Education & Humanities',
    population: 810,
    sampleSize: 60,
    programmes: [
      'Bachelor of Arts with Education',
      'Bachelor of Science with Education',
      'Bachelor of Guidance & Counselling',
    ],
    placementRate2024: 72,
  },
  {
    faculty: 'Faculty of Industrial Art & Design',
    population: 640,
    sampleSize: 48,
    programmes: [
      'Bachelor of Industrial Art & Design',
      'Bachelor of Fashion & Textile Design',
      'Bachelor of Interior & Visual Communication',
    ],
    placementRate2024: 64,
  },
];

export const SKILL_DIMENSIONS = [
  'Data & Quantitative Analysis',
  'Software & Systems Engineering',
  'Financial & Business Acumen',
  'Communication & Advocacy',
  'Project Management & Leadership',
  'Research & Critical Inquiry',
  'Creative & Visual Design',
  'Community & Client Engagement',
] as const;

export const RIASEC_DEFINITIONS: Array<{
  code: 'R' | 'I' | 'A' | 'S' | 'E' | 'C';
  name: string;
  summary: string;
}> = [
  { code: 'R', name: 'Realistic', summary: 'Hands-on technical tools, systems, fieldwork, and tangible problem solving.' },
  { code: 'I', name: 'Investigative', summary: 'Research, data modeling, diagnostics, software logic, and analytical inquiry.' },
  { code: 'A', name: 'Artistic', summary: 'Visual design, media storytelling, branding, and original creative production.' },
  { code: 'S', name: 'Social', summary: 'Teaching, counselling, public health, community mobilisation, and mentoring.' },
  { code: 'E', name: 'Enterprising', summary: 'Management, entrepreneurship, procurement, sales strategy, and leadership.' },
  { code: 'C', name: 'Conventional', summary: 'Accounting, auditing, compliance, records management, and structured operations.' },
];

export const CAREER_PATHS: CareerPathSpec[] = [
  {
    id: 'software-data-eng',
    title: 'Software & Data Systems Engineer',
    cluster: 'ICT & Digital Economy',
    sector: 'Information Technology & FinTech',
    faculties: ['Faculty of Computing & Information Technology'],
    minCgpa: 3.0,
    riasecIdeal: { R: 4, I: 5, A: 2, S: 2, E: 3, C: 4 },
    requiredSkills: {
      'Data & Quantitative Analysis': 4,
      'Software & Systems Engineering': 5,
      'Financial & Business Acumen': 2,
      'Communication & Advocacy': 3,
      'Project Management & Leadership': 3,
      'Research & Critical Inquiry': 4,
      'Creative & Visual Design': 2,
      'Community & Client Engagement': 2,
    },
    keywords: ['software', 'python', 'web', 'data', 'ai', 'fintech', 'cloud', 'systems', 'coding'],
    ubosDemandIndex: 89,
    moesPlacementRate: 78,
    medianStarterUgx: 'UGX 1.8M – 3.2M / month',
    description: 'Designs backend services, enterprise web applications, and data pipelines for telecoms, banks, and Kampala tech hubs.',
  },
  {
    id: 'business-data-analyst',
    title: 'Business Intelligence & Financial Analyst',
    cluster: 'Finance, Risk & Analytics',
    sector: 'Banking, Insurance & Advisory',
    faculties: [
      'Faculty of Business & Management Sciences',
      'Faculty of Computing & Information Technology',
    ],
    minCgpa: 3.2,
    riasecIdeal: { R: 2, I: 5, A: 1, S: 2, E: 4, C: 5 },
    requiredSkills: {
      'Data & Quantitative Analysis': 5,
      'Software & Systems Engineering': 3,
      'Financial & Business Acumen': 5,
      'Communication & Advocacy': 4,
      'Project Management & Leadership': 3,
      'Research & Critical Inquiry': 4,
      'Creative & Visual Design': 1,
      'Community & Client Engagement': 3,
    },
    keywords: ['finance', 'accounting', 'analytics', 'excel', 'audit', 'banking', 'risk', 'tax'],
    ubosDemandIndex: 84,
    moesPlacementRate: 73,
    medianStarterUgx: 'UGX 1.5M – 2.8M / month',
    description: 'Analyses revenue performance, credit risk, and UBOS market indicators to guide commercial banking and corporate decisions.',
  },
  {
    id: 'procurement-supply-lead',
    title: 'Procurement & Supply Chain Specialist',
    cluster: 'Operations & Logistics',
    sector: 'Logistics, Manufacturing & NGOs',
    faculties: ['Faculty of Business & Management Sciences'],
    minCgpa: 2.8,
    riasecIdeal: { R: 3, I: 3, A: 1, S: 3, E: 4, C: 5 },
    requiredSkills: {
      'Data & Quantitative Analysis': 3,
      'Software & Systems Engineering': 2,
      'Financial & Business Acumen': 4,
      'Communication & Advocacy': 4,
      'Project Management & Leadership': 4,
      'Research & Critical Inquiry': 3,
      'Creative & Visual Design': 1,
      'Community & Client Engagement': 4,
    },
    keywords: ['procurement', 'logistics', 'supply', 'vendor', 'operations', 'inventory', 'contract'],
    ubosDemandIndex: 79,
    moesPlacementRate: 71,
    medianStarterUgx: 'UGX 1.3M – 2.4M / month',
    description: 'Manages vendor sourcing, PPDA compliance, fleet logistics, and humanitarian supply chains across East Africa.',
  },
  {
    id: 'development-monitoring-officer',
    title: 'Monitoring, Evaluation & Community Development Officer',
    cluster: 'Social Impact & Policy',
    sector: 'NGOs, Public Sector & International Agencies',
    faculties: [
      'Faculty of Arts & Social Sciences',
      'Faculty of Education & Humanities',
    ],
    minCgpa: 2.8,
    riasecIdeal: { R: 2, I: 4, A: 2, S: 5, E: 3, C: 3 },
    requiredSkills: {
      'Data & Quantitative Analysis': 4,
      'Software & Systems Engineering': 2,
      'Financial & Business Acumen': 2,
      'Communication & Advocacy': 5,
      'Project Management & Leadership': 4,
      'Research & Critical Inquiry': 5,
      'Creative & Visual Design': 2,
      'Community & Client Engagement': 5,
    },
    keywords: ['ngo', 'community', 'kobotoolbox', 'research', 'development', 'social', 'monitoring', 'policy'],
    ubosDemandIndex: 81,
    moesPlacementRate: 69,
    medianStarterUgx: 'UGX 1.4M – 2.7M / month',
    description: 'Designs field surveys (KoboToolbox), evaluates community impact programmes, and coordinates district stakeholder reporting.',
  },
  {
    id: 'edtech-guidance-educator',
    title: 'Curriculum Technologist & Academic Counsellor',
    cluster: 'Education & Human Capital',
    sector: 'Education & EdTech Institutions',
    faculties: [
      'Faculty of Education & Humanities',
      'Faculty of Computing & Information Technology',
    ],
    minCgpa: 2.8,
    riasecIdeal: { R: 2, I: 3, A: 3, S: 5, E: 3, C: 3 },
    requiredSkills: {
      'Data & Quantitative Analysis': 3,
      'Software & Systems Engineering': 3,
      'Financial & Business Acumen': 2,
      'Communication & Advocacy': 5,
      'Project Management & Leadership': 4,
      'Research & Critical Inquiry': 4,
      'Creative & Visual Design': 3,
      'Community & Client Engagement': 5,
    },
    keywords: ['teaching', 'education', 'counselling', 'curriculum', 'mentoring', 'elearning', 'youth'],
    ubosDemandIndex: 76,
    moesPlacementRate: 75,
    medianStarterUgx: 'UGX 1.1M – 2.1M / month',
    description: 'Combines pedagogical practice, student career mentorship, and digital learning platforms for secondary and tertiary institutions.',
  },
  {
    id: 'product-ux-brand-designer',
    title: 'Digital Product & Visual Communication Designer',
    cluster: 'Creative Media & Digital Design',
    sector: 'Media, Advertising & Digital Agencies',
    faculties: [
      'Faculty of Industrial Art & Design',
      'Faculty of Arts & Social Sciences',
      'Faculty of Computing & Information Technology',
    ],
    minCgpa: 2.6,
    riasecIdeal: { R: 3, I: 3, A: 5, S: 3, E: 3, C: 2 },
    requiredSkills: {
      'Data & Quantitative Analysis': 2,
      'Software & Systems Engineering': 3,
      'Financial & Business Acumen': 2,
      'Communication & Advocacy': 4,
      'Project Management & Leadership': 3,
      'Research & Critical Inquiry': 3,
      'Creative & Visual Design': 5,
      'Community & Client Engagement': 4,
    },
    keywords: ['design', 'ui', 'ux', 'branding', 'media', 'journalism', 'graphics', 'art', 'communication'],
    ubosDemandIndex: 74,
    moesPlacementRate: 67,
    medianStarterUgx: 'UGX 1.2M – 2.5M / month',
    description: 'Crafts user interfaces, brand systems, and multimedia campaigns for startups, media houses, and creative studios in Kampala.',
  },
];

export const WORK_PLACEMENTS: WorkPlacementOpportunity[] = [
  {
    id: 'nita-u-ict-intern',
    title: 'Software & E-Government Systems Intern',
    organization: 'NITA-U (National Information Technology Authority)',
    location: 'Kololo, Kampala',
    sector: 'Public Sector ICT',
    type: 'Internship',
    careerPathIds: ['software-data-eng'],
    duration: '3–6 Months',
    stipendUgx: 'UGX 650,000 / month',
    minCgpa: 3.2,
    requiredSkills: ['Python', 'REST APIs', 'PostgreSQL', 'Linux'],
    applicationWindow: 'May – August 2026 Cohort',
    portalUrl: 'https://www.nita.go.ug/careers',
    summary: 'Supports digital public infrastructure integration, cybersecurity testing, and citizen service portal maintenance.',
  },
  {
    id: 'stanbic-grad-analyst',
    title: 'Graduate Data & Risk Trainee',
    organization: 'Stanbic Bank Uganda',
    location: 'Nakasero, Kampala',
    sector: 'Banking & FinTech',
    type: 'Graduate Trainee',
    careerPathIds: ['business-data-analyst', 'software-data-eng'],
    duration: '12 Months',
    stipendUgx: 'UGX 1,800,000 / month',
    minCgpa: 3.5,
    requiredSkills: ['SQL', 'Financial Modeling', 'Python / R', 'Risk Analytics'],
    applicationWindow: 'March – June 2026',
    portalUrl: 'https://www.stanbicbank.co.ug/uganda/personal/about-us/careers',
    summary: 'Rotational programme across retail credit risk, treasury analytics, and digital mobile banking squads.',
  },
  {
    id: 'mtn-momo-eng',
    title: 'FinTech & Mobile Money API Placement',
    organization: 'MTN Uganda (MoMo Engineering)',
    location: 'Lugogo, Kampala',
    sector: 'Telecoms & FinTech',
    type: 'Industrial Training',
    careerPathIds: ['software-data-eng', 'business-data-analyst'],
    duration: '4 Months',
    stipendUgx: 'UGX 850,000 / month',
    minCgpa: 3.0,
    requiredSkills: ['Python', 'React', 'API Integration', 'Data Quality'],
    applicationWindow: 'June – September 2026',
    portalUrl: 'https://www.mtn.co.ug/careers',
    summary: 'Hands-on industrial placement building merchant onboarding dashboards and automated transaction reconciliation.',
  },
  {
    id: 'ura-analytics-trainee',
    title: 'Tax Compliance & Business Analytics Intern',
    organization: 'Uganda Revenue Authority (URA)',
    location: 'Nakawa, Kampala',
    sector: 'Public Finance & Advisory',
    type: 'Internship',
    careerPathIds: ['business-data-analyst', 'procurement-supply-lead'],
    duration: '6 Months',
    stipendUgx: 'UGX 700,000 / month',
    minCgpa: 3.1,
    requiredSkills: ['Accounting', 'Excel / BI', 'Data Cleaning', 'Compliance'],
    applicationWindow: 'April – July 2026',
    portalUrl: 'https://www.ura.go.ug/en/careers/',
    summary: 'Assists customs valuation, e-tax taxpayer support, and revenue trend reporting.',
  },
  {
    id: 'brac-me-intern',
    title: 'Monitoring, Evaluation & KoboToolbox Field Intern',
    organization: 'BRAC Uganda',
    location: 'Ntinda, Kampala & Central Region',
    sector: 'International Development & NGO',
    type: 'Internship',
    careerPathIds: ['development-monitoring-officer'],
    duration: '6 Months',
    stipendUgx: 'UGX 750,000 / month',
    minCgpa: 2.8,
    requiredSkills: ['KoboToolbox', 'Survey Design', 'Report Writing', 'Community Outreach'],
    applicationWindow: 'Rolling 2026 Intake',
    portalUrl: 'https://www.bracugandabankltd.com/careers/',
    summary: 'Executes household baseline data collection, youth livelihood audits, and qualitative focus group synthesis.',
  },
  {
    id: 'naro-supply-associate',
    title: 'Procurement & Agri-Supply Operations Trainee',
    organization: 'National Agricultural Research Organisation (NARO)',
    location: 'Entebbe / Kawanda',
    sector: 'Logistics & Public Research',
    type: 'Entry-Level Role',
    careerPathIds: ['procurement-supply-lead'],
    duration: '12 Months',
    stipendUgx: 'UGX 1,350,000 / month',
    minCgpa: 2.9,
    requiredSkills: ['PPDA Procurement', 'Inventory Systems', 'Vendor Evaluation', 'Budgeting'],
    applicationWindow: 'May 2026 Cohort',
    portalUrl: 'https://naro.go.ug/opportunities/',
    summary: 'Coordinates laboratory equipment tenders, seed distribution logistics, and supplier performance reviews.',
  },
  {
    id: 'slau-edtech-fellow',
    title: 'Academic Advising & Digital Learning Fellow',
    organization: 'St. Lawrence University Career & Quality Directorate',
    location: 'Rubaga / Mengo, Kampala',
    sector: 'Higher Education & Counselling',
    type: 'Graduate Trainee',
    careerPathIds: ['edtech-guidance-educator', 'development-monitoring-officer'],
    duration: '9 Months',
    stipendUgx: 'UGX 950,000 / month',
    minCgpa: 3.0,
    requiredSkills: ['Career Counselling', 'LMS Administration', 'Student Workshops', 'Data Tracking'],
    applicationWindow: 'January & August Semesters',
    portalUrl: 'https://slau.ac.ug/careers/',
    summary: 'Supports faculty career clinics, graduate tracer surveys, and low-bandwidth digital orientation modules.',
  },
  {
    id: 'vision-creative-intern',
    title: 'Visual Communication & Digital Media Placement',
    organization: 'Vision Group Digital Studio',
    location: 'Industrial Area, Kampala',
    sector: 'Media & Creative Design',
    type: 'Industrial Training',
    careerPathIds: ['product-ux-brand-designer'],
    duration: '3–4 Months',
    stipendUgx: 'UGX 550,000 / month',
    minCgpa: 2.7,
    requiredSkills: ['UI/UX Prototyping', 'Editorial Layout', 'Brand Systems', 'Storytelling'],
    applicationWindow: 'April – August 2026',
    portalUrl: 'https://www.visiongroup.co.ug/careers/',
    summary: 'Designs interactive infographics, mobile news layouts, and campaign collateral across print and web.',
  },
];

export const RESEARCH_BENCHMARKS = {
  university: 'St. Lawrence University, Kampala, Uganda',
  researcher: 'Nsamba Mulushid',
  studyPeriod: 'January – April 2026',
  legalFramework: "Uganda Data Protection and Privacy Act (2019)",
  totalPopulation: 5000,
  targetSampleSize: 370,
  confidenceLevel: '95% (Krejcie & Morgan, 1970)',
  qualitativeInterviews: {
    careerCounsellors: 10,
    academicStaff: 5,
    keyChallenges: [
      'High student-to-counsellor ratio (>450:1) limiting personalised one-on-one placement advice.',
      'Disconnected academic transcript records and Uganda labour market internship openings.',
      'Delayed identification of practical skill gaps prior to Year 3 industrial training.',
      'Limited access to desktop computers and intermittent mobile bandwidth off-campus.',
    ],
  },
  secondarySources: [
    'Uganda Bureau of Statistics (UBOS, 2024) — National Labour Force & Graduate Employment Survey',
    'Ministry of Education and Sports (MoES, 2023) — Higher Education Tracer & Placement Dataset',
    'St. Lawrence University Programme Curricula & Academic Transcript Archives (2021–2025)',
  ],
  developmentPhases: [
    { phase: 'Phase 1', title: 'Requirements Analysis', timeline: 'Jan 2026', summary: 'Google Forms / KoboToolbox surveys (n=370), 10 counsellor & 5 staff interviews, literature audit.' },
    { phase: 'Phase 2', title: 'System Design', timeline: 'Feb 2026', summary: 'Three-tier architecture, PostgreSQL schema, low-bandwidth UI wireframes, hybrid ML pipeline.' },
    { phase: 'Phase 3', title: 'Implementation', timeline: 'Feb – Mar 2026', summary: 'React.js frontend, Python ML recommendation engine, REST API, DPPA (2019) privacy controls.' },
    { phase: 'Phase 4', title: 'Testing & Validation', timeline: 'Mar – Apr 2026', summary: 'Unit & integration tests, UAT with SLAU students, confusion-matrix accuracy benchmarking.' },
    { phase: 'Phase 5', title: 'Deployment & Pilot', timeline: 'Apr 2026', summary: 'Cloud deployment and live pilot with stratified St. Lawrence University cohorts.' },
  ],
};
