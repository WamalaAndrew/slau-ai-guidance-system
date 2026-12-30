import { CAREER_PATHS } from '../data/ugandaCareerDataset.ts';

export interface AlumniMentor {
  id: string;
  name: string;
  email?: string;
  graduationYear: number;
  programme: string;
  currentRole: string;
  organization: string;
  location: string;
  cluster: string;
  careerPathId: string;
  careerPathTitle: string;
  availability: 'Weekly Office Hours' | 'Bi-weekly Virtual' | 'In-Person Kampala';
  officeHoursSlots?: string[];
  focusAreas: string[];
  bio: string;
  isLiveDb?: boolean;
}

export interface MentorRequestRecord {
  id: string | number;
  mentorId: string;
  mentorName: string;
  careerPathId: string;
  cluster: string;
  goalNote: string;
  preferredFormat: string;
  status: string;
  scheduledSlot?: string;
  mentorReplyNote?: string;
  meetingLink?: string;
  respondedAt?: string | null;
  rating?: number | null;
  testimonial?: string | null;
  completedAt?: string | null;
  feedbackAt?: string | null;
  createdAt: string;
}

export const ALUMNI_MENTORS: AlumniMentor[] = [
  {
    id: 'mentor-namukasa-grace',
    name: 'Grace Namukasa',
    graduationYear: 2020,
    programme: 'BSc in Computer Science',
    currentRole: 'Senior Backend Engineer',
    organization: 'MTN Uganda (MoMo Engineering)',
    location: 'Lugogo, Kampala',
    cluster: 'ICT & Digital Economy',
    careerPathId: 'software-data-eng',
    careerPathTitle: 'Software & Data Systems Engineer',
    availability: 'Bi-weekly Virtual',
    focusAreas: ['REST APIs & Python', 'FinTech Integrations', 'Technical Interview Prep'],
    bio: 'Leads merchant settlement services at MTN MoMo and mentors Year 3 SLAU computing students preparing for industrial training.',
  },
  {
    id: 'mentor-kato-emmanuel',
    name: 'Emmanuel Kato',
    graduationYear: 2019,
    programme: 'BSc in Information Technology',
    currentRole: 'E-Government Systems Architect',
    organization: 'NITA-U (National IT Authority)',
    location: 'Kololo, Kampala',
    cluster: 'ICT & Digital Economy',
    careerPathId: 'software-data-eng',
    careerPathTitle: 'Software & Data Systems Engineer',
    availability: 'Weekly Office Hours',
    focusAreas: ['PostgreSQL & Linux', 'Public Sector ICT', 'System Security Audits'],
    bio: 'Architects citizen service integrations across Ugandan ministries and advises finalists on portfolio projects and NITA-U placements.',
  },
  {
    id: 'mentor-tumusiime-brian',
    name: 'Brian Tumusiime',
    graduationYear: 2021,
    programme: 'BSc in Accounting & Finance',
    currentRole: 'Credit & Risk Analytics Lead',
    organization: 'Stanbic Bank Uganda',
    location: 'Nakasero, Kampala',
    cluster: 'Finance, Risk & Analytics',
    careerPathId: 'business-data-analyst',
    careerPathTitle: 'Business Intelligence & Financial Analyst',
    availability: 'Bi-weekly Virtual',
    focusAreas: ['SQL & Power BI', 'Retail Credit Scoring', 'Graduate Trainee Readiness'],
    bio: 'Former SLAU top finalist helping business and computing students bridge financial modeling with automated BI dashboards.',
  },
  {
    id: 'mentor-nambi-proscovia',
    name: 'Proscovia Nambi',
    graduationYear: 2018,
    programme: 'Bachelor of Business Administration',
    currentRole: 'Revenue Intelligence Supervisor',
    organization: 'Uganda Revenue Authority (URA)',
    location: 'Nakawa, Kampala',
    cluster: 'Finance, Risk & Analytics',
    careerPathId: 'business-data-analyst',
    careerPathTitle: 'Business Intelligence & Financial Analyst',
    availability: 'In-Person Kampala',
    focusAreas: ['Tax Compliance Analytics', 'Excel Forecasting', 'Audit Reporting'],
    bio: 'Guides students targeting URA and commercial banking analytics roles through practical case studies and Excel/SQL clinics.',
  },
  {
    id: 'mentor-okello-moses',
    name: 'Moses Okello',
    graduationYear: 2019,
    programme: 'Bachelor of Procurement & Logistics',
    currentRole: 'Regional Procurement Coordinator',
    organization: 'National Agricultural Research Organisation (NARO)',
    location: 'Entebbe / Kawanda',
    cluster: 'Operations & Logistics',
    careerPathId: 'procurement-supply-lead',
    careerPathTitle: 'Procurement & Supply Chain Specialist',
    availability: 'Weekly Office Hours',
    focusAreas: ['PPDA Tendering', 'Vendor Audits', 'Agri-Supply Logistics'],
    bio: 'Specialises in public procurement compliance and cold-chain logistics across research stations in Central Uganda.',
  },
  {
    id: 'mentor-atuhaire-ruth',
    name: 'Ruth Atuhaire',
    graduationYear: 2022,
    programme: 'Bachelor of Procurement & Logistics',
    currentRole: 'Supply Chain Operations Analyst',
    organization: 'Mukwano Group Industries',
    location: 'Industrial Area, Kampala',
    cluster: 'Operations & Logistics',
    careerPathId: 'procurement-supply-lead',
    careerPathTitle: 'Procurement & Supply Chain Specialist',
    availability: 'Bi-weekly Virtual',
    focusAreas: ['Inventory Forecasting', 'ERP Operations', 'Fleet Coordination'],
    bio: 'Supports FMCG distribution and demand planning across East Africa and coaches undergraduates on operations case interviews.',
  },
  {
    id: 'mentor-nalwoga-sarah',
    name: 'Sarah Nalwoga',
    graduationYear: 2020,
    programme: 'Bachelor of Development Studies',
    currentRole: 'Monitoring & Evaluation Specialist',
    organization: 'BRAC Uganda',
    location: 'Ntinda, Kampala',
    cluster: 'Social Impact & Policy',
    careerPathId: 'development-monitoring-officer',
    careerPathTitle: 'Monitoring, Evaluation & Community Development Officer',
    availability: 'Weekly Office Hours',
    focusAreas: ['KoboToolbox Survey Design', 'Donor Impact Reports', 'SPSS Analysis'],
    bio: 'Oversees youth livelihood evaluations across 18 districts and mentors social sciences students on quantitative M&E toolkits.',
  },
  {
    id: 'mentor-ssemogerere-ivan',
    name: 'Ivan Ssemogerere',
    graduationYear: 2017,
    programme: 'Bachelor of Social Work & Social Administration',
    currentRole: 'District Programme Officer',
    organization: 'Save the Children Uganda',
    location: 'Kamwokya, Kampala',
    cluster: 'Social Impact & Policy',
    careerPathId: 'development-monitoring-officer',
    careerPathTitle: 'Monitoring, Evaluation & Community Development Officer',
    availability: 'In-Person Kampala',
    focusAreas: ['Community Mobilisation', 'Grant Proposals', 'Field Research Ethics'],
    bio: 'Partners with local government and NGO coalitions on child protection and education access programmes.',
  },
  {
    id: 'mentor-nakimuli-florence',
    name: 'Florence Nakimuli',
    graduationYear: 2019,
    programme: 'Bachelor of Guidance & Counselling',
    currentRole: 'Academic Advising & EdTech Coordinator',
    organization: 'St. Lawrence University Directorate of Quality',
    location: 'Rubaga / Mengo, Kampala',
    cluster: 'Education & Human Capital',
    careerPathId: 'edtech-guidance-educator',
    careerPathTitle: 'Curriculum Technologist & Academic Counsellor',
    availability: 'In-Person Kampala',
    focusAreas: ['Student Career Clinics', 'Moodle & LMS Workflows', 'Tracer Studies'],
    bio: 'Coordinates SLAU career readiness workshops and advises education trainees on blended learning and student mentorship.',
  },
  {
    id: 'mentor-wasswa-robert',
    name: 'Robert Wasswa',
    graduationYear: 2021,
    programme: 'Bachelor of Science with Education',
    currentRole: 'Digital Curriculum Designer',
    organization: 'Educate! Uganda',
    location: 'Bukoto, Kampala',
    cluster: 'Education & Human Capital',
    careerPathId: 'edtech-guidance-educator',
    careerPathTitle: 'Curriculum Technologist & Academic Counsellor',
    availability: 'Bi-weekly Virtual',
    focusAreas: ['Low-Bandwidth EdTech', 'Youth Entrepreneurship Syllabi', 'Facilitation'],
    bio: 'Builds mobile-friendly learning modules for Ugandan secondary schools and mentors educators transitioning into EdTech.',
  },
  {
    id: 'mentor-mugisha-daniel',
    name: 'Daniel Mugisha',
    graduationYear: 2021,
    programme: 'Bachelor of Industrial Art & Design',
    currentRole: 'Product & UI/UX Designer',
    organization: 'SafeBoda Digital Product Studio',
    location: 'Kyebando, Kampala',
    cluster: 'Creative Media & Digital Design',
    careerPathId: 'product-ux-brand-designer',
    careerPathTitle: 'Digital Product & Visual Communication Designer',
    availability: 'Bi-weekly Virtual',
    focusAreas: ['Figma Design Systems', 'Mobile Usability Testing', 'Portfolio Reviews'],
    bio: 'Designs rider and merchant interfaces for East African super-apps and runs monthly portfolio critiques for SLAU design students.',
  },
  {
    id: 'mentor-namono-sheila',
    name: 'Sheila Namono',
    graduationYear: 2020,
    programme: 'Bachelor of Journalism & Communication',
    currentRole: 'Digital Brand & Editorial Lead',
    organization: 'Vision Group Digital Studio',
    location: 'Industrial Area, Kampala',
    cluster: 'Creative Media & Digital Design',
    careerPathId: 'product-ux-brand-designer',
    careerPathTitle: 'Digital Product & Visual Communication Designer',
    availability: 'Weekly Office Hours',
    focusAreas: ['Data Journalism Infographics', 'Campaign Storytelling', 'Client Pitching'],
    bio: 'Directs multimedia editorial features and mentors journalism and art students entering Kampala digital agencies.',
  },
];

