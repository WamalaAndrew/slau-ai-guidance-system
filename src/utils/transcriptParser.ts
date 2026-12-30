import { SLAU_FACULTIES } from '../data/ugandaCareerDataset.ts';
import { FACULTY_CORE_COURSES, type StudentAssessmentForm } from './validation.ts';

export const ALLOWED_TRANSCRIPT_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;

export const MAX_TRANSCRIPT_BYTES = 5 * 1024 * 1024; // 5MB raw binary limit

export interface ExtractedTranscriptData {
  studentNumber: string;
  faculty: string;
  programme: string;
  yearOfStudy: number;
  cgpa: number;
  coreGrades: Array<{ course: string; grade: string }>;
  notes?: string;
}

export function validateTranscriptFilePayload(payload: {
  mimeType: string;
  dataBase64: string;
}): { valid: boolean; error?: string } {
  const mime = (payload.mimeType || '').trim().toLowerCase();
  if (!(ALLOWED_TRANSCRIPT_MIME_TYPES as readonly string[]).includes(mime)) {
    return {
      valid: false,
      error: 'Unsupported transcript file type. Upload a PNG, JPG, WebP, or PDF result slip.',
    };
  }
  const cleanBase64 = (payload.dataBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return { valid: false, error: 'Invalid transcript file encoding.' };
  }
  const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (approxBytes === 0 || approxBytes > MAX_TRANSCRIPT_BYTES) {
    return {
      valid: false,
      error: 'Transcript file must be smaller than 5 MB.',
    };
  }
  return { valid: true };
}

export function normalizeExtractedGrade(rawGrade: string): string {
  const clean = (rawGrade || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!clean) return '';
  if (clean === 'A+' || clean === 'A') return 'A';
  if (clean === 'B+' || clean === 'A-') return 'B+';
  if (clean === 'B') return 'B';
  if (clean === 'C+' || clean === 'B-') return 'C+';
  if (clean === 'C') return 'C';
  if (clean === 'D+' || clean === 'C-') return 'D+';
  if (clean === 'D' || clean === 'E' || clean === 'F') return 'D';
  return '';
}

export function mapFacultyAndProgrammeToCanonical(
  rawFaculty: string,
  rawProgramme: string,
): { faculty: string; programme: string } {
  const facLower = `${rawFaculty} ${rawProgramme}`.toLowerCase();

  let matchedFaculty = '';
  if (/comput|software|information tech|\bit\b|\bbcs\b|\bbbit\b/.test(facLower)) {
    matchedFaculty = 'Faculty of Computing & Information Technology';
  } else if (/business|account|finance|procure|logistics|human resource|\bbba\b/.test(facLower)) {
    matchedFaculty = 'Faculty of Business & Management Sciences';
  } else if (/art\s*&\s*design|industrial art|fashion|textile|interior|visual comm/.test(facLower)) {
    matchedFaculty = 'Faculty of Industrial Art & Design';
  } else if (/education|pedagog|guidance|counsell/.test(facLower)) {
    matchedFaculty = 'Faculty of Education & Humanities';
  } else if (/social|development|journalism|public admin|mass comm/.test(facLower)) {
    matchedFaculty = 'Faculty of Arts & Social Sciences';
  }

  if (!matchedFaculty) {
    return { faculty: '', programme: '' };
  }

  const facultyObj = SLAU_FACULTIES.find((f) => f.faculty === matchedFaculty);
  if (!facultyObj) {
    return { faculty: matchedFaculty, programme: '' };
  }

  const progLower = rawProgramme.toLowerCase();
  let matchedProgramme =
    facultyObj.programmes.find((p) => p.toLowerCase() === progLower) ?? '';

  if (!matchedProgramme && progLower.trim()) {
    const tokens = progLower
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !['bsc', 'bachelor', 'diploma', 'the', 'and'].includes(t));
    let bestScore = 0;
    for (const candidate of facultyObj.programmes) {
      const cLower = candidate.toLowerCase();
      const score = tokens.reduce((acc, tok) => acc + (cLower.includes(tok) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        matchedProgramme = candidate;
      }
    }
  }

  if (!matchedProgramme) {
    matchedProgramme = facultyObj.programmes[0] ?? '';
  }

  return {
    faculty: matchedFaculty,
    programme: matchedProgramme,
  };
}

