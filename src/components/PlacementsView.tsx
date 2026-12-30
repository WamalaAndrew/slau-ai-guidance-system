import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CloudOff,
  Copy,
  ExternalLink,
  FileText,
  GraduationCap,
  MailCheck,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { WORK_PLACEMENTS, WorkPlacementOpportunity } from '../data/ugandaCareerDataset';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { isValidAlertEmail, matchPlacementsToAspirations } from '../utils/alerts';
import {
  APPLICATION_STAGES,
  ApplicationStage,
  EmployerEvaluationRecord,
  InternshipLogbookEntry,
  PlacementApplicationRecord,
  PlacementNotificationRecord,
  computeApplicationPipelineCounts,
  computeLogbookTotalHours,
  validateLogbookEntry,
} from '../utils/applications';
import { EvidenceItem } from '../utils/evidence';
import {
  QueuedLogbookDraft,
  enqueueOfflineLogbook,
  readQueuedLogbooks,
  removeQueuedLogbook,
} from '../utils/offlineLogbookQueue';
import { getDeadlineStatus } from '../utils/placementsMeta';
import { StudentAssessmentForm } from '../utils/validation';
import type { MlRecommendation } from './AssessmentView';
import { CvCoverLetterModal } from './CvCoverLetterModal';
import { EmployerPartnerModal } from './EmployerPartnerModal';
import { IntroductionLetterModal } from './IntroductionLetterModal';

export interface StudentAcademicAssessment {
  applicationId: number;
  logbookScore: number;
  workplaceEvalScore: number;
  oralDefenseScore: number;
  totalScore: number;
  letterGrade: string;
  approvedForRegistrar: boolean;
  supervisorName: string;
  academicRemarks?: string;
}

interface PlacementsViewProps {
  placements?: WorkPlacementOpportunity[];
  savedPlacementIds: Set<string>;
  onToggleSavePlacement: (placement: WorkPlacementOpportunity) => Promise<void>;
  studentCgpa: number;
  profile: StudentAssessmentForm;
  recommendations: MlRecommendation[];
  evidenceById?: Record<string, EvidenceItem>;
  studentName: string;
  userEmail: string | null;
  careerAspirations: string;
  alertsEnabled: boolean;
  alertEmail: string;
  alertSaving: boolean;
  alertStatusMessage: string | null;
  alertError: string | null;
  onToggleAlerts: (enabled: boolean, email: string) => Promise<void>;
  notifications: PlacementNotificationRecord[];
  onMarkNotificationsRead: (id?: number) => Promise<void>;
  applications: PlacementApplicationRecord[];
  logbooks: InternshipLogbookEntry[];
  evaluations: EmployerEvaluationRecord[];
  academicAssessments?: StudentAcademicAssessment[];
  onTrackPlacement: (placement: WorkPlacementOpportunity, stage?: ApplicationStage) => Promise<void>;
  onUpdateApplicationStage: (
    placementId: string,
    stage: ApplicationStage,
  ) => Promise<void>;
  onDeleteApplication: (applicationId: number | string) => Promise<void>;
  onRecordIntroLetter: (
    placement: WorkPlacementOpportunity,
    meta: { startDate: string; endDate: string },
  ) => Promise<void>;
  onAddLogbookEntry: (input: {
    applicationId: number | string;
    weekNumber: number;
    tasksCompleted: string;
    skillsApplied: string;
    hoursLogged: number;
  }) => Promise<void>;
  onOpenSupervisorPortal: (application: PlacementApplicationRecord) => void;
  onSignIn: () => void;
}

type TypeFilter = 'All' | WorkPlacementOpportunity['type'] | 'Saved';

