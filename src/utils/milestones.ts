import { CAREER_PATHS, SKILL_DIMENSIONS } from '../data/ugandaCareerDataset';

export interface CareerMilestoneItem {
  id: string;
  skill: string;
  current: number;
  required: number;
  autoCompleted: boolean;
  manuallyCompleted: boolean;
  completed: boolean;
  gap: number;
}

export interface CareerMilestoneProgress {
  completedCount: number;
  totalCount: number;
  percent: number;
}

export function buildSkillMilestones(
  studentSkills: Record<string, number>,
  careerPathId: string,
  manualCompletedIds: Set<string> = new Set(),
): CareerMilestoneItem[] {
  const pathSpec =
    CAREER_PATHS.find((c) => c.id === careerPathId) ?? CAREER_PATHS[0];

  return SKILL_DIMENSIONS.map((skill) => {
    const current = Math.max(1, Math.min(5, Number(studentSkills[skill] ?? 3)));
    const required = Math.max(
      1,
      Math.min(5, Number(pathSpec?.requiredSkills[skill] ?? 3)),
    );
    const autoCompleted = current >= required;
    const manuallyCompleted = !autoCompleted && manualCompletedIds.has(skill);
    const completed = autoCompleted || manuallyCompleted;
    const gap = Math.max(0, Math.round((required - current) * 10) / 10);

    return {
      id: skill,
      skill,
      current,
      required,
      autoCompleted,
      manuallyCompleted,
      completed,
      gap,
    };
  });
}

export function computeMilestoneProgress(
  items: CareerMilestoneItem[],
): CareerMilestoneProgress {
  const totalCount = items.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percent: 0 };
  }
  const completedCount = items.filter((item) => item.completed).length;
  const percent = Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percent };
}
