import { CAREER_PATHS, SKILL_DIMENSIONS } from '../data/ugandaCareerDataset';

export interface SkillRadarPoint {
  skill: string;
  shortLabel: string;
  student: number;
  required: number;
}

const SHORT_SKILL_LABELS: Record<string, string> = {
  'Data & Quantitative Analysis': 'Data Analysis',
  'Software & Systems Engineering': 'Software Eng.',
  'Financial & Business Acumen': 'Finance/Biz',
  'Communication & Advocacy': 'Communication',
  'Project Management & Leadership': 'Project Mgmt',
  'Research & Critical Inquiry': 'Research',
  'Creative & Visual Design': 'Visual Design',
  'Community & Client Engagement': 'Engagement',
};

export function buildSkillRadarData(
  studentSkills: Record<string, number>,
  careerPathId: string,
): SkillRadarPoint[] {
  const pathSpec =
    CAREER_PATHS.find((c) => c.id === careerPathId) ?? CAREER_PATHS[0];

  return SKILL_DIMENSIONS.map((skill) => ({
    skill,
    shortLabel: SHORT_SKILL_LABELS[skill] ?? skill,
    student: Math.max(1, Math.min(5, Number(studentSkills[skill] ?? 3))),
    required: Math.max(1, Math.min(5, Number(pathSpec?.requiredSkills[skill] ?? 3))),
  }));
}
