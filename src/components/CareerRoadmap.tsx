import React from 'react';
import { CheckCircle2, CircleDot, Clock } from 'lucide-react';
import { WorkPlacementOpportunity } from '../data/ugandaCareerDataset';
import { buildCareerRoadmap, RoadmapStep } from '../utils/roadmap';
import { StudentAssessmentForm } from '../utils/validation';
import type { MlRecommendation } from './AssessmentView';

interface CareerRoadmapProps {
  form: StudentAssessmentForm;
  recommendations: MlRecommendation[];
  selectedCareerId: string;
  onSelectCareerId: (careerPathId: string) => void;
  placements: WorkPlacementOpportunity[];
}

function StatusBadge({ status }: { status: RoadmapStep['status'] }) {
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Completed</span>
      </span>
    );
  }
  if (status === 'Active') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F294A]">
        <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Active Stage</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Upcoming</span>
    </span>
  );
}

export function CareerRoadmap({
  form,
  recommendations,
  selectedCareerId,
  onSelectCareerId,
  placements,
}: CareerRoadmapProps) {
  const activeRec =
    recommendations.find((r) => r.careerPathId === selectedCareerId) ??
    recommendations[0];

  if (!activeRec) return null;

  const steps = buildCareerRoadmap(form, activeRec, placements);

  return (
    <section
      aria-labelledby="roadmap-heading"
      className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="roadmap-heading" className="text-base font-semibold text-slate-900">
            Study-to-Placement Career Roadmap
          </h2>
          <p className="text-xs text-slate-500">
            Step-by-step progression from Year {form.yearOfStudy} studies to Ugandan work placement
          </p>
        </div>

        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2 shrink-0">
          <label htmlFor="roadmap-career-select" className="text-xs font-medium text-slate-600">
            Pathway:
          </label>
          <select
            id="roadmap-career-select"
            value={activeRec.careerPathId}
            onChange={(e) => onSelectCareerId(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none sm:w-auto sm:max-w-[230px]"
          >
            {recommendations.slice(0, 4).map((rec, index) => (
              <option key={rec.careerPathId} value={rec.careerPathId}>
                0{index + 1}. {rec.careerPath} ({rec.hybridScore.toFixed(0)}%)
              </option>
            ))}
          </select>
        </div>
      </div>

      <ol className="mt-5 space-y-0">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          return (
            <li key={step.stepNumber} className="relative flex gap-4 pb-6 last:pb-1">
              {/* Vertical Rail & Number Marker */}
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold tabular-nums ${
                    step.status === 'Completed'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                      : step.status === 'Active'
                        ? 'border-[#0F294A] bg-[#0F294A] text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-600'
                  }`}
                >
                  {step.stepNumber}
                </div>
                {!isLast && (
                  <div
                    aria-hidden="true"
                    className="mt-1.5 w-px flex-1 bg-slate-200"
                  />
                )}
              </div>

              {/* Step Body */}
              <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {step.timeframe}
                  </span>
                  <StatusBadge status={step.status} />
                </div>

                <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                <p className="text-xs leading-relaxed text-slate-600">{step.summary}</p>

                <ul className="space-y-1 pt-1 text-xs text-slate-700">
                  {step.milestones.map((milestone) => (
                    <li key={milestone} className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span>{milestone}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
