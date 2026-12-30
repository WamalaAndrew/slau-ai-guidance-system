export const KEY_TRACKED_SKILLS = [
  {
    key: 'Data & Quantitative Analysis',
    dataKey: 'dataAnalysis',
    label: 'Data & Quant',
    color: '#0F294A',
  },
  {
    key: 'Software & Systems Engineering',
    dataKey: 'softwareSystems',
    label: 'Software & Systems',
    color: '#B45309',
  },
  {
    key: 'Communication & Advocacy',
    dataKey: 'communication',
    label: 'Communication',
    color: '#047857',
  },
  {
    key: 'Project Management & Leadership',
    dataKey: 'projectMgmt',
    label: 'Project Mgmt',
    color: '#475569',
  },
] as const;

export interface SurveySubmissionRecord {
  id: number | string;
  respondentRole: string;
  faculty: string;
  yearOfStudy: number;
  cgpaBand: string;
  receivedGuidance: string;
  satisfactionRating: number;
  placementChallenge: string;
  desiredSupport: string;
  skillRatings?: Record<string, number> | null;
  createdAt?: string | Date | null;
}

export interface SkillProgressionPoint {
  checkpoint: string;
  submittedAt: string;
  dataAnalysis: number;
  softwareSystems: number;
  communication: number;
  projectMgmt: number;
  satisfaction: number;
  averageScore: number;
}

export interface SkillGrowthMetric {
  key: string;
  label: string;
  color: string;
  latest: number;
  delta: number;
}

function clampRating(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(5, Math.round(num * 10) / 10));
}

function formatCheckpointDate(raw: string | Date | null | undefined, index: number): string {
  if (!raw) return `Check-in ${index + 1}`;
  const d = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(d.getTime())) return `Check-in ${index + 1}`;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export function buildSkillProgressionData(
  surveys: SurveySubmissionRecord[],
): SkillProgressionPoint[] {
  if (!Array.isArray(surveys) || surveys.length === 0) return [];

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

  return chronological.map(({ item }, idx) => {
    const ratings = item.skillRatings ?? {};
    const fallback = clampRating(item.satisfactionRating, 3);
    const dataAnalysis = clampRating(ratings['Data & Quantitative Analysis'], fallback);
    const softwareSystems = clampRating(ratings['Software & Systems Engineering'], fallback);
    const communication = clampRating(ratings['Communication & Advocacy'], fallback);
    const projectMgmt = clampRating(ratings['Project Management & Leadership'], fallback);
    const averageScore =
      Math.round(((dataAnalysis + softwareSystems + communication + projectMgmt) / 4) * 100) / 100;

    return {
      checkpoint: `#${idx + 1} · ${formatCheckpointDate(item.createdAt, idx)}`,
      submittedAt: formatCheckpointDate(item.createdAt, idx),
      dataAnalysis,
      softwareSystems,
      communication,
      projectMgmt,
      satisfaction: clampRating(item.satisfactionRating, 3),
      averageScore,
    };
  });
}

export function summarizeSkillGrowth(points: SkillProgressionPoint[]): SkillGrowthMetric[] {
  if (points.length === 0) return [];
  const first = points[0];
  const last = points[points.length - 1];

  return KEY_TRACKED_SKILLS.map((skill) => {
    const latest = last[skill.dataKey];
    const baseline = first[skill.dataKey];
    const delta = points.length >= 2 ? Math.round((latest - baseline) * 10) / 10 : 0;
    return {
      key: skill.key,
      label: skill.label,
      color: skill.color,
      latest,
      delta,
    };
  });
}
