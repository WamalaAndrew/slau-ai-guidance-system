import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Columns2,
  Download,
  FileText,
  FileUp,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CAREER_PATHS,
  RIASEC_DEFINITIONS,
  SKILL_DIMENSIONS,
  SLAU_FACULTIES,
  WORK_PLACEMENTS,
  WorkPlacementOpportunity,
} from '../data/ugandaCareerDataset';
import { generateCareerReportPdf } from '../utils/careerReport';
import { EvidenceItem } from '../utils/evidence';
import { SurveySubmissionRecord } from '../utils/skillProgression';
import {
  buildProfilePatchFromTranscript,
  validateTranscriptFilePayload,
} from '../utils/transcriptParser';
import {
  FACULTY_CORE_COURSES,
  StudentAssessmentForm,
  computeAverageCoreGradePoints,
  createEmptyStudentProfile,
  getTopRiasecCode,
  validateStudentAssessment,
} from '../utils/validation';
import { CareerMilestoneBar } from './CareerMilestoneBar';
import { CareerRoadmap } from './CareerRoadmap';
import { CompareCareersModal } from './CompareCareersModal';
import { CvCoverLetterModal } from './CvCoverLetterModal';
import { LearningPathSection } from './LearningPathSection';
import { PredictedSkillsSection } from './PredictedSkillsSection';
import { SkillRadarChart } from './SkillRadarChart';

export interface MlRecommendation {
  careerPathId: string;
  careerPath: string;
  sector: string;
  hybridScore: number;
  contentScore: number;
  collaborativeScore: number;
  knnCluster: string;
  svmClass: string;
  svmScore: number;
  annConfidence: number;
  skillGaps: Array<{ skill: string; current: number; required: number; gap: number }>;
  matchedPlacements: string[];
}

export interface MlAnalysisResult {
  cleanedCgpa: number;
  primaryKnnCluster: string;
  primarySvmPath: string;
  recommendations: MlRecommendation[];
}

interface AssessmentViewProps {
  form: StudentAssessmentForm;
  onChangeForm: (next: StudentAssessmentForm) => void;
  mlResult: MlAnalysisResult | null;
  onRunAnalysis: (profile: StudentAssessmentForm) => Promise<void>;
  analyzing: boolean;
  analysisError: string | null;
  livePlacements?: WorkPlacementOpportunity[];
  savedPlacementIds: Set<string>;
  onToggleSavePlacement: (placement: WorkPlacementOpportunity) => Promise<void>;
  isAuthenticated: boolean;
  studentName?: string;
  userEmail?: string | null;
  onSignIn: () => void;
  onEraseData: () => Promise<void>;
  erasing: boolean;
  saveStatusMessage: string | null;
  onOpenMentors: () => void;
  onOpenEvaluation?: () => void;
  surveyHistory: SurveySubmissionRecord[];
  selectedCareerId: string;
  onSelectCareerId: (careerId: string) => void;
  completedMilestonesByCareer: Record<string, string[]>;
  onToggleMilestone: (careerId: string, skillId: string) => void;
  completedCourseIds: Set<string>;
  onToggleCourseComplete: (courseId: string) => void;
  evidenceById?: Record<string, EvidenceItem>;
  onSaveEvidence?: (targetId: string, item: EvidenceItem | null) => void;
}

const INTEREST_OPTIONS = [
  'Software & Mobile Apps',
  'Data Science & AI',
  'Banking & Corporate Finance',
  'Procurement & Logistics',
  'Community Development & NGOs',
  'Teaching & Youth Mentorship',
  'Graphic & Product Design',
  'Media & Journalism',
  'Cybersecurity & Networks',
  'Entrepreneurship',
];

const EXTRACURRICULAR_OPTIONS = [
  'ICT Innovation Club',
  'Enactus / Entrepreneurship Society',
  'Debate & Communication Guild',
  'Community Outreach & Volunteering',
  'Peer Academic Mentorship',
  'Design & Media Production Team',
];

const GRADE_CHOICES = ['A', 'B+', 'B', 'C+', 'C', 'D+', 'D'];

export const SAMPLE_IT_PROFILE: StudentAssessmentForm = {
  studentNumber: 'SLAU/23/BIT/0142',
  faculty: 'Faculty of Computing & Information Technology',
  programme: 'BSc in Information Technology',
  yearOfStudy: 3,
  cgpa: 4.15,
  coreGrades: {
    'Data Structures & Algorithms': 'A',
    'Database Management Systems': 'A',
    'Research Methods & Statistics': 'B+',
  },
  skills: {
    'Data & Quantitative Analysis': 4,
    'Software & Systems Engineering': 5,
    'Financial & Business Acumen': 2,
    'Communication & Advocacy': 3,
    'Project Management & Leadership': 3,
    'Research & Critical Inquiry': 4,
    'Creative & Visual Design': 3,
    'Community & Client Engagement': 3,
  },
  interests: ['Software & Mobile Apps', 'Data Science & AI', 'Cybersecurity & Networks'],
  extracurriculars: ['ICT Innovation Club', 'Peer Academic Mentorship'],
  aspirations:
    'Build scalable fintech and e-government software systems for Ugandan institutions and qualify for a Kampala industrial placement.',
  riasecScores: { R: 4, I: 5, A: 2, S: 2, E: 3, C: 4 },
  privacyConsentAccepted: true,
};

