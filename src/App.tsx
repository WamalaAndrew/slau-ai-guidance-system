import React, { useCallback, useEffect, useState } from 'react';
import {
  AssessmentView,
  MlAnalysisResult,
} from './components/AssessmentView';
import {
  CareerChatView,
  ChatTurn,
  MockInterviewHistoryItem,
  MockInterviewSession,
} from './components/CareerChatView';
import { DirectorateView, InstitutionalRole } from './components/DirectorateView';
import { EvaluationView, ModelEvaluationResult } from './components/EvaluationView';
import { MentorsView } from './components/MentorsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlacementsView, StudentAcademicAssessment } from './components/PlacementsView';
import { SupervisorPortalView } from './components/SupervisorPortalView';
import { ActiveTab, TopBar } from './components/TopBar';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  CAREER_PATHS,
  WORK_PLACEMENTS,
  WorkPlacementOpportunity,
} from './data/ugandaCareerDataset';
import { isValidAlertEmail, matchPlacementsToAspirations } from './utils/alerts';
import {
  ApplicationStage,
  EmployerEvaluationRecord,
  InternshipLogbookEntry,
  LogbookSupervisorStatus,
  PlacementApplicationRecord,
  PlacementNotificationRecord,
} from './utils/applications';
import { EvidenceItem } from './utils/evidence';
import { ALUMNI_MENTORS, AlumniMentor, MentorRequestRecord } from './utils/mentors';
import { resolveInterviewCareerPath, summarizeMockInterview } from './utils/mockInterview';
import { SurveySubmissionRecord } from './utils/skillProgression';
import {
  AppendixASurveyForm,
  EMPTY_STUDENT_PROFILE,
  StudentAssessmentForm,
} from './utils/validation';

