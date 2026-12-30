import { CAREER_PATHS, SKILL_DIMENSIONS } from '../data/ugandaCareerDataset';
import type { MlRecommendation } from '../components/AssessmentView';

export interface ComparedSkillRow {
  skill: string;
  current: number;
  leftRequired: number;
  leftDelta: number;
  rightRequired: number;
  rightDelta: number;
}

export interface ComparedCareerSummary {
  careerPathId: string;
  careerPath: string;
  sector: string;
  knnCluster: string;
  hybridScore: number;
  minCgpa: number;
  ubosDemandIndex: number;
  moesPlacementRate: number;
  medianStarterUgx: string;
}

export interface CareerComparisonData {
  left: ComparedCareerSummary;
  right: ComparedCareerSummary;
  rows: ComparedSkillRow[];
}

function toSummary(rec: MlRecommendation): ComparedCareerSummary {
  const spec = CAREER_PATHS.find((c) => c.id === rec.careerPathId);
  return {
    careerPathId: rec.careerPathId,
    careerPath: rec.careerPath,
    sector: rec.sector,
    knnCluster: rec.knnCluster,
    hybridScore: rec.hybridScore,
    minCgpa: spec?.minCgpa ?? 3.0,
    ubosDemandIndex: spec?.ubosDemandIndex ?? 75,
    moesPlacementRate: spec?.moesPlacementRate ?? 70,
    medianStarterUgx: spec?.medianStarterUgx ?? 'Market competitive',
  };
}

export function buildCareerComparison(
  studentSkills: Record<string, number>,
  leftRec: MlRecommendation,
  rightRec: MlRecommendation,
): CareerComparisonData {
  const leftSpec = CAREER_PATHS.find((c) => c.id === leftRec.careerPathId);
  const rightSpec = CAREER_PATHS.find((c) => c.id === rightRec.careerPathId);

  const rows: ComparedSkillRow[] = SKILL_DIMENSIONS.map((skill) => {
    const current = Math.max(1, Math.min(5, Number(studentSkills[skill] ?? 3)));
    const leftRequired = Math.max(
      1,
      Math.min(5, Number(leftSpec?.requiredSkills[skill] ?? 3)),
    );
    const rightRequired = Math.max(
      1,
      Math.min(5, Number(rightSpec?.requiredSkills[skill] ?? 3)),
    );
    return {
      skill,
      current,
      leftRequired,
      leftDelta: Math.round((current - leftRequired) * 10) / 10,
      rightRequired,
      rightDelta: Math.round((current - rightRequired) * 10) / 10,
    };
  });

  return {
    left: toSummary(leftRec),
    right: toSummary(rightRec),
    rows,
  };
}