export const SAMPLE_BUSINESS_PROFILE: StudentAssessmentForm = {
  studentNumber: 'SLAU/23/BBA/0318',
  faculty: 'Faculty of Business & Management Sciences',
  programme: 'BSc in Accounting & Finance',
  yearOfStudy: 3,
  cgpa: 3.85,
  coreGrades: {
    'Financial Accounting & Reporting': 'A',
    'Quantitative Business Methods': 'B+',
    'Corporate Finance & Taxation': 'B+',
  },
  skills: {
    'Data & Quantitative Analysis': 5,
    'Software & Systems Engineering': 2,
    'Financial & Business Acumen': 5,
    'Communication & Advocacy': 4,
    'Project Management & Leadership': 4,
    'Research & Critical Inquiry': 4,
    'Creative & Visual Design': 1,
    'Community & Client Engagement': 3,
  },
  interests: ['Banking & Corporate Finance', 'Data Science & AI', 'Entrepreneurship'],
  extracurriculars: ['Enactus / Entrepreneurship Society', 'Debate & Communication Guild'],
  aspirations:
    'Join a commercial bank graduate trainee programme or URA financial analytics team in Kampala.',
  riasecScores: { R: 2, I: 4, A: 1, S: 3, E: 4, C: 5 },
  privacyConsentAccepted: true,
};

