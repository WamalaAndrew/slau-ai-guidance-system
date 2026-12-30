import { spawn } from 'child_process';
import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type { NextFunction, Response } from 'express';
import {
  appendChatMessages,
  createPlacementNotificationsForUser,
  deleteMentorRequest,
  deletePlacementApplication,
  deleteStudentProfileData,
  getApplicationBySupervisorToken,
  getDirectorateCohortOverview,
  getLiveEmployabilityStats,
  getLiveMlTracerOutcomes,
  getMentorInboxRequests,
  getPlacementAlertByUserId,
  getRecentEmailDispatchLogs,
  getStudentProfileByUserId,
  getStudentProgress,
  getSubscribedPlacementAlerts,
  getUserChatMessages,
  getUserEmailDispatchLogs,
  getUserEvaluations,
  getUserLogbooks,
  getUserMentorRequests,
  getUserMockInterviewSessions,
  getUserNotifications,
  getUserPlacementApplications,
  getUserRecommendations,
  getUserSavedPlacements,
  getUserSurveyResponses,
  insertLogbookEntry,
  insertMockInterviewSession,
  insertSurveyResponse,
  insertWorkPlacement,
  listAcademicSupervisionRecords,
  listLiveMentorProfiles,
  listWorkPlacements,
  loadUserWorkspace,
  markIntroLetterGenerated,
  markMentorSessionCompleted,
  markNotificationRead,
  recordEmailDispatchLog,
  replaceCareerRecommendations,
  respondToMentorRequest,
  reviewLogbookBySupervisorToken,
  submitMentorSessionFeedback,
  toggleSavedPlacement,
  toggleWorkPlacementActive,
  updateWorkPlacementApproval,
  upsertAcademicAssessment,
  upsertEmployerEvaluationByToken,
  upsertMentorProfile,
  upsertMentorRequest,
  upsertPlacementAlert,
  upsertPlacementApplication,
  upsertStudentProfile,
  upsertStudentProgress,
} from './src/db/queries.ts';
import {
  claimCounsellorRole,
  countCounsellors,
  deleteRoleInvitation,
  getOrCreateUser,
  type InstitutionalRole,
  listRoleInvitations,
  updateUserPrivacyConsent,
  upsertRoleInvitation,
} from './src/db/users.ts';
import {
  askCareerGuidanceNlp,
  evaluateMockInterviewAnswer,
  extractTranscriptProfile,
  generateMockInterviewQuestions,
  generateTailoredCvAndCoverLetter,
} from './src/lib/gemini.ts';
import { sendTransactionalEmail } from './src/lib/mailer.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';
import { CAREER_PATHS, SLAU_FACULTIES, WORK_PLACEMENTS, type WorkPlacementOpportunity } from './src/data/ugandaCareerDataset.ts';
import { validateAcademicAssessmentInput } from './src/utils/academicGrading.ts';
import { isValidAlertEmail, matchPlacementsToAspirations } from './src/utils/alerts.ts';
import {
  isValidApplicationStage,
  validateEmployerEvaluation,
  validateLogbookEntry,
} from './src/utils/applications.ts';
import {
  slugifyPlacementTitle,
  summarizeFacultyReadiness,
  validateNewPlacementInput,
} from './src/utils/directorate.ts';
import { type EvidenceItem, validateEvidenceItem } from './src/utils/evidence.ts';
import {
  ALUMNI_MENTORS,
  type AlumniMentor,
  validateMentorFeedbackInput,
  validateMentorProfileInput,
  validateMentorRequestInput,
  validateMentorResponseInput,
} from './src/utils/mentors.ts';
import { validateInterviewAnswer } from './src/utils/mockInterview.ts';
import { validatePartnerSubmissionInput } from './src/utils/placementsMeta.ts';
import { validateTranscriptFilePayload } from './src/utils/transcriptParser.ts';
import { validateAppendixASurvey, validateStudentAssessment } from './src/utils/validation.ts';
import { withTransientDbRetry } from './src/utils/dbRetry.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PYTHON_ENGINE_PATH = path.resolve(__dirname, 'ai_engine/ml_engine.py');

function runPythonMlEngine(payload: Record<string, unknown>): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [PYTHON_ENGINE_PATH], {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      reject(new Error(`Python ML engine failed to start: ${err.message}`));
    });

    proc.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Python ML engine exited with code ${code}: ${stderr}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (parseError) {
        reject(new Error(`Invalid JSON from Python ML engine: ${String(parseError)}`));
      }
    });

    proc.stdin.write(JSON.stringify(payload));
    proc.stdin.end();
  });
}

async function getMergedActivePlacements(): Promise<
  Array<WorkPlacementOpportunity & { dbId?: number; isLiveDb?: boolean }>
> {
  const dbRows = await listWorkPlacements(false);
  const mappedDb: Array<WorkPlacementOpportunity & { dbId?: number; isLiveDb?: boolean }> =
    dbRows.map((r) => ({
      id: r.slug,
      dbId: r.id,
      isLiveDb: true,
      title: r.title,
      organization: r.organization,
      location: r.location,
      sector: r.sector,
      type: r.type as WorkPlacementOpportunity['type'],
      careerPathIds: r.careerPathIds,
      duration: r.duration,
      stipendUgx: r.stipendUgx,
      minCgpa: r.minCgpa,
      requiredSkills: r.requiredSkills,
      applicationWindow: r.applicationWindow,
      applicationDeadline: r.applicationDeadline || undefined,
      approvalStatus: (r.approvalStatus as WorkPlacementOpportunity['approvalStatus']) || 'approved',
      employerContactEmail: r.employerContactEmail || undefined,
      source: (r.source as WorkPlacementOpportunity['source']) || 'directorate',
      portalUrl: r.portalUrl,
      summary: r.summary,
    }));

  const seen = new Set(mappedDb.map((p) => p.id));
  const combined: Array<WorkPlacementOpportunity & { dbId?: number; isLiveDb?: boolean }> = [
    ...mappedDb,
  ];
  for (const seed of WORK_PLACEMENTS) {
    if (!seen.has(seed.id)) {
      combined.push(seed);
    }
  }
  return combined;
}

async function getMergedMentors(): Promise<AlumniMentor[]> {
  const dbMentors = await listLiveMentorProfiles();
  const mapped: AlumniMentor[] = dbMentors.map((m) => ({
    id: m.mentorSlug,
    name: m.name,
    email: m.email || undefined,
    graduationYear: m.graduationYear,
    programme: m.programme,
    currentRole: m.currentRole,
    organization: m.organization,
    location: m.location,
    cluster: m.cluster,
    careerPathId: m.careerPathId,
    careerPathTitle: m.careerPathTitle,
    availability: m.availability as AlumniMentor['availability'],
    officeHoursSlots: Array.isArray(m.officeHoursSlots) ? m.officeHoursSlots : [],
    focusAreas: Array.isArray(m.focusAreas) ? m.focusAreas : [],
    bio: m.bio,
    isLiveDb: true,
  }));
  const seen = new Set(mapped.map((m) => m.id));
  return [...mapped, ...ALUMNI_MENTORS.filter((seed) => !seen.has(seed.id))];
}

const requireCounsellor = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const email = req.user!.email || 'staff@slau.ac.ug';
    const user = await getOrCreateUser(
      req.user!.uid,
      email,
      typeof req.user!.name === 'string' ? req.user!.name : null,
    );
    if (user.role !== 'counsellor') {
      return res.status(403).json({
        error: 'Directorate access requires Career Counsellor privileges.',
      });
    }
    next();
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Authorization check failed.' });
  }
};

