import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { RESEARCH_BENCHMARKS, SLAU_FACULTIES } from '../data/ugandaCareerDataset';
import { downloadSurveyHistoryCsv } from '../utils/surveyExport';
import {
  buildSkillProgressionData,
  KEY_TRACKED_SKILLS,
  SurveySubmissionRecord,
} from '../utils/skillProgression';
import {
  AppendixASurveyForm,
  calculateKrejcieMorganSample,
  validateAppendixASurvey,
} from '../utils/validation';
import { SkillProgressionChart } from './SkillProgressionChart';

export interface LiveEmployabilityStats {
  placedApplicationsCount: number;
  employerEvaluationsCount: number;
  avgAttendance: number;
  avgTechnical: number;
  avgTeamwork: number;
  hireRecommendRate: number;
  gradedTraineesCount: number;
  registrarApprovedCount: number;
}

export interface ModelEvaluationResult {
  labels: string[];
  matrix: number[][];
  sampleSize: number;
  baselineSampleSize?: number;
  liveOutcomesCount?: number;
  accuracies: Record<string, number>;
  employabilityStats?: LiveEmployabilityStats | null;
}

interface EvaluationViewProps {
  evaluation: ModelEvaluationResult | null;
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSubmitSurvey: (survey: AppendixASurveyForm) => Promise<void>;
  surveyHistory: SurveySubmissionRecord[];
  currentSkills: Record<string, number>;
  studentNumber?: string;
}

function buildInitialSkillRatings(skills: Record<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const item of KEY_TRACKED_SKILLS) {
    const raw = Number(skills[item.key]);
    result[item.key] = Number.isFinite(raw) && raw >= 1 && raw <= 5 ? raw : 3;
  }
  return result;
}