export function PlacementsView({
  placements,
  savedPlacementIds,
  onToggleSavePlacement,
  studentCgpa,
  profile,
  recommendations,
  evidenceById = {},
  studentName,
  userEmail,
  careerAspirations,
  alertsEnabled,
  alertEmail,
  alertSaving,
  alertStatusMessage,
  alertError,
  onToggleAlerts,
  notifications,
  onMarkNotificationsRead,
  applications,
  logbooks,
  evaluations,
  academicAssessments = [],
  onTrackPlacement,
  onUpdateApplicationStage,
  onDeleteApplication,
  onRecordIntroLetter,
  onAddLogbookEntry,
  onOpenSupervisorPortal,
  onSignIn,
}: PlacementsViewProps) {
  const catalog = placements && placements.length > 0 ? placements : WORK_PLACEMENTS;
  const isOnline = useOnlineStatus();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('All');
  const [showExpired, setShowExpired] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [draftEmail, setDraftEmail] = useState(alertEmail);
  const [localEmailError, setLocalEmailError] = useState<string | null>(null);

  // Modals & Active Logbook Drawer
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [introPlacement, setIntroPlacement] = useState<WorkPlacementOpportunity | null>(null);
  const [cvPlacementId, setCvPlacementId] = useState<string | null>(null);
  const [activeLogbookAppId, setActiveLogbookAppId] = useState<number | string | null>(null);
  const [copiedTokenAppId, setCopiedTokenAppId] = useState<number | string | null>(null);

  // Weekly Logbook Form & Offline Queue
  const [weekNumber, setWeekNumber] = useState(1);
  const [hoursLogged, setHoursLogged] = useState(40);
  const [skillsApplied, setSkillsApplied] = useState('');
  const [tasksCompleted, setTasksCompleted] = useState('');
  const [logError, setLogError] = useState<string | null>(null);
  const [logNotice, setLogNotice] = useState<string | null>(null);
  const [logSaving, setLogSaving] = useState(false);
  const [offlineDrafts, setOfflineDrafts] = useState<QueuedLogbookDraft[]>(() =>
    typeof window !== 'undefined' ? readQueuedLogbooks(window.localStorage) : [],
  );
  const [syncingOffline, setSyncingOffline] = useState(false);

  const effectiveEmail = (userEmail || draftEmail || alertEmail).trim();

  const aspirationMatches = useMemo(
    () => matchPlacementsToAspirations(careerAspirations, catalog),
    [careerAspirations, catalog],
  );

  const pipelineCounts = useMemo(
    () => computeApplicationPipelineCounts(applications),
    [applications],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const handleAlertSwitchClick = async () => {
    setLocalEmailError(null);
    const nextEnabled = !alertsEnabled;
    if (nextEnabled && !isValidAlertEmail(effectiveEmail)) {
      setLocalEmailError('Enter a valid email address to subscribe to placement alerts.');
      return;
    }
    await onToggleAlerts(nextEnabled, effectiveEmail);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (typeFilter === 'Saved' && !savedPlacementIds.has(item.id)) return false;
      if (typeFilter !== 'All' && typeFilter !== 'Saved' && item.type !== typeFilter) {
        return false;
      }
      if (!showExpired && typeFilter !== 'Saved') {
        if (getDeadlineStatus(item.applicationDeadline).expired) {
          return false;
        }
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.organization.toLowerCase().includes(q) ||
        item.sector.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [catalog, searchQuery, typeFilter, savedPlacementIds, showExpired]);

  const filters: TypeFilter[] = [
    'All',
    'Internship',
    'Industrial Training',
    'Graduate Trainee',
    'Entry-Level Role',
    'Saved',
  ];

  const trackedByPlacementId = useMemo(
    () => new Map(applications.map((a) => [a.placementId, a])),
    [applications],
  );

  const activeLogbookApp =
    applications.find((a) => String(a.id) === String(activeLogbookAppId)) ?? null;
  const activeAppLogbooks = useMemo(
    () =>
      activeLogbookApp
        ? logbooks.filter((l) => String(l.applicationId) === String(activeLogbookApp.id))
        : [],
    [logbooks, activeLogbookApp],
  );
  const activeAppEval = useMemo(
    () =>
      activeLogbookApp
        ? evaluations.find((ev) => String(ev.applicationId) === String(activeLogbookApp.id)) ?? null
        : null,
    [evaluations, activeLogbookApp],
  );
  const activeLogStats = computeLogbookTotalHours(activeAppLogbooks);

  const handleCopySupervisorLink = async (app: PlacementApplicationRecord) => {
    const url = `${window.location.origin}/?supervisorToken=${encodeURIComponent(
      app.supervisorToken,
    )}`;
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedTokenAppId(app.id);
      setTimeout(() => setCopiedTokenAppId(null), 2000);
    } catch {
      onOpenSupervisorPortal(app);
    }
  };

  const syncQueuedOfflineLogs = useCallback(async () => {
    if (typeof window === 'undefined' || !isOnline || syncingOffline) return;
    const drafts = readQueuedLogbooks(window.localStorage);
    if (drafts.length === 0) return;

    setSyncingOffline(true);
    let syncedCount = 0;
    try {
      for (const draft of drafts) {
        await onAddLogbookEntry({
          applicationId: draft.applicationId,
          weekNumber: draft.weekNumber,
          tasksCompleted: draft.tasksCompleted,
          skillsApplied: draft.skillsApplied,
          hoursLogged: draft.hoursLogged,
        });
        const remaining = removeQueuedLogbook(window.localStorage, draft.localId);
        setOfflineDrafts(remaining);
        syncedCount += 1;
      }
      if (syncedCount > 0) {
        setLogNotice(`Synced ${syncedCount} offline weekly logbook entry(ies).`);
      }
    } catch {
      // Retain remaining drafts for next sync opportunity
    } finally {
      setSyncingOffline(false);
    }
  }, [isOnline, syncingOffline, onAddLogbookEntry]);

  useEffect(() => {
    if (isOnline && offlineDrafts.length > 0) {
      syncQueuedOfflineLogs();
    }
  }, [isOnline, offlineDrafts.length, syncQueuedOfflineLogs]);

  const handleSubmitLogbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLogbookApp) return;
    const validation = validateLogbookEntry({
      weekNumber,
      tasksCompleted,
      skillsApplied,
      hoursLogged,
    });
    if (!validation.valid) {
      setLogError(validation.error || 'Complete all weekly logbook fields.');
      return;
    }

    setLogError(null);
    setLogNotice(null);
    setLogSaving(true);

    const payload = {
      applicationId: activeLogbookApp.id,
      weekNumber,
      tasksCompleted: tasksCompleted.trim(),
      skillsApplied: skillsApplied.trim(),
      hoursLogged,
    };

    const queueLocally = () => {
      if (typeof window !== 'undefined') {
        const next = enqueueOfflineLogbook(window.localStorage, payload);
        setOfflineDrafts(next);
      }
      setWeekNumber((prev) => Math.min(24, prev + 1));
      setTasksCompleted('');
      setSkillsApplied('');
      setLogNotice(
        'Offline mode: weekly logbook saved on your device and queued for automatic sync.',
      );
    };

    try {
      if (!isOnline) {
        queueLocally();
        return;
      }
      await onAddLogbookEntry(payload);
      setWeekNumber((prev) => Math.min(24, prev + 1));
      setTasksCompleted('');
      setSkillsApplied('');
      setLogNotice('Weekly logbook entry submitted.');
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isNetworkFailure =
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        /failed to fetch|network|offline|load failed/i.test(msg);
      if (isNetworkFailure) {
        queueLocally();
      } else {
        setLogError(msg || 'Could not save weekly logbook entry.');
      }
    } finally {
      setLogSaving(false);
    }
  };

  const findOpportunityForApp = (app: PlacementApplicationRecord): WorkPlacementOpportunity => {
    const found = catalog.find((p) => p.id === app.placementId);
    if (found) return found;
    return {
      id: app.placementId,
      title: app.title,
      organization: app.organization,
      location: app.location,
      sector: app.sector,
      type: 'Industrial Training',
      careerPathIds: [],
      duration: '3–6 Months',
      stipendUgx: 'Negotiable',
      minCgpa: 2.5,
      requiredSkills: [],
      applicationWindow: '2026 Cohort',
      portalUrl: 'https://slau.ac.ug',
      summary: app.title,
    };
  };

  return (
    <div className="space-y-6">
      <section className="border-b border-slate-200 pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              UBOS (2024) & MoES (2023) Ugandan Labour Market Directory
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Work Placements, Application Tracker & Logbooks
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="open-partner-submit-btn"
              onClick={() => setPartnerModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white whitespace-nowrap shrink-0"
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Employer Partner: Post Role</span>
            </button>
            <div className="flex w-full items-center gap-1 rounded-md border border-slate-200 bg-white p-1 sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex-1 rounded px-3 py-1.5 text-center text-xs font-medium transition-colors sm:flex-initial whitespace-nowrap shrink-0 ${
                  viewMode === 'table'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Low-Bandwidth Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`flex-1 rounded px-3 py-1.5 text-center text-xs font-medium transition-colors sm:flex-initial whitespace-nowrap shrink-0 ${
                  viewMode === 'cards'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Detailed View
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Get Alerts Subscription Bar + Alert Inbox */}
      <section
        aria-label="Placement Job Alerts"
        className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Bell className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
              <span>Placement Alerts for Your Saved Career Aspirations</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Aspiration target:{' '}
              <span className="font-medium text-slate-800">
                {careerAspirations.trim() || 'No aspirations saved yet — complete Assessment tab'}
              </span>{' '}
              ·{' '}
              <span className="font-mono font-medium text-[#0F294A] tabular-nums">
                {aspirationMatches.length} matching roles
              </span>{' '}
              currently tracked.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            {userEmail ? (
              <div className="text-xs text-slate-600">
                Alert recipient:{' '}
                <span className="font-mono font-medium text-slate-900 break-all">{userEmail}</span>
              </div>
            ) : (
              <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                <label htmlFor="alert-email-input" className="sr-only">
                  Email address for job placement alerts
                </label>
                <input
                  id="alert-email-input"
                  type="email"
                  value={draftEmail}
                  onChange={(e) => {
                    setDraftEmail(e.target.value);
                    if (localEmailError) setLocalEmailError(null);
                  }}
                  placeholder="student@slau.ac.ug"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none sm:w-52 sm:flex-initial"
                />
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-xs font-medium text-[#0F294A] underline underline-offset-2 hover:text-[#173a66] whitespace-nowrap shrink-0"
                >
                  Sign in to sync
                </button>
              </div>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={alertsEnabled}
              disabled={alertSaving}
              onClick={handleAlertSwitchClick}
              data-testid="get-alerts-toggle"
              className={`inline-flex items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                alertsEnabled
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <span>Get Alerts</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  alertsEnabled ? 'bg-emerald-700' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    alertsEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
              <span className="font-mono text-[11px] font-medium">
                {alertSaving ? 'Saving...' : alertsEnabled ? 'Subscribed' : 'Off'}
              </span>
            </button>
          </div>
        </div>

        {(localEmailError || alertError) && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {localEmailError || alertError}
          </p>
        )}
        {alertStatusMessage && !localEmailError && !alertError && (
          <p className="text-xs text-emerald-800">{alertStatusMessage}</p>
        )}

        {/* Alert Inbox Digest */}
        {notifications.length > 0 && (
          <div
            data-testid="placement-alert-inbox"
            className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <MailCheck className="h-3.5 w-3.5 text-[#0F294A]" aria-hidden="true" />
                <span>
                  Matched Alert Inbox ({notifications.length} total · {unreadCount} unread)
                </span>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  data-testid="mark-alerts-read-btn"
                  onClick={() => onMarkNotificationsRead()}
                  className="text-xs font-medium text-[#0F294A] underline hover:text-slate-900"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {notifications.slice(0, 4).map((note) => (
                <div
                  key={note.id}
                  className={`flex items-start justify-between gap-2 rounded border px-3 py-2 text-xs ${
                    note.isRead
                      ? 'border-slate-200 bg-white text-slate-600'
                      : 'border-[#0F294A]/30 bg-white font-medium text-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {note.title} — {note.organization}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{note.matchReason}</p>
                  </div>
                  {!note.isRead && (
                    <span className="mt-1 h-2 w-2 rounded-full bg-emerald-600 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Industrial Training & Application Pipeline Tracker */}
      <section
        data-testid="application-pipeline-section"
        className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                My Industrial Training & Application Pipeline ({pipelineCounts.total})
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Track progress from Introduction Letter request to placement sign-off, logbooks, and supervisor verification.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-600 tabular-nums">
            <span>Letters: {pipelineCounts['Introduction Letter Requested']}</span>
            <span>Applied: {pipelineCounts.Applied}</span>
            <span>Interviewing: {pipelineCounts.Interviewing}</span>
            <span className="font-semibold text-emerald-700">Placed: {pipelineCounts.Placed}</span>
          </div>
        </div>

        {applications.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-600">
            Click <strong className="text-slate-900">Track</strong> on any Ugandan placement listing below to request an official SLAU Introduction Letter, build a tailored CV, or maintain your weekly industrial training logbook.
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => {
              const appLogs = logbooks.filter(
                (l) => String(l.applicationId) === String(app.id),
              );
              const stats = computeLogbookTotalHours(appLogs);
              const evalRec = evaluations.find(
                (ev) => String(ev.applicationId) === String(app.id),
              );
              const academicAssessment = academicAssessments.find(
                (aa) => String(aa.applicationId) === String(app.id),
              );
              const opp = findOpportunityForApp(app);
              const isLogbookOpen = String(activeLogbookAppId) === String(app.id);

              return (
                <article
                  key={app.id}
                  data-testid={`tracked-app-${app.placementId}`}
                  className="rounded-md border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {app.title} — {app.organization}
                      </p>
                      <p className="text-xs text-slate-500">
                        {app.location} · {app.sector}
                        {app.startDate ? ` · Period: ${app.startDate} to ${app.endDate}` : ''}
                        {appLogs.length > 0
                          ? ` · Logbook: ${stats.totalHours} hrs (${stats.approvedWeeks}/${appLogs.length} approved)`
                          : ''}
                        {evalRec ? ' · Employer Evaluation Submitted' : ''}
                      </p>
                      {academicAssessment && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F294A]">
                          <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            SLAU Grade: {academicAssessment.letterGrade} (
                            {academicAssessment.totalScore.toFixed(1)}/100) ·{' '}
                            {academicAssessment.approvedForRegistrar
                              ? 'Registrar Approved'
                              : 'Faculty Draft'}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label htmlFor={`stage-${app.id}`} className="sr-only">
                        Application stage for {app.title}
                      </label>
                      <select
                        id={`stage-${app.id}`}
                        data-testid={`stage-select-${app.placementId}`}
                        value={app.stage}
                        onChange={(e) =>
                          onUpdateApplicationStage(
                            app.placementId,
                            e.target.value as ApplicationStage,
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F294A]"
                      >
                        {APPLICATION_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        data-testid={`intro-letter-btn-${app.placementId}`}
                        onClick={() => setIntroPlacement(opp)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-[#0F294A] hover:text-[#0F294A]"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Intro Letter PDF</span>
                      </button>

                      {recommendations.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCvPlacementId(app.placementId)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-[#0F294A] hover:text-[#0F294A]"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tailored CV</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`toggle-logbook-${app.placementId}`}
                        onClick={() =>
                          setActiveLogbookAppId(isLogbookOpen ? null : app.id)
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                          isLogbookOpen
                            ? 'border-[#0F294A] bg-[#0F294A] text-white'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Logbook ({appLogs.length})</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`open-supervisor-portal-${app.placementId}`}
                        onClick={() => onOpenSupervisorPortal(app)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-[#0F294A] hover:text-[#0F294A]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Supervisor Portal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopySupervisorLink(app)}
                        title="Copy shareable verification link for host supervisor"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {copiedTokenAppId === app.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedTokenAppId === app.id ? 'Copied' : 'Link'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteApplication(app.id)}
                        aria-label={`Remove ${app.title} from pipeline`}
                        className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Weekly Logbook Panel */}
                  {isLogbookOpen && (
                    <div
                      data-testid={`logbook-panel-${app.placementId}`}
                      className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 lg:grid-cols-12"
                    >
                      <div className="space-y-2.5 lg:col-span-7">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                          <span>Submitted Weekly Logbook Entries</span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {activeLogStats.totalHours} total hrs
                          </span>
                        </div>
                        {appLogs.length === 0 ? (
                          <p className="rounded border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
                            No weekly entries recorded yet. Submit your first week on the right.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {appLogs.map((entry) => (
                              <div
                                key={entry.id}
                                className="rounded border border-slate-200 bg-white p-3 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-mono font-bold text-[#0F294A]">
                                    Week {entry.weekNumber} · {entry.hoursLogged} hrs
                                  </span>
                                  <span
                                    className={`font-mono text-[11px] font-semibold ${
                                      entry.supervisorStatus === 'Approved'
                                        ? 'text-emerald-700'
                                        : entry.supervisorStatus === 'Needs Revision'
                                          ? 'text-amber-700'
                                          : 'text-slate-500'
                                    }`}
                                  >
                                    Supervisor: {entry.supervisorStatus}
                                  </span>
                                </div>
                                <p className="text-slate-700">{entry.tasksCompleted}</p>
                                <p className="text-[11px] text-slate-500">
                                  Skills: {entry.skillsApplied}
                                </p>
                                {entry.supervisorComment && (
                                  <p className="text-[11px] text-emerald-800">
                                    Feedback: {entry.supervisorComment}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {activeAppEval && (
                          <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-1">
                            <p className="font-semibold text-emerald-900">
                              Final Employer Evaluation — {activeAppEval.supervisorName} (
                              {activeAppEval.supervisorRole})
                            </p>
                            <p className="font-mono text-[11px] text-emerald-800">
                              Attendance {activeAppEval.attendanceRating}/5 · Technical{' '}
                              {activeAppEval.technicalRating}/5 · Teamwork{' '}
                              {activeAppEval.teamworkRating}/5
                            </p>
                            <p className="text-slate-800">{activeAppEval.feedbackSummary}</p>
                          </div>
                        )}

                        {academicAssessment && (
                          <div className="rounded border border-slate-200 bg-white p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0F294A]">
                                Official Academic Supervision Grade — {academicAssessment.supervisorName}
                              </span>
                              <span className="font-mono font-bold text-[#0F294A]">
                                {academicAssessment.letterGrade} (
                                {academicAssessment.totalScore.toFixed(1)}/100)
                              </span>
                            </div>
                            <p className="font-mono text-[11px] text-slate-600">
                              Logbook {academicAssessment.logbookScore.toFixed(1)}/40 · Workplace{' '}
                              {academicAssessment.workplaceEvalScore.toFixed(1)}/40 · Oral Defense{' '}
                              {academicAssessment.oralDefenseScore.toFixed(1)}/20
                            </p>
                            {academicAssessment.academicRemarks && (
                              <p className="text-slate-700">{academicAssessment.academicRemarks}</p>
                            )}
                          </div>
                        )}

                        {offlineDrafts.filter(
                          (d) => String(d.applicationId) === String(app.id),
                        ).length > 0 && (
                          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                                Queued Offline Logbook Drafts (
                                {
                                  offlineDrafts.filter(
                                    (d) => String(d.applicationId) === String(app.id),
                                  ).length
                                }
                                )
                              </span>
                              {isOnline && (
                                <button
                                  type="button"
                                  onClick={syncQueuedOfflineLogs}
                                  disabled={syncingOffline}
                                  className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-0.5 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
                                >
                                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                  <span>{syncingOffline ? 'Syncing...' : 'Sync Now'}</span>
                                </button>
                              )}
                            </div>
                            {offlineDrafts
                              .filter((d) => String(d.applicationId) === String(app.id))
                              .map((d) => (
                                <p key={d.localId} className="text-[11px] text-amber-900">
                                  Week {d.weekNumber} ({d.hoursLogged} hrs): {d.tasksCompleted}
                                </p>
                              ))}
                          </div>
                        )}
                      </div>

                      <form
                        onSubmit={handleSubmitLogbook}
                        noValidate
                        className="space-y-2.5 rounded border border-slate-200 bg-white p-3.5 lg:col-span-5"
                      >
                        <h3 className="text-xs font-semibold text-slate-900">
                          Log Weekly Industrial Training Entry
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label htmlFor="log-week" className="mb-1 block text-[11px] text-slate-600">
                              Week #
                            </label>
                            <input
                              id="log-week"
                              type="number"
                              min={1}
                              max={24}
                              value={weekNumber}
                              onChange={(e) => setWeekNumber(Number(e.target.value) || 1)}
                              className="w-full rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label htmlFor="log-hours" className="mb-1 block text-[11px] text-slate-600">
                              Hours Logged
                            </label>
                            <input
                              id="log-hours"
                              type="number"
                              min={1}
                              max={80}
                              value={hoursLogged}
                              onChange={(e) => setHoursLogged(Number(e.target.value) || 1)}
                              className="w-full rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-slate-900"
                            />
                          </div>
                        </div>
                        <div>
                          <label htmlFor="log-skills" className="mb-1 block text-[11px] text-slate-600">
                            Tools / Skills Applied
                          </label>
                          <input
                            id="log-skills"
                            type="text"
                            value={skillsApplied}
                            onChange={(e) => setSkillsApplied(e.target.value)}
                            placeholder="e.g., PostgreSQL, Python, Client Support"
                            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label htmlFor="log-tasks" className="mb-1 block text-[11px] text-slate-600">
                            Tasks Completed This Week
                          </label>
                          <textarea
                            id="log-tasks"
                            rows={2}
                            value={tasksCompleted}
                            onChange={(e) => setTasksCompleted(e.target.value)}
                            placeholder="Describe deliverables completed under your workplace supervisor..."
                            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                        {logError && (
                          <p role="alert" className="text-[11px] font-medium text-red-700">
                            {logError}
                          </p>
                        )}
                        {logNotice && (
                          <p className="text-[11px] font-medium text-emerald-800">
                            {logNotice}
                          </p>
                        )}
                        <button
                          type="submit"
                          data-testid="submit-logbook-entry-btn"
                          disabled={logSaving}
                          className="w-full rounded bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
                        >
                          {logSaving
                            ? 'Saving...'
                            : isOnline
                              ? 'Submit Week to Logbook'
                              : 'Save Offline to Queue'}
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Search & Filter Controls */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="placement-search" className="sr-only">
            Search placements by role, organization, or skill
          </label>
          <input
            id="placement-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by role, organization, Kampala, or skill..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1">
            {filters.map((filter) => {
              const active = typeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setTypeFilter(filter)}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {filter === 'Saved' ? `Saved (${savedPlacementIds.size})` : filter}
                </button>
              );
            })}
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              data-testid="show-expired-checkbox"
              checked={showExpired}
              onChange={(e) => setShowExpired(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F294A]"
            />
            <span>Show Expired</span>
          </label>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            No placements match your current search or filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('All');
            }}
            className="mt-3 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </section>
      ) : viewMode === 'table' ? (
        <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-2.5 py-3 font-semibold lg:px-4">Role & Organization</th>
                <th className="px-2.5 py-3 font-semibold lg:px-4">Type · Location</th>
                <th className="px-2.5 py-3 font-semibold lg:px-4">Key Skills</th>
                <th className="px-2.5 py-3 text-right font-semibold lg:px-4">Min CGPA</th>
                <th className="px-2.5 py-3 text-right font-semibold lg:px-4">Stipend</th>
                <th className="px-2.5 py-3 text-right font-semibold lg:px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const isSaved = savedPlacementIds.has(item.id);
                const trackedApp = trackedByPlacementId.get(item.id);
                const hasCgpa = Number.isFinite(studentCgpa) && studentCgpa >= 1;
                const eligible = hasCgpa && studentCgpa >= item.minCgpa;
                const deadlineInfo = getDeadlineStatus(item.applicationDeadline);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-2.5 py-3.5 lg:px-4">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-slate-600">
                        {item.organization} · {item.sector}
                      </p>
                      <p
                        className={`mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] ${
                          deadlineInfo.expired
                            ? 'text-red-700'
                            : deadlineInfo.urgent
                              ? 'font-semibold text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        <span>{deadlineInfo.label}</span>
                      </p>
                    </td>
                    <td className="px-2.5 py-3.5 text-slate-700 lg:px-4">
                      <p>{item.type}</p>
                      <p className="text-slate-500">
                        {item.location} · {item.duration}
                      </p>
                    </td>
                    <td className="px-2.5 py-3.5 text-slate-600 lg:px-4">
                      {item.requiredSkills.join(' · ')}
                    </td>
                    <td className="px-2.5 py-3.5 text-right font-mono tabular-nums lg:px-4">
                      <span
                        className={
                          !hasCgpa
                            ? 'text-slate-600'
                            : eligible
                              ? 'text-emerald-700 font-medium'
                              : 'text-amber-700'
                        }
                      >
                        {item.minCgpa.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-2.5 py-3.5 text-right font-mono text-slate-800 whitespace-nowrap tabular-nums lg:px-4">
                      {item.stipendUgx}
                    </td>
                    <td className="px-2.5 py-3.5 text-right lg:px-4">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`track-placement-btn-${item.id}`}
                          onClick={() => onTrackPlacement(item, 'Saved')}
                          disabled={Boolean(trackedApp)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                            trackedApp
                              ? 'border-[#0F294A] bg-slate-100 text-[#0F294A]'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-[#0F294A] hover:text-[#0F294A]'
                          }`}
                        >
                          {trackedApp ? (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{trackedApp ? 'Tracked' : 'Track'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSavePlacement(item)}
                          aria-label={
                            isSaved
                              ? `Remove ${item.title} from saved`
                              : `Save ${item.title}`
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                            isSaved
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isSaved ? (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Bookmark className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{isSaved ? 'Saved' : 'Save'}</span>
                        </button>
                        <a
                          href={item.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#173a66] whitespace-nowrap shrink-0"
                        >
                          <span>Apply</span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const isSaved = savedPlacementIds.has(item.id);
            const trackedApp = trackedByPlacementId.get(item.id);
            const hasCgpa = Number.isFinite(studentCgpa) && studentCgpa >= 1;
            const eligible = hasCgpa && studentCgpa >= item.minCgpa;
            const deadlineInfo = getDeadlineStatus(item.applicationDeadline);
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <p className="text-slate-500">
                      {item.type} · {item.location} · {item.duration}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] ${
                        deadlineInfo.expired
                          ? 'text-red-700'
                          : deadlineInfo.urgent
                            ? 'font-semibold text-amber-700'
                            : 'text-slate-500'
                      }`}
                    >
                      <CalendarClock className="h-3 w-3" aria-hidden="true" />
                      <span>{deadlineInfo.label}</span>
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                  <p className="text-xs font-medium text-slate-700">
                    {item.organization} · {item.sector}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">{item.summary}</p>
                  <p className="text-xs text-slate-500">
                    Required: {item.requiredSkills.join(' · ')}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="font-mono text-xs text-slate-700 tabular-nums">
                    <span>{item.stipendUgx}</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span
                      className={
                        !hasCgpa ? 'text-slate-600' : eligible ? 'text-emerald-700' : 'text-amber-700'
                      }
                    >
                      Min CGPA {item.minCgpa.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onTrackPlacement(item, 'Saved')}
                      disabled={Boolean(trackedApp)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                        trackedApp
                          ? 'border-[#0F294A] bg-slate-100 text-[#0F294A]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-[#0F294A]'
                      }`}
                    >
                      {trackedApp ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{trackedApp ? 'Tracked' : 'Track'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSavePlacement(item)}
                      className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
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
                      href={item.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#173a66] whitespace-nowrap shrink-0"
                    >
                      <span>Portal</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <IntroductionLetterModal
        open={Boolean(introPlacement)}
        onClose={() => setIntroPlacement(null)}
        profile={profile}
        studentName={studentName}
        placement={
          introPlacement
            ? {
                placementId: introPlacement.id,
                title: introPlacement.title,
                organization: introPlacement.organization,
                location: introPlacement.location,
                sector: introPlacement.sector,
              }
            : null
        }
        onRecordGenerated={async (meta) => {
          if (!introPlacement) return;
          await onRecordIntroLetter(introPlacement, meta);
        }}
      />

      <CvCoverLetterModal
        open={Boolean(cvPlacementId)}
        onClose={() => setCvPlacementId(null)}
        profile={profile}
        recommendations={recommendations}
        placements={catalog}
        studentName={studentName}
        userEmail={userEmail}
        initialTargetPlacementId={cvPlacementId ?? undefined}
        evidenceById={evidenceById}
      />

      <EmployerPartnerModal
        open={partnerModalOpen}
        onClose={() => setPartnerModalOpen(false)}
      />
    </div>
  );
}
