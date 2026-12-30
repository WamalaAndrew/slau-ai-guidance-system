import React, { useEffect, useState } from 'react';
import { Columns2, X } from 'lucide-react';
import { buildCareerComparison } from '../utils/compareCareers';
import type { MlRecommendation } from './AssessmentView';

interface CompareCareersModalProps {
  open: boolean;
  onClose: () => void;
  recommendations: MlRecommendation[];
  studentSkills: Record<string, number>;
  studentCgpa: number;
}

export function CompareCareersModal({
  open,
  onClose,
  recommendations,
  studentSkills,
  studentCgpa,
}: CompareCareersModalProps) {
  const [leftId, setLeftId] = useState(recommendations[0]?.careerPathId ?? '');
  const [rightId, setRightId] = useState(
    recommendations[1]?.careerPathId ?? recommendations[0]?.careerPathId ?? '',
  );

  useEffect(() => {
    if (!open) return;
    const validIds = new Set(recommendations.map((r) => r.careerPathId));
    if (!validIds.has(leftId) && recommendations[0]) {
      setLeftId(recommendations[0].careerPathId);
    }
    if (!validIds.has(rightId)) {
      setRightId(
        recommendations[1]?.careerPathId ??
          recommendations[0]?.careerPathId ??
          '',
      );
    }
  }, [open, recommendations, leftId, rightId]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || recommendations.length === 0) return null;

  const leftRec =
    recommendations.find((r) => r.careerPathId === leftId) ?? recommendations[0];
  const rightRec =
    recommendations.find((r) => r.careerPathId === rightId) ??
    recommendations[1] ??
    recommendations[0];

  const comparison = buildCareerComparison(studentSkills, leftRec, rightRec);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-careers-title"
        data-testid="compare-careers-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-6">
          <div className="flex items-start gap-2.5">
            <Columns2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#0F294A]"
              aria-hidden="true"
            />
            <div>
              <h2
                id="compare-careers-title"
                className="text-base font-bold text-slate-900 sm:text-lg"
              >
                Compare Careers — Side-by-Side Skill & Market Matrix
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select two recommended career paths to compare required competencies against your current scores
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close career comparison"
            className="rounded-md border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Split-Screen Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {/* Split-Screen Career Selectors & Overview Cards */}
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 md:grid-cols-2 md:gap-0 md:divide-x md:divide-slate-200">
            {/* Left Career Pane */}
            <div className="space-y-3 p-4">
              <div>
                <label
                  htmlFor="compare-career-left"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Career Path A
                </label>
                <select
                  id="compare-career-left"
                  value={comparison.left.careerPathId}
                  onChange={(e) => setLeftId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none"
                >
                  {recommendations.map((rec, idx) => (
                    <option key={rec.careerPathId} value={rec.careerPathId}>
                      0{idx + 1}. {rec.careerPath} ({rec.hybridScore.toFixed(1)}%)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3 text-xs">
                <div>
                  <span className="text-slate-500">Hybrid Match</span>
                  <p className="font-mono text-sm font-bold text-[#0F294A] tabular-nums">
                    {comparison.left.hybridScore.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Min CGPA</span>
                  <p
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      studentCgpa >= comparison.left.minCgpa
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {comparison.left.minCgpa.toFixed(1)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">UBOS Demand · MoES</span>
                  <p className="font-mono font-medium text-slate-900 tabular-nums">
                    {comparison.left.ubosDemandIndex}/100 · {comparison.left.moesPlacementRate}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Starter Pay</span>
                  <p className="font-mono font-medium text-slate-900 tabular-nums">
                    {comparison.left.medianStarterUgx}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Career Pane */}
            <div className="space-y-3 border-t border-slate-200 p-4 md:border-t-0">
              <div>
                <label
                  htmlFor="compare-career-right"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Career Path B
                </label>
                <select
                  id="compare-career-right"
                  value={comparison.right.careerPathId}
                  onChange={(e) => setRightId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none"
                >
                  {recommendations.map((rec, idx) => (
                    <option key={rec.careerPathId} value={rec.careerPathId}>
                      0{idx + 1}. {rec.careerPath} ({rec.hybridScore.toFixed(1)}%)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3 text-xs">
                <div>
                  <span className="text-slate-500">Hybrid Match</span>
                  <p className="font-mono text-sm font-bold text-[#0F294A] tabular-nums">
                    {comparison.right.hybridScore.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Min CGPA</span>
                  <p
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      studentCgpa >= comparison.right.minCgpa
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {comparison.right.minCgpa.toFixed(1)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">UBOS Demand · MoES</span>
                  <p className="font-mono font-medium text-slate-900 tabular-nums">
                    {comparison.right.ubosDemandIndex}/100 · {comparison.right.moesPlacementRate}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Starter Pay</span>
                  <p className="font-mono font-medium text-slate-900 tabular-nums">
                    {comparison.right.medianStarterUgx}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Side-by-Side Required vs. Current Skills Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Competency Dimension</th>
                  <th className="px-3 py-3 text-right font-semibold text-[#0F294A]">
                    Your Current
                  </th>
                  <th className="px-3 py-3 text-right font-semibold">
                    {comparison.left.careerPath} (Req. / Status)
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">
                    {comparison.right.careerPath} (Req. / Status)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparison.rows.map((row) => (
                  <tr key={row.skill} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {row.skill}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#0F294A] tabular-nums">
                      {row.current.toFixed(1)} / 5.0
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      <span className="text-slate-900">{row.leftRequired.toFixed(1)}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span
                        className={
                          row.leftDelta >= 0
                            ? 'font-medium text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {row.leftDelta >= 0 ? 'Met' : `${row.leftDelta.toFixed(1)}`}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      <span className="text-slate-900">{row.rightRequired.toFixed(1)}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span
                        className={
                          row.rightDelta >= 0
                            ? 'font-medium text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {row.rightDelta >= 0 ? 'Met' : `${row.rightDelta.toFixed(1)}`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <span className="text-xs text-slate-500">
            Scale 1.0 – 5.0 · Press Esc to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#0F294A] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#173a66]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
