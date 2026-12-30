import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileText, Sparkles, X } from 'lucide-react';
import { WorkPlacementOpportunity } from '../data/ugandaCareerDataset';
import {
  GeneratedCvPackage,
  formatCoverLetterPlainText,
  formatCvPlainText,
  validateCvPackageEdit,
} from '../utils/cvBuilder';
import { downloadTailoredCoverLetterPdf, downloadTailoredCvPdf } from '../utils/cvPdf';
import { EvidenceItem, summarizeVerifiedEvidence } from '../utils/evidence';
import { StudentAssessmentForm } from '../utils/validation';
import type { MlRecommendation } from './AssessmentView';

interface CvCoverLetterModalProps {
  open: boolean;
  onClose: () => void;
  profile: StudentAssessmentForm;
  recommendations: MlRecommendation[];
  placements: WorkPlacementOpportunity[];
  studentName: string;
  userEmail: string | null;
  initialCareerPathId?: string;
  initialTargetPlacementId?: string;
  evidenceById?: Record<string, EvidenceItem>;
}

export function CvCoverLetterModal({
  open,
  onClose,
  profile,
  recommendations,
  placements,
  studentName,
  userEmail,
  initialCareerPathId,
  initialTargetPlacementId,
  evidenceById = {},
}: CvCoverLetterModalProps) {
  const verifiedEvidence = summarizeVerifiedEvidence(evidenceById);
  const [selectedCareerId, setSelectedCareerId] = useState(
    initialCareerPathId || recommendations[0]?.careerPathId || '',
  );
  const [targetPlacementId, setTargetPlacementId] = useState(
    initialTargetPlacementId || '',
  );
  const [candidateName, setCandidateName] = useState(studentName || '');
  const [activeDocTab, setActiveDocTab] = useState<'cv' | 'letter'>('cv');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pkg, setPkg] = useState<GeneratedCvPackage | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'cv' | 'letter' | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedCareerId(initialCareerPathId || recommendations[0]?.careerPathId || '');
      setTargetPlacementId(initialTargetPlacementId || '');
      if (studentName) setCandidateName(studentName);
      setError(null);
      setStatusNotice(null);
    }
  }, [open, initialCareerPathId, initialTargetPlacementId, recommendations, studentName]);

  if (!open) return null;

  const activeRec =
    recommendations.find((r) => r.careerPathId === selectedCareerId) ??
    recommendations[0] ??
    null;

  const handleGenerate = async () => {
    if (!activeRec) {
      setError('Run Career & Placement Matches first before building your CV package.');
      return;
    }
    setGenerating(true);
    setError(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/documents/cv-cover-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: candidateName.trim() || 'St. Lawrence University Candidate',
          profile,
          careerPath: activeRec.careerPath,
          sector: activeRec.sector,
          skillGaps: activeRec.skillGaps,
          targetPlacementId,
          verifiedEvidence,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.generated) {
        throw new Error(data.error || 'Could not generate tailored CV & cover letter.');
      }
      setPkg(data.generated);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate CV & Cover Letter.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (kind: 'cv' | 'letter') => {
    if (!pkg) return;
    const text =
      kind === 'cv'
        ? formatCvPlainText(
            pkg,
            profile,
            candidateName || 'St. Lawrence University Candidate',
            userEmail || 'student@slau.ac.ug',
          )
        : formatCoverLetterPlainText(
            pkg,
            profile,
            candidateName || 'St. Lawrence University Candidate',
            userEmail || 'student@slau.ac.ug',
          );
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedType(kind);
      setStatusNotice(
        kind === 'cv' ? 'ATS CV copied to clipboard.' : 'Cover letter copied to clipboard.',
      );
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setStatusNotice('Clipboard access unavailable — use PDF download instead.');
    }
  };

  const handleDownloadPdf = (kind: 'cv' | 'letter') => {
    if (!pkg) return;
    const check = validateCvPackageEdit(pkg);
    if (!check.valid) {
      setError(check.error || 'Please review your edits before downloading.');
      return;
    }
    setError(null);
    const name = candidateName.trim() || 'St. Lawrence University Candidate';
    const email = userEmail || 'student@slau.ac.ug';
    const filename =
      kind === 'cv'
        ? downloadTailoredCvPdf(pkg, profile, name, email)
        : downloadTailoredCoverLetterPdf(pkg, profile, name, email);
    setStatusNotice(`Downloaded ${filename}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-builder-modal-title"
      data-testid="cv-cover-letter-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              ATS Resume & Employer Cover Letter Studio
            </p>
            <h2
              id="cv-builder-modal-title"
              className="mt-0.5 text-lg font-bold text-slate-900"
            >
              AI-Tailored CV & Cover Letter Builder
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CV and Cover Letter builder"
            className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Configuration Strip */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="cv-candidate-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Candidate Full Name
              </label>
              <input
                id="cv-candidate-name"
                type="text"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="e.g., Amina Nabwire"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cv-career-select"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Target Career Match
              </label>
              <select
                id="cv-career-select"
                value={selectedCareerId}
                onChange={(e) => setSelectedCareerId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                {recommendations.map((rec) => (
                  <option key={rec.careerPathId} value={rec.careerPathId}>
                    {rec.careerPath} ({rec.hybridScore.toFixed(0)}%)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cv-placement-select"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Specific Ugandan Employer (Optional)
              </label>
              <select
                id="cv-placement-select"
                value={targetPlacementId}
                onChange={(e) => setTargetPlacementId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
              >
                <option value="">General {activeRec?.sector || 'Sector'} Employers</option>
                {placements.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.organization} — {wp.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-600">
                Grounded strictly in your SLAU programme ({profile.programme}), CGPA{' '}
                {profile.cgpa >= 1 ? profile.cgpa.toFixed(2) : '—'}, core grades, skill scores
                {verifiedEvidence.length > 0
                  ? `, and ${verifiedEvidence.length} verified portfolio proof link(s).`
                  : '.'}
              </p>
              <button
                type="button"
                data-testid="generate-cv-package-btn"
                onClick={handleGenerate}
                disabled={generating || !activeRec}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {generating
                    ? 'Drafting Tailored Documents...'
                    : pkg
                      ? 'Regenerate CV & Cover Letter'
                      : 'Generate CV & Cover Letter'}
                </span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          {statusNotice && !error && (
            <p className="text-xs font-medium text-emerald-700">{statusNotice}</p>
          )}

          {!pkg && !generating && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
              <FileText className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                Ready to draft your Ugandan ATS CV & Cover Letter
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Select an optional host organisation above and click Generate to produce editable, employer-ready PDF documents.
              </p>
            </div>
          )}

          {pkg && (
            <div className="space-y-4">
              {/* Document Toggle & Exports */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveDocTab('cv')}
                    className={`rounded px-3 py-1 text-xs font-semibold ${
                      activeDocTab === 'cv'
                        ? 'bg-white text-[#0F294A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ATS CV (Editable)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDocTab('letter')}
                    className={`rounded px-3 py-1 text-xs font-semibold ${
                      activeDocTab === 'letter'
                        ? 'bg-white text-[#0F294A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cover Letter (Editable)
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeDocTab)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedType === activeDocTab ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedType === activeDocTab ? 'Copied' : 'Copy Text'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="download-cv-pdf-btn"
                    onClick={() => handleDownloadPdf('cv')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-[#0F294A] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download CV PDF</span>
                  </button>
                  <button
                    type="button"
                    data-testid="download-cover-letter-pdf-btn"
                    onClick={() => handleDownloadPdf('letter')}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#173a66]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Cover Letter PDF</span>
                  </button>
                </div>
              </div>

              {activeDocTab === 'cv' ? (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="edit-cv-headline"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Headline
                    </label>
                    <input
                      id="edit-cv-headline"
                      type="text"
                      value={pkg.headline}
                      onChange={(e) => setPkg({ ...pkg, headline: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-cv-summary"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Professional Summary
                    </label>
                    <textarea
                      id="edit-cv-summary"
                      rows={3}
                      value={pkg.professionalSummary}
                      onChange={(e) =>
                        setPkg({ ...pkg, professionalSummary: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#0F294A] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                      <h3 className="text-xs font-semibold text-slate-900">
                        Core Competencies
                      </h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                        {pkg.coreCompetencies.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                      <h3 className="text-xs font-semibold text-slate-900">
                        SLAU Academic Highlights
                      </h3>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                        {pkg.academicHighlights.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-cv-bullets"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Projects & Leadership Bullets (one per line)
                    </label>
                    <textarea
                      id="edit-cv-bullets"
                      rows={4}
                      value={pkg.projectAndLeadershipBullets.join('\n')}
                      onChange={(e) =>
                        setPkg({
                          ...pkg,
                          projectAndLeadershipBullets: e.target.value
                            .split('\n')
                            .map((line) => line.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#0F294A] focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="edit-letter-salutation"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Salutation
                      </label>
                      <input
                        id="edit-letter-salutation"
                        type="text"
                        value={pkg.coverLetterSalutation}
                        onChange={(e) =>
                          setPkg({ ...pkg, coverLetterSalutation: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-letter-subject"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Subject Line (RE:)
                      </label>
                      <input
                        id="edit-letter-subject"
                        type="text"
                        value={pkg.coverLetterSubject}
                        onChange={(e) =>
                          setPkg({ ...pkg, coverLetterSubject: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#0F294A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-letter-body"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Cover Letter Body (separate paragraphs with a blank line)
                    </label>
                    <textarea
                      id="edit-letter-body"
                      rows={8}
                      value={pkg.coverLetterParagraphs.join('\n\n')}
                      onChange={(e) =>
                        setPkg({
                          ...pkg,
                          coverLetterParagraphs: e.target.value
                            .split(/\n\s*\n/)
                            .map((p) => p.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#0F294A] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