function CareerGuidanceWorkspace() {
  const { user, loading: authLoading, authError, getToken, signInWithGoogle, signOut } =
    useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('assessment');
  const [userRole, setUserRole] = useState<InstitutionalRole>('student');
  const [form, setForm] = useState<StudentAssessmentForm>(EMPTY_STUDENT_PROFILE);
  const [mlResult, setMlResult] = useState<MlAnalysisResult | null>(null);
  const [evaluation, setEvaluation] = useState<ModelEvaluationResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);

  const [livePlacements, setLivePlacements] =
    useState<WorkPlacementOpportunity[]>(WORK_PLACEMENTS);
  const [mentors, setMentors] = useState<AlumniMentor[]>(ALUMNI_MENTORS);
  const [savedPlacementIds, setSavedPlacementIds] = useState<Set<string>>(new Set());
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [alertEmail, setAlertEmail] = useState('');
  const [alertSaving, setAlertSaving] = useState(false);
  const [alertStatusMessage, setAlertStatusMessage] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<PlacementNotificationRecord[]>([]);
  const [applications, setApplications] = useState<PlacementApplicationRecord[]>([]);
  const [logbooks, setLogbooks] = useState<InternshipLogbookEntry[]>([]);
  const [evaluations, setEvaluations] = useState<EmployerEvaluationRecord[]>([]);
  const [academicAssessments, setAcademicAssessments] = useState<StudentAcademicAssessment[]>(
    [],
  );
  const [surveyHistory, setSurveyHistory] = useState<SurveySubmissionRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatTurn[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [mentorRequests, setMentorRequests] = useState<MentorRequestRecord[]>([]);
  const [selectedCareerId, setSelectedCareerId] = useState<string>('');
  const [completedMilestonesByCareer, setCompletedMilestonesByCareer] = useState<
    Record<string, string[]>
  >({});
  const [completedCourseIds, setCompletedCourseIds] = useState<Set<string>>(new Set());
  const [evidenceById, setEvidenceById] = useState<Record<string, EvidenceItem>>({});
  const [pastInterviewSessions, setPastInterviewSessions] = useState<
    MockInterviewHistoryItem[]
  >([]);
  const [interviewSession, setInterviewSession] = useState<MockInterviewSession>({
    careerPathId: '',
    questions: [],
    exchanges: [],
    currentIndex: 0,
    loadingQuestions: false,
    evaluatingAnswer: false,
    error: null,
  });
  const [supervisorUrlToken, setSupervisorUrlToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('supervisorToken');
    return raw && raw.trim() ? raw.trim() : null;
  });
  const [supervisorPreviewAppId, setSupervisorPreviewAppId] = useState<number | string | null>(
    null,
  );
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  // Fetch public LOOCV evaluation, merged active placements & dynamic alumni mentors on mount
  useEffect(() => {
    let active = true;
    fetch('/api/ml/evaluation')
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.accuracies) {
          setEvaluation(data);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch evaluation metrics:', err);
      });

    fetch('/api/placements')
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data?.placements) && data.placements.length > 0) {
          setLivePlacements(data.placements);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch live placements catalog:', err);
      });

    fetch('/api/mentors')
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data?.mentors) && data.mentors.length > 0) {
          setMentors(data.mentors);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch alumni mentors catalog:', err);
      });

    return () => {
      active = false;
    };
  }, []);

  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  // Load persisted PostgreSQL workspace when signed in
  const loadAuthenticatedWorkspace = useCallback(async () => {
    if (!user) return;
    setWorkspaceError(null);
    setWorkspaceLoading(true);
    try {
      const token = await getToken();
      if (!token) return;

      let res = await fetch('/api/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        res = await fetch('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Could not load saved account workspace.');
      }
      const data = await res.json();

      if (
        data.user?.role === 'counsellor' ||
        data.user?.role === 'academic_supervisor' ||
        data.user?.role === 'mentor' ||
        data.user?.role === 'student'
      ) {
        setUserRole(data.user.role);
      }

      if (data.profile) {
        setForm({
          studentNumber: data.profile.studentNumber || '',
          faculty: data.profile.faculty,
          programme: data.profile.programme,
          yearOfStudy: data.profile.yearOfStudy,
          cgpa: data.profile.cgpa,
          coreGrades: data.profile.coreGrades || {},
          skills: data.profile.skills || {},
          interests: data.profile.interests || [],
          extracurriculars: data.profile.extracurriculars || [],
          aspirations: data.profile.aspirations || '',
          riasecScores: data.profile.riasecScores || { R: 3, I: 3, A: 3, S: 3, E: 3, C: 3 },
          privacyConsentAccepted: Boolean(data.profile.privacyConsentAccepted),
        });
      }

      if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
        setMlResult({
          cleanedCgpa: typeof data.profile?.cgpa === 'number' ? data.profile.cgpa : 0,
          primaryKnnCluster: data.recommendations[0].knnCluster,
          primarySvmPath: data.recommendations[0].careerPath,
          recommendations: data.recommendations.map((rec: any) => ({
            careerPathId: rec.careerPath.toLowerCase().replace(/\s+/g, '-'),
            careerPath: rec.careerPath,
            sector: rec.sector,
            hybridScore: rec.hybridScore,
            contentScore: rec.contentScore,
            collaborativeScore: rec.collaborativeScore,
            knnCluster: rec.knnCluster,
            svmClass: rec.svmClass,
            svmScore: rec.hybridScore,
            annConfidence: rec.annConfidence,
            skillGaps: rec.skillGaps || [],
            matchedPlacements: rec.matchedPlacements || [],
          })),
        });
        setSelectedCareerId(
          data.recommendations[0].careerPath.toLowerCase().replace(/\s+/g, '-'),
        );
      }

      if (Array.isArray(data.savedPlacements)) {
        setSavedPlacementIds(
          new Set(data.savedPlacements.map((p: any) => String(p.placementId))),
        );
      }

      if (Array.isArray(data.surveys)) {
        setSurveyHistory(data.surveys);
      }

      if (Array.isArray(data.chatHistory)) {
        setChatMessages(
          data.chatHistory.map((m: any) => ({
            id: String(m.id),
            role: m.role,
            content: m.content,
          })),
        );
      }

      if (data.placementAlert) {
        setAlertsEnabled(Boolean(data.placementAlert.enabled));
        setAlertEmail(data.placementAlert.email || user.email || '');
      } else {
        setAlertsEnabled(false);
        setAlertEmail(user.email || '');
      }

      if (Array.isArray(data.mentorRequests)) {
        setMentorRequests(data.mentorRequests);
      }

      if (data.progress) {
        setCompletedMilestonesByCareer(
          data.progress.completedMilestonesByCareer || {},
        );
        setCompletedCourseIds(new Set(data.progress.completedCourseIds || []));
        setEvidenceById(data.progress.evidenceById || {});
      }

      if (Array.isArray(data.applications)) {
        setApplications(data.applications);
      }
      if (Array.isArray(data.logbooks)) {
        setLogbooks(data.logbooks);
      }
      if (Array.isArray(data.evaluations)) {
        setEvaluations(data.evaluations);
      }
      if (Array.isArray(data.academicAssessments)) {
        setAcademicAssessments(data.academicAssessments);
      }
      if (Array.isArray(data.interviewSessions)) {
        setPastInterviewSessions(data.interviewSessions);
      }
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
    } catch (err: any) {
      console.error('Workspace load error:', err);
      setWorkspaceError(err?.message || 'Unable to sync saved account data.');
    } finally {
      setWorkspaceLoading(false);
    }
  }, [user, getToken]);

  useEffect(() => {
    if (user) {
      loadAuthenticatedWorkspace();
    } else {
      setWorkspaceError(null);
    }
  }, [user, loadAuthenticatedWorkspace]);

  const handleRunAnalysis = async (profile: StudentAssessmentForm) => {
    setAnalyzing(true);
    setAnalysisError(null);
    setSaveStatusMessage(null);

    try {
      if (user) {
        const token = await getToken();
        const res = await fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ profile }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to save and analyze profile.');
        }
        setMlResult(data.mlOutput);
        if (data.mlOutput?.recommendations?.[0]?.careerPathId) {
          setSelectedCareerId(data.mlOutput.recommendations[0].careerPathId);
        }
        if (data.mlOutput?.evaluation) {
          setEvaluation(data.mlOutput.evaluation);
        }
        setSaveStatusMessage('Profile and recommendations saved to Cloud SQL PostgreSQL.');
      } else {
        const res = await fetch('/api/ml/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to generate career matches.');
        }
        setMlResult(data);
        if (data?.recommendations?.[0]?.careerPathId) {
          setSelectedCareerId(data.recommendations[0].careerPathId);
        }
        if (data.evaluation) {
          setEvaluation(data.evaluation);
        }
      }
    } catch (err: any) {
      setAnalysisError(err?.message || 'Error running recommendation engine.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleEraseData = async () => {
    if (!user) return;
    setErasing(true);
    setAnalysisError(null);
    setSaveStatusMessage(null);
    try {
      const token = await getToken();
      const res = await fetch('/api/profile', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to erase stored data.');
      }
      setForm(EMPTY_STUDENT_PROFILE);
      setMlResult(null);
      setSavedPlacementIds(new Set());
      setAlertsEnabled(false);
      setAlertStatusMessage(null);
      setNotifications([]);
      setApplications([]);
      setLogbooks([]);
      setEvaluations([]);
      setAcademicAssessments([]);
      setSurveyHistory([]);
      setChatMessages([]);
      setMentorRequests([]);
      setSelectedCareerId('');
      setCompletedMilestonesByCareer({});
      setCompletedCourseIds(new Set());
      setEvidenceById({});
      setPastInterviewSessions([]);
      setInterviewSession({
        careerPathId: '',
        questions: [],
        exchanges: [],
        currentIndex: 0,
        loadingQuestions: false,
        evaluatingAnswer: false,
        error: null,
      });
      setSaveStatusMessage('All personal records erased under Uganda DPPA (2019).');
    } catch (err: any) {
      setAnalysisError(err?.message || 'Failed to erase data.');
    } finally {
      setErasing(false);
    }
  };

  const handleToggleSavePlacement = async (placement: WorkPlacementOpportunity) => {
    if (!user) {
      setSavedPlacementIds((prev) => {
        const next = new Set(prev);
        if (next.has(placement.id)) next.delete(placement.id);
        else next.add(placement.id);
        return next;
      });
      return;
    }

    try {
      const token = await getToken();
      const res = await fetch('/api/placements/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          placement: {
            placementId: placement.id,
            title: placement.title,
            organization: placement.organization,
            location: placement.location,
            sector: placement.sector,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update saved placement.');
      setSavedPlacementIds((prev) => {
        const next = new Set(prev);
        if (data.saved) next.add(placement.id);
        else next.delete(placement.id);
        return next;
      });
    } catch (err: any) {
      setWorkspaceError(err?.message || 'Failed to save placement.');
    }
  };

  const handleToggleAlerts = async (enabled: boolean, email: string) => {
    setAlertError(null);
    setAlertStatusMessage(null);
    const trimmedEmail = (user?.email || email).trim();

    if (enabled && !isValidAlertEmail(trimmedEmail)) {
      setAlertError('Please provide a valid email address for job alerts.');
      return;
    }

    if (!user) {
      setAlertsEnabled(enabled);
      setAlertEmail(trimmedEmail);
      if (enabled) {
        const matched = matchPlacementsToAspirations(form.aspirations, livePlacements);
        setNotifications(
          matched.slice(0, 4).map((m, idx) => ({
            id: `local-notif-${Date.now()}-${idx}`,
            placementId: m.id,
            title: m.title,
            organization: m.organization,
            matchReason: form.aspirations
              ? `Matches saved career aspirations (${m.sector})`
              : `Recommended ${m.type} opening`,
            isRead: false,
            createdAt: new Date().toISOString(),
          })),
        );
      }
      setAlertStatusMessage(
        enabled
          ? `Session alerts active for ${trimmedEmail} matching your saved aspirations. Sign in with Google to save permanently to Cloud SQL.`
          : 'Placement alerts turned off for this session.',
      );
      return;
    }

    setAlertSaving(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/alerts/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled,
          email: trimmedEmail,
          aspirations: form.aspirations,
          faculty: form.faculty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update placement alerts.');
      }
      setAlertsEnabled(Boolean(data.alert?.enabled));
      setAlertEmail(data.alert?.email || trimmedEmail);
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
      setAlertStatusMessage(
        data.alert?.enabled
          ? `Subscribed ${data.alert.email} in Cloud SQL for placements matching your saved aspirations.`
          : 'Placement email alerts paused and saved to Cloud SQL.',
      );
    } catch (err: any) {
      setAlertError(err?.message || 'Failed to update job alerts.');
    } finally {
      setAlertSaving(false);
    }
  };

  const handleSendChat = async (message: string) => {
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: message,
    };
    setChatMessages((prev) => [...prev, userTurn]);
    setChatSending(true);
    setChatError(null);

    try {
      const topRec = mlResult?.recommendations[0];
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          profileContext: {
            faculty: form.faculty,
            programme: form.programme,
            cgpa: form.cgpa,
            topCareerPath: topRec?.careerPath,
            skillGaps: topRec?.skillGaps,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Career Q&A service returned an error.');
      }

      const assistantTurn: ChatTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
      };
      setChatMessages((prev) => [...prev, assistantTurn]);

      if (user) {
        const token = await getToken();
        if (token) {
          await fetch('/api/chat/persist', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              entries: [
                { role: 'user', content: message },
                { role: 'assistant', content: data.reply },
              ],
            }),
          });
        }
      }
    } catch (err: any) {
      setChatError(err?.message || 'Failed to reach Career Q&A service.');
    } finally {
      setChatSending(false);
    }
  };

  const handleSelectInterviewCareer = (careerPathId: string) => {
    setInterviewSession({
      careerPathId,
      questions: [],
      exchanges: [],
      currentIndex: 0,
      loadingQuestions: false,
      evaluatingAnswer: false,
      error: null,
    });
  };

  const handleStartMockInterview = async (careerPathId: string) => {
    const chosenCareer =
      CAREER_PATHS.find((c) => c.id === careerPathId) ??
      resolveInterviewCareerPath({
        topCareerPath: mlResult?.recommendations[0]?.careerPath,
        faculty: form.faculty,
      });
    const matchedRec = mlResult?.recommendations.find(
      (r) => r.careerPathId === chosenCareer.id,
    );

    setInterviewSession({
      careerPathId: chosenCareer.id,
      questions: [],
      exchanges: [],
      currentIndex: 0,
      loadingQuestions: true,
      evaluatingAnswer: false,
      error: null,
    });

    try {
      const res = await fetch('/api/interview/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          careerPath: chosenCareer.title,
          sector: chosenCareer.sector,
          cluster: chosenCareer.cluster,
          faculty: form.faculty,
          programme: form.programme,
          cgpa: form.cgpa,
          skillGaps: matchedRec?.skillGaps ?? mlResult?.recommendations[0]?.skillGaps,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.questions)) {
        throw new Error(data.error || 'Could not generate situational mock interview questions.');
      }
      setInterviewSession((prev) => ({
        ...prev,
        careerPathId: chosenCareer.id,
        questions: data.questions,
        exchanges: [],
        currentIndex: 0,
        loadingQuestions: false,
        error: null,
      }));
    } catch (err: any) {
      setInterviewSession((prev) => ({
        ...prev,
        loadingQuestions: false,
        error: err?.message || 'Unable to start mock interview session.',
      }));
    }
  };

  const handleSubmitInterviewAnswer = async (answer: string) => {
    const activeQuestion = interviewSession.questions[interviewSession.currentIndex];
    if (!activeQuestion) return;

    const chosenCareer =
      CAREER_PATHS.find((c) => c.id === interviewSession.careerPathId) ??
      resolveInterviewCareerPath({
        topCareerPath: mlResult?.recommendations[0]?.careerPath,
        faculty: form.faculty,
      });

    setInterviewSession((prev) => ({
      ...prev,
      evaluatingAnswer: true,
      error: null,
    }));

    try {
      const res = await fetch('/api/interview/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          careerPath: chosenCareer.title,
          sector: chosenCareer.sector,
          questionIndex: activeQuestion.index,
          competency: activeQuestion.competency,
          scenario: activeQuestion.scenario,
          question: activeQuestion.question,
          answer,
          faculty: form.faculty,
          programme: form.programme,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.feedback) {
        throw new Error(data.error || 'Could not evaluate mock interview answer.');
      }

      const nextExchanges = [
        ...interviewSession.exchanges,
        {
          question: activeQuestion,
          answer,
          feedback: data.feedback,
        },
      ];

      setInterviewSession((prev) => {
        const nextIndex = Math.min(prev.questions.length - 1, prev.currentIndex + 1);
        return {
          ...prev,
          exchanges: nextExchanges,
          currentIndex: nextIndex,
          evaluatingAnswer: false,
          error: null,
        };
      });

      if (nextExchanges.length >= 3) {
        const summary = summarizeMockInterview(nextExchanges);
        const historyEntry: MockInterviewHistoryItem = {
          id: `local-iv-${Date.now()}`,
          careerPathId: chosenCareer.id,
          careerPathTitle: chosenCareer.title,
          averageScore: summary.averageScore,
          readinessBand: summary.readinessBand,
          createdAt: new Date().toISOString(),
        };
        setPastInterviewSessions((prev) => [historyEntry, ...prev]);

        if (user) {
          const token = await getToken();
          if (token) {
            fetch('/api/interview/sessions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                careerPathId: chosenCareer.id,
                careerPathTitle: chosenCareer.title,
                questions: interviewSession.questions,
                exchanges: nextExchanges,
                averageScore: summary.averageScore,
                readinessBand: summary.readinessBand,
              }),
            })
              .then((r) => r.json())
              .then((saved) => {
                if (saved?.session?.id) {
                  setPastInterviewSessions((prev) =>
                    prev.map((item) => (item.id === historyEntry.id ? saved.session : item)),
                  );
                }
              })
              .catch((err) => console.error('Failed to persist mock interview session:', err));
          }
        }
      }
    } catch (err: any) {
      setInterviewSession((prev) => ({
        ...prev,
        evaluatingAnswer: false,
        error: err?.message || 'Unable to evaluate interview answer.',
      }));
    }
  };

  const handleResetMockInterview = () => {
    setInterviewSession((prev) => ({
      ...prev,
      questions: [],
      exchanges: [],
      currentIndex: 0,
      loadingQuestions: false,
      evaluatingAnswer: false,
      error: null,
    }));
  };

  const handleSubmitSurvey = async (survey: AppendixASurveyForm) => {
    if (!user) {
      const localRecord: SurveySubmissionRecord = {
        id: `local-${Date.now()}`,
        respondentRole: survey.respondentRole,
        faculty: survey.faculty,
        yearOfStudy: survey.yearOfStudy,
        cgpaBand: survey.cgpaBand,
        receivedGuidance: survey.receivedGuidance,
        satisfactionRating: survey.satisfactionRating,
        placementChallenge: survey.placementChallenge,
        desiredSupport: survey.desiredSupport,
        skillRatings: survey.skillRatings ?? {},
        createdAt: new Date().toISOString(),
      };
      setSurveyHistory((prev) => [...prev, localRecord]);
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/survey', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ survey }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to submit questionnaire.');
    }
    if (data.record) {
      setSurveyHistory((prev) => [...prev, data.record]);
    }
  };

  const handleSubmitMentorRequest = async ({
    mentor,
    goalNote,
    preferredFormat,
    scheduledSlot,
  }: {
    mentor: AlumniMentor;
    goalNote: string;
    preferredFormat: string;
    scheduledSlot?: string;
  }) => {
    if (!user) {
      const localReq: MentorRequestRecord = {
        id: `local-mentor-${Date.now()}`,
        mentorId: mentor.id,
        mentorName: mentor.name,
        careerPathId: mentor.careerPathId,
        cluster: mentor.cluster,
        goalNote,
        preferredFormat,
        scheduledSlot: scheduledSlot || '',
        status: 'Requested',
        createdAt: new Date().toISOString(),
      };
      setMentorRequests((prev) => [
        localReq,
        ...prev.filter((r) => r.mentorId !== mentor.id),
      ]);
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/mentors/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mentorId: mentor.id,
        goalNote,
        preferredFormat,
        scheduledSlot: scheduledSlot || '',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not submit mentorship request.');
    }
    if (data.record) {
      setMentorRequests((prev) => [
        data.record,
        ...prev.filter((r) => r.mentorId !== mentor.id),
      ]);
    }
  };

  const handleWithdrawMentorRequest = async (mentorId: string) => {
    if (!user) {
      setMentorRequests((prev) => prev.filter((r) => r.mentorId !== mentorId));
      return;
    }
    const token = await getToken();
    const res = await fetch(`/api/mentors/request/${encodeURIComponent(mentorId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Could not withdraw mentorship request.');
    }
    setMentorRequests((prev) => prev.filter((r) => r.mentorId !== mentorId));
  };

  const handleCompleteMentorSession = async (mentorId: string) => {
    if (!user) {
      const now = new Date().toISOString();
      setMentorRequests((prev) =>
        prev.map((r) =>
          r.mentorId === mentorId
            ? { ...r, status: 'Completed', completedAt: r.completedAt ?? now }
            : r,
        ),
      );
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/mentors/complete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mentorId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not mark mentorship session completed.');
    }
    if (data.record) {
      setMentorRequests((prev) =>
        prev.map((r) => (r.mentorId === mentorId ? data.record : r)),
      );
    }
  };

  const handleSubmitMentorFeedback = async ({
    mentorId,
    rating,
    testimonial,
  }: {
    mentorId: string;
    rating: number;
    testimonial: string;
  }) => {
    if (!user) {
      const now = new Date().toISOString();
      setMentorRequests((prev) =>
        prev.map((r) =>
          r.mentorId === mentorId
            ? { ...r, rating, testimonial, feedbackAt: now }
            : r,
        ),
      );
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/mentors/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mentorId, rating, testimonial }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not submit mentorship feedback.');
    }
    if (data.record) {
      setMentorRequests((prev) =>
        prev.map((r) => (r.mentorId === mentorId ? data.record : r)),
      );
    }
  };

  const persistProgress = useCallback(
    async (
      nextMilestones: Record<string, string[]>,
      nextCourses: Set<string>,
      nextEvidence: Record<string, EvidenceItem>,
    ) => {
      if (!user) return;
      try {
        const token = await getToken();
        if (!token) return;
        await fetch('/api/progress', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            completedMilestonesByCareer: nextMilestones,
            completedCourseIds: Array.from(nextCourses),
            evidenceById: nextEvidence,
          }),
        });
      } catch (err) {
        console.error('Failed to persist learning progress:', err);
      }
    },
    [user, getToken],
  );

  const handleMarkNotificationsRead = async (id?: number) => {
    setNotifications((prev) =>
      prev.map((n) => (id === undefined || n.id === id ? { ...n, isRead: true } : n)),
    );
    if (!user) return;
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch('/api/notifications/read', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(id !== undefined ? { notificationId: id } : {}),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
    } catch (err) {
      console.error('Failed to mark notifications read:', err);
    }
  };

  const handleTrackPlacement = async (
    placement: WorkPlacementOpportunity,
    stage: ApplicationStage = 'Saved',
  ) => {
    if (!user) {
      const existing = applications.find((a) => a.placementId === placement.id);
      if (existing) {
        setApplications((prev) =>
          prev.map((a) =>
            a.placementId === placement.id
              ? { ...a, stage, updatedAt: new Date().toISOString() }
              : a,
          ),
        );
        return;
      }
      const localApp: PlacementApplicationRecord = {
        id: `local-app-${placement.id}-${Date.now()}`,
        placementId: placement.id,
        title: placement.title,
        organization: placement.organization,
        location: placement.location,
        sector: placement.sector,
        stage,
        supervisorName: '',
        supervisorEmail: '',
        startDate: '',
        endDate: '',
        notes: '',
        supervisorToken: `local-tok-${placement.id}`,
        letterGeneratedAt: null,
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      setApplications((prev) => [localApp, ...prev]);
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/applications', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        application: {
          placementId: placement.id,
          title: placement.title,
          organization: placement.organization,
          location: placement.location,
          sector: placement.sector,
          stage,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not track application.');
    if (data.record) {
      setApplications((prev) => [
        data.record,
        ...prev.filter((a) => a.placementId !== placement.id),
      ]);
    }
  };

  const handleUpdateApplicationStage = async (
    placementId: string,
    stage: ApplicationStage,
  ) => {
    const existing = applications.find((a) => a.placementId === placementId);
    if (!existing) return;

    if (!user) {
      setApplications((prev) =>
        prev.map((a) =>
          a.placementId === placementId
            ? { ...a, stage, updatedAt: new Date().toISOString() }
            : a,
        ),
      );
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/applications', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        application: {
          placementId: existing.placementId,
          title: existing.title,
          organization: existing.organization,
          location: existing.location,
          sector: existing.sector,
          stage,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not update application stage.');
    if (data.record) {
      setApplications((prev) =>
        prev.map((a) => (a.placementId === placementId ? data.record : a)),
      );
    }
  };

  const handleDeleteApplication = async (applicationId: number | string) => {
    if (!user) {
      setApplications((prev) => prev.filter((a) => a.id !== applicationId));
      setLogbooks((prev) => prev.filter((l) => l.applicationId !== applicationId));
      setEvaluations((prev) => prev.filter((ev) => ev.applicationId !== applicationId));
      return;
    }

    const token = await getToken();
    const res = await fetch(`/api/applications/${encodeURIComponent(String(applicationId))}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Could not remove tracked application.');
    }
    setApplications((prev) => prev.filter((a) => a.id !== applicationId));
    setLogbooks((prev) => prev.filter((l) => l.applicationId !== applicationId));
    setEvaluations((prev) => prev.filter((ev) => ev.applicationId !== applicationId));
  };

  const handleRecordIntroLetter = async (
    placement: WorkPlacementOpportunity,
    meta: { startDate: string; endDate: string },
  ) => {
    if (!user) {
      const now = new Date().toISOString();
      const existing = applications.find((a) => a.placementId === placement.id);
      if (existing) {
        setApplications((prev) =>
          prev.map((a) =>
            a.placementId === placement.id
              ? {
                  ...a,
                  stage: a.stage === 'Saved' ? 'Introduction Letter Requested' : a.stage,
                  startDate: meta.startDate,
                  endDate: meta.endDate,
                  letterGeneratedAt: now,
                  updatedAt: now,
                }
              : a,
          ),
        );
      } else {
        setApplications((prev) => [
          {
            id: `local-app-${placement.id}-${Date.now()}`,
            placementId: placement.id,
            title: placement.title,
            organization: placement.organization,
            location: placement.location,
            sector: placement.sector,
            stage: 'Introduction Letter Requested',
            supervisorName: '',
            supervisorEmail: '',
            startDate: meta.startDate,
            endDate: meta.endDate,
            notes: '',
            supervisorToken: `local-tok-${placement.id}`,
            letterGeneratedAt: now,
            updatedAt: now,
            createdAt: now,
          },
          ...prev,
        ]);
      }
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/applications/intro-letter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        placementId: placement.id,
        title: placement.title,
        organization: placement.organization,
        location: placement.location,
        sector: placement.sector,
        startDate: meta.startDate,
        endDate: meta.endDate,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not record introduction letter.');
    if (data.record) {
      setApplications((prev) => [
        data.record,
        ...prev.filter((a) => a.placementId !== placement.id),
      ]);
    }
  };

  const handleAddLogbookEntry = async (input: {
    applicationId: number | string;
    weekNumber: number;
    tasksCompleted: string;
    skillsApplied: string;
    hoursLogged: number;
  }) => {
    if (!user) {
      const entry: InternshipLogbookEntry = {
        id: `local-log-${Date.now()}`,
        applicationId: input.applicationId,
        weekNumber: input.weekNumber,
        tasksCompleted: input.tasksCompleted,
        skillsApplied: input.skillsApplied,
        hoursLogged: input.hoursLogged,
        supervisorStatus: 'Pending',
        supervisorComment: '',
        reviewedAt: null,
        createdAt: new Date().toISOString(),
      };
      setLogbooks((prev) => [...prev, entry]);
      return;
    }

    const token = await getToken();
    const res = await fetch('/api/logbooks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not submit weekly logbook entry.');
    if (data.entry) {
      setLogbooks((prev) => [...prev, data.entry]);
    }
  };

  const handleLocalReviewLogbook = (
    entryId: number | string,
    status: LogbookSupervisorStatus,
    comment: string,
  ) => {
    const now = new Date().toISOString();
    setLogbooks((prev) =>
      prev.map((l) =>
        String(l.id) === String(entryId)
          ? { ...l, supervisorStatus: status, supervisorComment: comment, reviewedAt: now }
          : l,
      ),
    );
  };

  const handleLocalSubmitEvaluation = (evaluationRecord: EmployerEvaluationRecord) => {
    setEvaluations((prev) => [
      ...prev.filter((e) => String(e.applicationId) !== String(evaluationRecord.applicationId)),
      evaluationRecord,
    ]);
  };

  const supervisorPreviewApp = supervisorPreviewAppId
    ? applications.find((a) => String(a.id) === String(supervisorPreviewAppId)) ?? null
    : null;
  const useLiveSupervisorToken =
    supervisorUrlToken ||
    (user &&
    supervisorPreviewApp &&
    /^[a-f0-9]{16,64}$/i.test(supervisorPreviewApp.supervisorToken)
      ? supervisorPreviewApp.supervisorToken
      : null);

  const localSupervisorPreviewData =
    !supervisorUrlToken && supervisorPreviewApp && !useLiveSupervisorToken
      ? {
          application: {
            id: supervisorPreviewApp.id,
            title: supervisorPreviewApp.title,
            organization: supervisorPreviewApp.organization,
            location: supervisorPreviewApp.location,
            sector: supervisorPreviewApp.sector,
            stage: supervisorPreviewApp.stage,
            startDate: supervisorPreviewApp.startDate,
            endDate: supervisorPreviewApp.endDate,
            supervisorName: supervisorPreviewApp.supervisorName,
          },
          student: {
            displayName: user?.displayName || 'SLAU Student',
            studentNumber: form.studentNumber || 'SLAU Student ID Pending',
            faculty: form.faculty || 'Faculty of Science and Technology',
            programme: form.programme || 'BSc Information Technology',
            yearOfStudy: form.yearOfStudy || 3,
          },
          logbooks: logbooks.filter(
            (l) => String(l.applicationId) === String(supervisorPreviewApp.id),
          ),
          evaluation:
            evaluations.find(
              (ev) => String(ev.applicationId) === String(supervisorPreviewApp.id),
            ) ?? null,
        }
      : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8FAFC] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setSupervisorUrlToken(null);
          setSupervisorPreviewAppId(null);
          setActiveTab(tab);
        }}
        userEmail={user?.email ?? null}
        authLoading={authLoading}
        onSignIn={signInWithGoogle}
        onSignOut={signOut}
      />

      <OfflineIndicator />

      <main className="mx-auto w-full max-w-7xl px-3.5 py-6 sm:px-6 sm:py-8">
        {(authError || workspaceError) && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
          >
            <span>{authError || workspaceError}</span>
            {!authError && workspaceError && user && (
              <button
                type="button"
                onClick={loadAuthenticatedWorkspace}
                disabled={workspaceLoading}
                className="rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-medium text-red-900 hover:bg-red-100 disabled:opacity-60"
              >
                {workspaceLoading ? 'Retrying...' : 'Retry sync'}
              </button>
            )}
          </div>
        )}

        {(supervisorUrlToken || supervisorPreviewApp) ? (
          <SupervisorPortalView
            token={useLiveSupervisorToken}
            localPreviewData={localSupervisorPreviewData}
            onBackToStudent={() => {
              if (supervisorUrlToken && typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('supervisorToken');
                window.history.replaceState({}, '', url.toString());
              }
              setSupervisorUrlToken(null);
              setSupervisorPreviewAppId(null);
              if (user) {
                loadAuthenticatedWorkspace();
              }
              fetch('/api/ml/evaluation')
                .then((r) => r.json())
                .then((d) => {
                  if (d?.accuracies) setEvaluation(d);
                })
                .catch(() => {});
            }}
            onLocalReviewLogbook={handleLocalReviewLogbook}
            onLocalSubmitEvaluation={handleLocalSubmitEvaluation}
          />
        ) : (
          <>
            {activeTab === 'assessment' && (
              <AssessmentView
                form={form}
                onChangeForm={setForm}
                mlResult={mlResult}
                onRunAnalysis={handleRunAnalysis}
                analyzing={analyzing}
                analysisError={analysisError}
                livePlacements={livePlacements}
                savedPlacementIds={savedPlacementIds}
                onToggleSavePlacement={handleToggleSavePlacement}
                isAuthenticated={Boolean(user)}
                studentName={user?.displayName || ''}
                userEmail={user?.email ?? null}
                onSignIn={signInWithGoogle}
                onEraseData={handleEraseData}
                erasing={erasing}
                saveStatusMessage={saveStatusMessage}
                onOpenMentors={() => setActiveTab('mentors')}
                onOpenEvaluation={() => setActiveTab('evaluation')}
                surveyHistory={surveyHistory}
                selectedCareerId={selectedCareerId}
                onSelectCareerId={setSelectedCareerId}
                completedMilestonesByCareer={completedMilestonesByCareer}
                onToggleMilestone={(careerId, skillId) => {
                  const existing = new Set(completedMilestonesByCareer[careerId] ?? []);
                  if (existing.has(skillId)) existing.delete(skillId);
                  else existing.add(skillId);
                  const nextMap = {
                    ...completedMilestonesByCareer,
                    [careerId]: Array.from(existing),
                  };
                  setCompletedMilestonesByCareer(nextMap);
                  persistProgress(nextMap, completedCourseIds, evidenceById);
                }}
                completedCourseIds={completedCourseIds}
                onToggleCourseComplete={(courseId) => {
                  const nextCourses = new Set(completedCourseIds);
                  if (nextCourses.has(courseId)) nextCourses.delete(courseId);
                  else nextCourses.add(courseId);
                  setCompletedCourseIds(nextCourses);
                  persistProgress(completedMilestonesByCareer, nextCourses, evidenceById);
                }}
                evidenceById={evidenceById}
                onSaveEvidence={(targetId, item) => {
                  const nextEvidence = { ...evidenceById };
                  if (item) nextEvidence[targetId] = item;
                  else delete nextEvidence[targetId];
                  setEvidenceById(nextEvidence);
                  persistProgress(completedMilestonesByCareer, completedCourseIds, nextEvidence);
                }}
              />
            )}

            {activeTab === 'placements' && (
              <PlacementsView
                placements={livePlacements}
                savedPlacementIds={savedPlacementIds}
                onToggleSavePlacement={handleToggleSavePlacement}
                studentCgpa={form.cgpa}
                profile={form}
                recommendations={mlResult?.recommendations ?? []}
                evidenceById={evidenceById}
                studentName={user?.displayName || ''}
                userEmail={user?.email ?? null}
                careerAspirations={form.aspirations}
                alertsEnabled={alertsEnabled}
                alertEmail={alertEmail}
                alertSaving={alertSaving}
                alertStatusMessage={alertStatusMessage}
                alertError={alertError}
                onToggleAlerts={handleToggleAlerts}
                notifications={notifications}
                onMarkNotificationsRead={handleMarkNotificationsRead}
                applications={applications}
                logbooks={logbooks}
                evaluations={evaluations}
                academicAssessments={academicAssessments}
                onTrackPlacement={handleTrackPlacement}
                onUpdateApplicationStage={handleUpdateApplicationStage}
                onDeleteApplication={handleDeleteApplication}
                onRecordIntroLetter={handleRecordIntroLetter}
                onAddLogbookEntry={handleAddLogbookEntry}
                onOpenSupervisorPortal={(app) => setSupervisorPreviewAppId(app.id)}
                onSignIn={signInWithGoogle}
              />
            )}

            {activeTab === 'mentors' && (
              <MentorsView
                mentors={mentors}
                primaryKnnCluster={mlResult?.primaryKnnCluster ?? null}
                topCareerPathId={mlResult?.recommendations[0]?.careerPathId ?? null}
                topCareerPathTitle={mlResult?.recommendations[0]?.careerPath ?? null}
                mentorRequests={mentorRequests}
                onSubmitMentorRequest={handleSubmitMentorRequest}
                onWithdrawMentorRequest={handleWithdrawMentorRequest}
                onCompleteMentorSession={handleCompleteMentorSession}
                onSubmitMentorFeedback={handleSubmitMentorFeedback}
                onGoToAssessment={() => setActiveTab('assessment')}
                isAuthenticated={Boolean(user)}
                onSignIn={signInWithGoogle}
                getToken={getToken}
                onRefreshMentors={setMentors}
                studentName={user?.displayName || ''}
              />
            )}

            {activeTab === 'chat' && (
              <CareerChatView
                messages={chatMessages}
                onSendMessage={handleSendChat}
                sending={chatSending}
                error={chatError}
                profileSummary={{
                  faculty: form.faculty,
                  programme: form.programme,
                  cgpa: form.cgpa,
                  topCareerPath: mlResult?.recommendations[0]?.careerPath,
                }}
                interviewSession={interviewSession}
                pastInterviewSessions={pastInterviewSessions}
                onSelectInterviewCareer={handleSelectInterviewCareer}
                onStartMockInterview={handleStartMockInterview}
                onSubmitInterviewAnswer={handleSubmitInterviewAnswer}
                onResetMockInterview={handleResetMockInterview}
              />
            )}

            {activeTab === 'evaluation' && (
              <EvaluationView
                evaluation={evaluation}
                isAuthenticated={Boolean(user)}
                onSignIn={signInWithGoogle}
                onSubmitSurvey={handleSubmitSurvey}
                surveyHistory={surveyHistory}
                currentSkills={form.skills}
                studentNumber={form.studentNumber}
              />
            )}

            {activeTab === 'directorate' && (
              <DirectorateView
                isAuthenticated={Boolean(user)}
                userRole={userRole}
                onRoleUpdated={setUserRole}
                onSignIn={signInWithGoogle}
                getToken={getToken}
                onPlacementsUpdated={(nextPlacements) => setLivePlacements(nextPlacements)}
                defaultDisplayName={user?.displayName || ''}
              />
            )}
          </>
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            St. Lawrence University, Kampala, Uganda · AI-Based Career Guidance System (Jan–Apr 2026)
          </span>
          <span>Compliant with Uganda Data Protection and Privacy Act (2019)</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CareerGuidanceWorkspace />
    </AuthProvider>
  );
}
