import {
  buildSkillProgressionData,
  type SurveySubmissionRecord,
} from './skillProgression.ts';

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  let text = String(value);
  // Neutralize spreadsheet formula injection on string inputs
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function formatIsoTimestamp(raw: string | Date | null | undefined): string {
  if (!raw) return '';
  const d = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function buildSurveyCsvFilename(studentNumber?: string): string {
  const cleanId = (studentNumber || '')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleanId ? `SLAU_Survey_History_${cleanId}.csv` : 'SLAU_Survey_History.csv';
}

export function buildSurveyHistoryCsv(surveys: SurveySubmissionRecord[]): string {
  const headers = [
    'Submission #',
    'Submitted At',
    'Respondent Role',
    'Faculty',
    'Year of Study',
    'CGPA Band',
    'Prior Career Guidance',
    'Satisfaction Rating (1-5)',
    'Data & Quantitative Analysis (1-5)',
    'Software & Systems Engineering (1-5)',
    'Communication & Advocacy (1-5)',
    'Project Management & Leadership (1-5)',
    'Average Key Skill Score',
    'Primary Placement Challenge',
    'Desired AI Guidance Feature',
  ];

  if (!Array.isArray(surveys) || surveys.length === 0) {
    return headers.map(escapeCsvCell).join(',');
  }

  const chronological = [...surveys]
    .map((item, originalIndex) => ({
      item,
      originalIndex,
      ts: item.createdAt ? new Date(item.createdAt).getTime() : originalIndex,
    }))
    .sort((a, b) => {
      const timeA = Number.isFinite(a.ts) ? a.ts : a.originalIndex;
      const timeB = Number.isFinite(b.ts) ? b.ts : b.originalIndex;
      if (timeA !== timeB) return timeA - timeB;
      return a.originalIndex - b.originalIndex;
    });

  const progression = buildSkillProgressionData(surveys);

  const lines = [headers.map(escapeCsvCell).join(',')];

  chronological.forEach(({ item }, idx) => {
    const point = progression[idx];
    const row = [
      idx + 1,
      formatIsoTimestamp(item.createdAt),
      item.respondentRole,
      item.faculty,
      item.yearOfStudy,
      item.cgpaBand,
      item.receivedGuidance,
      item.satisfactionRating,
      point?.dataAnalysis ?? '',
      point?.softwareSystems ?? '',
      point?.communication ?? '',
      point?.projectMgmt ?? '',
      point?.averageScore ?? '',
      item.placementChallenge,
      item.desiredSupport,
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  });

  return lines.join('\r\n');
}

export function downloadSurveyHistoryCsv(
  surveys: SurveySubmissionRecord[],
  studentNumber?: string,
): { filename: string; rowCount: number } {
  const csvContent = '\uFEFF' + buildSurveyHistoryCsv(surveys);
  const filename = buildSurveyCsvFilename(studentNumber);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    filename,
    rowCount: surveys.length,
  };
}
