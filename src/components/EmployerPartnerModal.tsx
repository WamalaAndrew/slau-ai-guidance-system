import React, { useState } from 'react';
import { Building2, CheckCircle2, Send, X } from 'lucide-react';
import { CAREER_PATHS, WorkPlacementOpportunity } from '../data/ugandaCareerDataset';
import {
  PartnerPlacementSubmission,
  validatePartnerSubmissionInput,
} from '../utils/placementsMeta';

interface EmployerPartnerModalProps {
  open: boolean;
  onClose: () => void;
}

const INITIAL_SUBMISSION: PartnerPlacementSubmission = {
  title: '',
  organization: '',
  location: 'Kampala, Uganda',
  sector: 'Information Technology & FinTech',
  type: 'Industrial Training',
  careerPathIds: [CAREER_PATHS[0]?.id || 'software-data-eng'],
  duration: '3–6 Months',
  stipendUgx: 'UGX 600,000 / month',
  minCgpa: 2.8,
  requiredSkills: ['Python', 'SQL', 'Teamwork'],
  applicationWindow: 'May – August 2026 Intake',
  applicationDeadline: '',
  employerContactEmail: '',
  portalUrl: '',
  summary: '',
};

export function EmployerPartnerModal({ open, onClose }: EmployerPartnerModalProps) {
  const [form, setForm] = useState<PartnerPlacementSubmission>(INITIAL_SUBMISSION);
  const [skillsInput, setSkillsInput] = useState(INITIAL_SUBMISSION.requiredSkills.join(', '));
  const [minCgpaText, setMinCgpaText] = useState('2.8');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedNotice(null);

    const payload: PartnerPlacementSubmission = {
      ...form,
      title: form.title.trim(),
      organization: form.organization.trim(),
      location: form.location.trim(),
      sector: form.sector.trim(),
      duration: form.duration.trim(),
      stipendUgx: form.stipendUgx.trim(),
      minCgpa: parseFloat(minCgpaText) || 0,
      requiredSkills: skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      applicationWindow: form.applicationWindow.trim(),
      applicationDeadline: form.applicationDeadline.trim(),
      employerContactEmail: form.employerContactEmail.trim(),
      portalUrl: form.portalUrl.trim() || 'https://slau.ac.ug/careers/',
      summary: form.summary.trim(),
    };

    const check = validatePartnerSubmissionInput(payload);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch('/api/placements/partner-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submission: payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fields) setErrors(data.fields);
        throw new Error(data.error || 'Could not submit placement for review.');
      }
      setSubmittedNotice(
        `Submitted "${payload.title}" at ${payload.organization} to the SLAU Career Directorate review queue. A confirmation has been dispatched to ${payload.employerContactEmail}.`,
      );
      setForm(INITIAL_SUBMISSION);
      setSkillsInput(INITIAL_SUBMISSION.requiredSkills.join(', '));
      setMinCgpaText('2.8');
    } catch (err: any) {
      setSubmitError(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-modal-title"
      data-testid="employer-partner-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-5 w-5 text-[#0F294A]" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium text-slate-500">
                St. Lawrence University Ugandan Employer Partner Portal
              </p>
              <h2 id="partner-modal-title" className="text-base font-bold text-slate-900">
                Submit Internship or Graduate Placement Role
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close employer submission modal"
            className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
          <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600">
            Partner listings are reviewed by the SLAU Career Directorate before going live to matched students and job alert subscribers.
          </p>

          {submittedNotice && (
            <div
              data-testid="partner-submit-success"
              className="flex items-start gap-2 rounded border border-emerald-200 bg-emerald-50 p-3 text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{submittedNotice}</span>
            </div>
          )}

          {submitError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {submitError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="partner-title" className="mb-1 block font-medium text-slate-700">
                Role Title *
              </label>
              <input
                id="partner-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Junior Software Developer Intern"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
              {errors.title && <p className="mt-1 text-[11px] text-red-700">{errors.title}</p>}
            </div>
            <div>
              <label htmlFor="partner-org" className="mb-1 block font-medium text-slate-700">
                Organization Name *
              </label>
              <input
                id="partner-org"
                type="text"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                placeholder="e.g., Centenary Bank Uganda"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
              {errors.organization && (
                <p className="mt-1 text-[11px] text-red-700">{errors.organization}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="partner-email" className="mb-1 block font-medium text-slate-700">
                HR / Supervisor Email *
              </label>
              <input
                id="partner-email"
                type="email"
                value={form.employerContactEmail}
                onChange={(e) => setForm({ ...form, employerContactEmail: e.target.value })}
                placeholder="hr@organization.co.ug"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
              {errors.employerContactEmail && (
                <p className="mt-1 text-[11px] text-red-700">{errors.employerContactEmail}</p>
              )}
            </div>
            <div>
              <label htmlFor="partner-deadline" className="mb-1 block font-medium text-slate-700">
                Application Deadline *
              </label>
              <input
                id="partner-deadline"
                type="date"
                value={form.applicationDeadline}
                onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-slate-900"
              />
              {errors.applicationDeadline && (
                <p className="mt-1 text-[11px] text-red-700">{errors.applicationDeadline}</p>
              )}
            </div>
            <div>
              <label htmlFor="partner-type" className="mb-1 block font-medium text-slate-700">
                Opportunity Type
              </label>
              <select
                id="partner-type"
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as WorkPlacementOpportunity['type'],
                  })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
              >
                <option value="Industrial Training">Industrial Training</option>
                <option value="Internship">Internship</option>
                <option value="Graduate Trainee">Graduate Trainee</option>
                <option value="Entry-Level Role">Entry-Level Role</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="partner-location" className="mb-1 block font-medium text-slate-700">
                Location *
              </label>
              <input
                id="partner-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
              {errors.location && <p className="mt-1 text-[11px] text-red-700">{errors.location}</p>}
            </div>
            <div>
              <label htmlFor="partner-sector" className="mb-1 block font-medium text-slate-700">
                Sector *
              </label>
              <input
                id="partner-sector"
                type="text"
                value={form.sector}
                onChange={(e) => setForm({ ...form, sector: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
              {errors.sector && <p className="mt-1 text-[11px] text-red-700">{errors.sector}</p>}
            </div>
            <div>
              <label htmlFor="partner-cgpa" className="mb-1 block font-medium text-slate-700">
                Min CGPA (1.0 – 5.0)
              </label>
              <input
                id="partner-cgpa"
                type="number"
                step="0.1"
                min={1}
                max={5}
                value={minCgpaText}
                onChange={(e) => setMinCgpaText(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-slate-900"
              />
              {errors.minCgpa && <p className="mt-1 text-[11px] text-red-700">{errors.minCgpa}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="partner-career" className="mb-1 block font-medium text-slate-700">
                Target Career Alignment
              </label>
              <select
                id="partner-career"
                value={form.careerPathIds[0]}
                onChange={(e) => setForm({ ...form, careerPathIds: [e.target.value] })}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
              >
                {CAREER_PATHS.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="partner-stipend" className="mb-1 block font-medium text-slate-700">
                Monthly Stipend / Allowance
              </label>
              <input
                id="partner-stipend"
                type="text"
                value={form.stipendUgx}
                onChange={(e) => setForm({ ...form, stipendUgx: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="partner-skills" className="mb-1 block font-medium text-slate-700">
                Required Skills (comma-separated)
              </label>
              <input
                id="partner-skills"
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="partner-url" className="mb-1 block font-medium text-slate-700">
                Application Portal URL
              </label>
              <input
                id="partner-url"
                type="url"
                value={form.portalUrl}
                onChange={(e) => setForm({ ...form, portalUrl: e.target.value })}
                placeholder="https://careers.company.co.ug/..."
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
              />
              {errors.portalUrl && (
                <p className="mt-1 text-[11px] text-red-700">{errors.portalUrl}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="partner-summary" className="mb-1 block font-medium text-slate-700">
              Role Scope & Deliverables *
            </label>
            <textarea
              id="partner-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Outline key industrial training responsibilities, mentoring support, and SLAU faculty preferences..."
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-900"
            />
            {errors.summary && <p className="mt-1 text-[11px] text-red-700">{errors.summary}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              data-testid="submit-partner-placement-btn"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? 'Submitting...' : 'Submit for Directorate Approval'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
