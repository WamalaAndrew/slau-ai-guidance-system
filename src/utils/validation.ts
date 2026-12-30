import { RIASEC_DEFINITIONS, SKILL_DIMENSIONS } from '../data/ugandaCareerDataset.ts';

export interface StudentAssessmentForm {
  studentNumber: string;
  faculty: string;
  programme: string;
  yearOfStudy: number;
  cgpa: number;
  coreGrades: Record<string, string>;
  skills: Record<string, number>;
  interests: string[];
  extracurriculars: string[];
  aspirations: string;
  riasecScores: Record<'R' | 'I' | 'A' | 'S' | 'E' | 'C', number>;
  privacyConsentAccepted: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const GRADE_POINT_MAP: Record<string, number> = {
  A: 5.0,
  'B+': 4.5,
  B: 4.0,
  'C+': 3.5,
  C: 3.0,
  'D+': 2.5,
  D: 2.0,
  F: 0.0,
};

export function gradeLetterToPoints(grade: string): number {
  return GRADE_POINT_MAP[grade.trim().toUpperCase()] ?? 3.0;
}

export function computeAverageCoreGradePoints(coreGrades: Record<string, string>): number {
  const entries = Object.values(coreGrades).filter((g) => g.trim().length > 0);
  if (entries.length === 0) return 0;
  const total = entries.reduce((sum, g) => sum + gradeLetterToPoints(g), 0);
  return Math.round((total / entries.length) * 100) / 100;
}

export const FACULTY_CORE_COURSES: Record<string, string[]> = {
  'Faculty of Computing & Information Technology': [
    'Data Structures & Algorithms',
    'Database Management Systems',
    'Research Methods & Statistics',
  ],
  'Faculty of Business & Management Sciences': [
    'Financial Accounting & Reporting',
    'Quantitative Business Methods',
    'Corporate Finance & Taxation',
  ],
  'Faculty of Arts & Social Sciences': [
    'Social Research Methods',
    'Development Economics & Policy',
    'Communication & Advocacy Skills',
  ],
  'Faculty of Education & Humanities': [
    'Curriculum Design & Pedagogy',
    'Educational Psychology & Counselling',
    'Instructional Technology',
  ],
  'Faculty of Industrial Art & Design': [
    'Visual Communication & Studio',
    'UI/UX & Product Prototyping',
    'Design History & Typography',
  ],
};

export function createEmptyStudentProfile(): StudentAssessmentForm {
  return {
    studentNumber: '',
    faculty: '',
    programme: '',
    yearOfStudy: 0,
    cgpa: 0,
    coreGrades: {},
    skills: {},
    interests: [],
    extracurriculars: [],
    aspirations: '',
    riasecScores: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
    privacyConsentAccepted: false,
  };
}

export const EMPTY_STUDENT_PROFILE: StudentAssessmentForm = createEmptyStudentProfile();

export function getTopRiasecCode(
  scores: Record<'R' | 'I' | 'A' | 'S' | 'E' | 'C', number>,
): string {
  const hasAny = RIASEC_DEFINITIONS.some((item) => (scores[item.code] ?? 0) >= 1);
  if (!hasAny) return '---';
  const ordered = [...RIASEC_DEFINITIONS]
    .sort((a, b) => (scores[b.code] ?? 0) - (scores[a.code] ?? 0))
    .slice(0, 3)
    .map((item) => item.code);
  return ordered.join('');
}

export function validateStudentAssessment(input: StudentAssessmentForm): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.faculty.trim()) {
    errors.faculty = 'Select your faculty at St. Lawrence University.';
  }
  if (!input.programme.trim()) {
    errors.programme = 'Select your degree or diploma programme.';
  }
  if (!Number.isFinite(input.yearOfStudy) || input.yearOfStudy < 1 || input.yearOfStudy > 4) {
    errors.yearOfStudy = 'Select your current year of study (Year 1 – Year 4).';
  }
  if (!Number.isFinite(input.cgpa) || input.cgpa < 1.0 || input.cgpa > 5.0) {
    errors.cgpa = 'Enter your CGPA on the Ugandan 5.0 scale (1.00 – 5.00).';
  }
  const gradeValues = Object.values(input.coreGrades);
  if (input.faculty.trim() && (gradeValues.length === 0 || gradeValues.some((g) => !g.trim()))) {
    errors.coreGrades = 'Select a grade (A – D) for each core course listed.';
  }
  if (input.interests.length === 0) {
    errors.interests = 'Select at least one career interest area.';
  }
  if (input.aspirations.trim().length < 8) {
    errors.aspirations = 'Describe your career aspirations (at least 8 characters).';
  }
  for (const skill of SKILL_DIMENSIONS) {
    const val = input.skills[skill];
    if (!Number.isFinite(val) || val < 1 || val > 5) {
      errors.skills = 'Rate all 8 skill competencies on the 1–5 scale.';
      break;
    }
  }
  for (const item of RIASEC_DEFINITIONS) {
    const val = input.riasecScores[item.code];
    if (!Number.isFinite(val) || val < 1 || val > 5) {
      errors.riasecScores = 'Rate all 6 RIASEC personality dimensions on the 1–5 scale.';
      break;
    }
  }
  if (!input.privacyConsentAccepted) {
    errors.privacyConsentAccepted =
      'Consent under Uganda Data Protection and Privacy Act (2019) is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface AppendixASurveyForm {
  respondentRole: 'Student' | 'Career Counsellor' | 'Academic Staff';
  faculty: string;
  yearOfStudy: number;
  cgpaBand: string;
  receivedGuidance: 'Yes, regularly' | 'Once or twice' | 'Never';
  satisfactionRating: number;
  placementChallenge: string;
  desiredSupport: string;
  skillRatings?: Record<string, number>;
  privacyConsent: boolean;
}

export function validateAppendixASurvey(input: AppendixASurveyForm): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.faculty.trim()) {
    errors.faculty = 'Select a faculty.';
  }
  if (input.satisfactionRating < 1 || input.satisfactionRating > 5) {
    errors.satisfactionRating = 'Satisfaction rating must be between 1 and 5.';
  }
  if (input.skillRatings) {
    for (const val of Object.values(input.skillRatings)) {
      if (!Number.isFinite(val) || val < 1 || val > 5) {
        errors.skillRatings = 'Skill category ratings must be between 1 and 5.';
        break;
      }
    }
  }
  if (input.placementChallenge.trim().length < 5) {
    errors.placementChallenge = 'Specify the primary placement challenge.';
  }
  if (input.desiredSupport.trim().length < 5) {
    errors.desiredSupport = 'Specify the desired career guidance support.';
  }
  if (!input.privacyConsent) {
    errors.privacyConsent = 'Consent to anonymous academic research storage is required.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function calculateKrejcieMorganSample(population: number): number {
  // Standard Krejcie & Morgan (1970) formula at 95% confidence (chi2 = 3.841, p = 0.5, d = 0.05)
  if (population <= 0) return 0;
  const chi2 = 3.841;
  const p = 0.5;
  const d = 0.05;
  const numerator = chi2 * population * p * (1 - p);
  const denominator = d * d * (population - 1) + chi2 * p * (1 - p);
  return Math.round(numerator / denominator);
}