export function getAvailableMentorClusters(): string[] {
  return Array.from(new Set(CAREER_PATHS.map((c) => c.cluster)));
}

export function resolveDefaultMentorFilter(
  primaryKnnCluster?: string | null,
  topCareerPathId?: string | null,
): { cluster: string; careerPathId: string } {
  const matchedPath = CAREER_PATHS.find((c) => c.id === topCareerPathId);
  const cluster =
    primaryKnnCluster && getAvailableMentorClusters().includes(primaryKnnCluster)
      ? primaryKnnCluster
      : matchedPath?.cluster ?? 'All';
  return {
    cluster,
    careerPathId: matchedPath?.id ?? 'All',
  };
}

export interface MentorFilterCriteria {
  cluster: string;
  careerPathId?: string;
  availability?: string;
  query?: string;
  prioritizedCareerPathId?: string;
}

export function filterMentors(
  mentors: AlumniMentor[],
  criteria: MentorFilterCriteria,
): AlumniMentor[] {
  const q = (criteria.query ?? '').trim().toLowerCase();

  const filtered = mentors.filter((m) => {
    if (criteria.cluster && criteria.cluster !== 'All' && m.cluster !== criteria.cluster) {
      return false;
    }
    if (
      criteria.careerPathId &&
      criteria.careerPathId !== 'All' &&
      m.careerPathId !== criteria.careerPathId
    ) {
      return false;
    }
    if (
      criteria.availability &&
      criteria.availability !== 'All' &&
      m.availability !== criteria.availability
    ) {
      return false;
    }
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.organization.toLowerCase().includes(q) ||
      m.currentRole.toLowerCase().includes(q) ||
      m.programme.toLowerCase().includes(q) ||
      m.careerPathTitle.toLowerCase().includes(q) ||
      m.cluster.toLowerCase().includes(q) ||
      m.focusAreas.some((area) => area.toLowerCase().includes(q))
    );
  });

  const preferredPath = criteria.prioritizedCareerPathId;
  if (!preferredPath) return filtered;

  return [...filtered].sort((a, b) => {
    const aExact = a.careerPathId === preferredPath ? 0 : 1;
    const bExact = b.careerPathId === preferredPath ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return b.graduationYear - a.graduationYear;
  });
}