export function EvaluationView({
  evaluation,
  isAuthenticated,
  onSignIn,
  onSubmitSurvey,
  surveyHistory,
  currentSkills,
  studentNumber,
}: EvaluationViewProps) {
  const [survey, setSurvey] = useState<AppendixASurveyForm>(() => ({
    respondentRole: 'Student',
    faculty: SLAU_FACULTIES[0].faculty,
    yearOfStudy: 3,
    cgpaBand: '3.50 – 3.99',
    receivedGuidance: 'Once or twice',
    satisfactionRating: 3,
    placementChallenge: 'Limited link between coursework skills and Ugandan internship listings.',
    desiredSupport: 'Automated skill-gap analysis and Kampala employer placement matching.',
    skillRatings: buildInitialSkillRatings(currentSkills),
    privacyConsent: true,
  }));
  const [surveyErrors, setSurveyErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const kmComputed = calculateKrejcieMorganSample(RESEARCH_BENCHMARKS.totalPopulation);

  const progressionPoints = useMemo(
    () => buildSkillProgressionData(surveyHistory),
    [surveyHistory],
  );

  const handleSurveySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitMessage(null);
    setSubmitError(null);
    const validation = validateAppendixASurvey(survey);
    if (!validation.valid) {
      setSurveyErrors(validation.errors);
      return;
    }
    setSurveyErrors({});

    setSubmitting(true);
    try {
      await onSubmitSurvey(survey);
      setSubmitMessage(
        isAuthenticated
          ? 'Appendix A questionnaire and skill ratings recorded in Cloud SQL PostgreSQL.'
          : 'Survey checkpoint added to your skill progression chart. Sign in with Google to persist in Cloud SQL.',
      );
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to save questionnaire response.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          {RESEARCH_BENCHMARKS.university} · {RESEARCH_BENCHMARKS.studyPeriod} ·{' '}
          {RESEARCH_BENCHMARKS.legalFramework}
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Model Validation, Skill Progression & Appendix A Survey
        </h1>
      </section>

      {/* Longitudinal Skill Development Over Time (Survey History) */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Skill Development Over Time (Survey History)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Longitudinal progression across key competency categories recorded in Appendix A check-ins
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="font-mono text-xs font-medium text-[#0F294A] tabular-nums">
              {progressionPoints.length} {progressionPoints.length === 1 ? 'submission' : 'submissions'} · Scale 1.0 – 5.0
            </span>
            <button
              type="button"
              disabled={surveyHistory.length === 0}
              onClick={() => {
                if (surveyHistory.length === 0) return;
                const result = downloadSurveyHistoryCsv(surveyHistory, studentNumber);
                setExportNotice(
                  `Exported ${result.rowCount} survey ${result.rowCount === 1 ? 'submission' : 'submissions'} to ${result.filename}.`,
                );
              }}
              data-testid="export-survey-csv-btn"
              title={
                surveyHistory.length === 0
                  ? 'Submit at least one Appendix A checkpoint below to export CSV'
                  : 'Export Survey History to CSV spreadsheet'
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {exportNotice && (
          <p
            data-testid="survey-export-notice"
            className="mb-3 text-xs font-medium text-emerald-700"
          >
            {exportNotice}
          </p>
        )}

        <SkillProgressionChart points={progressionPoints} />
      </section>

      {/* ML Performance & Confusion Matrix */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            AI/ML Model Accuracy Benchmarking
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Leave-One-Out Cross-Validation (Python 3.11 ML Engine · n=
            {evaluation?.sampleSize ?? 48} cohorts: {evaluation?.baselineSampleSize ?? 48} graduate baseline +{' '}
            {evaluation?.liveOutcomesCount ?? 0} live outcomes)
          </p>

          {!evaluation ? (
            <p className="mt-4 text-xs text-slate-500">Loading Python ML evaluation metrics...</p>
          ) : (
            <div className="mt-5 space-y-4">
              {Object.entries(evaluation.accuracies).map(([name, acc]) => (
                <div key={name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800">{name}</span>
                    <span className="font-mono font-semibold text-[#0F294A] tabular-nums shrink-0">
                      {acc.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded bg-slate-100">
                    <div
                      className="h-full bg-[#0F294A]"
                      style={{ width: `${Math.min(100, acc)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900">
            Hybrid Classifier Confusion Matrix
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Actual Career Path (Rows) vs. Predicted Career Path (Columns)
          </p>

          {evaluation && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-center font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-2 pr-3 text-left font-sans font-medium">Actual \ Pred</th>
                    {evaluation.labels.map((lbl) => (
                      <th key={lbl} className="px-2 py-2 font-medium">
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evaluation.matrix.map((row, rIdx) => (
                    <tr key={evaluation.labels[rIdx]}>
                      <td className="py-2 pr-3 text-left font-sans font-medium text-slate-800 whitespace-nowrap">
                        {evaluation.labels[rIdx]}
                      </td>
                      {row.map((val, cIdx) => {
                        const isDiag = rIdx === cIdx;
                        return (
                          <td
                            key={`${rIdx}-${cIdx}`}
                            className={`px-2 py-2 ${
                              isDiag
                                ? 'bg-[#0F294A]/10 font-bold text-[#0F294A]'
                                : val > 0
                                  ? 'bg-amber-50 font-medium text-amber-800'
                                  : 'text-slate-400'
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Live Outcome-Calibrated Cohort & Employer Feedback Analytics */}
      <section
        data-testid="live-outcome-calibration-card"
        className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
      >
        <div className="flex flex-col gap-1 border-b border-slate-100 pb-3 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Outcome-Calibrated Cohort & Employer Analytics
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Real PostgreSQL student placements & host supervisor evaluations continuously enrich KNN / Collaborative Filtering weights
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#0F294A] tabular-nums">
            Total Training Vectors: {evaluation?.sampleSize ?? 48}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-slate-500">Confirmed Live Outcomes</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#0F294A] tabular-nums">
              {evaluation?.liveOutcomesCount ?? 0}
            </p>
            <p className="text-[11px] text-slate-500">
              {evaluation?.employabilityStats?.placedApplicationsCount ?? 0} placed students
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-slate-500">Hire Recommend Rate</p>
            <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
              {evaluation?.employabilityStats?.employerEvaluationsCount
                ? `${evaluation.employabilityStats.hireRecommendRate}%`
                : '—'}
            </p>
            <p className="text-[11px] text-slate-500">
              {evaluation?.employabilityStats?.employerEvaluationsCount ?? 0} employer review(s)
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-slate-500">Supervisor Technical / Teamwork</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {evaluation?.employabilityStats?.employerEvaluationsCount
                ? `${evaluation.employabilityStats.avgTechnical.toFixed(1)} / ${evaluation.employabilityStats.avgTeamwork.toFixed(1)}`
                : '—'}
            </p>
            <p className="text-[11px] text-slate-500">Scale 1.0 – 5.0 avg</p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-slate-500">Registrar Graded Trainees</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#0F294A] tabular-nums">
              {evaluation?.employabilityStats?.registrarApprovedCount ?? 0} /{' '}
              {evaluation?.employabilityStats?.gradedTraineesCount ?? 0}
            </p>
            <p className="text-[11px] text-slate-500">Approved / Assessed</p>
          </div>
        </div>
      </section>

      {/* Krejcie & Morgan Stratified Sample + Qualitative Counsellor Findings */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Stratified University Sample (Krejcie & Morgan, 95% CI)
            </h2>
            <span className="font-mono text-xs font-medium text-[#0F294A] tabular-nums">
              N = {RESEARCH_BENCHMARKS.totalPopulation.toLocaleString()} · Formula n = {kmComputed} (Target: {RESEARCH_BENCHMARKS.targetSampleSize})
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">St. Lawrence University Faculty</th>
                  <th className="px-3 py-2 text-right font-medium">Population</th>
                  <th className="px-3 py-2 text-right font-medium">Target Sample</th>
                  <th className="pl-3 py-2 text-right font-medium">2024 Placement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {SLAU_FACULTIES.map((f) => (
                  <tr key={f.faculty}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">{f.faculty}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {f.population.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#0F294A] tabular-nums">
                      {f.sampleSize}
                    </td>
                    <td className="pl-3 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                      {f.placementRate2024}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0 space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            Counsellor & Staff Findings + Agile Plan
          </h2>
          <p className="text-xs text-slate-500">
            Purposive interviews: {RESEARCH_BENCHMARKS.qualitativeInterviews.careerCounsellors}{' '}
            career counsellors & {RESEARCH_BENCHMARKS.qualitativeInterviews.academicStaff}{' '}
            academic staff
          </p>
          <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
            {RESEARCH_BENCHMARKS.qualitativeInterviews.keyChallenges.map((item) => (
              <li key={item} className="border-b border-slate-100 pb-2 last:border-b-0">
                {item}
              </li>
            ))}
          </ul>

          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-semibold text-slate-900">
              4-Month Agile Mixed-Methods Plan
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              {RESEARCH_BENCHMARKS.developmentPhases.map((p) => (
                <li key={p.phase}>
                  <span className="font-semibold text-slate-800">
                    {p.phase}: {p.title}
                  </span>{' '}
                  ({p.timeline}) — {p.summary}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Appendix A Questionnaire */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Appendix A: Career Guidance & Placement Questionnaire
            </h2>
            <p className="text-xs text-slate-500">
              Structured data collection instrument (Google Forms / KoboToolbox digital equivalent)
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            Recorded Submissions: {surveyHistory.length}
          </span>
        </div>

        <form onSubmit={handleSurveySubmit} noValidate className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="survey-role" className="mb-1 block text-xs font-medium text-slate-700">
              Respondent Role
            </label>
            <select
              id="survey-role"
              value={survey.respondentRole}
              onChange={(e) =>
                setSurvey({
                  ...survey,
                  respondentRole: e.target.value as AppendixASurveyForm['respondentRole'],
                })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="Student">Undergraduate Student</option>
              <option value="Career Counsellor">Career Counsellor</option>
              <option value="Academic Staff">Academic Staff</option>
            </select>
          </div>

          <div>
            <label htmlFor="survey-faculty" className="mb-1 block text-xs font-medium text-slate-700">
              Faculty
            </label>
            <select
              id="survey-faculty"
              value={survey.faculty}
              onChange={(e) => setSurvey({ ...survey, faculty: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {SLAU_FACULTIES.map((f) => (
                <option key={f.faculty} value={f.faculty}>
                  {f.faculty}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="survey-guidance" className="mb-1 block text-xs font-medium text-slate-700">
              Prior Career Guidance Access
            </label>
            <select
              id="survey-guidance"
              value={survey.receivedGuidance}
              onChange={(e) =>
                setSurvey({
                  ...survey,
                  receivedGuidance: e.target.value as AppendixASurveyForm['receivedGuidance'],
                })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="Yes, regularly">Yes, regularly</option>
              <option value="Once or twice">Once or twice</option>
              <option value="Never">Never</option>
            </select>
          </div>

          <div>
            <label htmlFor="survey-cgpa" className="mb-1 block text-xs font-medium text-slate-700">
              CGPA Band
            </label>
            <select
              id="survey-cgpa"
              value={survey.cgpaBand}
              onChange={(e) => setSurvey({ ...survey, cgpaBand: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="4.40 – 5.00">4.40 – 5.00 (First Class)</option>
              <option value="3.50 – 3.99">3.50 – 3.99 (Second Upper)</option>
              <option value="2.80 – 3.49">2.80 – 3.49 (Second Lower)</option>
              <option value="2.00 – 2.79">2.00 – 2.79 (Pass)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="survey-satisfaction"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Current Placement Satisfaction ({survey.satisfactionRating} / 5)
            </label>
            <input
              id="survey-satisfaction"
              type="range"
              min={1}
              max={5}
              value={survey.satisfactionRating}
              onChange={(e) =>
                setSurvey({ ...survey, satisfactionRating: Number(e.target.value) })
              }
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#0F294A]"
            />
          </div>

          <div>
            <label htmlFor="survey-year" className="mb-1 block text-xs font-medium text-slate-700">
              Year Group
            </label>
            <select
              id="survey-year"
              value={survey.yearOfStudy}
              onChange={(e) => setSurvey({ ...survey, yearOfStudy: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={1}>Year 1</option>
              <option value={2}>Year 2</option>
              <option value={3}>Year 3</option>
              <option value={4}>Year 4</option>
            </select>
          </div>

          {/* Longitudinal Key Skill Category Check-In */}
          <div className="sm:col-span-2 lg:col-span-3 border-t border-slate-100 pt-4">
            <p className="mb-3 text-xs font-semibold text-slate-800">
              Skill Category Check-In (1–5) · Tracked in Skill Development Line Chart
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {KEY_TRACKED_SKILLS.map((skill) => {
                const val = survey.skillRatings?.[skill.key] ?? 3;
                return (
                  <div key={skill.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`survey-skill-${skill.dataKey}`}
                        className="truncate text-xs font-medium text-slate-700"
                        title={skill.key}
                      >
                        {skill.label}
                      </label>
                      <span className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums shrink-0">
                        {val.toFixed(1)}
                      </span>
                    </div>
                    <input
                      id={`survey-skill-${skill.dataKey}`}
                      type="range"
                      min={1}
                      max={5}
                      step={0.5}
                      value={val}
                      onChange={(e) =>
                        setSurvey({
                          ...survey,
                          skillRatings: {
                            ...(survey.skillRatings ?? {}),
                            [skill.key]: Number(e.target.value),
                          },
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#0F294A]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="survey-challenge"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Primary Work Placement Challenge
              </label>
              <input
                id="survey-challenge"
                type="text"
                value={survey.placementChallenge}
                onChange={(e) => setSurvey({ ...survey, placementChallenge: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {surveyErrors.placementChallenge && (
                <p className="mt-1 text-xs text-red-700">{surveyErrors.placementChallenge}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="survey-support"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Desired AI Guidance Feature
              </label>
              <input
                id="survey-support"
                type="text"
                value={survey.desiredSupport}
                onChange={(e) => setSurvey({ ...survey, desiredSupport: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              {surveyErrors.desiredSupport && (
                <p className="mt-1 text-xs text-red-700">{surveyErrors.desiredSupport}</p>
              )}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-start gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={survey.privacyConsent}
                onChange={(e) => setSurvey({ ...survey, privacyConsent: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0F294A] shrink-0"
              />
              <span>
                I consent to anonymous academic evaluation storage under Uganda DPPA (2019).
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-xs font-medium text-[#0F294A] underline"
                >
                  Sign in to persist to Cloud SQL
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:opacity-60 sm:w-auto whitespace-nowrap shrink-0"
              >
                {submitting ? 'Submitting...' : 'Submit Appendix A Response'}
              </button>
            </div>
          </div>

          {surveyErrors.privacyConsent && (
            <p className="sm:col-span-2 lg:col-span-3 text-xs text-red-700">
              {surveyErrors.privacyConsent}
            </p>
          )}
          {submitMessage && (
            <p className="sm:col-span-2 lg:col-span-3 text-xs font-medium text-emerald-700">
              {submitMessage}
            </p>
          )}
          {submitError && (
            <p className="sm:col-span-2 lg:col-span-3 text-xs font-medium text-red-700">
              {submitError}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