const requireAcademicStaff = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const email = req.user!.email || 'staff@slau.ac.ug';
    const user = await getOrCreateUser(
      req.user!.uid,
      email,
      typeof req.user!.name === 'string' ? req.user!.name : null,
    );
    if (user.role !== 'counsellor' && user.role !== 'academic_supervisor') {
      return res.status(403).json({
        error: 'Industrial training grading requires Academic Supervisor or Career Counsellor privileges.',
      });
    }
    next();
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Authorization check failed.' });
  }
};

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Multimodal transcript extraction allows larger base64 image/PDF payloads cleanly scoped to this route
  app.post('/api/transcript/extract', express.json({ limit: '8mb' }), async (req, res) => {
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

    const check = validateTranscriptFilePayload({ mimeType, dataBase64 });
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    try {
      const extracted = await extractTranscriptProfile({ mimeType, dataBase64 });
      res.json({ extracted });
    } catch (error: any) {
      console.error('Transcript extraction error:', error);
      res.status(502).json({
        error:
          error.message ||
          'Transcript extraction service is currently unavailable. Check GEMINI_API_KEY in Settings > Secrets.',
      });
    }
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'slau-career-guidance' });
  });

  // Public merged placements feed (DB live listings + UBOS/MoES catalog)
  app.get('/api/placements', async (_req, res) => {
    try {
      const placements = await getMergedActivePlacements();
      res.json({ placements });
    } catch (error: any) {
      console.error('Failed to list merged placements:', error);
      res.json({ placements: WORK_PLACEMENTS });
    }
  });

  // Public-safe Directorate baseline readiness (no student PII)
  app.get('/api/directorate/summary', async (_req, res) => {
    try {
      const { counsellorCount, dbPlacements } = await withTransientDbRetry(async () => {
        const count = await countCounsellors();
        const placements = await listWorkPlacements(false);
        return { counsellorCount: count, dbPlacements: placements };
      });
      const baselineSummaries = summarizeFacultyReadiness([], SLAU_FACULTIES);
      res.json({
        baselineSummaries,
        canClaimInitialAccess: counsellorCount === 0,
        liveDbPlacementsCount: dbPlacements.length,
      });
    } catch (error: any) {
      console.error('Failed to load Directorate summary:', error);
      res.status(500).json({ error: 'Failed to load Directorate summary.' });
    }
  });

  // Public Employer Partner Submission Portal (Queued for Directorate Review)
  app.post('/api/placements/partner-submit', async (req, res) => {
    const raw = req.body?.submission ?? req.body;
    if (!raw || typeof raw !== 'object') {
      return res.status(400).json({ error: 'Employer placement submission payload is required.' });
    }
    const input = {
      title: String(raw.title || '').trim().slice(0, 180),
      organization: String(raw.organization || '').trim().slice(0, 180),
      location: String(raw.location || '').trim().slice(0, 140),
      sector: String(raw.sector || '').trim().slice(0, 120),
      type: (['Internship', 'Graduate Trainee', 'Industrial Training', 'Entry-Level Role'].includes(
        String(raw.type || ''),
      )
        ? String(raw.type)
        : 'Internship') as WorkPlacementOpportunity['type'],
      careerPathIds:
        Array.isArray(raw.careerPathIds) && raw.careerPathIds.length > 0
          ? raw.careerPathIds.map((c: unknown) => String(c).trim()).filter(Boolean)
          : ['software-data-eng'],
      duration: String(raw.duration || '3 Months').trim().slice(0, 80),
      stipendUgx: String(raw.stipendUgx || 'Stipend / Allowance Discussed').trim().slice(0, 80),
      minCgpa: Number.isFinite(Number(raw.minCgpa)) ? Number(raw.minCgpa) : 2.8,
      requiredSkills:
        Array.isArray(raw.requiredSkills) && raw.requiredSkills.length > 0
          ? raw.requiredSkills.map((s: unknown) => String(s).trim()).filter(Boolean)
          : ['Communication', 'Teamwork'],
      applicationWindow: String(raw.applicationWindow || 'Next SLAU Intake').trim().slice(0, 120),
      applicationDeadline: String(raw.applicationDeadline || '').trim().slice(0, 20),
      employerContactEmail: String(raw.employerContactEmail || '').trim().slice(0, 180),
      portalUrl: String(raw.portalUrl || '').trim().slice(0, 300),
      summary: String(raw.summary || '').trim().slice(0, 800),
    };

    const validation = validatePartnerSubmissionInput(input);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed.', fields: validation.errors });
    }

    try {
      const slug = slugifyPlacementTitle(input.title, input.organization);
      const created = await insertWorkPlacement({
        slug,
        title: input.title,
        organization: input.organization,
        location: input.location,
        sector: input.sector,
        type: input.type,
        careerPathIds: input.careerPathIds,
        duration: input.duration,
        stipendUgx: input.stipendUgx,
        minCgpa: input.minCgpa,
        requiredSkills: input.requiredSkills,
        applicationWindow: input.applicationWindow,
        applicationDeadline: input.applicationDeadline,
        approvalStatus: 'pending',
        employerContactEmail: input.employerContactEmail,
        source: 'employer_partner',
        portalUrl: input.portalUrl,
        summary: input.summary,
        isActive: false,
        createdByUserId: null,
      });

      const emailRes = await sendTransactionalEmail({
        to: input.employerContactEmail,
        subject: `SLAU Career Directorate: Placement Submission Received (${input.title})`,
        text: `Thank you for submitting "${input.title}" at ${input.organization} to St. Lawrence University. Our Career Directorate will review and publish this role to matched SLAU candidates.`,
      });
      await recordEmailDispatchLog({
        userId: null,
        recipientEmail: input.employerContactEmail,
        category: 'partner_submission_receipt',
        subject: `Placement Submission Received (${input.title})`,
        deliveryStatus: emailRes.deliveryStatus,
        provider: emailRes.provider,
      });

      res.json({ submission: created, emailDelivery: emailRes });
    } catch (error: any) {
      console.error('Partner placement submission error:', error);
      res.status(500).json({ error: error.message || 'Failed to record employer placement submission.' });
    }
  });

  // Public merged alumni mentors directory (DB live mentors + baseline Ugandan mentors)
  app.get('/api/mentors', async (_req, res) => {
    try {
      const mentors = await getMergedMentors();
      res.json({ mentors });
    } catch (error: any) {
      console.error('Failed to load mentors directory:', error);
      res.json({ mentors: ALUMNI_MENTORS });
    }
  });

  // Public stateless Python ML evaluation & confusion matrix metrics (enriched with live tracer outcomes)
  app.get('/api/ml/evaluation', async (_req, res) => {
    try {
      const tracerOutcomes = await getLiveMlTracerOutcomes().catch(() => []);
      const employabilityStats = await getLiveEmployabilityStats().catch(() => null);
      const result = await runPythonMlEngine({ action: 'evaluate', tracerOutcomes });
      res.json({ ...result, employabilityStats });
    } catch (error: any) {
      console.error('ML evaluation error:', error);
      res.status(500).json({ error: error.message || 'Failed to compute ML evaluation metrics.' });
    }
  });

  // Public stateless Python ML recommendation inference (outcome-calibrated)
  app.post('/api/ml/analyze', async (req, res) => {
    const profile = req.body?.profile;
    if (!profile || typeof profile !== 'object') {
      return res.status(400).json({ error: 'Student profile payload is required.' });
    }

    const validation = validateStudentAssessment(profile);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed.', fields: validation.errors });
    }

    try {
      const tracerOutcomes = await getLiveMlTracerOutcomes().catch(() => []);
      const result = await runPythonMlEngine({ action: 'recommend', profile, tracerOutcomes });
      res.json(result);
    } catch (error: any) {
      console.error('ML inference error:', error);
      res.status(500).json({ error: error.message || 'Failed to run ML recommendation engine.' });
    }
  });

  // NLP Career Guidance Chatbot Q&A (Server-side Gemini API)
  app.post('/api/chat', async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const profileContext =
      req.body?.profileContext && typeof req.body.profileContext === 'object'
        ? req.body.profileContext
        : undefined;

    if (!message || message.length > 1500) {
      return res.status(400).json({ error: 'Please enter a career question between 1 and 1500 characters.' });
    }

    try {
      const reply = await askCareerGuidanceNlp(message, profileContext);
      res.json({ reply });
    } catch (error: any) {
      console.error('NLP chat error:', error);
      res.status(502).json({
        error: error.message || 'Career Q&A service is currently unavailable. Check GEMINI_API_KEY in Settings > Secrets.',
      });
    }
  });

  // Mock Interview Question Generator (3 situational questions for matched career path)
  app.post('/api/interview/start', async (req, res) => {
    const careerPath =
      typeof req.body?.careerPath === 'string' ? req.body.careerPath.trim().slice(0, 140) : '';
    const sector =
      typeof req.body?.sector === 'string'
        ? req.body.sector.trim().slice(0, 140)
        : 'Uganda Graduate Placement';
    const cluster =
      typeof req.body?.cluster === 'string' ? req.body.cluster.trim().slice(0, 120) : undefined;
    const faculty =
      typeof req.body?.faculty === 'string' ? req.body.faculty.trim().slice(0, 160) : undefined;
    const programme =
      typeof req.body?.programme === 'string' ? req.body.programme.trim().slice(0, 160) : undefined;
    const cgpa = typeof req.body?.cgpa === 'number' ? req.body.cgpa : undefined;
    const skillGaps = Array.isArray(req.body?.skillGaps) ? req.body.skillGaps.slice(0, 5) : undefined;

    if (!careerPath) {
      return res.status(400).json({ error: 'Target career path is required to start mock interview.' });
    }

    try {
      const questions = await generateMockInterviewQuestions({
        careerPath,
        sector,
        cluster,
        faculty,
        programme,
        cgpa,
        skillGaps,
      });
      res.json({ questions });
    } catch (error: any) {
      console.error('Mock interview start error:', error);
      res.status(502).json({
        error: error.message || 'Mock interview service is currently unavailable. Check GEMINI_API_KEY in Settings > Secrets.',
      });
    }
  });

  // Mock Interview Real-Time Response Feedback
  app.post('/api/interview/feedback', async (req, res) => {
    const careerPath =
      typeof req.body?.careerPath === 'string' ? req.body.careerPath.trim().slice(0, 140) : '';
    const sector =
      typeof req.body?.sector === 'string'
        ? req.body.sector.trim().slice(0, 140)
        : 'Uganda Graduate Placement';
    const questionIndex = Number(req.body?.questionIndex);
    const competency =
      typeof req.body?.competency === 'string' ? req.body.competency.trim().slice(0, 140) : 'Situational Judgment';
    const scenario =
      typeof req.body?.scenario === 'string' ? req.body.scenario.trim().slice(0, 800) : '';
    const question =
      typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 800) : '';
    const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
    const faculty =
      typeof req.body?.faculty === 'string' ? req.body.faculty.trim().slice(0, 160) : undefined;
    const programme =
      typeof req.body?.programme === 'string' ? req.body.programme.trim().slice(0, 160) : undefined;

    if (!careerPath || !question || ![1, 2, 3].includes(questionIndex)) {
      return res.status(400).json({ error: 'Valid career path, question index (1-3), and question text are required.' });
    }

    const answerValidation = validateInterviewAnswer(answer);
    if (!answerValidation.valid) {
      return res.status(400).json({ error: answerValidation.error });
    }

    try {
      const feedback = await evaluateMockInterviewAnswer({
        careerPath,
        sector,
        questionIndex,
        competency,
        scenario,
        question,
        answer,
        faculty,
        programme,
      });
      res.json({ feedback });
    } catch (error: any) {
      console.error('Mock interview feedback error:', error);
      res.status(502).json({
        error: error.message || 'Could not evaluate mock interview response. Check GEMINI_API_KEY in Settings > Secrets.',
      });
    }
  });

  // AI-Tailored ATS CV & Cover Letter Builder (Server-side Gemini API)
  app.post('/api/documents/cv-cover-letter', async (req, res) => {
    const profile = req.body?.profile;
    const careerPath =
      typeof req.body?.careerPath === 'string' ? req.body.careerPath.trim().slice(0, 160) : '';
    const sector =
      typeof req.body?.sector === 'string'
        ? req.body.sector.trim().slice(0, 160)
        : 'Uganda Graduate Placement';
    const studentName =
      typeof req.body?.studentName === 'string' ? req.body.studentName.trim().slice(0, 120) : '';
    const skillGaps = Array.isArray(req.body?.skillGaps) ? req.body.skillGaps.slice(0, 6) : [];
    const targetPlacementId =
      typeof req.body?.targetPlacementId === 'string' ? req.body.targetPlacementId.trim() : '';

    if (!profile || typeof profile !== 'object' || !careerPath) {
      return res.status(400).json({
        error: 'Completed student profile and target career path are required.',
      });
    }

    const validation = validateStudentAssessment(profile);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Complete all required assessment inputs before generating CV & Cover Letter.',
      });
    }

    const rawEvidenceList = Array.isArray(req.body?.verifiedEvidence)
      ? req.body.verifiedEvidence.slice(0, 12)
      : [];
    const verifiedEvidence = rawEvidenceList
      .filter((item: any) => item && typeof item.label === 'string' && typeof item.url === 'string')
      .map((item: any) => ({
        label: String(item.label).trim().slice(0, 80),
        kind: String(item.kind || 'project').trim().slice(0, 30),
        url: String(item.url).trim().slice(0, 300),
      }))
      .filter((item: { label: string; url: string }) => /^https?:\/\//i.test(item.url) && item.label);

    try {
      const mergedPlacements = await getMergedActivePlacements();
      const targetPlacement = targetPlacementId
        ? mergedPlacements.find((p) => p.id === targetPlacementId)
        : undefined;

      const generated = await generateTailoredCvAndCoverLetter({
        studentName,
        profile,
        careerPath,
        sector,
        skillGaps,
        targetPlacement: targetPlacement
          ? {
              title: targetPlacement.title,
              organization: targetPlacement.organization,
              location: targetPlacement.location,
              requiredSkills: targetPlacement.requiredSkills,
              summary: targetPlacement.summary,
            }
          : undefined,
        verifiedEvidence,
      });

      res.json({ generated });
    } catch (error: any) {
      console.error('CV & cover letter generation error:', error);
      res.status(502).json({
        error:
          error.message ||
          'Could not generate CV & cover letter. Check GEMINI_API_KEY in Settings > Secrets.',
      });
    }
  });

  // Authenticated PostgreSQL-backed routes
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'student@slau.ac.ug';
      const displayName = typeof req.user!.name === 'string' ? req.user!.name : null;

      const payload = await withTransientDbRetry(
        async () => {
          const user = await getOrCreateUser(uid, email, displayName);
          const workspace = await loadUserWorkspace(user.id);
          return { user, ...workspace };
        },
        { maxAttempts: 2, baseDelayMs: 650 },
      );

      res.json(payload);
    } catch (error: any) {
      console.error('Failed to load user workspace:', error);
      res.status(500).json({ error: error.message || 'Failed to load user workspace.' });
    }
  });

  app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    const profileInput = req.body?.profile;
    if (!profileInput || typeof profileInput !== 'object') {
      return res.status(400).json({ error: 'Profile payload is required.' });
    }

    const validation = validateStudentAssessment(profileInput);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed.', fields: validation.errors });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
        typeof req.user!.name === 'string' ? req.user!.name : null,
      );
      await updateUserPrivacyConsent(req.user!.uid, Boolean(profileInput.privacyConsentAccepted));
      const savedProfile = await upsertStudentProfile(user.id, profileInput);
      const tracerOutcomes = await getLiveMlTracerOutcomes().catch(() => []);
      const mlOutput = await runPythonMlEngine({
        action: 'recommend',
        profile: profileInput,
        tracerOutcomes,
      });
      const savedRecommendations = await replaceCareerRecommendations(
        user.id,
        savedProfile.id,
        mlOutput.recommendations.map((rec: any) => ({
          careerPath: rec.careerPath,
          sector: rec.sector,
          hybridScore: rec.hybridScore,
          contentScore: rec.contentScore,
          collaborativeScore: rec.collaborativeScore,
          knnCluster: rec.knnCluster,
          svmClass: rec.svmClass,
          annConfidence: rec.annConfidence,
          skillGaps: rec.skillGaps,
          matchedPlacements: rec.matchedPlacements,
        })),
      );

      res.json({
        profile: savedProfile,
        mlOutput,
        savedRecommendations,
      });
    } catch (error: any) {
      console.error('Failed to persist profile and recommendations:', error);
      res.status(500).json({ error: error.message || 'Failed to save student profile.' });
    }
  });

  app.delete('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      await updateUserPrivacyConsent(req.user!.uid, false);
      const result = await deleteStudentProfileData(user.id);
      res.json(result);
    } catch (error: any) {
      console.error('Failed to erase student data:', error);
      res.status(500).json({ error: error.message || 'Failed to erase personal data.' });
    }
  });

  app.post('/api/placements/toggle', requireAuth, async (req: AuthRequest, res) => {
    const placement = req.body?.placement;
    if (
      !placement ||
      typeof placement.placementId !== 'string' ||
      typeof placement.title !== 'string' ||
      typeof placement.organization !== 'string'
    ) {
      return res.status(400).json({ error: 'Valid placement object is required.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const result = await toggleSavedPlacement(user.id, {
        placementId: placement.placementId,
        title: placement.title,
        organization: placement.organization,
        location: String(placement.location || 'Kampala, Uganda'),
        sector: String(placement.sector || 'General'),
      });
      res.json(result);
    } catch (error: any) {
      console.error('Failed to toggle saved placement:', error);
      res.status(500).json({ error: error.message || 'Failed to update saved placement.' });
    }
  });

  app.post('/api/alerts/toggle', requireAuth, async (req: AuthRequest, res) => {
    const enabled = req.body?.enabled;
    const rawEmail =
      typeof req.user?.email === 'string' && req.user.email.trim()
        ? req.user.email.trim()
        : typeof req.body?.email === 'string'
          ? req.body.email.trim()
          : '';
    const aspirations =
      typeof req.body?.aspirations === 'string'
        ? req.body.aspirations.trim().slice(0, 1000)
        : '';
    const faculty =
      typeof req.body?.faculty === 'string' ? req.body.faculty.trim().slice(0, 200) : '';

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'Alert enabled boolean flag is required.' });
    }
    if (!isValidAlertEmail(rawEmail)) {
      return res.status(400).json({ error: 'A valid user email address is required for job alerts.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        rawEmail,
        typeof req.user!.name === 'string' ? req.user!.name : null,
      );
      const alert = await upsertPlacementAlert(user.id, {
        email: rawEmail,
        aspirations,
        faculty,
        enabled,
      });

      let notifications = await getUserNotifications(user.id);
      if (enabled) {
        const merged = await getMergedActivePlacements();
        const matches = matchPlacementsToAspirations(aspirations, merged);
        if (matches.length > 0) {
          await createPlacementNotificationsForUser(
            user.id,
            matches.slice(0, 4).map((m) => ({
              placementId: m.id,
              title: m.title,
              organization: m.organization,
              matchReason: aspirations
                ? `Matches saved career aspirations (${m.sector})`
                : `Recommended ${m.type} opening`,
            })),
          );
          notifications = await getUserNotifications(user.id);

          const emailRes = await sendTransactionalEmail({
            to: rawEmail,
            subject: `SLAU Career Alerts Active: ${matches.length} Matched Placement(s)`,
            text: `Your SLAU Career Guidance placement alerts are active.\n\nTop matches:\n${matches
              .slice(0, 4)
              .map((m) => `- ${m.title} at ${m.organization} (${m.location})`)
              .join('\n')}`,
          });
          await recordEmailDispatchLog({
            userId: user.id,
            recipientEmail: rawEmail,
            category: 'job_alert_digest',
            subject: `SLAU Career Alerts Active: ${matches.length} Matched Placement(s)`,
            deliveryStatus: emailRes.deliveryStatus,
            provider: emailRes.provider,
          });
        }
      }

      const emailDispatchLogs = await getUserEmailDispatchLogs(user.id).catch(() => []);
      res.json({ alert, notifications, emailDispatchLogs });
    } catch (error: any) {
      console.error('Failed to update placement alert subscription:', error);
      res.status(500).json({ error: error.message || 'Failed to update job alerts.' });
    }
  });

  app.post('/api/survey', requireAuth, async (req: AuthRequest, res) => {
    const survey = req.body?.survey;
    if (!survey || typeof survey !== 'object') {
      return res.status(400).json({ error: 'Survey payload is required.' });
    }

    const validation = validateAppendixASurvey(survey);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed.', fields: validation.errors });
    }

    const sanitizedSkillRatings: Record<string, number> = {};
    if (survey.skillRatings && typeof survey.skillRatings === 'object' && !Array.isArray(survey.skillRatings)) {
      for (const [key, rawVal] of Object.entries(survey.skillRatings)) {
        const cleanKey = String(key).trim().slice(0, 80);
        const numVal = Number(rawVal);
        if (cleanKey && Number.isFinite(numVal) && numVal >= 1 && numVal <= 5) {
          sanitizedSkillRatings[cleanKey] = Math.round(numVal * 10) / 10;
        }
      }
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const record = await insertSurveyResponse(user.id, {
        respondentRole: String(survey.respondentRole || 'Student'),
        faculty: String(survey.faculty),
        yearOfStudy: Number(survey.yearOfStudy || 1),
        cgpaBand: String(survey.cgpaBand || '3.0 - 3.9'),
        receivedGuidance: String(survey.receivedGuidance),
        satisfactionRating: Number(survey.satisfactionRating),
        placementChallenge: String(survey.placementChallenge),
        desiredSupport: String(survey.desiredSupport),
        skillRatings: sanitizedSkillRatings,
        privacyConsent: Boolean(survey.privacyConsent),
      });
      res.json({ record });
    } catch (error: any) {
      console.error('Failed to record survey response:', error);
      res.status(500).json({ error: error.message || 'Failed to save questionnaire response.' });
    }
  });

  app.post('/api/chat/persist', requireAuth, async (req: AuthRequest, res) => {
    const entries = req.body?.entries;
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'Chat entries array is required.' });
    }
    const sanitized = entries
      .filter(
        (e: any) =>
          (e?.role === 'user' || e?.role === 'assistant') && typeof e?.content === 'string',
      )
      .slice(0, 4)
      .map((e: any) => ({ role: e.role as 'user' | 'assistant', content: e.content.slice(0, 4000) }));

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const saved = await appendChatMessages(user.id, sanitized);
      res.json({ saved });
    } catch (error: any) {
      console.error('Failed to persist chat messages:', error);
      res.status(500).json({ error: error.message || 'Failed to persist chat history.' });
    }
  });

  app.put('/api/mentors/profile', requireAuth, async (req: AuthRequest, res) => {
    const raw = req.body?.profile ?? req.body;
    if (!raw || typeof raw !== 'object') {
      return res.status(400).json({ error: 'Alumni mentor profile payload is required.' });
    }
    const input = {
      name: String(raw.name || '').trim().slice(0, 120),
      graduationYear: Number(raw.graduationYear),
      programme: String(raw.programme || '').trim().slice(0, 140),
      currentRole: String(raw.currentRole || '').trim().slice(0, 140),
      organization: String(raw.organization || '').trim().slice(0, 140),
      location: String(raw.location || 'Kampala, Uganda').trim().slice(0, 120),
      careerPathId: String(raw.careerPathId || '').trim(),
      availability: String(raw.availability || 'Bi-weekly Virtual').trim(),
      officeHoursSlots: Array.isArray(raw.officeHoursSlots)
        ? raw.officeHoursSlots.map((s: unknown) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 6)
        : [],
      focusAreas: Array.isArray(raw.focusAreas)
        ? raw.focusAreas.map((s: unknown) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 6)
        : [],
      bio: String(raw.bio || '').trim().slice(0, 600),
    };

    const check = validateMentorProfileInput(input);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }
    const matchedCareer = CAREER_PATHS.find((c) => c.id === input.careerPathId)!;

    try {
      const email = req.user!.email || 'alumni@slau.ac.ug';
      const user = await getOrCreateUser(
        req.user!.uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : input.name,
      );
      const mentorSlug = `mentor-live-${user.id}-${input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24)}`;

      const mentorProfile = await upsertMentorProfile(user.id, email, {
        mentorSlug,
        name: input.name,
        graduationYear: input.graduationYear,
        programme: input.programme,
        currentRole: input.currentRole,
        organization: input.organization,
        location: input.location,
        cluster: matchedCareer.cluster,
        careerPathId: matchedCareer.id,
        careerPathTitle: matchedCareer.title,
        availability: input.availability,
        officeHoursSlots: input.officeHoursSlots,
        focusAreas: input.focusAreas,
        bio: input.bio,
      });

      const mentors = await getMergedMentors();
      res.json({ mentorProfile, mentors });
    } catch (error: any) {
      console.error('Failed to save mentor profile:', error);
      res.status(500).json({ error: error.message || 'Failed to publish alumni mentor profile.' });
    }
  });

  app.get('/api/mentors/inbox', requireAuth, async (req: AuthRequest, res) => {
    try {
      const email = req.user!.email || 'alumni@slau.ac.ug';
      const user = await getOrCreateUser(
        req.user!.uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
      );
      const inbox = await getMentorInboxRequests(user.id, email, user.role === 'counsellor');
      res.json(inbox);
    } catch (error: any) {
      console.error('Failed to load mentor inbox:', error);
      res.status(500).json({ error: error.message || 'Failed to load mentorship inbox.' });
    }
  });

  app.post('/api/mentors/respond', requireAuth, async (req: AuthRequest, res) => {
    const requestId = Number(req.body?.requestId);
    const status = String(req.body?.status || '').trim();
    const scheduledSlot = String(req.body?.scheduledSlot || '').trim().slice(0, 120);
    const mentorReplyNote = String(req.body?.mentorReplyNote || '').trim().slice(0, 600);
    const meetingLink = String(req.body?.meetingLink || '').trim().slice(0, 300);

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ error: 'Valid mentorship request ID is required.' });
    }
    const validation = validateMentorResponseInput({
      status,
      scheduledSlot,
      mentorReplyNote,
      meetingLink,
    });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const email = req.user!.email || 'alumni@slau.ac.ug';
      const user = await getOrCreateUser(
        req.user!.uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
      );
      const result = await respondToMentorRequest(requestId, user.id, user.role === 'counsellor', {
        status: status as 'Accepted' | 'Rescheduled' | 'Declined',
        scheduledSlot,
        mentorReplyNote,
        meetingLink,
      });

      if ('error' in result) {
        return res
          .status(result.error === 'NOT_FOUND' ? 404 : 403)
          .json({
            error:
              result.error === 'NOT_FOUND'
                ? 'Mentorship request not found.'
                : 'You can only respond to requests addressed to your mentor profile.',
          });
      }

      if (result.student?.id) {
        await createPlacementNotificationsForUser(result.student.id, [
          {
            placementId: `mentor-reply-${result.record.id}-${Date.now()}`,
            title: `Mentorship ${result.record.status}: ${result.record.mentorName}`,
            organization: scheduledSlot || 'Alumni Office Hours',
            matchReason: mentorReplyNote,
          },
        ]);
        if (result.student.email) {
          const mailRes = await sendTransactionalEmail({
            to: result.student.email,
            subject: `SLAU Mentorship Update (${result.record.status}): ${result.record.mentorName}`,
            text: `Hello ${result.student.displayName || 'SLAU Student'},\n\n${result.record.mentorName} has marked your mentorship request as "${result.record.status}".\nScheduled Slot: ${scheduledSlot || 'See note'}\n${meetingLink ? `Meeting Link: ${meetingLink}\n` : ''}Note: ${mentorReplyNote}`,
          });
          await recordEmailDispatchLog({
            userId: result.student.id,
            recipientEmail: result.student.email,
            category: 'mentorship_schedule_reply',
            subject: `SLAU Mentorship Update (${result.record.status}): ${result.record.mentorName}`,
            deliveryStatus: mailRes.deliveryStatus,
            provider: mailRes.provider,
          });
        }
      }

      res.json({ record: result.record });
    } catch (error: any) {
      console.error('Failed to record mentor response:', error);
      res.status(500).json({ error: error.message || 'Failed to update mentorship schedule.' });
    }
  });

  app.post('/api/mentors/request', requireAuth, async (req: AuthRequest, res) => {
    const mentorId = typeof req.body?.mentorId === 'string' ? req.body.mentorId.trim() : '';
    const goalNote = typeof req.body?.goalNote === 'string' ? req.body.goalNote.trim() : '';
    const preferredFormat =
      typeof req.body?.preferredFormat === 'string'
        ? req.body.preferredFormat.trim().slice(0, 80)
        : '';
    const scheduledSlot =
      typeof req.body?.scheduledSlot === 'string'
        ? req.body.scheduledSlot.trim().slice(0, 120)
        : '';

    const mergedMentors = await getMergedMentors();
    const check = validateMentorRequestInput(
      { mentorId, goalNote, preferredFormat },
      mergedMentors.map((m) => m.id),
    );
    if (!check.valid) {
      return res.status(400).json({ error: check.error || 'Invalid mentorship request.' });
    }

    const mentor = mergedMentors.find((m) => m.id === mentorId);
    if (!mentor) {
      return res.status(404).json({ error: 'Alumni mentor not found.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
        typeof req.user!.name === 'string' ? req.user!.name : null,
      );
      const record = await upsertMentorRequest(user.id, {
        mentorId: mentor.id,
        mentorName: mentor.name,
        careerPathId: mentor.careerPathId,
        cluster: mentor.cluster,
        goalNote,
        preferredFormat,
        scheduledSlot,
      });

      if (mentor.email) {
        const mailRes = await sendTransactionalEmail({
          to: mentor.email,
          subject: `New SLAU Mentorship Request from ${user.displayName || user.email}`,
          text: `Student: ${user.displayName || user.email}\nFormat: ${preferredFormat}\nRequested Slot: ${scheduledSlot || 'Flexible'}\nGoal Note: ${goalNote}`,
        });
        await recordEmailDispatchLog({
          userId: user.id,
          recipientEmail: mentor.email,
          category: 'mentorship_request',
          subject: `New SLAU Mentorship Request for ${mentor.name}`,
          deliveryStatus: mailRes.deliveryStatus,
          provider: mailRes.provider,
        });
      }

      res.json({ record });
    } catch (error: any) {
      console.error('Failed to persist mentorship request:', error);
      res.status(500).json({ error: error.message || 'Failed to submit mentorship request.' });
    }
  });

  app.delete('/api/mentors/request/:mentorId', requireAuth, async (req: AuthRequest, res) => {
    const mentorId = typeof req.params?.mentorId === 'string' ? req.params.mentorId.trim() : '';
    if (!mentorId) {
      return res.status(400).json({ error: 'Mentor ID is required.' });
    }
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const result = await deleteMentorRequest(user.id, mentorId);
      res.json(result);
    } catch (error: any) {
      console.error('Failed to withdraw mentorship request:', error);
      res.status(500).json({ error: error.message || 'Failed to withdraw mentorship request.' });
    }
  });

  app.post('/api/mentors/complete', requireAuth, async (req: AuthRequest, res) => {
    const mentorId = typeof req.body?.mentorId === 'string' ? req.body.mentorId.trim() : '';
    const mergedMentors = await getMergedMentors();
    if (!mentorId || !mergedMentors.some((m) => m.id === mentorId)) {
      return res.status(400).json({ error: 'Valid alumni mentor ID is required.' });
    }
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const record = await markMentorSessionCompleted(user.id, mentorId);
      if (!record) {
        return res.status(404).json({ error: 'No active mentorship request found for this mentor.' });
      }
      res.json({ record });
    } catch (error: any) {
      console.error('Failed to mark mentorship session completed:', error);
      res.status(500).json({ error: error.message || 'Failed to update mentorship session.' });
    }
  });

  app.post('/api/mentors/feedback', requireAuth, async (req: AuthRequest, res) => {
    const mentorId = typeof req.body?.mentorId === 'string' ? req.body.mentorId.trim() : '';
    const rating = Number(req.body?.rating);
    const testimonial =
      typeof req.body?.testimonial === 'string' ? req.body.testimonial.trim() : '';

    const mergedMentors = await getMergedMentors();
    const check = validateMentorFeedbackInput(
      { mentorId, rating, testimonial },
      mergedMentors.map((m) => m.id),
    );
    if (!check.valid) {
      return res.status(400).json({ error: check.error || 'Invalid mentorship feedback.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const record = await submitMentorSessionFeedback(user.id, {
        mentorId,
        rating,
        testimonial,
      });
      if (!record) {
        return res.status(400).json({
          error: 'Mark the mentorship session as completed before submitting feedback.',
        });
      }
      res.json({ record });
    } catch (error: any) {
      console.error('Failed to save mentorship feedback:', error);
      res.status(500).json({ error: error.message || 'Failed to submit mentorship feedback.' });
    }
  });

  // Student Progress Persistence (Milestones, Learning Path Courses & Verified Proof Evidence)
  app.put('/api/progress', requireAuth, async (req: AuthRequest, res) => {
    const rawMilestones = req.body?.completedMilestonesByCareer;
    const rawCourses = req.body?.completedCourseIds;
    const rawEvidence = req.body?.evidenceById;
    if (
      !rawMilestones ||
      typeof rawMilestones !== 'object' ||
      Array.isArray(rawMilestones) ||
      !Array.isArray(rawCourses)
    ) {
      return res.status(400).json({ error: 'Valid milestones and course completion state required.' });
    }

    const sanitizedMilestones: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rawMilestones)) {
      if (Array.isArray(v)) {
        sanitizedMilestones[String(k).slice(0, 80)] = v
          .slice(0, 20)
          .map((item) => String(item).slice(0, 80));
      }
    }
    const sanitizedCourses = rawCourses.slice(0, 80).map((c: unknown) => String(c).slice(0, 80));

    const sanitizedEvidence: Record<string, EvidenceItem> = {};
    if (rawEvidence && typeof rawEvidence === 'object' && !Array.isArray(rawEvidence)) {
      for (const [targetId, item] of Object.entries(rawEvidence)) {
        if (!item || typeof item !== 'object') continue;
        const candidate = item as Record<string, unknown>;
        const check = validateEvidenceItem({
          url: String(candidate.url || ''),
          label: String(candidate.label || ''),
          kind: (candidate.kind as EvidenceItem['kind']) || 'certificate',
        });
        if (check.valid && check.normalized) {
          sanitizedEvidence[String(targetId).slice(0, 100)] = check.normalized;
        }
      }
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const progress = await upsertStudentProgress(
        user.id,
        sanitizedMilestones,
        sanitizedCourses,
        sanitizedEvidence,
      );
      res.json({ progress });
    } catch (error: any) {
      console.error('Failed to save student progress:', error);
      res.status(500).json({ error: error.message || 'Failed to persist learning progress.' });
    }
  });

  // Persist Completed 3-Question Mock Interview Sessions
  app.post('/api/interview/sessions', requireAuth, async (req: AuthRequest, res) => {
    const careerPathId =
      typeof req.body?.careerPathId === 'string' ? req.body.careerPathId.trim().slice(0, 80) : '';
    const careerPathTitle =
      typeof req.body?.careerPathTitle === 'string'
        ? req.body.careerPathTitle.trim().slice(0, 140)
        : '';
    const questions = Array.isArray(req.body?.questions) ? req.body.questions.slice(0, 3) : [];
    const exchanges = Array.isArray(req.body?.exchanges) ? req.body.exchanges.slice(0, 3) : [];
    const averageScore = Number(req.body?.averageScore);
    const readinessBand =
      typeof req.body?.readinessBand === 'string'
        ? req.body.readinessBand.trim().slice(0, 80)
        : 'Interview Ready';

    if (!careerPathId || !careerPathTitle || exchanges.length < 3 || !Number.isFinite(averageScore)) {
      return res.status(400).json({ error: 'Complete 3-question mock interview data is required.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const session = await insertMockInterviewSession(user.id, {
        careerPathId,
        careerPathTitle,
        questions,
        exchanges,
        averageScore,
        readinessBand,
      });
      res.json({ session });
    } catch (error: any) {
      console.error('Failed to save mock interview session:', error);
      res.status(500).json({ error: error.message || 'Failed to save mock interview session.' });
    }
  });

  // Placement Notifications Inbox Read State
  app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
    const rawId = req.body?.notificationId;
    const notificationId =
      typeof rawId === 'number' && Number.isInteger(rawId) ? rawId : undefined;
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const notifications = await markNotificationRead(user.id, notificationId);
      res.json({ notifications });
    } catch (error: any) {
      console.error('Failed to mark notifications read:', error);
      res.status(500).json({ error: error.message || 'Failed to update alert inbox.' });
    }
  });

  // Application Pipeline & Industrial Training Tracker
  app.put('/api/applications', requireAuth, async (req: AuthRequest, res) => {
    const appPayload = req.body?.application;
    if (
      !appPayload ||
      typeof appPayload.placementId !== 'string' ||
      typeof appPayload.title !== 'string' ||
      typeof appPayload.organization !== 'string' ||
      typeof appPayload.stage !== 'string' ||
      !isValidApplicationStage(appPayload.stage)
    ) {
      return res.status(400).json({ error: 'Valid application record and pipeline stage are required.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const record = await upsertPlacementApplication(user.id, {
        placementId: appPayload.placementId.trim().slice(0, 120),
        title: appPayload.title.trim().slice(0, 200),
        organization: appPayload.organization.trim().slice(0, 200),
        location: String(appPayload.location || 'Kampala, Uganda').slice(0, 160),
        sector: String(appPayload.sector || 'General').slice(0, 160),
        stage: appPayload.stage,
        supervisorName:
          typeof appPayload.supervisorName === 'string'
            ? appPayload.supervisorName.trim().slice(0, 120)
            : undefined,
        supervisorEmail:
          typeof appPayload.supervisorEmail === 'string'
            ? appPayload.supervisorEmail.trim().slice(0, 160)
            : undefined,
        startDate:
          typeof appPayload.startDate === 'string' ? appPayload.startDate.trim().slice(0, 40) : undefined,
        endDate:
          typeof appPayload.endDate === 'string' ? appPayload.endDate.trim().slice(0, 40) : undefined,
        notes:
          typeof appPayload.notes === 'string' ? appPayload.notes.trim().slice(0, 1000) : undefined,
      });
      res.json({ record });
    } catch (error: any) {
      console.error('Failed to save placement application:', error);
      res.status(500).json({ error: error.message || 'Failed to save tracked application.' });
    }
  });

  app.post('/api/applications/intro-letter', requireAuth, async (req: AuthRequest, res) => {
    const placementId =
      typeof req.body?.placementId === 'string' ? req.body.placementId.trim().slice(0, 120) : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : '';
    const organization =
      typeof req.body?.organization === 'string' ? req.body.organization.trim().slice(0, 200) : '';
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 160) : 'Kampala';
    const sector =
      typeof req.body?.sector === 'string' ? req.body.sector.trim().slice(0, 160) : 'General';
    const startDate =
      typeof req.body?.startDate === 'string' ? req.body.startDate.trim().slice(0, 40) : '';
    const endDate =
      typeof req.body?.endDate === 'string' ? req.body.endDate.trim().slice(0, 40) : '';

    if (!placementId || !title || !organization || !startDate || !endDate) {
      return res.status(400).json({ error: 'Placement metadata and training dates are required.' });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const record = await markIntroLetterGenerated(user.id, placementId, {
        title,
        organization,
        location,
        sector,
        startDate,
        endDate,
      });
      res.json({ record });
    } catch (error: any) {
      console.error('Failed to record introduction letter:', error);
      res.status(500).json({ error: error.message || 'Failed to record introduction letter.' });
    }
  });

  app.delete('/api/applications/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Valid application ID is required.' });
    }
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const result = await deletePlacementApplication(user.id, id);
      res.json(result);
    } catch (error: any) {
      console.error('Failed to remove tracked application:', error);
      res.status(500).json({ error: error.message || 'Failed to remove tracked application.' });
    }
  });

  // Weekly Industrial Training Logbooks (Student Submission)
  app.post('/api/logbooks', requireAuth, async (req: AuthRequest, res) => {
    const applicationId = Number(req.body?.applicationId);
    const weekNumber = Number(req.body?.weekNumber);
    const tasksCompleted =
      typeof req.body?.tasksCompleted === 'string' ? req.body.tasksCompleted.trim() : '';
    const skillsApplied =
      typeof req.body?.skillsApplied === 'string' ? req.body.skillsApplied.trim() : '';
    const hoursLogged = Number(req.body?.hoursLogged);

    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({ error: 'Valid tracked placement ID is required.' });
    }

    const validation = validateLogbookEntry({
      weekNumber,
      tasksCompleted,
      skillsApplied,
      hoursLogged,
    });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'student@slau.ac.ug',
      );
      const entry = await insertLogbookEntry(user.id, {
        applicationId,
        weekNumber,
        tasksCompleted: tasksCompleted.slice(0, 1200),
        skillsApplied: skillsApplied.slice(0, 300),
        hoursLogged,
      });
      if (!entry) {
        return res.status(404).json({ error: 'Tracked placement application not found.' });
      }
      res.json({ entry });
    } catch (error: any) {
      console.error('Failed to save logbook entry:', error);
      res.status(500).json({ error: error.message || 'Failed to save weekly logbook entry.' });
    }
  });

  // External Workplace Supervisor Verification Portal (Token-Scoped, Zero Private PII)
  app.get('/api/supervisor/:token', async (req, res) => {
    const token = typeof req.params?.token === 'string' ? req.params.token.trim() : '';
    if (!token || !/^[a-f0-9]{16,64}$/i.test(token)) {
      return res.status(400).json({ error: 'Invalid supervisor verification token.' });
    }
    try {
      const data = await getApplicationBySupervisorToken(token);
      if (!data) {
        return res.status(404).json({ error: 'No active industrial placement matches this token.' });
      }
      res.json(data);
    } catch (error: any) {
      console.error('Supervisor portal lookup failed:', error);
      res.status(500).json({ error: error.message || 'Failed to load supervisor verification view.' });
    }
  });

  app.post('/api/supervisor/:token/logbooks/:entryId/review', async (req, res) => {
    const token = typeof req.params?.token === 'string' ? req.params.token.trim() : '';
    const entryId = Number(req.params?.entryId);
    const status = req.body?.status;
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';

    if (
      !/^[a-f0-9]{16,64}$/i.test(token) ||
      !Number.isInteger(entryId) ||
      entryId <= 0 ||
      !['Approved', 'Needs Revision'].includes(status)
    ) {
      return res.status(400).json({ error: 'Valid verification token, logbook ID, and status required.' });
    }

    try {
      const updated = await reviewLogbookBySupervisorToken(token, entryId, status, comment);
      if (!updated) {
        return res.status(404).json({ error: 'Logbook entry not found for this verification token.' });
      }
      res.json({ entry: updated });
    } catch (error: any) {
      console.error('Supervisor logbook review error:', error);
      res.status(500).json({ error: error.message || 'Failed to submit supervisor review.' });
    }
  });

  app.post('/api/supervisor/:token/evaluation', async (req, res) => {
    const token = typeof req.params?.token === 'string' ? req.params.token.trim() : '';
    if (!/^[a-f0-9]{16,64}$/i.test(token)) {
      return res.status(400).json({ error: 'Invalid supervisor verification token.' });
    }

    const payload = {
      supervisorName:
        typeof req.body?.supervisorName === 'string' ? req.body.supervisorName.trim().slice(0, 120) : '',
      supervisorRole:
        typeof req.body?.supervisorRole === 'string' ? req.body.supervisorRole.trim().slice(0, 120) : '',
      organization:
        typeof req.body?.organization === 'string' ? req.body.organization.trim().slice(0, 160) : '',
      attendanceRating: Number(req.body?.attendanceRating),
      technicalRating: Number(req.body?.technicalRating),
      teamworkRating: Number(req.body?.teamworkRating),
      feedbackSummary:
        typeof req.body?.feedbackSummary === 'string' ? req.body.feedbackSummary.trim().slice(0, 1500) : '',
      recommendForHire: Boolean(req.body?.recommendForHire),
    };

    const validation = validateEmployerEvaluation(payload);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const evaluation = await upsertEmployerEvaluationByToken(token, payload);
      if (!evaluation) {
        return res.status(404).json({ error: 'Placement application not found for this token.' });
      }
      res.json({ evaluation });
    } catch (error: any) {
      console.error('Supervisor final evaluation error:', error);
      res.status(500).json({ error: error.message || 'Failed to save employer evaluation.' });
    }
  });

  // Directorate / Career Counsellor Portal (Role-Gated RBAC + Initial Bootstrap Claim)
  app.post('/api/directorate/claim', requireAuth, async (req: AuthRequest, res) => {
    try {
      const email = req.user!.email || 'staff@slau.ac.ug';
      await getOrCreateUser(
        req.user!.uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
      );
      const claimResult = await claimCounsellorRole(req.user!.uid, email);
      if (!claimResult.granted || !claimResult.user) {
        return res.status(403).json({
          error:
            'A Career Directorate administrator is already registered. Ask an administrator to include your email in DIRECTORATE_ADMIN_EMAILS.',
        });
      }
      res.json({ user: claimResult.user });
    } catch (error: any) {
      console.error('Directorate role claim error:', error);
      res.status(500).json({ error: error.message || 'Could not claim Directorate role.' });
    }
  });

  app.get('/api/directorate/overview', requireAuth, requireCounsellor, async (_req, res) => {
    try {
      const { cohort, dbPlacements, employabilityStats, recentEmailLogs, roleInvitations } =
        await withTransientDbRetry(async () => {
          const overview = await getDirectorateCohortOverview();
          const placements = await listWorkPlacements(true);
          const stats = await getLiveEmployabilityStats();
          const emails = await getRecentEmailDispatchLogs();
          const roles = await listRoleInvitations();
          return {
            cohort: overview,
            dbPlacements: placements,
            employabilityStats: stats,
            recentEmailLogs: emails,
            roleInvitations: roles,
          };
        });
      const facultySummaries = summarizeFacultyReadiness(cohort, SLAU_FACULTIES);
      res.json({
        cohort,
        facultySummaries,
        dbPlacements,
        employabilityStats,
        recentEmailLogs,
        roleInvitations,
        careerPaths: CAREER_PATHS.map((c) => ({ id: c.id, title: c.title })),
      });
    } catch (error: any) {
      console.error('Directorate overview error:', error);
      res.status(500).json({ error: error.message || 'Failed to load Directorate cohort overview.' });
    }
  });

  // Faculty Academic Supervisor & Registrar Industrial Training Grading
  app.get('/api/academic/supervision', requireAuth, requireAcademicStaff, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'staff@slau.ac.ug',
      );
      const faculty =
        typeof req.query?.faculty === 'string' ? req.query.faculty.trim() : undefined;
      const records = await withTransientDbRetry(() => listAcademicSupervisionRecords(faculty));
      res.json({ records, staffRole: user.role });
    } catch (error: any) {
      console.error('Academic supervision fetch error:', error);
      res.status(500).json({ error: error.message || 'Failed to load industrial training records.' });
    }
  });

  app.put('/api/academic/assessments', requireAuth, requireAcademicStaff, async (req: AuthRequest, res) => {
    const raw = req.body?.assessment ?? req.body;
    if (!raw || typeof raw !== 'object') {
      return res.status(400).json({ error: 'Academic assessment payload is required.' });
    }
    const input = {
      applicationId: Number(raw.applicationId),
      supervisorName: String(raw.supervisorName || '').trim().slice(0, 120),
      faculty: String(raw.faculty || '').trim().slice(0, 160),
      logbookScore: Number(raw.logbookScore),
      workplaceEvalScore: Number(raw.workplaceEvalScore),
      oralDefenseScore: Number(raw.oralDefenseScore),
      academicRemarks: String(raw.academicRemarks || '').trim().slice(0, 1000),
      approvedForRegistrar: Boolean(raw.approvedForRegistrar),
    };

    const validation = validateAcademicAssessmentInput(input);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'staff@slau.ac.ug',
      );
      const assessment = await upsertAcademicAssessment({
        applicationId: input.applicationId,
        supervisorUserId: user.id,
        supervisorName: input.supervisorName,
        faculty: input.faculty,
        logbookScore: input.logbookScore,
        workplaceEvalScore: input.workplaceEvalScore,
        oralDefenseScore: input.oralDefenseScore,
        academicRemarks: input.academicRemarks,
        approvedForRegistrar: input.approvedForRegistrar,
      });
      res.json({ assessment });
    } catch (error: any) {
      console.error('Academic assessment save error:', error);
      res.status(500).json({ error: error.message || 'Failed to record industrial training grade.' });
    }
  });

  // Directorate Institutional Role Governance (Invite / Revoke Counsellors, Academic Supervisors, Mentors)
  app.get('/api/directorate/roles', requireAuth, requireCounsellor, async (_req, res) => {
    try {
      const invitations = await listRoleInvitations();
      res.json({ invitations });
    } catch (error: any) {
      console.error('Role invitations read error:', error);
      res.status(500).json({ error: error.message || 'Failed to load staff role assignments.' });
    }
  });

  app.post('/api/directorate/roles', requireAuth, requireCounsellor, async (req: AuthRequest, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const role = String(req.body?.role || '').trim() as InstitutionalRole;
    const faculty = typeof req.body?.faculty === 'string' ? req.body.faculty.trim().slice(0, 160) : '';

    if (!isValidAlertEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid institutional email address.' });
    }
    if (!['student', 'counsellor', 'academic_supervisor', 'mentor'].includes(role)) {
      return res.status(400).json({
        error: 'Role must be student, counsellor, academic_supervisor, or mentor.',
      });
    }

    try {
      const actor = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'staff@slau.ac.ug',
      );
      const invitation = await upsertRoleInvitation({
        email,
        role,
        faculty,
        invitedByUserId: actor.id,
      });

      const emailRes = await sendTransactionalEmail({
        to: email,
        subject: `SLAU Career Portal Role Assigned: ${role.replace('_', ' ').toUpperCase()}`,
        text: `You have been assigned the "${role}" role in the St. Lawrence University AI Career Guidance & Placement System.${faculty ? ` Faculty scope: ${faculty}.` : ''} Sign in with ${email} to access your workspace.`,
      });
      await recordEmailDispatchLog({
        userId: actor.id,
        recipientEmail: email,
        category: 'role_invitation',
        subject: `SLAU Role Assigned: ${role}`,
        deliveryStatus: emailRes.deliveryStatus,
        provider: emailRes.provider,
      });

      const invitations = await listRoleInvitations();
      res.json({ invitation, invitations, emailDelivery: emailRes });
    } catch (error: any) {
      console.error('Role assignment save error:', error);
      res.status(500).json({ error: error.message || 'Failed to save staff role assignment.' });
    }
  });

  app.delete('/api/directorate/roles/:id', requireAuth, requireCounsellor, async (req: AuthRequest, res) => {
    const id = Number(req.params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Valid role invitation ID is required.' });
    }
    try {
      const invitationsBefore = await listRoleInvitations();
      const target = invitationsBefore.find((i) => i.id === id);
      if (target && req.user?.email && target.email.toLowerCase() === req.user.email.toLowerCase()) {
        return res.status(400).json({ error: 'You cannot revoke your own active administrator assignment.' });
      }
      await deleteRoleInvitation(id);
      const invitations = await listRoleInvitations();
      res.json({ invitations });
    } catch (error: any) {
      console.error('Role assignment delete error:', error);
      res.status(500).json({ error: error.message || 'Failed to revoke role assignment.' });
    }
  });

  app.post('/api/directorate/placements', requireAuth, requireCounsellor, async (req: AuthRequest, res) => {
    const raw = req.body?.placement;
    if (!raw || typeof raw !== 'object') {
      return res.status(400).json({ error: 'Placement payload is required.' });
    }

    const input = {
      title: String(raw.title || '').trim().slice(0, 180),
      organization: String(raw.organization || '').trim().slice(0, 180),
      location: String(raw.location || '').trim().slice(0, 140),
      sector: String(raw.sector || '').trim().slice(0, 120),
      type: String(raw.type || 'Internship') as WorkPlacementOpportunity['type'],
      careerPathIds: Array.isArray(raw.careerPathIds)
        ? raw.careerPathIds.map((c: unknown) => String(c).trim()).filter(Boolean)
        : [],
      duration: String(raw.duration || '').trim().slice(0, 80),
      stipendUgx: String(raw.stipendUgx || '').trim().slice(0, 80),
      minCgpa: Number(raw.minCgpa),
      requiredSkills: Array.isArray(raw.requiredSkills)
        ? raw.requiredSkills.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      applicationWindow: String(raw.applicationWindow || '').trim().slice(0, 120),
      applicationDeadline: String(raw.applicationDeadline || '').trim().slice(0, 20),
      portalUrl: String(raw.portalUrl || '').trim().slice(0, 300),
      summary: String(raw.summary || '').trim().slice(0, 600),
    };

    const validation = validateNewPlacementInput(input);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed.', fields: validation.errors });
    }

    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email || 'staff@slau.ac.ug',
      );
      const slug = slugifyPlacementTitle(input.title, input.organization);
      const created = await insertWorkPlacement({
        slug,
        ...input,
        approvalStatus: 'approved',
        source: 'directorate',
        createdByUserId: user.id,
      });

      const subscribers = await getSubscribedPlacementAlerts();
      const createdOpp: WorkPlacementOpportunity = {
        id: created.slug,
        title: created.title,
        organization: created.organization,
        location: created.location,
        sector: created.sector,
        type: created.type as WorkPlacementOpportunity['type'],
        careerPathIds: created.careerPathIds,
        duration: created.duration,
        stipendUgx: created.stipendUgx,
        minCgpa: created.minCgpa,
        requiredSkills: created.requiredSkills,
        applicationWindow: created.applicationWindow,
        applicationDeadline: created.applicationDeadline || undefined,
        portalUrl: created.portalUrl,
        summary: created.summary,
      };
      let dispatchedAlerts = 0;
      for (const sub of subscribers) {
        const matched = matchPlacementsToAspirations(sub.aspirations, [createdOpp]);
        if (matched.length > 0) {
          await createPlacementNotificationsForUser(sub.userId, [
            {
              placementId: created.slug,
              title: created.title,
              organization: created.organization,
              matchReason: `Newly published by SLAU Directorate (${created.sector})`,
            },
          ]);
          const emailRes = await sendTransactionalEmail({
            to: sub.email,
            subject: `New Matched SLAU Placement: ${created.title} at ${created.organization}`,
            text: `A new placement matching your SLAU career aspirations was published:\n\nRole: ${created.title}\nOrganization: ${created.organization}\nLocation: ${created.location}\nDeadline: ${created.applicationDeadline || created.applicationWindow}\nPortal: ${created.portalUrl}`,
          });
          await recordEmailDispatchLog({
            userId: sub.userId,
            recipientEmail: sub.email,
            category: 'new_placement_match',
            subject: `New Matched SLAU Placement: ${created.title}`,
            deliveryStatus: emailRes.deliveryStatus,
            provider: emailRes.provider,
          });
          dispatchedAlerts += 1;
        }
      }

      const placements = await getMergedActivePlacements();
      res.json({ created, placements, dispatchedAlerts });
    } catch (error: any) {
      console.error('Directorate placement publish error:', error);
      res.status(500).json({ error: error.message || 'Failed to publish placement.' });
    }
  });

  app.patch('/api/directorate/placements/:id/approval', requireAuth, requireCounsellor, async (req, res) => {
    const id = Number(req.params?.id);
    const approvalStatus = String(req.body?.approvalStatus || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !['approved', 'archived', 'pending'].includes(approvalStatus)) {
      return res.status(400).json({ error: 'Valid placement ID and approvalStatus required.' });
    }
    try {
      const updated = await updateWorkPlacementApproval(
        id,
        approvalStatus as 'approved' | 'archived' | 'pending',
      );
      if (!updated) {
        return res.status(404).json({ error: 'Placement listing not found.' });
      }

      let dispatchedAlerts = 0;
      if (approvalStatus === 'approved') {
        const subscribers = await getSubscribedPlacementAlerts();
        const opp: WorkPlacementOpportunity = {
          id: updated.slug,
          title: updated.title,
          organization: updated.organization,
          location: updated.location,
          sector: updated.sector,
          type: updated.type as WorkPlacementOpportunity['type'],
          careerPathIds: updated.careerPathIds,
          duration: updated.duration,
          stipendUgx: updated.stipendUgx,
          minCgpa: updated.minCgpa,
          requiredSkills: updated.requiredSkills,
          applicationWindow: updated.applicationWindow,
          applicationDeadline: updated.applicationDeadline || undefined,
          portalUrl: updated.portalUrl,
          summary: updated.summary,
        };
        for (const sub of subscribers) {
          const matched = matchPlacementsToAspirations(sub.aspirations, [opp]);
          if (matched.length > 0) {
            await createPlacementNotificationsForUser(sub.userId, [
              {
                placementId: updated.slug,
                title: updated.title,
                organization: updated.organization,
                matchReason: `Employer partner role approved by SLAU Directorate`,
              },
            ]);
            const emailRes = await sendTransactionalEmail({
              to: sub.email,
              subject: `Approved Partner Placement: ${updated.title} at ${updated.organization}`,
              text: `An employer partner placement matching your SLAU aspirations is now open:\n\nRole: ${updated.title}\nOrganization: ${updated.organization}\nLocation: ${updated.location}\nPortal: ${updated.portalUrl}`,
            });
            await recordEmailDispatchLog({
              userId: sub.userId,
              recipientEmail: sub.email,
              category: 'partner_placement_approved',
              subject: `Approved Partner Placement: ${updated.title}`,
              deliveryStatus: emailRes.deliveryStatus,
              provider: emailRes.provider,
            });
            dispatchedAlerts += 1;
          }
        }
      }

      const placements = await getMergedActivePlacements();
      const dbPlacements = await listWorkPlacements(true);
      res.json({ updated, placements, dbPlacements, dispatchedAlerts });
    } catch (error: any) {
      console.error('Directorate placement approval error:', error);
      res.status(500).json({ error: error.message || 'Failed to update placement approval status.' });
    }
  });

  app.patch('/api/directorate/placements/:id', requireAuth, requireCounsellor, async (req, res) => {
    const id = Number(req.params?.id);
    const isActive = Boolean(req.body?.isActive);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Valid placement ID is required.' });
    }
    try {
      const updated = await toggleWorkPlacementActive(id, isActive);
      if (!updated) {
        return res.status(404).json({ error: 'Placement listing not found.' });
      }
      const placements = await getMergedActivePlacements();
      res.json({ updated, placements });
    } catch (error: any) {
      console.error('Directorate placement toggle error:', error);
      res.status(500).json({ error: error.message || 'Failed to update placement listing.' });
    }
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (req.path !== '/@vite/client') {
        return next();
      }
      // Ensure cached 304 from an earlier unpatched response is never reused
      delete req.headers['if-none-match'];
      const chunks: Buffer[] = [];
      const origWrite = res.write.bind(res);
      const origEnd = res.end.bind(res);
      (res as any).write = (chunk: any, encoding?: any) => {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
        }
        return true;
      };
      (res as any).end = (chunk?: any, encoding?: any, cb?: any) => {
        if (chunk && typeof chunk !== 'function') {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
        }
        const callback =
          typeof chunk === 'function'
            ? chunk
            : typeof encoding === 'function'
              ? encoding
              : cb;
        res.write = origWrite;
        res.end = origEnd;
        if (res.statusCode === 200 && chunks.length > 0) {
          const raw = Buffer.concat(chunks).toString('utf8');
          const patched = raw
            .replace(
              /transport\.connect\(createHMRHandler\(handleMessage\)\);/g,
              '/* HMR WebSocket disabled in preview runtime */',
            )
            .replace(
              /else throw new SendBeforeConnectError\("send was called before connect"\);/g,
              'else return;',
            )
            .replace(
              /else throw new SendBeforeConnectError\("invoke was called before connect"\);/g,
              'else return;',
            );
          res.removeHeader('Content-Length');
          res.removeHeader('ETag');
          res.setHeader('Content-Length', Buffer.byteLength(patched, 'utf8'));
          return origEnd(patched, 'utf8', callback);
        }
        const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
        return origEnd(body, callback);
      };
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