export function validateMentorRequestInput(
  input: {
    mentorId: string;
    goalNote: string;
    preferredFormat: string;
  },
  validMentorIds?: string[],
): { valid: boolean; error?: string } {
  const cleanId = (input.mentorId || '').trim();
  const known = validMentorIds ?? ALUMNI_MENTORS.map((m) => m.id);
  if (!cleanId || (validMentorIds ? !known.includes(cleanId) : cleanId.length < 3)) {
    return { valid: false, error: 'Please select a valid alumni mentor.' };
  }
  const trimmed = input.goalNote.trim();
  if (trimmed.length < 12) {
    return {
      valid: false,
      error: 'Please write at least 12 characters explaining what you hope to learn from this mentor.',
    };
  }
  if (trimmed.length > 600) {
    return {
      valid: false,
      error: 'Mentorship request note must be 600 characters or fewer.',
    };
  }
  if (!input.preferredFormat.trim()) {
    return { valid: false, error: 'Please choose a preferred session format.' };
  }
  return { valid: true };
}

export function validateMentorFeedbackInput(
  input: {
    mentorId: string;
    rating: number;
    testimonial: string;
  },
  validMentorIds?: string[],
): { valid: boolean; error?: string } {
  const cleanId = (input.mentorId || '').trim();
  const known = validMentorIds ?? ALUMNI_MENTORS.map((m) => m.id);
  if (!cleanId || (validMentorIds ? !known.includes(cleanId) : cleanId.length < 3)) {
    return { valid: false, error: 'Please select a valid completed mentorship session.' };
  }
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, error: 'Please select a star rating between 1 and 5.' };
  }
  const trimmed = input.testimonial.trim();
  if (trimmed.length < 15) {
    return {
      valid: false,
      error: 'Please write at least 15 characters describing your mentorship experience.',
    };
  }
  if (trimmed.length > 600) {
    return {
      valid: false,
      error: 'Testimonial must be 600 characters or fewer.',
    };
  }
  return { valid: true };
}

