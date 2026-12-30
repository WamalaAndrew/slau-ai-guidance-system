import type { WorkPlacementOpportunity } from '../data/ugandaCareerDataset.ts';

export interface DeadlineStatus {
  label: string;
  urgent: boolean;
  expired: boolean;
  daysRemaining: number | null;
}

export function getDeadlineStatus(
  applicationDeadline?: string | null,
  referenceDate = new Date(),
): DeadlineStatus {
  const raw = (applicationDeadline ?? '').trim();
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { label: 'Rolling / Open Window', urgent: false, expired: false, daysRemaining: null };
  }

  const deadlineUtc = new Date(`${raw}T23:59:59Z`);
  if (Number.isNaN(deadlineUtc.getTime())) {
    return { label: 'Rolling / Open Window', urgent: false, expired: false, daysRemaining: null };
  }

  const startOfTodayUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  );
  const deadlineDayUtc = Date.UTC(
    deadlineUtc.getUTCFullYear(),
    deadlineUtc.getUTCMonth(),
    deadlineUtc.getUTCDate(),
  );
  const diffDays = Math.round((deadlineDayUtc - startOfTodayUtc) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: `Expired (${raw})`, urgent: false, expired: true, daysRemaining: diffDays };
  }
  if (diffDays === 0) {
    return { label: 'Closes today', urgent: true, expired: false, daysRemaining: 0 };
  }
  if (diffDays <= 7) {
    return {
      label: `Closing in ${diffDays}d`,
      urgent: true,
      expired: false,
      daysRemaining: diffDays,
    };
  }
  return {
    label: `Closes ${raw}`,
    urgent: false,
    expired: false,
    daysRemaining: diffDays,
  };
}

export interface PartnerPlacementSubmission {
  title: string;
  organization: string;
  location: string;
  sector: string;
  type: WorkPlacementOpportunity['type'];
  careerPathIds: string[];
  duration: string;
  stipendUgx: string;
  minCgpa: number;
  requiredSkills: string[];
  applicationWindow: string;
  applicationDeadline: string;
  employerContactEmail: string;
  portalUrl: string;
  summary: string;
}

export function validatePartnerSubmissionInput(
  input: Partial<PartnerPlacementSubmission>,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.title || input.title.trim().length < 4) {
    errors.title = 'Enter a clear role title (at least 4 characters).';
  }
  if (!input.organization || input.organization.trim().length < 2) {
    errors.organization = 'Enter the Ugandan host organization name.';
  }
  if (!input.location || input.location.trim().length < 2) {
    errors.location = 'Enter city/district location.';
  }
  if (!input.sector || input.sector.trim().length < 2) {
    errors.sector = 'Specify the industry sector.';
  }
  const email = (input.employerContactEmail ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.employerContactEmail = 'Enter a valid HR or supervisor contact email.';
  }
  if (!input.applicationDeadline || !/^\d{4}-\d{2}-\d{2}$/.test(input.applicationDeadline.trim())) {
    errors.applicationDeadline = 'Select an application closing date (YYYY-MM-DD).';
  }
  const cgpa = Number(input.minCgpa);
  if (!Number.isFinite(cgpa) || cgpa < 1.0 || cgpa > 5.0) {
    errors.minCgpa = 'Minimum CGPA must be between 1.0 and 5.0.';
  }
  if (!input.summary || input.summary.trim().length < 15) {
    errors.summary = 'Provide at least 15 characters describing placement duties.';
  }
  if (input.portalUrl && input.portalUrl.trim()) {
    try {
      const u = new URL(input.portalUrl.trim());
      if (u.protocol !== 'https:' && u.protocol !== 'http:') {
        errors.portalUrl = 'Portal URL must use https:// or http://.';
      }
    } catch {
      errors.portalUrl = 'Enter a valid URL starting with https:// or http://.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
