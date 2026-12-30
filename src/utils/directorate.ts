import { type FacultyQuota, SLAU_FACULTIES } from '../data/ugandaCareerDataset.ts';
import { escapeCsvCell } from './surveyExport.ts';

export const FLAGGED_CGPA_THRESHOLD = 2.8;
export const CRITICAL_SKILL_GAP_THRESHOLD = 1.5;

export interface StudentCohortRecord {
  userId: number;
  displayName: string;
  email: string;
  studentNumber: string;
  faculty: string;
  programme: string;
  yearOfStudy: number;
  cgpa: number;
  topCareerPath: string;
  criticalGapCount: number;
  trackedApplicationsCount: number;
  placedCount: number;
  updatedAt: string | null;
}

export interface StudentRiskAssessment extends StudentCohortRecord {
  isAtRisk: boolean;
  riskReasons: string[];
  readinessStatus: 'Placed' | 'Flagged' | 'On Track';
}

export interface FacultyReadinessSummary {
  faculty: string;
  shortName: string;
  registeredStudents: number;
  targetPopulation: number;
  avgCgpa: number;
  flaggedCount: number;
  placedCount: number;
  trackedStudentsCount: number;
  readinessScore: number;
  baselinePlacementRate2024: number;
}

export interface NewPlacementInput {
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
  portalUrl: string;
  summary: string;
}

export function evaluateStudentRiskFlags(
  student: StudentCohortRecord,
): StudentRiskAssessment {
  const riskReasons: string[] = [];

  if (student.cgpa > 0 && student.cgpa < FLAGGED_CGPA_THRESHOLD) {
    riskReasons.push(`CGPA ${student.cgpa.toFixed(2)} below ${FLAGGED_CGPA_THRESHOLD.toFixed(2)}`);
  }
  if (student.criticalGapCount >= 2) {
    riskReasons.push(`${student.criticalGapCount} critical skill gaps (>= 1.5)`);
  }
  if (student.yearOfStudy >= 3 && student.trackedApplicationsCount === 0) {
    riskReasons.push(`Year ${student.yearOfStudy} with 0 tracked applications`);
  }

  const isAtRisk = riskReasons.length > 0 && student.placedCount === 0;
  const readinessStatus: StudentRiskAssessment['readinessStatus'] =
    student.placedCount > 0 ? 'Placed' : isAtRisk ? 'Flagged' : 'On Track';

  return {
    ...student,
    isAtRisk,
    riskReasons,
    readinessStatus,
  };
}

function shortenFacultyName(faculty: string): string {
  return faculty
    .replace('Faculty of ', '')
    .replace('Information Technology', 'IT')
    .replace('Management Sciences', 'Business')
    .replace('Social Sciences', 'Social Sci.')
    .replace('Humanities', 'Humanities')
    .replace('Industrial Art & Design', 'Art & Design');
}

export function summarizeFacultyReadiness(
  cohort: StudentCohortRecord[],
  faculties: FacultyQuota[] = SLAU_FACULTIES,
): FacultyReadinessSummary[] {
  const assessed = cohort.map(evaluateStudentRiskFlags);

  return faculties.map((fq) => {
    const members = assessed.filter((s) => s.faculty === fq.faculty);
    const count = members.length;
    const cgpaList = members.filter((m) => m.cgpa >= 1).map((m) => m.cgpa);
    const avgCgpa =
      cgpaList.length > 0
        ? Math.round((cgpaList.reduce((acc, v) => acc + v, 0) / cgpaList.length) * 100) / 100
        : 0;
    const flaggedCount = members.filter((m) => m.isAtRisk).length;
    const placedCount = members.filter((m) => m.placedCount > 0).length;
    const trackedStudentsCount = members.filter((m) => m.trackedApplicationsCount > 0).length;

    const readinessScore =
      count === 0
        ? fq.placementRate2024
        : Math.round(
            ((count - flaggedCount) / count) * 65 +
              (trackedStudentsCount / count) * 20 +
              (placedCount / count) * 15,
          );

    return {
      faculty: fq.faculty,
      shortName: shortenFacultyName(fq.faculty),
      registeredStudents: count,
      targetPopulation: fq.population,
      avgCgpa,
      flaggedCount,
      placedCount,
      trackedStudentsCount,
      readinessScore: Math.max(0, Math.min(100, readinessScore)),
      baselinePlacementRate2024: fq.placementRate2024,
    };
  });
}