export function AssessmentView({
  form,
  onChangeForm,
  mlResult,
  onRunAnalysis,
  analyzing,
  analysisError,
  livePlacements,
  savedPlacementIds,
  onToggleSavePlacement,
  isAuthenticated,
  studentName,
  userEmail,
  onSignIn,
  onEraseData,
  erasing,
  saveStatusMessage,
  onOpenMentors,
  onOpenEvaluation,
  surveyHistory,
  selectedCareerId,
  onSelectCareerId,
  completedMilestonesByCareer,
  onToggleMilestone,
  completedCourseIds,
  onToggleCourseComplete,
  evidenceById,
  onSaveEvidence,
}: AssessmentViewProps) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [cvModalOpen, setCvModalOpen] = useState(false);
  const [transcriptUploading, setTranscriptUploading] = useState(false);
  const [transcriptNotice, setTranscriptNotice] = useState<string | null>(null);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const transcriptInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const placementCatalog =
    livePlacements && livePlacements.length > 0 ? livePlacements : WORK_PLACEMENTS;

  useEffect(() => {
    if (mlResult?.recommendations[0]?.careerPathId) {
      setReportNotice(null);
      setCompareOpen(false);
    }
  }, [mlResult]);

  const selectedFacultyObj =
    SLAU_FACULTIES.find((f) => f.faculty === form.faculty) ?? null;
  const coreGpaAverage = computeAverageCoreGradePoints(form.coreGrades);
  const topRiasecCode = getTopRiasecCode(form.riasecScores);

  const handleFacultyChange = (nextFaculty: string) => {
    const courses = FACULTY_CORE_COURSES[nextFaculty] ?? [];
    const nextCoreGrades: Record<string, string> = {};
    for (const course of courses) {
      nextCoreGrades[course] = '';
    }
    onChangeForm({
      ...form,
      faculty: nextFaculty,
      programme: '',
      coreGrades: nextCoreGrades,
    });
    if (fieldErrors.faculty || fieldErrors.programme || fieldErrors.coreGrades) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.faculty;
        delete next.programme;
        delete next.coreGrades;
        return next;
      });
    }
  };

  const toggleArrayValue = (field: 'interests' | 'extracurriculars', value: string) => {
    const current = form[field];
    const exists = current.includes(value);
    const next = exists ? current.filter((item) => item !== value) : [...current, value];
    onChangeForm({ ...form, [field]: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateStudentAssessment(form);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    await onRunAnalysis(form);
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleTranscriptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTranscriptError(null);
    setTranscriptNotice(null);

    const mimeType = file.type || 'image/png';
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read transcript file.'));
        reader.readAsDataURL(file);
      });

      const payloadCheck = validateTranscriptFilePayload({ mimeType, dataBase64: dataUrl });
      if (!payloadCheck.valid) {
        setTranscriptError(payloadCheck.error || 'Unsupported transcript file.');
        return;
      }

      setTranscriptUploading(true);
      const res = await fetch('/api/transcript/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType, dataBase64: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.extracted) {
        throw new Error(data.error || 'Could not extract transcript details.');
      }

      const { nextForm, matchedFieldsCount } = buildProfilePatchFromTranscript(
        data.extracted,
        form,
      );
      onChangeForm(nextForm);
      setFieldErrors((prev) => {
        const cleaned = { ...prev };
        delete cleaned.faculty;
        delete cleaned.programme;
        delete cleaned.yearOfStudy;
        delete cleaned.cgpa;
        delete cleaned.coreGrades;
        return cleaned;
      });
      setTranscriptNotice(
        `Extracted ${matchedFieldsCount} academic field(s) from your transcript. Please verify CGPA and core grades below.`,
      );
    } catch (err: any) {
      setTranscriptError(err?.message || 'Transcript extraction failed.');
    } finally {
      setTranscriptUploading(false);
      if (transcriptInputRef.current) {
        transcriptInputRef.current.value = '';
      }
    }
  };

  const topRecommendation = mlResult?.recommendations[0] ?? null;
  const activeRoadmapRecommendation =
    mlResult?.recommendations.find((r) => r.careerPathId === selectedCareerId) ??
    topRecommendation;
  const matchedPlacementObjects = topRecommendation
    ? placementCatalog.filter((wp) =>
        mlResult?.recommendations
          .slice(0, 2)
          .some((rec) => rec.matchedPlacements.includes(wp.id)),
      )
    : [];

  const handleDownloadReport = () => {
    if (!mlResult || !activeRoadmapRecommendation) return;
    const summary = generateCareerReportPdf(
      form,
      mlResult,
      activeRoadmapRecommendation,
      matchedPlacementObjects,
    );
    setReportNotice(`Offline PDF downloaded (${summary.filename}).`);
  };

  const handleToggleMilestone = (skillId: string) => {
    const careerId = activeRoadmapRecommendation?.careerPathId;
    if (!careerId) return;
    onToggleMilestone(careerId, skillId);
  };

  return (
    <div className="space-y-8">
      {/* Institutional Intro Header */}
      <section className="border-b border-slate-200 pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-medium text-slate-500">
              St. Lawrence University, Kampala, Uganda · Study Period: Jan–Apr 2026 · Nsamba Mulushid
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              AI-Based Career Guidance & Work Placement Matcher
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Enter your academic performance, skills self-assessment, RIASEC personality scores, and career aspirations to generate personalised Ugandan career matches, work placement links, and skill-gap diagnostics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFieldErrors({});
                onChangeForm(SAMPLE_IT_PROFILE);
              }}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Load Sample IT Student
            </button>
            <button
              type="button"
              onClick={() => {
                setFieldErrors({});
                onChangeForm(SAMPLE_BUSINESS_PROFILE);
              }}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Load Sample Finance Student
            </button>
            <button
              type="button"
              data-testid="clear-student-form-btn"
              onClick={() => {
                setFieldErrors({});
                onChangeForm(createEmptyStudentProfile());
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Clear Form
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Profile Intake Form (Left) + AI Recommendations Output (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="min-w-0 space-y-6 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Student Input Profile</h2>
              <p className="text-xs text-slate-500">Academic, RIASEC & competency inputs</p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
              Holland: {topRiasecCode}
            </span>
          </div>

          <div
            data-testid="form-filling-guide"
            className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600"
          >
            <strong className="font-semibold text-slate-900">How to complete this form: </strong>
            Start with your SLAU faculty and transcript CGPA, rate your 8 skills and 6 RIASEC interests from{' '}
            <span className="font-mono font-medium text-slate-800">1–5</span>, select at least one career interest, write your placement goal, and accept DPPA consent.
          </div>

          {/* 1. Academic Performance */}
          <fieldset className="space-y-4">
            <div>
              <legend className="text-sm font-semibold text-slate-900">
                1. Academic Performance
              </legend>
              <p className="mt-0.5 text-xs text-slate-500">
                Use your latest St. Lawrence University transcript figures (5.00 grading scale) or upload a result slip for smart auto-fill.
              </p>
            </div>

            {/* Smart Transcript Upload Auto-Fill */}
            <div
              data-testid="transcript-autofill-box"
              className="rounded-md border border-dashed border-slate-300 bg-slate-50/80 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">
                    Smart Transcript Auto-Fill (Optional)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    PNG, JPG, WebP, or PDF result slip (max 5 MB)
                  </p>
                </div>
                <input
                  ref={transcriptInputRef}
                  id="transcript-file-input"
                  data-testid="transcript-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={handleTranscriptUpload}
                  className="sr-only"
                />
                <label
                  htmlFor="transcript-file-input"
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white whitespace-nowrap shrink-0 ${
                    transcriptUploading ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {transcriptUploading ? 'Extracting Grades...' : 'Upload Result Slip'}
                  </span>
                </label>
              </div>
              {transcriptError && (
                <p role="alert" className="text-[11px] font-medium text-red-700">
                  {transcriptError}
                </p>
              )}
              {transcriptNotice && (
                <p data-testid="transcript-autofill-notice" className="text-[11px] font-medium text-emerald-700">
                  {transcriptNotice}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="student-number"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Registration No. (Optional)
                </label>
                <input
                  id="student-number"
                  type="text"
                  value={form.studentNumber}
                  onChange={(e) => onChangeForm({ ...form, studentNumber: e.target.value })}
                  placeholder="e.g., SLAU/24/BIT/0101"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Printed on your SLAU student ID; labels your PDF report.
                </p>
              </div>
              <div>
                <label
                  htmlFor="year-of-study"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Year of Study
                </label>
                <select
                  id="year-of-study"
                  value={form.yearOfStudy}
                  onChange={(e) =>
                    onChangeForm({ ...form, yearOfStudy: Number(e.target.value) })
                  }
                  className={`w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F294A] focus:outline-none ${
                    form.yearOfStudy === 0 ? 'text-slate-400' : 'text-slate-900'
                  }`}
                >
                  <option value={0}>-- Select year of study --</option>
                  <option value={1}>Year 1</option>
                  <option value={2}>Year 2</option>
                  <option value={3}>Year 3 (Industrial Training)</option>
                  <option value={4}>Year 4 (Finalist)</option>
                </select>
                {fieldErrors.yearOfStudy && (
                  <p className="mt-1 text-xs text-red-700">{fieldErrors.yearOfStudy}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="faculty-select" className="mb-1 block text-xs font-medium text-slate-700">
                Faculty
              </label>
              <select
                id="faculty-select"
                value={form.faculty}
                onChange={(e) => handleFacultyChange(e.target.value)}
                className={`w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F294A] focus:outline-none ${
                  !form.faculty ? 'text-slate-400' : 'text-slate-900'
                }`}
              >
                <option value="">-- Select your SLAU faculty --</option>
                {SLAU_FACULTIES.map((f) => (
                  <option key={f.faculty} value={f.faculty}>
                    {f.faculty}
                  </option>
                ))}
              </select>
              {fieldErrors.faculty && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.faculty}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="programme-select"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Academic Programme
              </label>
              <select
                id="programme-select"
                value={form.programme}
                disabled={!selectedFacultyObj}
                onChange={(e) => onChangeForm({ ...form, programme: e.target.value })}
                className={`w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F294A] focus:outline-none disabled:bg-slate-50 ${
                  !form.programme ? 'text-slate-400' : 'text-slate-900'
                }`}
              >
                <option value="">
                  {selectedFacultyObj
                    ? '-- Select your degree or diploma programme --'
                    : '-- First select a faculty above --'}
                </option>
                {(selectedFacultyObj?.programmes ?? []).map((prog) => (
                  <option key={prog} value={prog}>
                    {prog}
                  </option>
                ))}
              </select>
              {fieldErrors.programme && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.programme}</p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="cgpa-input" className="text-xs font-medium text-slate-700">
                  Cumulative GPA (1.00 – 5.00)
                </label>
                <span className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums">
                  {Number.isFinite(form.cgpa) && form.cgpa >= 1
                    ? `${form.cgpa.toFixed(2)} / 5.00`
                    : 'Not entered'}
                </span>
              </div>
              <input
                id="cgpa-input"
                type="number"
                step="0.05"
                min={1.0}
                max={5.0}
                value={Number.isFinite(form.cgpa) && form.cgpa > 0 ? form.cgpa : ''}
                placeholder="e.g., 3.85 (on Uganda 1.00 – 5.00 scale)"
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  onChangeForm({ ...form, cgpa: raw === '' ? 0 : parseFloat(raw) || 0 });
                }}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums placeholder:font-sans placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none"
              />
              {fieldErrors.cgpa && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.cgpa}</p>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Core Course Grades</span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Core Avg: {coreGpaAverage > 0 ? coreGpaAverage.toFixed(2) : '—'}
                </span>
              </div>
              {Object.keys(form.coreGrades).length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                  Select your Faculty above to load its 3 core course grade slots (A = 5.0 down to D = 2.0).
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {Object.entries(form.coreGrades).map(([course, grade]) => (
                    <div key={course} className="flex items-center justify-between gap-3">
                      <label
                        htmlFor={`grade-${course}`}
                        className="truncate text-xs text-slate-600"
                      >
                        {course}
                      </label>
                      <select
                        id={`grade-${course}`}
                        value={grade}
                        onChange={(e) =>
                          onChangeForm({
                            ...form,
                            coreGrades: { ...form.coreGrades, [course]: e.target.value },
                          })
                        }
                        className={`w-24 shrink-0 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs ${
                          !grade ? 'text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        <option value="">-- Grade --</option>
                        {GRADE_CHOICES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
              {fieldErrors.coreGrades && (
                <p className="text-xs text-red-700">{fieldErrors.coreGrades}</p>
              )}
            </div>
          </fieldset>

          {/* 2. Skills Self-Assessment */}
          <fieldset className="space-y-3 border-t border-slate-200 pt-5">
            <div>
              <legend className="text-sm font-semibold text-slate-900">
                2. Skills Self-Assessment (1–5)
              </legend>
              <p className="mt-0.5 text-xs text-slate-500">
                Rate honestly from coursework & projects: 1 = Foundational · 3 = Competent · 5 = Industry Ready.
              </p>
            </div>
            {SKILL_DIMENSIONS.map((skill) => {
              const val = form.skills[skill] ?? 0;
              return (
                <div key={skill} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700">{skill}</span>
                    <span className="font-mono text-xs font-medium text-slate-600 tabular-nums shrink-0">
                      {val >= 1 ? `${val} / 5` : 'Select 1–5'}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label={`${skill} rating`}
                    className="grid grid-cols-5 overflow-hidden rounded-md border border-slate-300 divide-x divide-slate-200 bg-white"
                  >
                    {[1, 2, 3, 4, 5].map((score) => {
                      const active = val === score;
                      return (
                        <button
                          key={score}
                          type="button"
                          aria-pressed={active}
                          aria-label={`${skill} rating ${score} of 5`}
                          onClick={() =>
                            onChangeForm({
                              ...form,
                              skills: { ...form.skills, [skill]: score },
                            })
                          }
                          className={`py-1.5 font-mono text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#0F294A] font-semibold text-white'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          {score}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {fieldErrors.skills && (
              <p className="text-xs text-red-700">{fieldErrors.skills}</p>
            )}
          </fieldset>

          {/* 3. RIASEC Personality */}
          <fieldset className="space-y-3 border-t border-slate-200 pt-5">
            <div>
              <legend className="text-sm font-semibold text-slate-900">
                3. RIASEC Personality Profile (1–5)
              </legend>
              <p className="mt-0.5 text-xs text-slate-500">
                Score each work preference: 1 = Strongly Dislike · 3 = Neutral · 5 = Strongly Enjoy.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {RIASEC_DEFINITIONS.map((item) => {
                const val = form.riasecScores[item.code] ?? 0;
                return (
                  <div key={item.code} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-medium text-slate-700"
                        title={item.summary}
                      >
                        {item.code} · {item.name}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums">
                        {val >= 1 ? val : '—'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-slate-500">{item.summary}</p>
                    <div
                      role="group"
                      aria-label={`${item.code} ${item.name} rating`}
                      className="grid grid-cols-5 overflow-hidden rounded-md border border-slate-300 divide-x divide-slate-200 bg-white"
                    >
                      {[1, 2, 3, 4, 5].map((score) => {
                        const active = val === score;
                        return (
                          <button
                            key={score}
                            type="button"
                            aria-pressed={active}
                            aria-label={`${item.name} (${item.code}) rating ${score} of 5`}
                            onClick={() =>
                              onChangeForm({
                                ...form,
                                riasecScores: {
                                  ...form.riasecScores,
                                  [item.code]: score,
                                },
                              })
                            }
                            className={`py-1 font-mono text-xs font-medium transition-colors ${
                              active
                                ? 'bg-[#0F294A] font-semibold text-white'
                                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                          >
                            {score}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {fieldErrors.riasecScores && (
              <p className="text-xs text-red-700">{fieldErrors.riasecScores}</p>
            )}
          </fieldset>

          {/* 4. Personal Interests, Extracurriculars & Aspirations */}
          <fieldset className="space-y-4 border-t border-slate-200 pt-5">
            <div>
              <legend className="text-sm font-semibold text-slate-900">
                4. Interests, Extracurriculars & Aspirations
              </legend>
              <p className="mt-0.5 text-xs text-slate-500">
                Click the topics and student activities that match your goals, then describe the roles you want in Uganda.
              </p>
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-slate-700">
                Personal Career Interests (Select at least 1)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_OPTIONS.map((interest) => {
                  const selected = form.interests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => toggleArrayValue('interests', interest)}
                      aria-pressed={selected}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'border-[#0F294A] bg-[#0F294A] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.interests && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.interests}</p>
              )}
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium text-slate-700">
                Extracurricular Activities (Optional)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXTRACURRICULAR_OPTIONS.map((act) => {
                  const selected = form.extracurriculars.includes(act);
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => toggleArrayValue('extracurriculars', act)}
                      aria-pressed={selected}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'border-slate-800 bg-slate-800 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="career-aspirations"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Career Aspirations & Placement Goals
              </label>
              <textarea
                id="career-aspirations"
                rows={3}
                value={form.aspirations}
                onChange={(e) => onChangeForm({ ...form, aspirations: e.target.value })}
                placeholder="Example: Qualify for a Year 3 software engineering internship or fintech graduate trainee programme in Kampala..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none"
              />
              {fieldErrors.aspirations && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.aspirations}</p>
              )}
            </div>
          </fieldset>

          {/* 5. Uganda DPPA (2019) Consent */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
              <input
                type="checkbox"
                checked={form.privacyConsentAccepted}
                onChange={(e) =>
                  onChangeForm({ ...form, privacyConsentAccepted: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0F294A]"
              />
              <span>
                I consent to the processing of my academic and career profile solely for personalised guidance in compliance with{' '}
                <strong className="font-semibold text-slate-900">
                  Uganda’s Data Protection and Privacy Act (2019)
                </strong>
                .
              </span>
            </label>
            {fieldErrors.privacyConsentAccepted && (
              <p className="text-xs text-red-700">{fieldErrors.privacyConsentAccepted}</p>
            )}

            {Object.keys(fieldErrors).length > 0 && (
              <div
                role="alert"
                data-testid="form-validation-summary"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                Please complete all {Object.keys(fieldErrors).length} required section
                {Object.keys(fieldErrors).length > 1 ? 's' : ''} highlighted above before running career matching.
              </div>
            )}

            {analysisError && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {analysisError}
              </div>
            )}

            {saveStatusMessage && (
              <p className="text-xs font-medium text-emerald-700">{saveStatusMessage}</p>
            )}

            <button
              type="submit"
              disabled={analyzing}
              className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#173a66] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {analyzing
                ? 'Running Python ML Pipeline...'
                : isAuthenticated
                  ? 'Save & Generate Career Matches'
                  : 'Generate Career & Placement Matches'}
            </button>

            {!isAuthenticated ? (
              <p className="text-center text-xs text-slate-500">
                Sign in with Google to persist your profile and saved placements in Cloud SQL.{' '}
                <button
                  type="button"
                  onClick={onSignIn}
                  className="font-medium text-[#0F294A] underline hover:text-slate-900"
                >
                  Sign in now
                </button>
              </p>
            ) : (
              <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                <span>DPPA (2019) Right to Erasure</span>
                <button
                  type="button"
                  onClick={onEraseData}
                  disabled={erasing}
                  className="inline-flex items-center gap-1 font-medium text-red-700 hover:underline disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{erasing ? 'Erasing...' : 'Erase My Stored Data'}</span>
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Right Output Column: Hybrid ML Recommendations, Skill Gaps & Placements */}
        <div ref={resultsRef} className="min-w-0 space-y-6 scroll-mt-20 lg:col-span-7">
          {!mlResult ? (
            <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-8">
              <h2 className="text-lg font-semibold text-slate-900">
                Hybrid AI/ML Recommendation Engine Ready
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Submit your student profile on the left to execute the Python 3.11 recommendation pipeline calibrated on St. Lawrence University curricula, UBOS (2024) labour demand, and MoES (2023) graduate placement outcomes.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Processing Algorithms
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    <li>01. Data cleaning & 15-feature normalization</li>
                    <li>02. Content-based cosine similarity</li>
                    <li>03. User-based collaborative filtering</li>
                    <li>04. K-Nearest Neighbors (k=5 career clusters)</li>
                    <li>05. Multi-class SVM & 2-layer ANN inference</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    System Outputs Generated
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    <li>Ranked career paths with model breakdown</li>
                    <li>Uganda labour market demand & starter pay</li>
                    <li>Competency skill-gap diagnostic table</li>
                    <li>Direct internship & work placement links</li>
                  </ul>
                </div>
              </div>
            </section>
          ) : (
            <>
              {/* Top Diagnostic Strip & Offline PDF Export */}
              <section className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <span className="text-xs text-slate-500">Top Hybrid Career Match</span>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {topRecommendation?.careerPath}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">KNN Primary Cluster</span>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {mlResult.primaryKnnCluster}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Cleaned CGPA · SVM Class</span>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#0F294A] tabular-nums">
                      {mlResult.cleanedCgpa.toFixed(2)} / 5.00 · {topRecommendation?.hybridScore}%
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-600">
                    {reportNotice ||
                      'Export graphical AI insights, recommended courses table, matched internships, skill gaps, and roadmap as an offline PDF.'}
                  </p>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setCvModalOpen(true)}
                      data-testid="open-cv-builder-btn"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F294A] hover:text-[#0F294A] sm:w-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Build CV & Cover Letter</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenMentors}
                      data-testid="find-mentor-btn"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F294A] hover:text-[#0F294A] sm:w-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
                    >
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Find a Mentor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareOpen(true)}
                      disabled={mlResult.recommendations.length < 2}
                      data-testid="compare-careers-btn"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F294A] hover:text-[#0F294A] disabled:opacity-50 sm:w-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
                    >
                      <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Compare Careers</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadReport}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white sm:w-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download Report</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Career Milestone Progress Bar */}
              {activeRoadmapRecommendation && (
                <CareerMilestoneBar
                  studentSkills={form.skills}
                  careerPathId={activeRoadmapRecommendation.careerPathId}
                  careerPathTitle={activeRoadmapRecommendation.careerPath}
                  manualCompletedIds={
                    new Set(
                      completedMilestonesByCareer[
                        activeRoadmapRecommendation.careerPathId
                      ] ?? [],
                    )
                  }
                  onToggleMilestone={handleToggleMilestone}
                  evidenceById={evidenceById}
                  onSaveEvidence={onSaveEvidence}
                />
              )}

              {/* Ranked Career Path Matches */}
              <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Personalised Career Path Recommendations
                  </h2>
                  <span className="text-xs text-slate-500">
                    UBOS (2024) & MoES (2023) Labour Market Alignment
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {mlResult.recommendations.slice(0, 4).map((rec, index) => {
                    const spec = CAREER_PATHS.find((c) => c.id === rec.careerPathId);
                    const isTop = index === 0;
                    return (
                      <article key={rec.careerPathId} className="py-5 first:pt-4 last:pb-1">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-slate-500">
                              Rank 0{index + 1} · {rec.knnCluster} · {rec.sector}
                            </p>
                            <h3 className="text-base font-semibold text-slate-900">
                              {rec.careerPath}
                            </h3>
                            {spec && (
                              <p className="text-xs leading-relaxed text-slate-600">
                                {spec.description}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0 sm:text-right">
                            <span
                              className={`font-mono text-xl font-bold tabular-nums ${
                                isTop ? 'text-emerald-700' : 'text-[#0F294A]'
                              }`}
                            >
                              {rec.hybridScore.toFixed(1)}%
                            </span>
                            <p className="text-xs font-medium text-slate-600">
                              {isTop ? 'Strong Match' : rec.svmClass}
                            </p>
                          </div>
                        </div>

                        {/* Algorithm Transparency Breakdown */}
                        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-4">
                          <div>
                            <span className="text-slate-500">Content-Based</span>
                            <p className="font-mono font-medium text-slate-900 tabular-nums">
                              {rec.contentScore.toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <span className="text-slate-500">Collaborative</span>
                            <p className="font-mono font-medium text-slate-900 tabular-nums">
                              {rec.collaborativeScore.toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <span className="text-slate-500">SVM Margin</span>
                            <p className="font-mono font-medium text-slate-900 tabular-nums">
                              {rec.svmScore.toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <span className="text-slate-500">ANN Confidence</span>
                            <p className="font-mono font-medium text-slate-900 tabular-nums">
                              {rec.annConfidence.toFixed(1)}%
                            </p>
                          </div>
                        </div>

                        {spec && (
                          <p className="mt-2.5 text-xs text-slate-500">
                            UBOS Demand Index:{' '}
                            <span className="font-mono font-medium text-slate-800 tabular-nums">
                              {spec.ubosDemandIndex}/100
                            </span>{' '}
                            · MoES 12-Mo Absorption:{' '}
                            <span className="font-mono font-medium text-slate-800 tabular-nums">
                              {spec.moesPlacementRate}%
                            </span>{' '}
                            · Starter Range:{' '}
                            <span className="font-mono font-medium text-slate-800 tabular-nums">
                              {spec.medianStarterUgx}
                            </span>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Visual Step-by-Step Study-to-Placement Roadmap */}
              <CareerRoadmap
                form={form}
                recommendations={mlResult.recommendations}
                selectedCareerId={
                  activeRoadmapRecommendation?.careerPathId ?? ''
                }
                onSelectCareerId={onSelectCareerId}
                placements={placementCatalog}
              />

              {/* Skill-Gap Identification & Competency Radar Chart */}
              {(activeRoadmapRecommendation ?? topRecommendation) && (() => {
                const targetSkillRec = activeRoadmapRecommendation ?? topRecommendation!;
                return (
                  <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900">
                          Skill Proficiency Radar & Gap Diagnostic ({targetSkillRec.careerPath})
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Compares your 8 assessed competency dimensions against benchmark requirements
                        </p>
                      </div>
                      <span className="text-xs text-slate-500">Scale: 1.0 – 5.0</span>
                    </div>

                    <div className="mt-4">
                      <SkillRadarChart
                        studentSkills={form.skills}
                        careerPathId={targetSkillRec.careerPathId}
                        careerPathTitle={targetSkillRec.careerPath}
                      />
                    </div>

                    {targetSkillRec.skillGaps.length === 0 ? (
                      <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-emerald-700">
                        All assessed competencies meet or exceed the benchmark required for {targetSkillRec.careerPath}.
                      </p>
                    ) : (
                      <div className="mt-4 overflow-x-auto border-t border-slate-100 pt-4">
                        <table className="w-full min-w-[440px] text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-2 pr-4 font-medium">Competency Area</th>
                              <th className="px-3 py-2 text-right font-medium">Current</th>
                              <th className="px-3 py-2 text-right font-medium">Required</th>
                              <th className="pl-3 py-2 text-right font-medium">Gap</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {targetSkillRec.skillGaps.map((gap) => (
                              <tr key={gap.skill}>
                                <td className="py-2.5 pr-4 font-medium text-slate-800">
                                  {gap.skill}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                                  {gap.current.toFixed(1)}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-slate-900 tabular-nums">
                                  {gap.required.toFixed(1)}
                                </td>
                                <td className="pl-3 py-2.5 text-right font-mono font-semibold text-amber-700 tabular-nums">
                                  -{gap.gap.toFixed(1)} Priority
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* Top 3 Predicted Skills from Historical Survey Data Trends */}
              {activeRoadmapRecommendation && (
                <PredictedSkillsSection
                  careerPathId={activeRoadmapRecommendation.careerPathId}
                  recommendations={mlResult.recommendations}
                  onSelectCareerId={onSelectCareerId}
                  currentSkills={form.skills}
                  surveyHistory={surveyHistory}
                  onOpenEvaluation={onOpenEvaluation}
                />
              )}

              {/* Interactive Learning Path Section */}
              {activeRoadmapRecommendation && (
                <LearningPathSection
                  studentSkills={form.skills}
                  careerPathId={activeRoadmapRecommendation.careerPathId}
                  careerPathTitle={activeRoadmapRecommendation.careerPath}
                  completedCourseIds={completedCourseIds}
                  onToggleCourseComplete={onToggleCourseComplete}
                  evidenceById={evidenceById}
                  onSaveEvidence={onSaveEvidence}
                />
              )}

              {/* Matched Work Placements */}
              <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recommended Ugandan Work Placements & Internships
                  </h2>
                  <span className="text-xs text-slate-500">
                    {matchedPlacementObjects.length} verified matches
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {matchedPlacementObjects.map((placement) => {
                    const isSaved = savedPlacementIds.has(placement.id);
                    const cgpaEligible = form.cgpa >= placement.minCgpa;
                    return (
                      <div
                        key={placement.id}
                        className="flex flex-col gap-3 py-4 first:pt-4 last:pb-1 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs text-slate-500">
                            {placement.type} · {placement.location} · {placement.duration} ·{' '}
                            <span
                              className={
                                cgpaEligible
                                  ? 'font-medium text-emerald-700'
                                  : 'font-medium text-amber-700'
                              }
                            >
                              {cgpaEligible
                                ? `Eligible (Min CGPA ${placement.minCgpa.toFixed(1)})`
                                : `Requires CGPA ${placement.minCgpa.toFixed(1)}`}
                            </span>
                          </p>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {placement.title} — {placement.organization}
                          </h3>
                          <p className="text-xs text-slate-600">{placement.summary}</p>
                          <p className="font-mono text-xs text-slate-600 tabular-nums">
                            Stipend: {placement.stipendUgx} · Window: {placement.applicationWindow}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleSavePlacement(placement)}
                            aria-label={
                              isSaved
                                ? `Remove saved placement ${placement.title}`
                                : `Save placement ${placement.title}`
                            }
                            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              isSaved
                                ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {isSaved ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{isSaved ? 'Saved' : 'Save'}</span>
                          </button>

                          <a
                            href={placement.portalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#173a66] whitespace-nowrap shrink-0"
                          >
                            <span>Portal</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <CompareCareersModal
                open={compareOpen}
                onClose={() => setCompareOpen(false)}
                recommendations={mlResult.recommendations}
                studentSkills={form.skills}
                studentCgpa={form.cgpa}
              />
              <CvCoverLetterModal
                open={cvModalOpen}
                onClose={() => setCvModalOpen(false)}
                profile={form}
                recommendations={mlResult.recommendations}
                placements={placementCatalog}
                studentName={studentName || ''}
                userEmail={userEmail ?? null}
                initialCareerPathId={activeRoadmapRecommendation?.careerPathId}
                evidenceById={evidenceById}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
