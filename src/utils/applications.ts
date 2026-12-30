export const APPLICATION_STAGES = [
  'Saved',
  'Introduction Letter Requested',
  'Applied',
  'Interviewing',
  'Placed',
  'Rejected',
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export interface PlacementApplicationRecord {
  id: number | string;
  placementId: string;
  title: string;
  organization: string;
  location: string;
  sector: string;
  stage: ApplicationStage;
  supervisorName: string;
  supervisorEmail: string;
  startDate: string;
  endDate: string;
  notes: string;
  supervisorToken: string;
  letterGeneratedAt: string | null;
  updatedAt: string | null;
  createdAt: string | null;
}

export type LogbookSupervisorStatus = 'Pending' | 'Approved' | 'Needs Revision';

export interface InternshipLogbookEntry {
  id: number | string;
  applicationId: number | string;
  weekNumber: number;
  tasksCompleted: string;
  skillsApplied: string;
  hoursLogged: number;
  supervisorStatus: LogbookSupervisorStatus;
  supervisorComment: string;
  reviewedAt: string | null;
  createdAt: string | null;
}

export interface EmployerEvaluationRecord {
  id?: number | string;
  applicationId: number | string;
  supervisorName: string;
  supervisorRole: string;
  organization: string;
  attendanceRating: number;
  technicalRating: number;
  teamworkRating: number;
  feedbackSummary: string;
  recommendForHire: boolean;
  submittedAt: string | null;
}

export interface PlacementNotificationRecord {
  id: number | string;
  placementId: string;
  title: string;
  organization: string;
  matchReason: string;
  isRead: boolean;
  createdAt: string | null;
}

export interface ValidationOutcome {
  valid: boolean;
  error?: string;
}

export function isValidApplicationStage(stage: string): stage is ApplicationStage {
  return (APPLICATION_STAGES as readonly string[]).includes(stage);
}

export function validateLogbookEntry(input: {
  weekNumber: number;
  tasksCompleted: string;
  skillsApplied: string;
  hoursLogged: number;
}): ValidationOutcome {
  if (!Number.isInteger(input.weekNumber) || input.weekNumber < 1 || input.weekNumber > 24) {
    return { valid: false, error: 'Week number must be an integer between 1 and 24.' };
  }
  if (!input.tasksCompleted || input.tasksCompleted.trim().length < 10) {
    return {
      valid: false,
      error: 'Describe tasks completed in at least 10 characters.',
    };
  }
  if (!input.skillsApplied || input.skillsApplied.trim().length < 3) {
    return {
      valid: false,
      error: 'Specify at least one technical or workplace skill applied.',
    };
  }
  if (!Number.isFinite(input.hoursLogged) || input.hoursLogged < 1 || input.hoursLogged > 80) {
    return { valid: false, error: 'Weekly hours logged must be between 1 and 80.' };
  }
  return { valid: true };
}

export function validateEmployerEvaluation(input: {
  supervisorName: string;
  supervisorRole: string;
  organization: string;
  attendanceRating: number;
  technicalRating: number;
  teamworkRating: number;
  feedbackSummary: string;
}): ValidationOutcome {
  if (!input.supervisorName || input.supervisorName.trim().length < 2) {
    return { valid: false, error: 'Supervisor full name is required.' };
  }
  if (!input.supervisorRole || input.supervisorRole.trim().length < 2) {
    return { valid: false, error: 'Supervisor role or job title is required.' };
  }
  if (!input.organization || input.organization.trim().length < 2) {
    return { valid: false, error: 'Host organization name is required.' };
  }
  const ratings = [input.attendanceRating, input.technicalRating, input.teamworkRating];
  if (ratings.some((r) => !Number.isInteger(r) || r < 1 || r > 5)) {
    return {
      valid: false,
      error: 'Attendance, technical, and teamwork ratings must each be integers from 1 to 5.',
    };
  }
  if (!input.feedbackSummary || input.feedbackSummary.trim().length < 10) {
    return {
      valid: false,
      error: 'Provide at least 10 characters of qualitative workplace feedback.',
    };
  }
  return { valid: true };
}

export function validateIntroLetterInput(input: {
  studentName: string;
  studentNumber: string;
  faculty: string;
  programme: string;
  organization: string;
  recipientTitle: string;
  startDate: string;
  endDate: string;
}): ValidationOutcome {
  if (!input.studentName.trim()) {
    return { valid: false, error: 'Enter the student full name for the introduction letter.' };
  }
  if (!input.studentNumber.trim()) {
    return { valid: false, error: 'Enter your SLAU registration number (e.g., SLAU/23/BIT/0142).' };
  }
  if (!input.faculty.trim() || !input.programme.trim()) {
    return { valid: false, error: 'Select your SLAU faculty and academic programme first.' };
  }
  if (!input.organization.trim() || !input.recipientTitle.trim()) {
    return { valid: false, error: 'Provide the host organization name and addressee title.' };
  }
  if (!input.startDate.trim() || !input.endDate.trim()) {
    return { valid: false, error: 'Provide both industrial training start and end dates.' };
  }
  if (input.endDate < input.startDate) {
    return { valid: false, error: 'Training end date cannot be earlier than the start date.' };
  }
  return { valid: true };
}

export function computeApplicationPipelineCounts(
  applications: PlacementApplicationRecord[],
): Record<ApplicationStage, number> & { total: number; active: number } {
  const counts: Record<ApplicationStage, number> = {
    Saved: 0,
    'Introduction Letter Requested': 0,
    Applied: 0,
    Interviewing: 0,
    Placed: 0,
    Rejected: 0,
  };
  for (const app of applications) {
    if (isValidApplicationStage(app.stage)) {
      counts[app.stage] += 1;
    }
  }
  return {
    ...counts,
    total: applications.length,
    active: applications.length - counts.Rejected,
  };
}

export function computeLogbookTotalHours(entries: InternshipLogbookEntry[]): {
  totalHours: number;
  approvedWeeks: number;
  pendingWeeks: number;
  revisionWeeks: number;
} {
  let totalHours = 0;
  let approvedWeeks = 0;
  let pendingWeeks = 0;
  let revisionWeeks = 0;

  for (const entry of entries) {
    totalHours += Number.isFinite(entry.hoursLogged) ? entry.hoursLogged : 0;
    if (entry.supervisorStatus === 'Approved') approvedWeeks += 1;
    else if (entry.supervisorStatus === 'Needs Revision') revisionWeeks += 1;
    else pendingWeeks += 1;
  }

  return {
    totalHours,
    approvedWeeks,
    pendingWeeks,
    revisionWeeks,
  };
}