export function buildAccreditationCsv(
  summaries: FacultyReadinessSummary[],
  cohort: StudentCohortRecord[],
): string {
  const assessed = cohort.map(evaluateStudentRiskFlags);
  const header = [
    'Section',
    'Faculty',
    'Student Number / Population',
    'Programme / Baseline 2024 Rate',
    'Year of Study / Tracked Students',
    'CGPA / Avg CGPA',
    'Top Career Match / Readiness Score',
    'Critical Gaps / Flagged Count',
    'Status / Risk Notes',
  ];

  const rows: string[][] = [header];

  for (const s of summaries) {
    rows.push([
      'Faculty Readiness Summary',
      s.faculty,
      `${s.registeredStudents} registered (${s.targetPopulation} cohort target)`,
      `${s.baselinePlacementRate2024}% MoES 2024 baseline`,
      `${s.trackedStudentsCount} active trackers`,
      s.avgCgpa > 0 ? s.avgCgpa.toFixed(2) : 'N/A',
      `${s.readinessScore}% readiness`,
      `${s.flaggedCount} flagged / ${s.placedCount} placed`,
      'MoES / NCHE Cohort Benchmark',
    ]);
  }

  for (const st of assessed) {
    rows.push([
      'Student Readiness Record',
      st.faculty,
      st.studentNumber || `User-${st.userId}`,
      st.programme,
      `Year ${st.yearOfStudy}`,
      st.cgpa > 0 ? st.cgpa.toFixed(2) : 'N/A',
      st.topCareerPath || 'Pending Assessment',
      `${st.criticalGapCount} critical gaps`,
      st.riskReasons.length > 0 ? `${st.readinessStatus}: ${st.riskReasons.join('; ')}` : st.readinessStatus,
    ]);
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function validateNewPlacementInput(input: NewPlacementInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (!input.title || input.title.trim().length < 4) {
    errors.title = 'Enter a descriptive placement role title (at least 4 characters).';
  }
  if (!input.organization || input.organization.trim().length < 2) {
    errors.organization = 'Host organization name is required.';
  }
  if (!input.location || input.location.trim().length < 2) {
    errors.location = 'Location (e.g., Kololo, Kampala) is required.';
  }
  if (!input.sector || input.sector.trim().length < 2) {
    errors.sector = 'Industry sector is required.';
  }
  if (!input.duration || input.duration.trim().length < 2) {
    errors.duration = 'Duration (e.g., 3–6 Months) is required.';
  }
  if (!input.stipendUgx || input.stipendUgx.trim().length < 2) {
    errors.stipendUgx = 'Specify monthly stipend or Unpaid / Allowance details.';
  }
  if (!Number.isFinite(input.minCgpa) || input.minCgpa < 1.0 || input.minCgpa > 5.0) {
    errors.minCgpa = 'Minimum CGPA must be between 1.00 and 5.00.';
  }
  if (!Array.isArray(input.careerPathIds) || input.careerPathIds.length === 0) {
    errors.careerPathIds = 'Select at least one target career path.';
  }
  if (!Array.isArray(input.requiredSkills) || input.requiredSkills.length === 0) {
    errors.requiredSkills = 'Add at least one required skill tag.';
  }
  if (!input.applicationWindow || input.applicationWindow.trim().length < 3) {
    errors.applicationWindow = 'Application window or intake cohort is required.';
  }
  if (!/^https?:\/\/.+/i.test(input.portalUrl.trim())) {
    errors.portalUrl = 'Application URL must start with http:// or https://.';
  }
  if (!input.summary || input.summary.trim().length < 10) {
    errors.summary = 'Provide a short role description (at least 10 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function slugifyPlacementTitle(title: string, organization: string): string {
  const base = `${organization}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Date.now().toString(36).slice(-4);
  return `${base || 'slau-placement'}-${suffix}`;
}
