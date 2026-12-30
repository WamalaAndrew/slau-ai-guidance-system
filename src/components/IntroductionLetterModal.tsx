import React, { useEffect, useState } from 'react';
import { Download, FileCheck2, X } from 'lucide-react';
import { validateIntroLetterInput } from '../utils/applications';
import {
  buildIntroLetterReference,
  generateIntroductionLetterPdf,
} from '../utils/introductionLetter';
import { StudentAssessmentForm } from '../utils/validation';

interface IntroductionLetterModalProps {
  open: boolean;
  onClose: () => void;
  profile: StudentAssessmentForm;
  studentName: string;
  placement: {
    placementId: string;
    title: string;
    organization: string;
    location: string;
    sector: string;
  } | null;
  onRecordGenerated: (meta: { startDate: string; endDate: string }) => Promise<void>;
}

export function IntroductionLetterModal({
  open,
  onClose,
  profile,
  studentName,
  placement,
  onRecordGenerated,
}: IntroductionLetterModalProps) {
  const [nameInput, setNameInput] = useState(studentName || '');
  const [regInput, setRegInput] = useState(profile.studentNumber || '');
  const [recipientTitle, setRecipientTitle] = useState('Human Resource & Industrial Training Manager');
  const [startDate, setStartDate] = useState('2026-06-01');
  const [endDate, setEndDate] = useState('2026-08-31');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNameInput(studentName || '');
      setRegInput(profile.studentNumber || '');
      setError(null);
      setSuccessMsg(null);
    }
  }, [open, studentName, profile.studentNumber, placement?.placementId]);

  if (!open || !placement) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateIntroLetterInput({
      studentName: nameInput,
      studentNumber: regInput,
      faculty: profile.faculty || 'Faculty of Computing & Information Technology',
      programme: profile.programme || 'Undergraduate Degree Programme',
      organization: placement.organization,
      recipientTitle,
      startDate,
      endDate,
    });
    if (!check.valid) {
      setError(check.error || 'Complete all required introduction letter fields.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const refNum = buildIntroLetterReference(regInput);
      const filename = generateIntroductionLetterPdf({
        referenceNumber: refNum,
        studentName: nameInput.trim(),
        studentNumber: regInput.trim(),
        faculty: profile.faculty || 'St. Lawrence University',
        programme: profile.programme || 'Industrial Training Programme',
        yearOfStudy: profile.yearOfStudy >= 1 ? profile.yearOfStudy : 3,
        organization: placement.organization,
        recipientTitle: recipientTitle.trim(),
        location: placement.location,
        startDate,
        endDate,
      });

      await onRecordGenerated({ startDate, endDate });
      setSuccessMsg(
        `Official SLAU Introduction Letter (${filename}) downloaded and application stage updated to Introduction Letter Requested.`,
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to generate introduction letter.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-letter-modal-title"
      data-testid="intro-letter-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              SLAU Directorate of Industrial Training
            </p>
            <h2
              id="intro-letter-modal-title"
              className="mt-0.5 text-base font-bold text-slate-900"
            >
              Generate Industrial Training Introduction Letter
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close introduction letter modal"
            className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleGenerate} noValidate className="space-y-4 p-5">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            <strong className="font-semibold text-slate-900">{placement.organization}</strong> —{' '}
            {placement.title} ({placement.location})
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="intro-student-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Student Full Name
              </label>
              <input
                id="intro-student-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g., Amina Nabwire"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="intro-reg-no"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                SLAU Registration Number
              </label>
              <input
                id="intro-reg-no"
                type="text"
                value={regInput}
                onChange={(e) => setRegInput(e.target.value)}
                placeholder="e.g., SLAU/23/BIT/0142"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="intro-recipient-title"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Addressee / Host Recipient Title
            </label>
            <input
              id="intro-recipient-title"
              type="text"
              value={recipientTitle}
              onChange={(e) => setRecipientTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="intro-start-date"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Training Start Date
              </label>
              <input
                id="intro-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="intro-end-date"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Training End Date
              </label>
              <input
                id="intro-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              data-testid="intro-letter-success"
              className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900"
            >
              <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              data-testid="confirm-intro-letter-btn"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {submitting ? 'Generating Letter...' : 'Download Official Introduction Letter PDF'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
