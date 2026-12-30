import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Download,
  GraduationCap,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CAREER_PATHS,
  SLAU_FACULTIES,
  WorkPlacementOpportunity,
} from '../data/ugandaCareerDataset';
import {
  IndustrialGradeSheetRow,
  buildIndustrialTrainingGradeCsv,
  computeTotalTrainingScore,
  computeWorkplaceScoreFromEval,
  scoreToSlauGrade,
  validateAcademicAssessmentInput,
} from '../utils/academicGrading';
import {
  FacultyReadinessSummary,
  NewPlacementInput,
  StudentCohortRecord,
  buildAccreditationCsv,
  evaluateStudentRiskFlags,
  summarizeFacultyReadiness,
  validateNewPlacementInput,
} from '../utils/directorate';
import { getDeadlineStatus } from '../utils/placementsMeta';

export type InstitutionalRole =
  | 'student'
  | 'counsellor'
  | 'academic_supervisor'
  | 'mentor';

interface DbPlacementRow {
  id: number;
  slug: string;
  title: string;
  organization: string;
  location: string;
  sector: string;
  type: string;
  careerPathIds: string[];
  duration: string;
  stipendUgx: string;
  minCgpa: number;
  requiredSkills: string[];
  applicationWindow: string;
  applicationDeadline?: string;
  approvalStatus?: string;
  employerContactEmail?: string;
  source?: string;
  portalUrl: string;
  summary: string;
  isActive: boolean;
}

interface AcademicSupervisionRecord {
  applicationId: number;
  userId: number;
  studentName: string;
  studentEmail: string;
  studentNumber: string;
  faculty: string;
  programme: string;
  yearOfStudy: number;
  placementTitle: string;
  organization: string;
  stage: string;
  startDate: string;
  endDate: string;
  loggedHours: number;
  totalWeeks: number;
  approvedWeeks: number;
  employerEvaluation: {
    supervisorName: string;
    attendanceRating: number;
    technicalRating: number;
    teamworkRating: number;
    recommendForHire: boolean;
    feedbackSummary: string;
  } | null;
  academicAssessment: {
    id: number;
    supervisorName: string;
    faculty: string;
    logbookScore: number;
    workplaceEvalScore: number;
    oralDefenseScore: number;
    totalScore: number;
    letterGrade: string;
    academicRemarks: string;
    approvedForRegistrar: boolean;
    updatedAt: string;
  } | null;
}

interface RoleInvitationRow {
  id: number;
  email: string;
  role: InstitutionalRole;
  faculty: string;
  createdAt: string;
}

interface EmailLogRow {
  id: number;
  recipientEmail: string;
  category: string;
  subject: string;
  deliveryStatus: string;
  provider: string;
  createdAt: string;
}

interface EmployabilityStats {
  totalEvaluations: number;
  avgAttendance: number;
  avgTechnical: number;
  avgTeamwork: number;
  hireRecommendRate: number;
}

interface DirectorateViewProps {
  isAuthenticated: boolean;
  userRole: InstitutionalRole;
  onRoleUpdated: (nextRole: InstitutionalRole) => void;
  onSignIn: () => void;
  getToken: () => Promise<string | null>;
  onPlacementsUpdated: (next: WorkPlacementOpportunity[]) => void;
  defaultDisplayName?: string;
}

type DirectorateSection = 'cohort' | 'partners' | 'academic' | 'governance';

const INITIAL_PLACEMENT_FORM: {
  title: string;
  organization: string;
  location: string;
  sector: string;
  type: WorkPlacementOpportunity['type'];
  careerPathId: string;
  duration: string;
  stipendUgx: string;
  minCgpa: string;
  skillsText: string;
  applicationWindow: string;
  applicationDeadline: string;
  portalUrl: string;
  summary: string;
} = {
  title: '',
  organization: '',
  location: 'Kampala, Uganda',
  sector: 'Information Technology & FinTech',
  type: 'Internship',
  careerPathId: CAREER_PATHS[0]?.id || 'software-data-eng',
  duration: '3–6 Months',
  stipendUgx: 'UGX 650,000 / month',
  minCgpa: '3.0',
  skillsText: 'Python, SQL, Teamwork',
  applicationWindow: 'May – August 2026 Cohort',
  applicationDeadline: '',
  portalUrl: 'https://slau.ac.ug/careers/',
  summary: '',
};

interface GradeDraft {
  supervisorName: string;
  logbookScore: number;
  workplaceEvalScore: number;
  oralDefenseScore: number;
  academicRemarks: string;
  approvedForRegistrar: boolean;
}

