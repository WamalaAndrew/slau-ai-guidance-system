export interface AcademicAssessmentInput {
  applicationId: number;
  supervisorName: string;
  faculty: string;
  logbookScore: number;
  workplaceEvalScore: number;
  oralDefenseScore: number;
  academicRemarks: string;
  approvedForRegistrar: boolean;
}

export interface IndustrialGradeSheetRow {
  studentName: string;
  studentNumber: string;
  faculty: string;
  programme: string;
  organization: string;
  placementTitle: string;
  loggedHours: number;
  logbookScore: number;
  workplaceEvalScore: number;
  oralDefenseScore: number;
  totalScore: number;
  letterGrade: string;
  approvedForRegistrar: boolean;
  supervisorName: string;
}

export function computeWorkplaceScoreFromEval(evalRatings: {
  attendanceRating: number;
  technicalRating: number;
  teamworkRating: number;
}): number {
  const sum =
    Math.max(0, Math.min(5, Number(evalRatings.attendanceRating) || 0)) +
    Math.max(0, Math.min(5, Number(evalRatings.technicalRating) || 0)) +
    Math.max(0, Math.min(5, Number(evalRatings.teamworkRating) || 0));
  return Math.round((sum / 15) * 40 * 10) / 10;
}

export function computeTotalTrainingScore(scores: {
  logbookScore: number;
  workplaceEvalScore: number;
  oralDefenseScore: number;
}): number {
  const log = Math.max(0, Math.min(40, Number(scores.logbookScore) || 0));
  const work = Math.max(0, Math.min(40, Number(scores.workplaceEvalScore) || 0));
  const oral = Math.max(0, Math.min(20, Number(scores.oralDefenseScore) || 0));
  return Math.round(Math.min(100, log + work + oral) * 10) / 10;
}

export function scoreToSlauGrade(totalScore: number): string {
  if (totalScore >= 80) return 'A';
  if (totalScore >= 75) return 'B+';
  if (totalScore >= 70) return 'B';
  if (totalScore >= 65) return 'C+';
  if (totalScore >= 60) return 'C';
  if (totalScore >= 55) return 'D+';
  if (totalScore >= 50) return 'D';
  return 'F';
}

export function validateAcademicAssessmentInput(
  input: Partial<AcademicAssessmentInput>,
): { valid: boolean; error?: string } {
  if (!Number.isInteger(input.applicationId) || (input.applicationId ?? 0) <= 0) {
    return { valid: false, error: 'Select a valid tracked student placement.' };
  }
  if (!input.supervisorName || input.supervisorName.trim().length < 3) {
    return { valid: false, error: 'Academic supervisor name must be at least 3 characters.' };
  }
  if (!input.faculty || !input.faculty.trim()) {
    return { valid: false, error: 'Faculty name is required.' };
  }
  const log = Number(input.logbookScore);
  const work = Number(input.workplaceEvalScore);
  const oral = Number(input.oralDefenseScore);
  if (!Number.isFinite(log) || log < 0 || log > 40) {
    return { valid: false, error: 'Logbook assessment score must be between 0 and 40.' };
  }
  if (!Number.isFinite(work) || work < 0 || work > 40) {
    return { valid: false, error: 'Workplace evaluation score must be between 0 and 40.' };
  }
  if (!Number.isFinite(oral) || oral < 0 || oral > 20) {
    return { valid: false, error: 'Oral/campus visit defense score must be between 0 and 20.' };
  }
  return { valid: true };
}

function escapeCsvField(raw: unknown): string {
  const s = String(raw ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildIndustrialTrainingGradeCsv(rows: IndustrialGradeSheetRow[]): string {
  const headers = [
    'Student Name',
    'Registration No',
    'Faculty',
    'Programme',
    'Host Organization',
    'Placement Title',
    'Verified Hours',
    'Logbook (40)',
    'Workplace Eval (40)',
    'Oral Defense (20)',
    'Total (100)',
    'SLAU Grade',
    'Registrar Status',
    'Academic Supervisor',
  ];
  const lines = [headers.map(escapeCsvField).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.studentName,
        r.studentNumber || 'Pending',
        r.faculty,
        r.programme,
        r.organization,
        r.placementTitle,
        r.loggedHours,
        r.logbookScore.toFixed(1),
        r.workplaceEvalScore.toFixed(1),
        r.oralDefenseScore.toFixed(1),
        r.totalScore.toFixed(1),
        r.letterGrade,
        r.approvedForRegistrar ? 'Approved for Registrar' : 'Draft',
        r.supervisorName,
      ]
        .map(escapeCsvField)
        .join(','),
    );
  }
  return lines.join('\r\n');
}
