import React, { useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, Link2, Trash2, X } from 'lucide-react';
import {
  EvidenceItem,
  EvidenceKind,
  validateEvidenceItem,
} from '../utils/evidence';
import {
  buildSkillMilestones,
  computeMilestoneProgress,
} from '../utils/milestones';

interface CareerMilestoneBarProps {
  studentSkills: Record<string, number>;
  careerPathId: string;
  careerPathTitle: string;
  manualCompletedIds: Set<string>;
  onToggleMilestone: (skillId: string) => void;
  evidenceById?: Record<string, EvidenceItem>;
  onSaveEvidence?: (targetId: string, item: EvidenceItem | null) => void;
}

export function CareerMilestoneBar({
  studentSkills,
  careerPathId,
  careerPathTitle,
  manualCompletedIds,
  onToggleMilestone,
  evidenceById = {},
  onSaveEvidence,
}: CareerMilestoneBarProps) {
  const items = buildSkillMilestones(
    studentSkills,
    careerPathId,
    manualCompletedIds,
  );
  const { completedCount, totalCount, percent } = computeMilestoneProgress(items);
  const allComplete = completedCount === totalCount && totalCount > 0;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [proofLabel, setProofLabel] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofKind, setProofKind] = useState<EvidenceKind>('project');
  const [proofError, setProofError] = useState<string | null>(null);

  const openProofEditor = (targetId: string, skillName: string) => {
    const existing = evidenceById[targetId];
    setEditingId(targetId);
    setProofLabel(existing?.label || `${skillName} Proof`);
    setProofUrl(existing?.url || '');
    setProofKind(existing?.kind || 'project');
    setProofError(null);
  };

  const handleSaveProof = (targetId: string) => {
    const check = validateEvidenceItem({
      label: proofLabel,
      url: proofUrl,
      kind: proofKind,
    });
    if (!check.valid || !check.normalized) {
      setProofError(check.error || 'Enter a valid proof title and https:// link.');
      return;
    }
    onSaveEvidence?.(targetId, check.normalized);
    setEditingId(null);
    setProofError(null);
  };

  return (
    <section
      aria-labelledby="career-milestone-heading"
      data-testid="career-milestone-section"
      className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h2
            id="career-milestone-heading"
            className="text-base font-semibold text-slate-900"
          >
            Career Milestone Progress
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Recommended skill benchmarks completed & portfolio proof attached for {careerPathTitle}
          </p>
        </div>
        <div
          data-testid="career-milestone-summary"
          className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums"
        >
          {completedCount} / {totalCount} completed · {percent}%
        </div>
      </div>

      {/* Horizontal Progress Bar */}
      <div className="mt-3">
        <div
          role="progressbar"
          aria-label="Career Milestone completion"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
        >
          <div
            data-testid="career-milestone-fill"
            className={`h-full transition-all duration-300 ${
              allComplete ? 'bg-emerald-700' : 'bg-[#0F294A]'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Interactive Skill Milestone Checklist with Portfolio Proof */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {items.map((item) => {
          const isLockedAuto = item.autoCompleted;
          const proofKey = `milestone:${careerPathId}:${item.id}`;
          const existingProof = evidenceById[proofKey];
          const isEditing = editingId === proofKey;

          return (
            <div
              key={item.id}
              className={`rounded-md border px-3 py-2.5 text-xs transition-colors ${
                item.completed
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isLockedAuto}
                  onClick={() => onToggleMilestone(item.id)}
                  aria-pressed={item.completed}
                  className={`flex min-w-0 flex-1 items-center gap-2 text-left ${
                    isLockedAuto ? 'cursor-default' : 'cursor-pointer hover:text-slate-950'
                  }`}
                >
                  {item.completed ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate font-medium">{item.skill}</span>
                </button>

                <span className="font-mono text-[11px] tabular-nums shrink-0">
                  {item.autoCompleted
                    ? `${item.current.toFixed(1)}/${item.required.toFixed(1)}`
                    : item.manuallyCompleted
                      ? 'Done'
                      : `-${item.gap.toFixed(1)}`}
                </span>
              </div>

              {onSaveEvidence && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                  {existingProof ? (
                    <a
                      href={existingProof.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`verified-proof-link-${item.id}`}
                      className="inline-flex min-w-0 items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">Verified Proof: {existingProof.label}</span>
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-500">No proof link attached</span>
                  )}
                  <button
                    type="button"
                    data-testid={`attach-proof-milestone-${item.id}`}
                    onClick={() =>
                      isEditing ? setEditingId(null) : openProofEditor(proofKey, item.skill)
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-[#0F294A] hover:text-[#0F294A] shrink-0"
                  >
                    <Link2 className="h-3 w-3" aria-hidden="true" />
                    <span>{existingProof ? 'Edit Proof' : 'Attach Proof'}</span>
                  </button>
                </div>
              )}

              {isEditing && (
                <div className="mt-2.5 space-y-2 rounded border border-slate-200 bg-white p-2.5 text-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#0F294A]">
                      Attach Verified Portfolio Proof
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Close proof editor"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <select
                      aria-label="Proof type"
                      value={proofKind}
                      onChange={(e) => setProofKind(e.target.value as EvidenceKind)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                    >
                      <option value="project">Project Repo / Demo</option>
                      <option value="certificate">Certificate</option>
                      <option value="endorsement">Faculty / Employer Endorsement</option>
                    </select>
                    <input
                      type="text"
                      value={proofLabel}
                      onChange={(e) => setProofLabel(e.target.value)}
                      placeholder="Proof title (e.g., GitHub API)"
                      className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                    />
                  </div>
                  <input
                    type="url"
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    placeholder="https://github.com/student/project or certificate URL"
                    className="w-full rounded border border-slate-300 px-2 py-1 text-[11px]"
                  />
                  {proofError && (
                    <p role="alert" className="text-[11px] font-medium text-red-700">
                      {proofError}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    {existingProof ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSaveEvidence?.(proofKey, null);
                          setEditingId(null);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => handleSaveProof(proofKey)}
                      className="rounded bg-[#0F294A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#173a66]"
                    >
                      Save Proof
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