export function DirectorateView({
  isAuthenticated,
  userRole,
  onRoleUpdated,
  onSignIn,
  getToken,
  onPlacementsUpdated,
  defaultDisplayName = '',
}: DirectorateViewProps) {
  const isCounsellor = isAuthenticated && userRole === 'counsellor';
  const isAcademicStaff =
    isAuthenticated &&
    (userRole === 'counsellor' || userRole === 'academic_supervisor');

  const [activeSection, setActiveSection] = useState<DirectorateSection>(() =>
    userRole === 'academic_supervisor' ? 'academic' : 'cohort',
  );

  useEffect(() => {
    if (userRole === 'academic_supervisor') {
      setActiveSection('academic');
    }
  }, [userRole]);

  const [baselineSummaries, setBaselineSummaries] = useState<FacultyReadinessSummary[]>(() =>
    summarizeFacultyReadiness([], SLAU_FACULTIES),
  );
  const [canClaimInitialAccess, setCanClaimInitialAccess] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [loadingOverview, setLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [cohort, setCohort] = useState<StudentCohortRecord[]>([]);
  const [facultySummaries, setFacultySummaries] = useState<FacultyReadinessSummary[]>(
    baselineSummaries,
  );
  const [dbPlacements, setDbPlacements] = useState<DbPlacementRow[]>([]);
  const [employabilityStats, setEmployabilityStats] = useState<EmployabilityStats | null>(null);
  const [recentEmailLogs, setRecentEmailLogs] = useState<EmailLogRow[]>([]);
  const [roleInvitations, setRoleInvitations] = useState<RoleInvitationRow[]>([]);

  const [facultyFilter, setFacultyFilter] = useState('All');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const [newPlacement, setNewPlacement] = useState(INITIAL_PLACEMENT_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [partnerActionId, setPartnerActionId] = useState<number | null>(null);

  // Academic Supervision State
  const [academicRecords, setAcademicRecords] = useState<AcademicSupervisionRecord[]>([]);
  const [loadingAcademic, setLoadingAcademic] = useState(false);
  const [academicFacultyFilter, setAcademicFacultyFilter] = useState('All');
  const [gradeDrafts, setGradeDrafts] = useState<Record<number, GradeDraft>>({});
  const [savingGradeAppId, setSavingGradeAppId] = useState<number | null>(null);
  const [academicNotice, setAcademicNotice] = useState<string | null>(null);
  const [academicError, setAcademicError] = useState<string | null>(null);

  // Role Governance Form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InstitutionalRole>('academic_supervisor');
  const [inviteFaculty, setInviteFaculty] = useState('');
  const [inviting, setInviting] = useState(false);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  // Public-safe Directorate summary (non-PII baseline)
  useEffect(() => {
    let active = true;
    fetch('/api/directorate/summary')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.baselineSummaries)) {
          setBaselineSummaries(data.baselineSummaries);
          if (!isCounsellor) {
            setFacultySummaries(data.baselineSummaries);
          }
        }
        setCanClaimInitialAccess(Boolean(data?.canClaimInitialAccess));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isCounsellor]);

  const loadCounsellorOverview = useCallback(async () => {
    if (!isCounsellor) return;
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch('/api/directorate/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load cohort overview.');
      setCohort(Array.isArray(data.cohort) ? data.cohort : []);
      setFacultySummaries(
        Array.isArray(data.facultySummaries) ? data.facultySummaries : baselineSummaries,
      );
      setDbPlacements(Array.isArray(data.dbPlacements) ? data.dbPlacements : []);
      setEmployabilityStats(data.employabilityStats ?? null);
      setRecentEmailLogs(Array.isArray(data.recentEmailLogs) ? data.recentEmailLogs : []);
      setRoleInvitations(Array.isArray(data.roleInvitations) ? data.roleInvitations : []);
    } catch (err: any) {
      setOverviewError(err?.message || 'Failed to load Directorate cohort console.');
    } finally {
      setLoadingOverview(false);
    }
  }, [isCounsellor, getToken, baselineSummaries]);

  const loadAcademicSupervision = useCallback(async () => {
    if (!isAcademicStaff) return;
    setLoadingAcademic(true);
    setAcademicError(null);
    try {
      const token = await getToken();
      if (!token) return;
      const qs =
        academicFacultyFilter !== 'All'
          ? `?faculty=${encodeURIComponent(academicFacultyFilter)}`
          : '';
      const res = await fetch(`/api/academic/supervision${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load academic supervision records.');
      const rows: AcademicSupervisionRecord[] = Array.isArray(data.records) ? data.records : [];
      setAcademicRecords(rows);
      setGradeDrafts((prev) => {
        const next = { ...prev };
        for (const rec of rows) {
          if (!next[rec.applicationId]) {
            const prefillWorkplace = rec.employerEvaluation
              ? computeWorkplaceScoreFromEval(rec.employerEvaluation)
              : 0;
            next[rec.applicationId] = {
              supervisorName:
                rec.academicAssessment?.supervisorName || defaultDisplayName || '',
              logbookScore: rec.academicAssessment?.logbookScore ?? Math.min(40, rec.approvedWeeks * 5),
              workplaceEvalScore:
                rec.academicAssessment?.workplaceEvalScore ?? prefillWorkplace,
              oralDefenseScore: rec.academicAssessment?.oralDefenseScore ?? 0,
              academicRemarks: rec.academicAssessment?.academicRemarks || '',
              approvedForRegistrar: Boolean(rec.academicAssessment?.approvedForRegistrar),
            };
          }
        }
        return next;
      });
    } catch (err: any) {
      setAcademicError(err?.message || 'Failed to load academic supervision records.');
    } finally {
      setLoadingAcademic(false);
    }
  }, [isAcademicStaff, getToken, academicFacultyFilter, defaultDisplayName]);

  useEffect(() => {
    if (isCounsellor) {
      loadCounsellorOverview();
    }
  }, [isCounsellor, loadCounsellorOverview]);

  useEffect(() => {
    if (isAcademicStaff) {
      loadAcademicSupervision();
    }
  }, [isAcademicStaff, loadAcademicSupervision]);

  const handleClaimCounsellorAccess = async () => {
    setClaiming(true);
    setClaimError(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/directorate/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Directorate access claim was declined.');
      onRoleUpdated('counsellor');
      setCanClaimInitialAccess(false);
    } catch (err: any) {
      setClaimError(err?.message || 'Could not activate Directorate access.');
    } finally {
      setClaiming(false);
    }
  };

  const assessedCohort = useMemo(() => cohort.map(evaluateStudentRiskFlags), [cohort]);
  const filteredCohort = useMemo(() => {
    return assessedCohort.filter((st) => {
      if (facultyFilter !== 'All' && st.faculty !== facultyFilter) return false;
      if (flaggedOnly && !st.isAtRisk) return false;
      return true;
    });
  }, [assessedCohort, facultyFilter, flaggedOnly]);

  const flaggedTotal = useMemo(
    () => assessedCohort.filter((s) => s.isAtRisk).length,
    [assessedCohort],
  );
  const placedTotal = useMemo(
    () => assessedCohort.filter((s) => s.placedCount > 0).length,
    [assessedCohort],
  );

  const partnerQueue = useMemo(
    () =>
      dbPlacements.filter(
        (p) => p.source === 'employer_partner' || p.approvalStatus === 'pending',
      ),
    [dbPlacements],
  );
  const pendingPartnerCount = useMemo(
    () => partnerQueue.filter((p) => p.approvalStatus === 'pending').length,
    [partnerQueue],
  );

  const handleExportAccreditationCsv = () => {
    const csv = buildAccreditationCsv(facultySummaries, cohort);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SLAU_MoES_NCHE_Readiness_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportRegistrarGradeCsv = () => {
    const rows: IndustrialGradeSheetRow[] = academicRecords.map((rec) => {
      const draft = gradeDrafts[rec.applicationId];
      const logbookScore = draft ? draft.logbookScore : rec.academicAssessment?.logbookScore ?? 0;
      const workplaceEvalScore = draft
        ? draft.workplaceEvalScore
        : rec.academicAssessment?.workplaceEvalScore ?? 0;
      const oralDefenseScore = draft
        ? draft.oralDefenseScore
        : rec.academicAssessment?.oralDefenseScore ?? 0;
      const totalScore = computeTotalTrainingScore({
        logbookScore,
        workplaceEvalScore,
        oralDefenseScore,
      });
      return {
        studentName: rec.studentName,
        studentNumber: rec.studentNumber,
        faculty: rec.faculty,
        programme: rec.programme,
        organization: rec.organization,
        placementTitle: rec.placementTitle,
        loggedHours: rec.loggedHours,
        logbookScore,
        workplaceEvalScore,
        oralDefenseScore,
        totalScore,
        letterGrade: scoreToSlauGrade(totalScore),
        approvedForRegistrar: draft
          ? draft.approvedForRegistrar
          : Boolean(rec.academicAssessment?.approvedForRegistrar),
        supervisorName:
          draft?.supervisorName || rec.academicAssessment?.supervisorName || 'Pending',
      };
    });
    const csv = buildIndustrialTrainingGradeCsv(rows);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SLAU_Industrial_Training_Grades_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePublishPlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishNotice(null);
    const payload: NewPlacementInput = {
      title: newPlacement.title.trim(),
      organization: newPlacement.organization.trim(),
      location: newPlacement.location.trim(),
      sector: newPlacement.sector.trim(),
      type: newPlacement.type,
      careerPathIds: [newPlacement.careerPathId],
      duration: newPlacement.duration.trim(),
      stipendUgx: newPlacement.stipendUgx.trim(),
      minCgpa: parseFloat(newPlacement.minCgpa) || 0,
      requiredSkills: newPlacement.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      applicationWindow: newPlacement.applicationWindow.trim(),
      applicationDeadline: newPlacement.applicationDeadline.trim(),
      portalUrl: newPlacement.portalUrl.trim(),
      summary: newPlacement.summary.trim(),
    };

    const validation = validateNewPlacementInput(payload);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setPublishing(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/directorate/placements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ placement: payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fields) setFormErrors(data.fields);
        throw new Error(data.error || 'Could not publish placement.');
      }
      if (data.created) {
        setDbPlacements((prev) => [data.created, ...prev]);
      }
      if (Array.isArray(data.placements)) {
        onPlacementsUpdated(data.placements);
      }
      setNewPlacement(INITIAL_PLACEMENT_FORM);
      setPublishNotice(
        `Published "${payload.title}" to live directory${
          data.dispatchedAlerts
            ? ` and dispatched ${data.dispatchedAlerts} matching student alert(s).`
            : '.'
        }`,
      );
    } catch (err: any) {
      setOverviewError(err?.message || 'Failed to publish placement.');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleDbPlacement = async (id: number, currentActive: boolean) => {
    try {
      const token = await getToken();
      const res = await fetch(`/api/directorate/placements/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !currentActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update placement status.');
      if (data.updated) {
        setDbPlacements((prev) => prev.map((p) => (p.id === id ? data.updated : p)));
      }
      if (Array.isArray(data.placements)) {
        onPlacementsUpdated(data.placements);
      }
    } catch (err: any) {
      setOverviewError(err?.message || 'Could not toggle placement listing.');
    }
  };

  const handlePartnerApproval = async (
    id: number,
    approvalStatus: 'approved' | 'archived',
  ) => {
    setPartnerActionId(id);
    setOverviewError(null);
    try {
      const token = await getToken();
      const res = await fetch(`/api/directorate/placements/${id}/approval`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ approvalStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update partner submission.');
      if (Array.isArray(data.dbPlacements)) {
        setDbPlacements(data.dbPlacements);
      }
      if (Array.isArray(data.placements)) {
        onPlacementsUpdated(data.placements);
      }
      setPublishNotice(
        approvalStatus === 'approved'
          ? `Partner submission approved and published${
              data.dispatchedAlerts
                ? ` (${data.dispatchedAlerts} matched student alert(s) sent).`
                : '.'
            }`
          : 'Partner submission archived.',
      );
    } catch (err: any) {
      setOverviewError(err?.message || 'Failed to update partner submission.');
    } finally {
      setPartnerActionId(null);
    }
  };

  const handleSaveAcademicGrade = async (rec: AcademicSupervisionRecord) => {
    const draft = gradeDrafts[rec.applicationId];
    if (!draft) return;

    const payload = {
      applicationId: rec.applicationId,
      supervisorName: draft.supervisorName.trim(),
      faculty: rec.faculty,
      logbookScore: Number(draft.logbookScore),
      workplaceEvalScore: Number(draft.workplaceEvalScore),
      oralDefenseScore: Number(draft.oralDefenseScore),
      academicRemarks: draft.academicRemarks.trim(),
      approvedForRegistrar: draft.approvedForRegistrar,
    };

    const validation = validateAcademicAssessmentInput(payload);
    if (!validation.valid) {
      setAcademicError(validation.error || 'Complete all industrial training score fields.');
      return;
    }

    setAcademicError(null);
    setAcademicNotice(null);
    setSavingGradeAppId(rec.applicationId);
    try {
      const token = await getToken();
      const res = await fetch('/api/academic/assessments', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ assessment: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save grade.');
      setAcademicRecords((prev) =>
        prev.map((row) =>
          row.applicationId === rec.applicationId
            ? { ...row, academicAssessment: data.assessment }
            : row,
        ),
      );
      setAcademicNotice(
        `Saved ${data.assessment.letterGrade} (${data.assessment.totalScore.toFixed(1)}/100) for ${rec.studentName}.`,
      );
    } catch (err: any) {
      setAcademicError(err?.message || 'Failed to record academic assessment.');
    } finally {
      setSavingGradeAppId(null);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleError(null);
    setRoleNotice(null);
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setRoleError('Enter a valid institutional email address.');
      return;
    }

    setInviting(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/directorate/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: cleanEmail,
          role: inviteRole,
          faculty: inviteFaculty,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign role.');
      if (Array.isArray(data.invitations)) {
        setRoleInvitations(data.invitations);
      }
      setInviteEmail('');
      setRoleNotice(
        `Assigned "${inviteRole}" to ${cleanEmail} (notification ${data.emailDelivery?.deliveryStatus || 'logged'}).`,
      );
      loadCounsellorOverview();
    } catch (err: any) {
      setRoleError(err?.message || 'Could not assign role.');
    } finally {
      setInviting(false);
    }
  };

  const handleRevokeRole = async (id: number) => {
    setRoleError(null);
    try {
      const token = await getToken();
      const res = await fetch(`/api/directorate/roles/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not revoke role.');
      if (Array.isArray(data.invitations)) {
        setRoleInvitations(data.invitations);
      }
    } catch (err: any) {
      setRoleError(err?.message || 'Could not revoke role assignment.');
    }
  };

  return (
    <div data-testid="directorate-view" className="space-y-6">
      <section className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            St. Lawrence University Career Directorate · Cohort Supervision & NCHE Reporting
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Career Counsellor, Academic Supervision & Directorate Console
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Resolves the {'>'}450:1 student-to-counsellor ratio with cohort readiness alerts, employer partner approvals, industrial training grading, and NCHE exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAcademicStaff && (
            <button
              type="button"
              data-testid="export-registrar-grades-btn"
              onClick={handleExportRegistrarGradeCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F294A] hover:text-[#0F294A] whitespace-nowrap shrink-0"
            >
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Registrar Grade Sheet CSV</span>
            </button>
          )}
          {isCounsellor && (
            <button
              type="button"
              data-testid="export-accreditation-csv-btn"
              onClick={handleExportAccreditationCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-4 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export MoES / NCHE CSV</span>
            </button>
          )}
        </div>
      </section>

      {/* Role-Based Access Gate Banner when not counsellor */}
      {!isCounsellor && (
        <section
          data-testid="directorate-rbac-gate"
          className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F294A]">
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>
                  {!isAuthenticated
                    ? 'Sign in with Your SLAU Staff Google Account'
                    : userRole === 'academic_supervisor'
                      ? 'Faculty Academic Supervisor Workspace Active'
                      : 'Career Counsellor Access Required for Student Cohort Records'}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                {!isAuthenticated
                  ? 'Baseline SLAU faculty readiness benchmarks are shown below. Student PII, at-risk finalist flags, and industrial training grading are strictly gated under Uganda DPPA (2019).'
                  : userRole === 'academic_supervisor'
                    ? 'You can review trainee weekly logbooks, employer workplace evaluations, and record official SLAU Industrial Training grades (A–F) below. Directorate role governance remains restricted to Counsellors.'
                    : canClaimInitialAccess
                      ? 'No Directorate Career Counsellor is configured yet. As initial workspace administrator, you can activate Directorate privileges on this account.'
                      : 'Your account currently holds Student/Mentor permissions. Directorate counsellors can assign Academic Supervisor or Counsellor roles from the Role Governance panel.'}
              </p>
            </div>

            <div className="shrink-0">
              {!isAuthenticated ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a66]"
                >
                  Sign in with Google
                </button>
              ) : canClaimInitialAccess ? (
                <button
                  type="button"
                  data-testid="claim-directorate-access-btn"
                  onClick={handleClaimCounsellorAccess}
                  disabled={claiming}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{claiming ? 'Activating...' : 'Activate Directorate Console'}</span>
                </button>
              ) : null}
            </div>
          </div>

          {claimError && (
            <p role="alert" className="mt-3 text-xs font-medium text-red-700">
              {claimError}
            </p>
          )}
        </section>
      )}

      {/* Faculty Readiness KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>SLAU Study Population</span>
            <Users className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">5,000</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Across 5 SLAU faculties</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Registered Cohort Profiles</span>
            <ShieldCheck className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {isCounsellor ? cohort.length : 'Protected'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isCounsellor
              ? `${placedTotal} trainees confirmed placed`
              : 'DPPA role-gated'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>At-Risk Finalists Flagged</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {isCounsellor ? flaggedTotal : 'Protected'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            CGPA {'<'} 2.80 or unclosed critical gaps
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Live Directorate Listings</span>
            <Building2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {dbPlacements.filter((p) => p.isActive && p.approvalStatus !== 'pending').length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {pendingPartnerCount > 0
              ? `${pendingPartnerCount} partner submission(s) awaiting review`
              : 'PostgreSQL verified Ugandan employers'}
          </p>
        </div>
      </section>

      {/* Recharts Faculty Placement Readiness Visualization */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Faculty Placement Readiness vs. MoES Baseline (%)
            </h2>
            <p className="text-xs text-slate-500">
              Stratified across all five St. Lawrence University faculties
            </p>
          </div>
          <span className="text-xs text-slate-500">Scale: 0 – 100%</span>
        </div>

        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={facultySummaries}
              margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="shortName"
                tick={{ fontSize: 11, fill: '#334155' }}
                interval={0}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#CBD5E1',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="baselinePlacementRate2024"
                name="MoES 2024 Baseline (%)"
                fill="#94A3B8"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="readinessScore"
                name="Current Cohort Readiness (%)"
                fill="#0F294A"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {overviewError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
        >
          {overviewError}
        </div>
      )}

      {/* Staff Workspace Tabs */}
      {isAcademicStaff && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
            {isCounsellor && (
              <button
                type="button"
                onClick={() => setActiveSection('cohort')}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeSection === 'cohort'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cohort & Placements
              </button>
            )}
            {isCounsellor && (
              <button
                type="button"
                onClick={() => setActiveSection('partners')}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeSection === 'partners'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Partner Review Queue ({pendingPartnerCount} pending)
              </button>
            )}
            <button
              type="button"
              data-testid="academic-grading-tab-btn"
              onClick={() => setActiveSection('academic')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSection === 'academic'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Academic Grading (Registrar)
            </button>
            {isCounsellor && (
              <button
                type="button"
                onClick={() => setActiveSection('governance')}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeSection === 'governance'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Role Governance & Email Log
              </button>
            )}
          </div>

          {/* 1. Cohort & Placements Section */}
          {isCounsellor && activeSection === 'cohort' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Cohort & At-Risk Finalist Triage Table */}
              <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Student Readiness & At-Risk Finalist Triage
                    </h2>
                    <p className="text-xs text-slate-500">
                      {loadingOverview
                        ? 'Refreshing Cloud SQL records...'
                        : `${filteredCohort.length} students displayed`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter cohort by faculty"
                      value={facultyFilter}
                      onChange={(e) => setFacultyFilter(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="All">All Faculties</option>
                      {SLAU_FACULTIES.map((f) => (
                        <option key={f.faculty} value={f.faculty}>
                          {f.faculty}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={flaggedOnly}
                        onChange={(e) => setFlaggedOnly(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#0F294A]"
                      />
                      <span>Flagged Only</span>
                    </label>
                  </div>
                </div>

                {filteredCohort.length === 0 ? (
                  <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    No student profiles match this filter yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-medium">Student & Programme</th>
                          <th className="px-2 py-2 text-right font-medium">CGPA</th>
                          <th className="px-2 py-2 font-medium">Career & Status</th>
                          <th className="pl-2 py-2 font-medium">Triage Flags</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredCohort.map((st) => (
                          <tr key={st.userId}>
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-slate-900">
                                {st.studentNumber || st.displayName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {st.programme} · Year {st.yearOfStudy}
                              </p>
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono font-semibold text-slate-800 tabular-nums">
                              {st.cgpa >= 1 ? st.cgpa.toFixed(2) : '—'}
                            </td>
                            <td className="px-2 py-2.5">
                              <p className="text-slate-800">{st.topCareerPath}</p>
                              <p
                                className={`text-[11px] font-semibold ${
                                  st.readinessStatus === 'Placed'
                                    ? 'text-emerald-700'
                                    : st.readinessStatus === 'Flagged'
                                      ? 'text-amber-700'
                                      : 'text-slate-600'
                                }`}
                              >
                                {st.readinessStatus} ({st.trackedApplicationsCount} apps)
                              </p>
                            </td>
                            <td className="pl-2 py-2.5 text-[11px] text-slate-600">
                              {st.riskReasons.length > 0 ? st.riskReasons.join(' · ') : 'No alerts'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Publish New Verified Ugandan Placement + Manage Live DB Listings */}
              <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Publish Verified Ugandan Placement
                  </h2>
                  <p className="text-xs text-slate-500">
                    Directly inserts into Cloud SQL and dispatches matching student alert emails & inbox updates.
                  </p>
                </div>

                <form onSubmit={handlePublishPlacement} noValidate className="space-y-3">
                  <div>
                    <label htmlFor="pub-title" className="mb-1 block text-xs font-medium text-slate-700">
                      Role Title
                    </label>
                    <input
                      id="pub-title"
                      type="text"
                      value={newPlacement.title}
                      onChange={(e) => setNewPlacement({ ...newPlacement, title: e.target.value })}
                      placeholder="e.g., Junior Cloud & DevOps Intern"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                    {formErrors.title && <p className="mt-1 text-[11px] text-red-700">{formErrors.title}</p>}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pub-org" className="mb-1 block text-xs font-medium text-slate-700">
                        Employer Organization
                      </label>
                      <input
                        id="pub-org"
                        type="text"
                        value={newPlacement.organization}
                        onChange={(e) =>
                          setNewPlacement({ ...newPlacement, organization: e.target.value })
                        }
                        placeholder="e.g., Centenary Technology"
                        className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                      />
                      {formErrors.organization && (
                        <p className="mt-1 text-[11px] text-red-700">{formErrors.organization}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="pub-type" className="mb-1 block text-xs font-medium text-slate-700">
                        Opportunity Type
                      </label>
                      <select
                        id="pub-type"
                        value={newPlacement.type}
                        onChange={(e) =>
                          setNewPlacement({
                            ...newPlacement,
                            type: e.target.value as WorkPlacementOpportunity['type'],
                          })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="Internship">Internship</option>
                        <option value="Industrial Training">Industrial Training</option>
                        <option value="Graduate Trainee">Graduate Trainee</option>
                        <option value="Entry-Level Role">Entry-Level Role</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pub-loc" className="mb-1 block text-xs font-medium text-slate-700">
                        Location
                      </label>
                      <input
                        id="pub-loc"
                        type="text"
                        value={newPlacement.location}
                        onChange={(e) => setNewPlacement({ ...newPlacement, location: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="pub-cgpa" className="mb-1 block text-xs font-medium text-slate-700">
                        Min CGPA (1.0 – 5.0)
                      </label>
                      <input
                        id="pub-cgpa"
                        type="number"
                        step="0.1"
                        min={1}
                        max={5}
                        value={newPlacement.minCgpa}
                        onChange={(e) => setNewPlacement({ ...newPlacement, minCgpa: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pub-career" className="mb-1 block text-xs font-medium text-slate-700">
                        Matched Career Path
                      </label>
                      <select
                        id="pub-career"
                        value={newPlacement.careerPathId}
                        onChange={(e) =>
                          setNewPlacement({ ...newPlacement, careerPathId: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {CAREER_PATHS.map((cp) => (
                          <option key={cp.id} value={cp.id}>
                            {cp.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pub-stipend" className="mb-1 block text-xs font-medium text-slate-700">
                        Monthly Stipend (UGX)
                      </label>
                      <input
                        id="pub-stipend"
                        type="text"
                        value={newPlacement.stipendUgx}
                        onChange={(e) =>
                          setNewPlacement({ ...newPlacement, stipendUgx: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pub-deadline" className="mb-1 block text-xs font-medium text-slate-700">
                        Application Deadline (Optional)
                      </label>
                      <input
                        id="pub-deadline"
                        type="date"
                        value={newPlacement.applicationDeadline}
                        onChange={(e) =>
                          setNewPlacement({ ...newPlacement, applicationDeadline: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="pub-window" className="mb-1 block text-xs font-medium text-slate-700">
                        Intake Window Label
                      </label>
                      <input
                        id="pub-window"
                        type="text"
                        value={newPlacement.applicationWindow}
                        onChange={(e) =>
                          setNewPlacement({ ...newPlacement, applicationWindow: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="pub-skills" className="mb-1 block text-xs font-medium text-slate-700">
                      Required Skills (comma-separated)
                    </label>
                    <input
                      id="pub-skills"
                      type="text"
                      value={newPlacement.skillsText}
                      onChange={(e) => setNewPlacement({ ...newPlacement, skillsText: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label htmlFor="pub-url" className="mb-1 block text-xs font-medium text-slate-700">
                      Official Application URL
                    </label>
                    <input
                      id="pub-url"
                      type="url"
                      value={newPlacement.portalUrl}
                      onChange={(e) => setNewPlacement({ ...newPlacement, portalUrl: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                    {formErrors.portalUrl && (
                      <p className="mt-1 text-[11px] text-red-700">{formErrors.portalUrl}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="pub-summary" className="mb-1 block text-xs font-medium text-slate-700">
                      Role Summary
                    </label>
                    <textarea
                      id="pub-summary"
                      rows={2}
                      value={newPlacement.summary}
                      onChange={(e) => setNewPlacement({ ...newPlacement, summary: e.target.value })}
                      placeholder="Describe industrial training scope, deliverables, and cohort expectations..."
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                    {formErrors.summary && (
                      <p className="mt-1 text-[11px] text-red-700">{formErrors.summary}</p>
                    )}
                  </div>

                  {publishNotice && (
                    <p className="text-xs font-medium text-emerald-700">{publishNotice}</p>
                  )}

                  <button
                    type="submit"
                    data-testid="publish-placement-btn"
                    disabled={publishing}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{publishing ? 'Publishing...' : 'Publish Live Placement'}</span>
                  </button>
                </form>

                {dbPlacements.filter((r) => r.approvalStatus !== 'pending').length > 0 && (
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold text-slate-900">
                      PostgreSQL Published Listings ({dbPlacements.filter((r) => r.approvalStatus !== 'pending').length})
                    </h3>
                    <div className="space-y-2">
                      {dbPlacements
                        .filter((r) => r.approvalStatus !== 'pending')
                        .map((row) => (
                          <div
                            key={row.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">{row.title}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {row.organization} · Min {row.minCgpa.toFixed(1)} ·{' '}
                                {getDeadlineStatus(row.applicationDeadline).label}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleDbPlacement(row.id, row.isActive)}
                              className={`rounded border px-2.5 py-1 text-[11px] font-medium shrink-0 ${
                                row.isActive
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-300 bg-white text-slate-600'
                              }`}
                            >
                              {row.isActive ? 'Active' : 'Paused'}
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. Employer Partner Review Queue */}
          {isCounsellor && activeSection === 'partners' && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Employer Partner Placement Submissions
                </h2>
                <p className="text-xs text-slate-500">
                  Review industrial training and internship roles submitted by external Ugandan employers before publishing to SLAU students.
                </p>
              </div>
              {publishNotice && (
                <p className="text-xs font-medium text-emerald-700">{publishNotice}</p>
              )}
              {partnerQueue.length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  No employer partner placement submissions queued yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {partnerQueue.map((row) => (
                    <article
                      key={row.id}
                      className="flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">{row.title}</span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                              row.approvalStatus === 'pending'
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : row.approvalStatus === 'approved'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-300 bg-white text-slate-600'
                            }`}
                          >
                            {row.approvalStatus || 'pending'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">
                          {row.organization} · {row.location} · {row.type} · Min CGPA {row.minCgpa.toFixed(1)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          HR Contact: {row.employerContactEmail || 'Not provided'} · Deadline:{' '}
                          {getDeadlineStatus(row.applicationDeadline).label}
                        </p>
                        <p className="text-xs text-slate-600">{row.summary}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {row.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            disabled={partnerActionId === row.id}
                            onClick={() => handlePartnerApproval(row.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve & Publish</span>
                          </button>
                        )}
                        {row.approvalStatus !== 'archived' && (
                          <button
                            type="button"
                            disabled={partnerActionId === row.id}
                            onClick={() => handlePartnerApproval(row.id, 'archived')}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                          >
                            Archive
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. Academic Supervisor & Official Registrar Grading */}
          {activeSection === 'academic' && (
            <section
              data-testid="academic-supervision-panel"
              className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 space-y-4"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Faculty Academic Supervision & Industrial Training Grading (100 Marks)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Logbook (40) + Workplace Supervisor Evaluation (40) + Oral/Campus Defense (20) = SLAU Letter Grade (A–F).
                  </p>
                </div>
                <select
                  aria-label="Filter academic supervision by faculty"
                  value={academicFacultyFilter}
                  onChange={(e) => setAcademicFacultyFilter(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="All">All Faculties</option>
                  {SLAU_FACULTIES.map((f) => (
                    <option key={f.faculty} value={f.faculty}>
                      {f.faculty}
                    </option>
                  ))}
                </select>
              </div>

              {academicError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {academicError}
                </p>
              )}
              {academicNotice && (
                <p className="text-xs font-medium text-emerald-700">{academicNotice}</p>
              )}

              {loadingAcademic ? (
                <p className="text-xs text-slate-500">Loading trainee placement records...</p>
              ) : academicRecords.length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  No tracked student industrial training placements found for this faculty filter.
                </p>
              ) : (
                <div className="space-y-4">
                  {academicRecords.map((rec) => {
                    const draft = gradeDrafts[rec.applicationId] ?? {
                      supervisorName: defaultDisplayName || '',
                      logbookScore: 0,
                      workplaceEvalScore: 0,
                      oralDefenseScore: 0,
                      academicRemarks: '',
                      approvedForRegistrar: false,
                    };
                    const liveTotal = computeTotalTrainingScore(draft);
                    const liveGrade = scoreToSlauGrade(liveTotal);

                    return (
                      <article
                        key={rec.applicationId}
                        className="rounded-md border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {rec.studentName} ({rec.studentNumber || rec.studentEmail})
                            </p>
                            <p className="text-xs text-slate-600">
                              {rec.faculty} · {rec.programme} (Year {rec.yearOfStudy})
                            </p>
                            <p className="text-xs font-medium text-[#0F294A]">
                              {rec.placementTitle} — {rec.organization} · {rec.stage} ·{' '}
                              {rec.loggedHours} hrs ({rec.approvedWeeks}/{rec.totalWeeks} weeks approved)
                            </p>
                          </div>
                          <div className="text-right font-mono">
                            <p className="text-lg font-bold text-[#0F294A]">
                              Grade {liveGrade} ({liveTotal.toFixed(1)}/100)
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {rec.academicAssessment?.approvedForRegistrar
                                ? 'Approved for Registrar'
                                : 'Draft / Pending Sign-Off'}
                            </p>
                          </div>
                        </div>

                        {rec.employerEvaluation && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                            <span className="text-emerald-900">
                              Host Eval ({rec.employerEvaluation.supervisorName}): Attendance{' '}
                              {rec.employerEvaluation.attendanceRating}/5, Technical{' '}
                              {rec.employerEvaluation.technicalRating}/5, Teamwork{' '}
                              {rec.employerEvaluation.teamworkRating}/5 ·{' '}
                              {rec.employerEvaluation.recommendForHire
                                ? 'Recommended for Hire'
                                : 'Not Recommended'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const suggested = computeWorkplaceScoreFromEval(
                                  rec.employerEvaluation!,
                                );
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [rec.applicationId]: {
                                    ...draft,
                                    workplaceEvalScore: suggested,
                                  },
                                }));
                              }}
                              className="rounded border border-emerald-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                            >
                              Prefill Workplace Score (
                              {computeWorkplaceScoreFromEval(rec.employerEvaluation).toFixed(1)}/40)
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                          <div className="lg:col-span-2">
                            <label className="mb-1 block text-[11px] font-medium text-slate-700">
                              Academic Supervisor Name
                            </label>
                            <input
                              type="text"
                              value={draft.supervisorName}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [rec.applicationId]: { ...draft, supervisorName: e.target.value },
                                }))
                              }
                              placeholder="Dr. / Mr. / Ms. Supervisor Name"
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-700">
                              Logbook (0–40)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={40}
                              step="0.5"
                              value={draft.logbookScore}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [rec.applicationId]: {
                                    ...draft,
                                    logbookScore: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-700">
                              Workplace Eval (0–40)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={40}
                              step="0.5"
                              value={draft.workplaceEvalScore}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [rec.applicationId]: {
                                    ...draft,
                                    workplaceEvalScore: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-700">
                              Oral Defense (0–20)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              step="0.5"
                              value={draft.oralDefenseScore}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [rec.applicationId]: {
                                    ...draft,
                                    oralDefenseScore: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <input
                            type="text"
                            value={draft.academicRemarks}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [rec.applicationId]: { ...draft, academicRemarks: e.target.value },
                              }))
                            }
                            placeholder="Faculty remarks on industrial training report and site visit..."
                            className="flex-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                          />
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 shrink-0">
                            <input
                              type="checkbox"
                              checked={draft.approvedForRegistrar}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [rec.applicationId]: {
                                    ...draft,
                                    approvedForRegistrar: e.target.checked,
                                  },
                                }))
                              }
                              className="h-3.5 w-3.5 accent-[#0F294A]"
                            />
                            <span>Approve for Registrar</span>
                          </label>
                          <button
                            type="button"
                            disabled={savingGradeAppId === rec.applicationId}
                            onClick={() => handleSaveAcademicGrade(rec)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60 shrink-0"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {savingGradeAppId === rec.applicationId ? 'Saving...' : 'Save Grade'}
                            </span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 4. Role Governance, Outcome Analytics & Email Log */}
          {isCounsellor && activeSection === 'governance' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6">
                <div className="border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <UserPlus className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
                    <h2>Institutional Role Governance</h2>
                  </div>
                  <p className="text-xs text-slate-500">
                    Assign Career Counsellor, Faculty Academic Supervisor, or Alumni Mentor privileges to institutional email addresses.
                  </p>
                </div>

                <form onSubmit={handleAssignRole} className="space-y-3">
                  <div>
                    <label htmlFor="gov-email" className="mb-1 block text-xs font-medium text-slate-700">
                      Staff / Alumni Email Address
                    </label>
                    <input
                      id="gov-email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="supervisor@slau.ac.ug"
                      className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="gov-role" className="mb-1 block text-xs font-medium text-slate-700">
                        Role
                      </label>
                      <select
                        id="gov-role"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as InstitutionalRole)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="academic_supervisor">Faculty Academic Supervisor</option>
                        <option value="counsellor">Career Directorate Counsellor</option>
                        <option value="mentor">Verified Alumni Mentor</option>
                        <option value="student">Student</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="gov-faculty" className="mb-1 block text-xs font-medium text-slate-700">
                        Faculty Scope (Optional)
                      </label>
                      <select
                        id="gov-faculty"
                        value={inviteFaculty}
                        onChange={(e) => setInviteFaculty(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="">All Faculties</option>
                        {SLAU_FACULTIES.map((f) => (
                          <option key={f.faculty} value={f.faculty}>
                            {f.faculty}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {roleError && <p className="text-xs font-medium text-red-700">{roleError}</p>}
                  {roleNotice && <p className="text-xs font-medium text-emerald-700">{roleNotice}</p>}
                  <button
                    type="submit"
                    disabled={inviting}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{inviting ? 'Assigning...' : 'Assign & Notify Role'}</span>
                  </button>
                </form>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Active Role Assignments ({roleInvitations.length})
                  </h3>
                  {roleInvitations.length === 0 ? (
                    <p className="text-xs text-slate-500">No role invitations saved yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {roleInvitations.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">{inv.email}</p>
                            <p className="truncate text-[11px] text-slate-600">
                              {inv.role}
                              {inv.faculty ? ` · ${inv.faculty}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRevokeRole(inv.id)}
                            aria-label={`Revoke role for ${inv.email}`}
                            className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6">
                <div className="border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <Mail className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
                    <h2>Employer Outcomes & Email Dispatch Audit Log</h2>
                  </div>
                  <p className="text-xs text-slate-500">
                    Real employer feedback aggregated into ML calibration alongside Resend / PostgreSQL dispatch records.
                  </p>
                </div>

                {employabilityStats && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <p className="text-[11px] text-slate-500">Host Evals</p>
                      <p className="font-mono text-base font-bold text-[#0F294A]">
                        {employabilityStats.totalEvaluations}
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <p className="text-[11px] text-slate-500">Hire Rate</p>
                      <p className="font-mono text-base font-bold text-emerald-700">
                        {employabilityStats.hireRecommendRate}%
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <p className="text-[11px] text-slate-500">Technical</p>
                      <p className="font-mono text-base font-bold text-slate-900">
                        {employabilityStats.avgTechnical}/5
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <p className="text-[11px] text-slate-500">Teamwork</p>
                      <p className="font-mono text-base font-bold text-slate-900">
                        {employabilityStats.avgTeamwork}/5
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Recent Transactional Email Dispatches ({recentEmailLogs.length})
                  </h3>
                  {recentEmailLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No mentorship, alert, or role notification emails dispatched yet.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {recentEmailLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-slate-900">
                              {log.subject}
                            </span>
                            <span
                              className={`font-mono text-[10px] font-semibold shrink-0 ${
                                log.deliveryStatus === 'sent'
                                  ? 'text-emerald-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {log.deliveryStatus} ({log.provider})
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-slate-500">
                            To: {log.recipientEmail} · {log.category} ·{' '}
                            {new Date(log.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
