import { CAREER_PATHS, SKILL_DIMENSIONS } from '../data/ugandaCareerDataset';
import { SurveySubmissionRecord } from './skillProgression';

export type SkillTrajectory =
  | 'Rising Trend'
  | 'Benchmark Leader'
  | 'Steady Growth'
  | 'Needs Acceleration';

export interface PredictedCareerSkill {
  rank: 1 | 2 | 3;
  skill: string;
  currentLevel: number;
  projectedLevel: number;
  requiredLevel: number;
  trendDelta: number;
  slopePerSurvey: number;
  surveyCheckpointsUsed: number;
  hasDirectSurveyTrend: boolean;
  trajectory: SkillTrajectory;
  predictionScore: number;
  rationale: string;
}

export interface PredictedSkillsAnalysis {
  careerPathId: string;
  careerPathTitle: string;
  surveyCount: number;
  hasTrendData: boolean;
  overallSurveyMomentum: number;
  topSkills: PredictedCareerSkill[];
}

function clampScore(value: number, min = 1, max = 5): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value * 10) / 10));
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function sortSurveysChronologically(
  surveys: SurveySubmissionRecord[],
): SurveySubmissionRecord[] {
  return [...surveys]
    .map((item, originalIndex) => {
      const parsed = item.createdAt ? new Date(item.createdAt).getTime() : NaN;
      return {
        item,
        originalIndex,
        ts: Number.isFinite(parsed) ? parsed : originalIndex,
      };
    })
    .sort((a, b) => {
      if (a.ts !== b.ts) return a.ts - b.ts;
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.item);
}

/**
 * Ordinary least-squares linear slope over evenly spaced chronological survey indices (0..n-1).
 */
function computeLinearSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }

  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) return 0;
  return (n * sumXY - sumX * sumY) / denominator;
}

function classifyTrajectory(
  projectedLevel: number,
  requiredLevel: number,
  trendDelta: number,
  slope: number,
  hasTrendData: boolean,
): SkillTrajectory {
  if (hasTrendData && (slope >= 0.2 || trendDelta >= 0.4)) {
    return 'Rising Trend';
  }
  if (projectedLevel >= requiredLevel) {
    return 'Benchmark Leader';
  }
  if (hasTrendData && slope < -0.1) {
    return 'Needs Acceleration';
  }
  if (requiredLevel - projectedLevel >= 1.5) {
    return 'Needs Acceleration';
  }
  return 'Steady Growth';
}

