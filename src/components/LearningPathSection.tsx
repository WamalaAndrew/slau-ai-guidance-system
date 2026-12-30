import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  Link2,
  Trash2,
  X,
} from 'lucide-react';
import {
  EvidenceItem,
  EvidenceKind,
  validateEvidenceItem,
} from '../utils/evidence';
import {
  buildLearningPathSummary,
  LearningPlatform,
} from '../utils/learningPath';

interface LearningPathSectionProps {
  studentSkills: Record<string, number>;
  careerPathId: string;
  careerPathTitle: string;
  completedCourseIds: Set<string>;
  onToggleCourseComplete: (courseId: string) => void;
  evidenceById?: Record<string, EvidenceItem>;
  onSaveEvidence?: (targetId: string, item: EvidenceItem | null) => void;
}

type PlatformFilter = 'All' | LearningPlatform;

export function LearningPathSection({
  studentSkills,
  careerPathId,
  careerPathTitle,
  completedCourseIds,
  onToggleCourseComplete,
  evidenceById = {},
  onSaveEvidence,
}: LearningPathSectionProps) {
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('All');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string>('All');
  const [hideCompleted, setHideCompleted] = useState(false);

  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [proofLabel, setProofLabel] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofKind, setProofKind] = useState<EvidenceKind>('certificate');
  const [proofError, setProofError] = useState<string | null>(null);

  const summary = useMemo(
    () =>
      buildLearningPathSummary(
        studentSkills,
        careerPathId,
        completedCourseIds,
      ),
    [studentSkills, careerPathId, completedCourseIds],
  );

  const visibleGroups = useMemo(() => {
    return summary.groups
      .filter(
        (group) => selectedSkillFilter === 'All' || group.skill === selectedSkillFilter,
      )
      .map((group) => ({
        ...group,
        courses: group.courses.filter((course) => {
          if (platformFilter !== 'All' && course.platform !== platformFilter) {
            return false;
          }
          if (hideCompleted && course.completed) {
            return false;
          }
          return true;
        }),
      }))
      .filter((group) => group.courses.length > 0);
  }, [summary.groups, selectedSkillFilter, platformFilter, hideCompleted]);

  const platforms: PlatformFilter[] = ['All', 'Coursera', 'LinkedIn Learning', 'edX'];

  const openCourseProofEditor = (courseId: string, title: string) => {
    const key = `course:${courseId}`;
    const existing = evidenceById[key];
    setEditingCourseId(key);
    setProofLabel(existing?.label || `${title.slice(0, 42)} Certificate`);
    setProofUrl(existing?.url || '');
    setProofKind(existing?.kind || 'certificate');
    setProofError(null);
  };

  const handleSaveCourseProof = (key: string) => {
    const check = validateEvidenceItem({
      label: proofLabel,
      url: proofUrl,
      kind: proofKind,
    });
    if (!check.valid || !check.normalized) {
      setProofError(check.error || 'Provide a valid title and https:// certificate/project link.');
      return;
    }
    onSaveEvidence?.(key, check.normalized);
    setEditingCourseId(null);
    setProofError(null);
  };

  return (
    <section
      aria-labelledby="learning-path-heading"
      data-testid="learning-path-section"
      className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
            <h2 id="learning-path-heading" className="text-base font-semibold text-slate-900">
              Interactive Learning Path — Gap-to-Course Mapper
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {summary.gapCount > 0
              ? `Maps Coursera, LinkedIn Learning & edX modules directly to ${summary.gapCount} identified skill gap${summary.gapCount === 1 ? '' : 's'} for ${careerPathTitle}`
              : `All skill benchmarks met for ${careerPathTitle} — showing advanced mastery tracks`}
          </p>
        </div>

        <div
          data-testid="learning-path-progress"
          className="text-left font-mono text-xs font-semibold text-[#0F294A] tabular-nums sm:text-right shrink-0"
        >
          <div>
            {summary.completedCourses} / {summary.totalCourses} courses · {summary.completionPercent}%
          </div>
          <div className="text-[11px] font-normal text-slate-500">
            {summary.remainingHours} hrs remaining of {summary.totalHours} hrs
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-4 flex flex-col gap-2.5 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter courses by learning platform"
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-md border border-slate-200 bg-slate-100 p-1"
          >
            {platforms.map((platform) => {
              const active = platformFilter === platform;
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => setPlatformFilter(platform)}
                  aria-pressed={active}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {platform === 'All' ? 'All Platforms' : platform}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setHideCompleted((prev) => !prev)}
            aria-pressed={hideCompleted}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              hideCompleted
                ? 'border-[#0F294A] bg-[#0F294A] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {hideCompleted ? 'Showing Remaining' : 'Hide Completed'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="learning-skill-filter" className="text-xs font-medium text-slate-600 shrink-0">
            Skill Gap:
          </label>
          <select
            id="learning-skill-filter"
            value={selectedSkillFilter}
            onChange={(e) => setSelectedSkillFilter(e.target.value)}
            className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#0F294A] focus:outline-none"
          >
            <option value="All">All Targeted Skills ({summary.groups.length})</option>
            {summary.groups.map((g) => (
              <option key={g.skill} value={g.skill}>
                {g.skill} {g.isGap ? `(-${g.gap.toFixed(1)})` : '(Mastery)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Skill Gap -> Mapped Courses */}
      {visibleGroups.length === 0 ? (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-xs font-medium text-slate-700">
            No courses match your active platform or completion filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setPlatformFilter('All');
              setSelectedSkillFilter('All');
              setHideCompleted(false);
            }}
            className="mt-2.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Reset Course Filters
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {visibleGroups.map((group) => (
            <div key={group.skill} className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{group.skill}</h3>
                  <p className="text-xs text-slate-500">
                    {group.isGap
                      ? `Identified Skill Gap · Current ${group.current.toFixed(1)} / Required ${group.required.toFixed(1)}`
                      : `Benchmark Met (${group.current.toFixed(1)} / ${group.required.toFixed(1)}) · Advanced Enrichment`}
                  </p>
                </div>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    group.isGap ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {group.isGap ? `Gap -${group.gap.toFixed(1)}` : 'Met'}
                </span>
              </div>

              <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-slate-50/40">
                {group.courses.map((course) => {
                  const proofKey = `course:${course.id}`;
                  const existingProof = evidenceById[proofKey];
                  const isEditing = editingCourseId === proofKey;

                  return (
                    <div
                      key={course.id}
                      data-testid={`learning-course-${course.id}`}
                      className="space-y-2.5 p-3.5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs text-slate-500">
                            <span className="font-semibold text-slate-800">{course.platform}</span> ·{' '}
                            {course.partner} · {course.level} ·{' '}
                            <span className="font-mono tabular-nums">{course.durationHours} hrs</span>
                          </p>
                          <h4 className="text-sm font-medium text-slate-900">{course.title}</h4>
                          <p className="text-xs text-slate-600">{course.outcomeSummary}</p>
                          {existingProof && (
                            <p className="pt-0.5">
                              <a
                                href={existingProof.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>Verified Proof: {existingProof.label}</span>
                              </a>
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {onSaveEvidence && (
                            <button
                              type="button"
                              onClick={() =>
                                isEditing
                                  ? setEditingCourseId(null)
                                  : openCourseProofEditor(course.id, course.title)
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0F294A] hover:text-[#0F294A] whitespace-nowrap shrink-0"
                            >
                              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{existingProof ? 'Edit Proof' : 'Add Proof'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onToggleCourseComplete(course.id)}
                            aria-pressed={course.completed}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              course.completed
                                ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {course.completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            )}
                            <span>{course.completed ? 'Completed' : 'Mark Complete'}</span>
                          </button>

                          <a
                            href={course.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#173a66] whitespace-nowrap shrink-0"
                          >
                            <span>Course</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="space-y-2 rounded border border-slate-200 bg-white p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#0F294A]">
                              Attach Certificate or Project Link
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingCourseId(null)}
                              aria-label="Close course proof form"
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <select
                              aria-label="Course proof category"
                              value={proofKind}
                              onChange={(e) => setProofKind(e.target.value as EvidenceKind)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="certificate">Certificate</option>
                              <option value="project">Project Repo / Demo</option>
                              <option value="endorsement">Endorsement</option>
                            </select>
                            <input
                              type="text"
                              value={proofLabel}
                              onChange={(e) => setProofLabel(e.target.value)}
                              placeholder="Certificate or project title"
                              className="rounded border border-slate-300 px-2.5 py-1 text-xs sm:col-span-2"
                            />
                          </div>
                          <input
                            type="url"
                            value={proofUrl}
                            onChange={(e) => setProofUrl(e.target.value)}
                            placeholder="https://coursera.org/verify/... or GitHub URL"
                            className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                          />
                          {proofError && (
                            <p role="alert" className="text-[11px] font-medium text-red-700">
                              {proofError}
                            </p>
                          )}
                          <div className="flex items-center justify-between">
                            {existingProof ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onSaveEvidence?.(proofKey, null);
                                  setEditingCourseId(null);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:underline"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Remove Proof</span>
                              </button>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => handleSaveCourseProof(proofKey)}
                              className="rounded bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#173a66]"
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
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
