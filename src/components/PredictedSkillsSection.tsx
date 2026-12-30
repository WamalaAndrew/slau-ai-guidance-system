import React, { useMemo } from 'react';
import { ArrowRight, BarChart3, TrendingUp } from 'lucide-react';
import {
  predictTopCareerSkills,
  SkillTrajectory,
} from '../utils/predictedSkills';
import { SurveySubmissionRecord } from '../utils/skillProgression';
import type { MlRecommendation } from './AssessmentView';

interface PredictedSkillsSectionProps {
  careerPathId: string;
  recommendations: MlRecommendation[];
  onSelectCareerId: (careerPathId: string) => void;
  currentSkills: Record<string, number>;
  surveyHistory: SurveySubmissionRecord[];
  onOpenEvaluation?: () => void;
}

function trajectoryTone(trajectory: SkillTrajectory): string {
  switch (trajectory) {
    case 'Rising Trend':
      return 'text-emerald-700';
    case 'Benchmark Leader':
      return 'text-[#0F294A]';
    case 'Needs Acceleration':
      return 'text-amber-700';
    default:
      return 'text-slate-600';
  }
}

export function PredictedSkillsSection({
  careerPathId,
  recommendations,
  onSelectCareerId,
  currentSkills,
  surveyHistory,
  onOpenEvaluation,
}: PredictedSkillsSectionProps) {
  const activeRec =
    recommendations.find((r) => r.careerPathId === careerPathId) ??
    recommendations[0];

  const analysis = useMemo(
    () =>
      predictTopCareerSkills({
        careerPathId: activeRec?.careerPathId ?? careerPathId,
        currentSkills,
        surveyHistory,
      }),
    [activeRec?.careerPathId, careerPathId, currentSkills, surveyHistory],
  );

  if (!activeRec) return null;

  return (
    <section
      aria-labelledby="predicted-skills-heading"
      data-testid="predicted-skills-section"
      className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 shrink-0 text-[#0F294A]" aria-hidden="true" />
            <h2
              id="predicted-skills-heading"
              className="text-base font-semibold text-slate-900"
            >
              Top 3 Predicted Career Skills
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {analysis.hasTrendData
              ? `Forecasted for ${analysis.careerPathTitle} from ${analysis.surveyCount} chronological survey submissions`
              : analysis.surveyCount === 1
                ? `1 survey checkpoint recorded for ${analysis.careerPathTitle} — add a 2nd survey to compute multi-point trend slopes`
                : `Ranked for ${analysis.careerPathTitle} from your current competency baseline (submit 2+ surveys in Evaluation for trend velocity)`}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2 shrink-0">
          <label
            htmlFor="predicted-skills-career-select"
            className="text-xs font-medium text-slate-600"
          >
            Career Path:
          </label>
          <select
            id="predicted-skills-career-select"
            value={activeRec.careerPathId}
            onChange={(e) => onSelectCareerId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none sm:w-auto sm:max-w-[290px]"
          >
            {recommendations.slice(0, 4).map((rec) => (
              <option key={rec.careerPathId} value={rec.careerPathId}>
                {rec.careerPath}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Historical Survey Trend Status Bar */}
      <div
        data-testid="predicted-skills-trend-status"
        className="mt-4 flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2 text-slate-700">
          <BarChart3 className="h-3.5 w-3.5 shrink-0 text-[#0F294A]" aria-hidden="true" />
          <span>
            {analysis.hasTrendData ? (
              <>
                Survey Trend Engine Active · Avg momentum{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {analysis.overallSurveyMomentum >= 0 ? '+' : ''}
                  {analysis.overallSurveyMomentum.toFixed(2)}
                </strong>{' '}
                / checkpoint across{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {analysis.surveyCount}
                </strong>{' '}
                surveys
              </>
            ) : (
              <>
                Historical Surveys Recorded:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {analysis.surveyCount}
                </strong>{' '}
                · Submit {2 - analysis.surveyCount} more check-in
                {2 - analysis.surveyCount === 1 ? '' : 's'} to unlock longitudinal slope weighting
              </>
            )}
          </span>
        </div>

        {onOpenEvaluation && (
          <button
            type="button"
            onClick={onOpenEvaluation}
            className="inline-flex items-center gap-1 self-start font-medium text-[#0F294A] hover:underline sm:self-auto shrink-0"
          >
            <span>{analysis.hasTrendData ? 'Update Survey Trends' : 'Record Survey Check-In'}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Top 3 Predicted Skill Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {analysis.topSkills.map((item) => {
          const projectedPct = Math.round((item.projectedLevel / 5) * 100);
          const targetPct = Math.round((item.requiredLevel / 5) * 100);
          const deltaLabel =
            item.trendDelta > 0
              ? `+${item.trendDelta.toFixed(1)}`
              : item.trendDelta < 0
                ? item.trendDelta.toFixed(1)
                : '0.0';

          return (
            <article
              key={item.skill}
              data-testid={`predicted-skill-card-${item.rank}`}
              className="flex flex-col justify-between rounded-md border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                    #0{item.rank}
                  </span>
                  <span className={`text-xs font-semibold ${trajectoryTone(item.trajectory)}`}>
                    {item.trajectory}
                  </span>
                </div>

                <h3 className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">
                  {item.skill}
                </h3>

                <div className="mt-3 grid grid-cols-3 gap-2 border-y border-slate-100 py-2.5 text-xs">
                  <div>
                    <span className="block text-[11px] text-slate-500">Current</span>
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {item.currentLevel.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Predicted</span>
                    <span className="font-mono font-semibold text-[#0F294A] tabular-nums">
                      {item.projectedLevel.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Trend Δ</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        item.trendDelta > 0
                          ? 'text-emerald-700'
                          : item.trendDelta < 0
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {deltaLabel}
                    </span>
                  </div>
                </div>

                {/* Progress vs Role Benchmark */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Projected Proficiency</span>
                    <span className="font-mono tabular-nums">
                      Target {item.requiredLevel.toFixed(1)}/5.0
                    </span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.projectedLevel >= item.requiredLevel
                          ? 'bg-emerald-700'
                          : 'bg-[#0F294A]'
                      }`}
                      style={{ width: `${projectedPct}%` }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900/70"
                      style={{ left: `calc(${Math.min(98, targetPct)}% - 1px)` }}
                    />
                  </div>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {item.rationale}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