export function predictTopCareerSkills(params: {
  careerPathId: string;
  currentSkills: Record<string, number>;
  surveyHistory: SurveySubmissionRecord[];
}): PredictedSkillsAnalysis {
  const careerSpec =
    CAREER_PATHS.find((c) => c.id === params.careerPathId) ?? CAREER_PATHS[0];
  const orderedSurveys = sortSurveysChronologically(params.surveyHistory ?? []);
  const surveyCount = orderedSurveys.length;
  const hasTrendData = surveyCount >= 2;

  // Estimate student's average survey progression slope across directly rated skills
  const observedSlopes: number[] = [];
  for (const skill of SKILL_DIMENSIONS) {
    const series = orderedSurveys
      .map((s) => Number(s.skillRatings?.[skill]))
      .filter((v) => Number.isFinite(v) && v >= 1 && v <= 5);
    if (series.length >= 2) {
      observedSlopes.push(computeLinearSlope(series));
    }
  }

  const overallSurveyMomentum =
    observedSlopes.length > 0
      ? roundTwo(
          observedSlopes.reduce((acc, v) => acc + v, 0) / observedSlopes.length,
        )
      : 0;

  const scored = SKILL_DIMENSIONS.map((skill) => {
    const requiredLevel = clampScore(careerSpec.requiredSkills[skill] ?? 3);
    const profileBase = clampScore(params.currentSkills[skill] ?? 3);

    const directSeries = orderedSurveys
      .map((s) => Number(s.skillRatings?.[skill]))
      .filter((v) => Number.isFinite(v) && v >= 1 && v <= 5)
      .map((v) => clampScore(v));

    const hasDirectSurveyTrend = directSeries.length >= 2;
    const surveyCheckpointsUsed = directSeries.length;

    const currentLevel =
      directSeries.length > 0
        ? directSeries[directSeries.length - 1]
        : profileBase;

    const rawSlope = hasDirectSurveyTrend
      ? computeLinearSlope(directSeries)
      : hasTrendData
        ? overallSurveyMomentum * 0.35
        : 0;

    const slopePerSurvey = roundTwo(Math.max(-1.5, Math.min(1.5, rawSlope)));
    const trendDelta = hasDirectSurveyTrend
      ? clampScore(
          directSeries[directSeries.length - 1] - directSeries[0],
          -4,
          4,
        )
      : roundTwo(slopePerSurvey);

    const projectedLevel = clampScore(currentLevel + slopePerSurvey);

    // Combine career path requirement weight, projected readiness, and historical survey trend velocity
    const careerImportance = requiredLevel * 18;
    const readinessContribution = projectedLevel * 9;
    const momentumBonus =
      Math.max(-1.5, Math.min(2.0, slopePerSurvey)) * 14 +
      (hasDirectSurveyTrend ? 5 : 0);
    const alignmentBonus =
      projectedLevel >= requiredLevel
        ? 4
        : Math.max(0, 3 - (requiredLevel - projectedLevel));

    const predictionScore = roundTwo(
      careerImportance + readinessContribution + momentumBonus + alignmentBonus,
    );

    const trajectory = classifyTrajectory(
      projectedLevel,
      requiredLevel,
      trendDelta,
      slopePerSurvey,
      hasTrendData,
    );

    let rationale = '';
    if (hasDirectSurveyTrend) {
      const sign = trendDelta >= 0 ? '+' : '';
      rationale = `${sign}${trendDelta.toFixed(1)} across ${surveyCheckpointsUsed} surveys · projected ${projectedLevel.toFixed(1)}/5.0 vs ${requiredLevel.toFixed(1)} role target`;
    } else if (hasTrendData) {
      const sign = overallSurveyMomentum >= 0 ? '+' : '';
      rationale = `Benchmark ${requiredLevel.toFixed(1)}/5.0 priority · ${sign}${slopePerSurvey.toFixed(2)}/survey weighted from overall survey trend`;
    } else if (surveyCount === 1 && surveyCheckpointsUsed === 1) {
      rationale = `1 survey baseline (${currentLevel.toFixed(1)}/5.0) vs ${requiredLevel.toFixed(1)} role requirement`;
    } else {
      rationale = `Profile baseline ${currentLevel.toFixed(1)}/5.0 aligned to ${requiredLevel.toFixed(1)} role benchmark`;
    }

    return {
      skill,
      currentLevel,
      projectedLevel,
      requiredLevel,
      trendDelta,
      slopePerSurvey,
      surveyCheckpointsUsed,
      hasDirectSurveyTrend,
      trajectory,
      predictionScore,
      rationale,
    };
  });

  scored.sort((a, b) => {
    if (b.predictionScore !== a.predictionScore) {
      return b.predictionScore - a.predictionScore;
    }
    if (b.requiredLevel !== a.requiredLevel) {
      return b.requiredLevel - a.requiredLevel;
    }
    return b.projectedLevel - a.projectedLevel;
  });

  const topSkills: PredictedCareerSkill[] = scored.slice(0, 3).map((item, idx) => ({
    ...item,
    rank: (idx + 1) as 1 | 2 | 3,
  }));

  return {
    careerPathId: careerSpec.id,
    careerPathTitle: careerSpec.title,
    surveyCount,
    hasTrendData,
    overallSurveyMomentum,
    topSkills,
  };
}
