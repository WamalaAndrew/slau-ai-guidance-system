import { StudentAssessmentForm } from './validation';

export interface GeneratedCvPackage {
  careerTarget: string;
  organizationTarget: string;
  headline: string;
  professionalSummary: string;
  coreCompetencies: string[];
  academicHighlights: string[];
  projectAndLeadershipBullets: string[];
  coverLetterSubject: string;
  coverLetterSalutation: string;
  coverLetterParagraphs: string[];
  closingSignOff: string;
}

export function validateCvPackageEdit(pkg: GeneratedCvPackage): {
  valid: boolean;
  error?: string;
} {
  if (!pkg.headline.trim()) {
    return { valid: false, error: 'CV headline cannot be empty.' };
  }
  if (pkg.professionalSummary.trim().length < 20) {
    return { valid: false, error: 'Professional summary must be at least 20 characters.' };
  }
  if (!pkg.coverLetterSubject.trim()) {
    return { valid: false, error: 'Cover letter subject line cannot be empty.' };
  }
  if (pkg.coverLetterParagraphs.filter((p) => p.trim().length > 0).length === 0) {
    return { valid: false, error: 'Cover letter requires at least one body paragraph.' };
  }
  return { valid: true };
}

export function formatCvPlainText(
  pkg: GeneratedCvPackage,
  profile: StudentAssessmentForm,
  studentName: string,
  email: string,
): string {
  const displayName = studentName.trim() || 'St. Lawrence University Student';
  const lines: string[] = [
    displayName.toUpperCase(),
    pkg.headline,
    `Reg No: ${profile.studentNumber || 'Pending'} | ${profile.programme} (${profile.faculty})`,
    `CGPA: ${profile.cgpa >= 1 ? profile.cgpa.toFixed(2) : 'N/A'} / 5.00 | Year ${profile.yearOfStudy || '—'} | Email: ${email || 'student@slau.ac.ug'}`,
    '',
    'PROFESSIONAL SUMMARY',
    pkg.professionalSummary,
    '',
    'CORE COMPETENCIES',
    pkg.coreCompetencies.map((c) => `• ${c}`).join('\n'),
    '',
    'ACADEMIC HIGHLIGHTS',
    pkg.academicHighlights.map((a) => `• ${a}`).join('\n'),
    '',
    'PROJECTS, LEADERSHIP & EXTRACURRICULARS',
    pkg.projectAndLeadershipBullets.map((b) => `• ${b}`).join('\n'),
  ];
  return lines.join('\n');
}

export function formatCoverLetterPlainText(
  pkg: GeneratedCvPackage,
  profile: StudentAssessmentForm,
  studentName: string,
  email: string,
): string {
  const displayName = studentName.trim() || 'St. Lawrence University Candidate';
  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const lines: string[] = [
    displayName,
    `${profile.programme} · St. Lawrence University, Kampala`,
    `Reg No: ${profile.studentNumber || 'Pending'} | ${email || 'student@slau.ac.ug'}`,
    today,
    '',
    pkg.coverLetterSalutation,
    '',
    `RE: ${pkg.coverLetterSubject}`,
    '',
    ...pkg.coverLetterParagraphs.flatMap((p) => [p, '']),
    pkg.closingSignOff,
    displayName,
  ];
  return lines.join('\n');
}