export function buildProfilePatchFromTranscript(
  extracted: ExtractedTranscriptData,
  currentForm: StudentAssessmentForm,
): {
  nextForm: StudentAssessmentForm;
  matchedFieldsCount: number;
} {
  const { faculty, programme } = mapFacultyAndProgrammeToCanonical(
    extracted.faculty,
    extracted.programme,
  );
  const targetFaculty = faculty || currentForm.faculty;
  const targetProgramme = programme || (faculty ? '' : currentForm.programme);

  const canonicalCourses = FACULTY_CORE_COURSES[targetFaculty] ?? [];
  const nextCoreGrades: Record<string, string> = {};
  canonicalCourses.forEach((c) => {
    nextCoreGrades[c] = currentForm.coreGrades[c] ?? '';
  });

  const normalizedExtracted = extracted.coreGrades
    .map((item) => ({
      course: item.course.toLowerCase(),
      grade: normalizeExtractedGrade(item.grade),
    }))
    .filter((item) => Boolean(item.grade));

  // Match extracted courses onto canonical faculty core slots by keyword overlap, then fallback sequentially
  const usedExtractedIndices = new Set<number>();
  canonicalCourses.forEach((slot) => {
    const slotTokens = slot
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4);
    let bestIdx = -1;
    let bestHits = 0;
    normalizedExtracted.forEach((ext, idx) => {
      if (usedExtractedIndices.has(idx)) return;
      const hits = slotTokens.reduce((sum, tok) => sum + (ext.course.includes(tok) ? 1 : 0), 0);
      if (hits > bestHits) {
        bestHits = hits;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      usedExtractedIndices.add(bestIdx);
      nextCoreGrades[slot] = normalizedExtracted[bestIdx].grade;
    }
  });

  // Fill any remaining unassigned slots sequentially from leftover extracted grades
  let leftoverIdx = 0;
  canonicalCourses.forEach((slot) => {
    if (nextCoreGrades[slot]) return;
    while (
      leftoverIdx < normalizedExtracted.length &&
      usedExtractedIndices.has(leftoverIdx)
    ) {
      leftoverIdx += 1;
    }
    if (leftoverIdx < normalizedExtracted.length) {
      usedExtractedIndices.add(leftoverIdx);
      nextCoreGrades[slot] = normalizedExtracted[leftoverIdx].grade;
    }
  });

  const cleanCgpa =
    Number.isFinite(extracted.cgpa) && extracted.cgpa >= 1.0 && extracted.cgpa <= 5.0
      ? Math.round(extracted.cgpa * 100) / 100
      : currentForm.cgpa;

  const cleanYear =
    Number.isInteger(extracted.yearOfStudy) &&
    extracted.yearOfStudy >= 1 &&
    extracted.yearOfStudy <= 4
      ? extracted.yearOfStudy
      : currentForm.yearOfStudy;

  const cleanStudentNumber = extracted.studentNumber.trim() || currentForm.studentNumber;

  let matchedFieldsCount = 0;
  if (extracted.studentNumber.trim()) matchedFieldsCount += 1;
  if (faculty) matchedFieldsCount += 1;
  if (programme) matchedFieldsCount += 1;
  if (cleanYear >= 1) matchedFieldsCount += 1;
  if (cleanCgpa >= 1) matchedFieldsCount += 1;
  matchedFieldsCount += Object.values(nextCoreGrades).filter(Boolean).length;

  return {
    nextForm: {
      ...currentForm,
      studentNumber: cleanStudentNumber,
      faculty: targetFaculty,
      programme: targetProgramme,
      yearOfStudy: cleanYear,
      cgpa: cleanCgpa,
      coreGrades: Object.keys(nextCoreGrades).length > 0 ? nextCoreGrades : currentForm.coreGrades,
    },
    matchedFieldsCount,
  };
}