export function validateMentorProfileInput(input: {
  name: string;
  graduationYear: number;
  programme: string;
  currentRole: string;
  organization: string;
  location: string;
  careerPathId: string;
  availability: string;
  focusAreas: string[];
  bio: string;
}): { valid: boolean; error?: string } {
  if (!input.name || input.name.trim().length < 3) {
    return { valid: false, error: 'Enter your full name (at least 3 characters).' };
  }
  const yr = Number(input.graduationYear);
  if (!Number.isInteger(yr) || yr < 1995 || yr > new Date().getFullYear() + 1) {
    return { valid: false, error: 'Enter a valid SLAU graduation year.' };
  }
  if (!input.programme || input.programme.trim().length < 3) {
    return { valid: false, error: 'Enter your SLAU degree or diploma programme.' };
  }
  if (!input.currentRole || input.currentRole.trim().length < 2) {
    return { valid: false, error: 'Enter your current job title or role.' };
  }
  if (!input.organization || input.organization.trim().length < 2) {
    return { valid: false, error: 'Enter your current organization or employer.' };
  }
  if (!CAREER_PATHS.some((c) => c.id === input.careerPathId)) {
    return { valid: false, error: 'Select a valid SLAU career cluster alignment.' };
  }
  if (!['Weekly Office Hours', 'Bi-weekly Virtual', 'In-Person Kampala'].includes(input.availability)) {
    return { valid: false, error: 'Select a valid mentorship availability format.' };
  }
  if (!Array.isArray(input.focusAreas) || input.focusAreas.length === 0) {
    return { valid: false, error: 'Provide at least one mentorship focus area.' };
  }
  if (!input.bio || input.bio.trim().length < 15) {
    return { valid: false, error: 'Provide a short bio (at least 15 characters).' };
  }
  return { valid: true };
}

export function validateMentorResponseInput(input: {
  status: string;
  scheduledSlot: string;
  mentorReplyNote: string;
  meetingLink?: string;
}): { valid: boolean; error?: string } {
  if (!['Accepted', 'Rescheduled', 'Declined'].includes(input.status)) {
    return { valid: false, error: 'Status must be Accepted, Rescheduled, or Declined.' };
  }
  if (input.status !== 'Declined' && input.scheduledSlot.trim().length < 4) {
    return { valid: false, error: 'Provide a confirmed or proposed date/time slot (e.g., 2026-06-18 15:00 EAT).' };
  }
  if (input.mentorReplyNote.trim().length < 5) {
    return { valid: false, error: 'Add a brief response note for the student (at least 5 characters).' };
  }
  if (input.meetingLink && input.meetingLink.trim()) {
    if (!/^https?:\/\/.+/i.test(input.meetingLink.trim())) {
      return { valid: false, error: 'Meeting link must begin with https:// or http://.' };
    }
  }
  return { valid: true };
}
