import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardCheck, ShieldCheck } from 'lucide-react';
import {
  EmployerEvaluationRecord,
  InternshipLogbookEntry,
  LogbookSupervisorStatus,
  PlacementApplicationRecord,
  computeLogbookTotalHours,
  validateEmployerEvaluation,
} from '../utils/applications';

interface SupervisorDataPayload {
  application: {
    id: number | string;
    title: string;
    organization: string;
    location: string;
    sector: string;
    stage: string;
    startDate: string;
    endDate: string;
    supervisorName: string;
  };
  student: {
    displayName: string;
    studentNumber: string;
    faculty: string;
    programme: string;
    yearOfStudy: number;
  };
  logbooks: InternshipLogbookEntry[];
  evaluation: EmployerEvaluationRecord | null;
}

interface SupervisorPortalViewProps {
  token: string | null;
  localPreviewData?: SupervisorDataPayload | null;
  onBackToStudent: () => void;
  onLocalReviewLogbook?: (
    entryId: number | string,
    status: LogbookSupervisorStatus,
    comment: string,
  ) => void;
  onLocalSubmitEvaluation?: (evaluation: EmployerEvaluationRecord) => void;
}

export function SupervisorPortalView({
  token,
  localPreviewData,
  onBackToStudent,
  onLocalReviewLogbook,
  onLocalSubmitEvaluation,
}: SupervisorPortalViewProps) {
  const [data, setData] = useState<SupervisorDataPayload | null>(localPreviewData ?? null);
  const [loading, setLoading] = useState(Boolean(token && !localPreviewData));
  const [error, setError] = useState<string | null>(null);
  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
  const [reviewSavingId, setReviewSavingId] = useState<string | number | null>(null);

  const [supervisorName, setSupervisorName] = useState(
    localPreviewData?.evaluation?.supervisorName ||
      localPreviewData?.application.supervisorName ||
      '',
  );
  const [supervisorRole, setSupervisorRole] = useState(
    localPreviewData?.evaluation?.supervisorRole || 'Workplace Supervisor',
  );
  const [organization, setOrganization] = useState(
    localPreviewData?.evaluation?.organization ||
      localPreviewData?.application.organization ||
      '',
  );
  const [attendanceRating, setAttendanceRating] = useState(
    localPreviewData?.evaluation?.attendanceRating || 5,
  );
  const [technicalRating, setTechnicalRating] = useState(
    localPreviewData?.evaluation?.technicalRating || 4,
  );
  const [teamworkRating, setTeamworkRating] = useState(
    localPreviewData?.evaluation?.teamworkRating || 5,
  );
  const [feedbackSummary, setFeedbackSummary] = useState(
    localPreviewData?.evaluation?.feedbackSummary || '',
  );
  const [recommendForHire, setRecommendForHire] = useState(
    localPreviewData?.evaluation?.recommendForHire ?? true,
  );
  const [evalSaving, setEvalSaving] = useState(false);
  const [evalMessage, setEvalMessage] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  useEffect(() => {
    if (localPreviewData) {
      setData(localPreviewData);
      setOrganization(
        localPreviewData.evaluation?.organization ||
          localPreviewData.application.organization,
      );
      if (localPreviewData.evaluation) {
        setSupervisorName(localPreviewData.evaluation.supervisorName);
        setSupervisorRole(localPreviewData.evaluation.supervisorRole);
        setAttendanceRating(localPreviewData.evaluation.attendanceRating);
        setTechnicalRating(localPreviewData.evaluation.technicalRating);
        setTeamworkRating(localPreviewData.evaluation.teamworkRating);
        setFeedbackSummary(localPreviewData.evaluation.feedbackSummary);
        setRecommendForHire(localPreviewData.evaluation.recommendForHire);
      }
      setLoading(false);
      return;
    }

    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/supervisor/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'Could not load verification record.');
        return body;
      })
      .then((body: SupervisorDataPayload) => {
        if (!active) return;
        setData(body);
        setOrganization(body.evaluation?.organization || body.application.organization);
        setSupervisorName(
          body.evaluation?.supervisorName || body.application.supervisorName || '',
        );
        if (body.evaluation) {
          setSupervisorRole(body.evaluation.supervisorRole);
          setAttendanceRating(body.evaluation.attendanceRating);
          setTechnicalRating(body.evaluation.technicalRating);
          setTeamworkRating(body.evaluation.teamworkRating);
          setFeedbackSummary(body.evaluation.feedbackSummary);
          setRecommendForHire(body.evaluation.recommendForHire);
        }
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Unable to verify supervisor link.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, localPreviewData]);

  const handleReviewEntry = async (
    entryId: number | string,
    status: LogbookSupervisorStatus,
  ) => {
    const comment = (reviewComments[String(entryId)] || '').trim();
    if (localPreviewData && onLocalReviewLogbook) {
      onLocalReviewLogbook(entryId, status, comment);
      return;
    }
    if (!token) return;

    setReviewSavingId(entryId);
    try {
      const res = await fetch(
        `/api/supervisor/${encodeURIComponent(token)}/logbooks/${encodeURIComponent(String(entryId))}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, comment }),
        },
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not save review.');
      setData((prev) =>
        prev
          ? {
              ...prev,
              logbooks: prev.logbooks.map((l) =>
                String(l.id) === String(entryId) ? body.entry : l,
              ),
            }
          : prev,
      );
    } catch (err: any) {
      setError(err?.message || 'Could not submit logbook sign-off.');
    } finally {
      setReviewSavingId(null);
    }
  };

  const handleSubmitEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvalError(null);
    setEvalMessage(null);

    const payload = {
      supervisorName: supervisorName.trim(),
      supervisorRole: supervisorRole.trim(),
      organization: organization.trim(),
      attendanceRating,
      technicalRating,
      teamworkRating,
      feedbackSummary: feedbackSummary.trim(),
      recommendForHire,
    };

    const check = validateEmployerEvaluation(payload);
    if (!check.valid) {
      setEvalError(check.error || 'Complete all evaluation fields.');
      return;
    }

    if (localPreviewData && onLocalSubmitEvaluation) {
      const localEval: EmployerEvaluationRecord = {
        applicationId: localPreviewData.application.id,
        ...payload,
        submittedAt: new Date().toISOString(),
      };
      onLocalSubmitEvaluation(localEval);
      setEvalMessage('Employer evaluation recorded for this industrial placement.');
      return;
    }

    if (!token) return;
    setEvalSaving(true);
    try {
      const res = await fetch(`/api/supervisor/${encodeURIComponent(token)}/evaluation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not submit employer evaluation.');
      setData((prev) => (prev ? { ...prev, evaluation: body.evaluation } : prev));
      setEvalMessage('Final employer evaluation recorded directly with SLAU Directorate.');
    } catch (err: any) {
      setEvalError(err?.message || 'Failed to submit employer evaluation.');
    } finally {
      setEvalSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Verifying SLAU Industrial Training supervisor workspace...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-lg border border-red-200 bg-white p-8">
        <h1 className="text-lg font-bold text-slate-900">Supervisor Verification Link</h1>
        <p className="text-sm text-red-700">
          {error || 'No active industrial training placement found for this link.'}
        </p>
        <button
          type="button"
          onClick={onBackToStudent}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to SLAU Career Workspace</span>
        </button>
      </div>
    );
  }

  const logStats = computeLogbookTotalHours(data.logbooks);

  return (
    <div data-testid="supervisor-portal-view" className="mx-auto max-w-5xl space-y-6">
      <section className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>St. Lawrence University · Workplace Supervisor Verification Portal</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {data.application.organization} — {data.application.title}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Trainee: <strong className="text-slate-900">{data.student.displayName}</strong> (
            <span className="font-mono">{data.student.studentNumber}</span>) · {data.student.programme} (Year{' '}
            {data.student.yearOfStudy})
          </p>
        </div>

        <button
          type="button"
          data-testid="back-to-student-workspace-btn"
          onClick={onBackToStudent}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Student Workspace</span>
        </button>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Placement Status</span>
          <p className="mt-1 text-sm font-bold text-[#0F294A]">{data.application.stage}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Logged Training Hours</span>
          <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {logStats.totalHours} hrs
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Weekly Sign-offs</span>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {logStats.approvedWeeks} / {data.logbooks.length} approved
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Final Evaluation</span>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {data.evaluation ? 'Submitted' : 'Pending Supervisor Review'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weekly Logbook Verification */}
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Weekly Industrial Training Logbooks
            </h2>
            <p className="text-xs text-slate-500">
              Approve or request revisions on weekly tasks and logged workplace hours.
            </p>
          </div>

          {data.logbooks.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              No weekly logbook entries submitted by the trainee yet.
            </p>
          ) : (
            <div className="space-y-4">
              {data.logbooks.map((entry) => (
                <article
                  key={entry.id}
                  data-testid={`supervisor-logbook-week-${entry.weekNumber}`}
                  className="rounded-md border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F294A]">
                      Week {entry.weekNumber} · {entry.hoursLogged} hrs
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        entry.supervisorStatus === 'Approved'
                          ? 'text-emerald-700'
                          : entry.supervisorStatus === 'Needs Revision'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {entry.supervisorStatus}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-800">{entry.tasksCompleted}</p>
                  <p className="text-[11px] text-slate-500">
                    Skills Applied: {entry.skillsApplied}
                  </p>
                  {entry.supervisorComment && (
                    <p className="rounded bg-white px-2.5 py-1.5 text-xs text-slate-700 border border-slate-200">
                      <strong className="font-semibold">Supervisor Note:</strong> {entry.supervisorComment}
                    </p>
                  )}

                  <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={reviewComments[String(entry.id)] ?? ''}
                      onChange={(e) =>
                        setReviewComments((prev) => ({
                          ...prev,
                          [String(entry.id)]: e.target.value,
                        }))
                      }
                      placeholder="Optional supervisor feedback comment..."
                      className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`approve-week-${entry.weekNumber}-btn`}
                        disabled={reviewSavingId === entry.id}
                        onClick={() => handleReviewEntry(entry.id, 'Approved')}
                        className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        Approve Week
                      </button>
                      <button
                        type="button"
                        disabled={reviewSavingId === entry.id}
                        onClick={() => handleReviewEntry(entry.id, 'Needs Revision')}
                        className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                      >
                        Revise
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Final Employer Evaluation Form */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Final Employer Competency Evaluation
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Official SLAU industrial training assessment returned to the Career Directorate.
            </p>
          </div>

          <form onSubmit={handleSubmitEvaluation} noValidate className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="eval-sup-name" className="mb-1 block text-xs font-medium text-slate-700">
                Supervisor Name
              </label>
              <input
                id="eval-sup-name"
                type="text"
                value={supervisorName}
                onChange={(e) => setSupervisorName(e.target.value)}
                placeholder="e.g., Eng. Samuel Kato"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="eval-sup-role" className="mb-1 block text-xs font-medium text-slate-700">
                  Role / Title
                </label>
                <input
                  id="eval-sup-role"
                  type="text"
                  value={supervisorRole}
                  onChange={(e) => setSupervisorRole(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="eval-sup-org" className="mb-1 block text-xs font-medium text-slate-700">
                  Organization
                </label>
                <input
                  id="eval-sup-org"
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Attendance', val: attendanceRating, set: setAttendanceRating, id: 'eval-att' },
                { label: 'Technical', val: technicalRating, set: setTechnicalRating, id: 'eval-tech' },
                { label: 'Teamwork', val: teamworkRating, set: setTeamworkRating, id: 'eval-team' },
              ].map((item) => (
                <div key={item.id}>
                  <label htmlFor={item.id} className="mb-1 block text-[11px] font-medium text-slate-700">
                    {item.label} (1–5)
                  </label>
                  <select
                    id={item.id}
                    value={item.val}
                    onChange={(e) => item.set(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div>
              <label htmlFor="eval-summary" className="mb-1 block text-xs font-medium text-slate-700">
                Workplace Competency Summary
              </label>
              <textarea
                id="eval-summary"
                rows={3}
                value={feedbackSummary}
                onChange={(e) => setFeedbackSummary(e.target.value)}
                placeholder="Summarize reliability, technical growth, and readiness for graduate employment..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={recommendForHire}
                onChange={(e) => setRecommendForHire(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#0F294A]"
              />
              <span>Recommend trainee for future graduate retention or referral</span>
            </label>

            {evalError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {evalError}
              </p>
            )}
            {evalMessage && (
              <p
                data-testid="employer-eval-success"
                className="flex items-center gap-1.5 text-xs font-medium text-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{evalMessage}</span>
              </p>
            )}

            <button
              type="submit"
              data-testid="submit-employer-eval-btn"
              disabled={evalSaving}
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
            >
              {evalSaving
                ? 'Submitting Evaluation...'
                : data.evaluation
                  ? 'Update Employer Evaluation'
                  : 'Submit Final Employer Evaluation'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
