import crypto from 'crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  academicAssessments,
  careerRecommendations,
  chatMessages,
  emailDispatchLogs,
  employerEvaluations,
  internshipLogbooks,
  mentorProfiles,
  mentorRequests,
  mockInterviewSessions,
  placementAlerts,
  placementApplications,
  placementNotifications,
  savedPlacements,
  studentProfiles,
  studentProgress,
  surveyResponses,
  users,
  workPlacements,
} from './schema.ts';
import { CRITICAL_SKILL_GAP_THRESHOLD, type StudentCohortRecord } from '../utils/directorate.ts';
import type { ApplicationStage, LogbookSupervisorStatus } from '../utils/applications.ts';
import { computeTotalTrainingScore, scoreToSlauGrade } from '../utils/academicGrading.ts';
import type { EvidenceItem } from '../utils/evidence.ts';

export interface StudentProfileInput {
  studentNumber?: string;
  faculty: string;
  programme: string;
  yearOfStudy: number;
  cgpa: number;
  coreGrades: Record<string, string>;
  skills: Record<string, number>;
  interests: string[];
  extracurriculars: string[];
  aspirations: string;
  riasecScores: Record<string, number>;
  privacyConsentAccepted: boolean;
}

export interface CareerRecommendationRecord {
  careerPath: string;
  sector: string;
  hybridScore: number;
  contentScore: number;
  collaborativeScore: number;
  knnCluster: string;
  svmClass: string;
  annConfidence: number;
  skillGaps: Array<{ skill: string; current: number; required: number; gap: number }>;
  matchedPlacements: string[];
}

export async function getStudentProfileByUserId(userId: number) {
  try {
    const rows = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database profile read failed:', error);
    throw new Error('Failed to load student profile.', { cause: error });
  }
}

export async function upsertStudentProfile(userId: number, input: StudentProfileInput) {
  try {
    const rows = await db
      .insert(studentProfiles)
      .values({
        userId,
        studentNumber: input.studentNumber ?? '',
        faculty: input.faculty,
        programme: input.programme,
        yearOfStudy: input.yearOfStudy,
        cgpa: input.cgpa,
        coreGrades: input.coreGrades,
        skills: input.skills,
        interests: input.interests,
        extracurriculars: input.extracurriculars,
        aspirations: input.aspirations,
        riasecScores: input.riasecScores,
        privacyConsentAccepted: input.privacyConsentAccepted,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: studentProfiles.userId,
        set: {
          studentNumber: input.studentNumber ?? '',
          faculty: input.faculty,
          programme: input.programme,
          yearOfStudy: input.yearOfStudy,
          cgpa: input.cgpa,
          coreGrades: input.coreGrades,
          skills: input.skills,
          interests: input.interests,
          extracurriculars: input.extracurriculars,
          aspirations: input.aspirations,
          riasecScores: input.riasecScores,
          privacyConsentAccepted: input.privacyConsentAccepted,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database profile save failed:', error);
    throw new Error('Failed to save student profile.', { cause: error });
  }
}

export async function deleteStudentProfileData(userId: number) {
  try {
    const apps = await db
      .select({ id: placementApplications.id })
      .from(placementApplications)
      .where(eq(placementApplications.userId, userId));
    const appIds = apps.map((a) => a.id);
    if (appIds.length > 0) {
      await db.delete(employerEvaluations).where(inArray(employerEvaluations.applicationId, appIds));
    }
    await db.delete(internshipLogbooks).where(eq(internshipLogbooks.userId, userId));
    await db.delete(placementApplications).where(eq(placementApplications.userId, userId));
    await db.delete(placementNotifications).where(eq(placementNotifications.userId, userId));
    await db.delete(mockInterviewSessions).where(eq(mockInterviewSessions.userId, userId));
    await db.delete(studentProgress).where(eq(studentProgress.userId, userId));
    await db.delete(careerRecommendations).where(eq(careerRecommendations.userId, userId));
    await db.delete(savedPlacements).where(eq(savedPlacements.userId, userId));
    await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
    await db.delete(placementAlerts).where(eq(placementAlerts.userId, userId));
    await db.delete(mentorRequests).where(eq(mentorRequests.userId, userId));
    await db.delete(studentProfiles).where(eq(studentProfiles.userId, userId));
    return { deleted: true };
  } catch (error) {
    console.error('Database profile deletion failed:', error);
    throw new Error('Failed to erase student data.', { cause: error });
  }
}

export async function replaceCareerRecommendations(
  userId: number,
  profileId: number | null,
  items: CareerRecommendationRecord[],
) {
  try {
    await db.delete(careerRecommendations).where(eq(careerRecommendations.userId, userId));
    if (items.length === 0) return [];
    return await db
      .insert(careerRecommendations)
      .values(
        items.map((item) => ({
          userId,
          profileId,
          careerPath: item.careerPath,
          sector: item.sector,
          hybridScore: item.hybridScore,
          contentScore: item.contentScore,
          collaborativeScore: item.collaborativeScore,
          knnCluster: item.knnCluster,
          svmClass: item.svmClass,
          annConfidence: item.annConfidence,
          skillGaps: item.skillGaps,
          matchedPlacements: item.matchedPlacements,
        })),
      )
      .returning();
  } catch (error) {
    console.error('Database recommendation save failed:', error);
    throw new Error('Failed to save career recommendations.', { cause: error });
  }
}

export async function getUserRecommendations(userId: number) {
  try {
    return await db
      .select()
      .from(careerRecommendations)
      .where(eq(careerRecommendations.userId, userId))
      .orderBy(desc(careerRecommendations.hybridScore));
  } catch (error) {
    console.error('Database recommendation read failed:', error);
    throw new Error('Failed to load career recommendations.', { cause: error });
  }
}

export async function getUserSavedPlacements(userId: number) {
  try {
    return await db
      .select()
      .from(savedPlacements)
      .where(eq(savedPlacements.userId, userId))
      .orderBy(desc(savedPlacements.createdAt));
  } catch (error) {
    console.error('Database saved placements read failed:', error);
    throw new Error('Failed to load saved placements.', { cause: error });
  }
}

export async function toggleSavedPlacement(
  userId: number,
  placement: {
    placementId: string;
    title: string;
    organization: string;
    location: string;
    sector: string;
  },
) {
  try {
    const existing = await db
      .select()
      .from(savedPlacements)
      .where(
        and(
          eq(savedPlacements.userId, userId),
          eq(savedPlacements.placementId, placement.placementId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(savedPlacements).where(eq(savedPlacements.id, existing[0].id));
      return { saved: false };
    }

    const inserted = await db
      .insert(savedPlacements)
      .values({
        userId,
        placementId: placement.placementId,
        title: placement.title,
        organization: placement.organization,
        location: placement.location,
        sector: placement.sector,
        status: 'Saved',
      })
      .returning();

    return { saved: true, record: inserted[0] };
  } catch (error) {
    console.error('Database saved placement toggle failed:', error);
    throw new Error('Failed to update saved placement.', { cause: error });
  }
}

export async function insertSurveyResponse(
  userId: number,
  payload: {
    respondentRole: string;
    faculty: string;
    yearOfStudy: number;
    cgpaBand: string;
    receivedGuidance: string;
    satisfactionRating: number;
    placementChallenge: string;
    desiredSupport: string;
    skillRatings?: Record<string, number>;
    privacyConsent: boolean;
  },
) {
  try {
    const rows = await db
      .insert(surveyResponses)
      .values({
        userId,
        ...payload,
        skillRatings: payload.skillRatings ?? {},
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database survey insert failed:', error);
    throw new Error('Failed to record questionnaire response.', { cause: error });
  }
}

export async function getUserSurveyResponses(userId: number) {
  try {
    return await db
      .select()
      .from(surveyResponses)
      .where(eq(surveyResponses.userId, userId))
      .orderBy(desc(surveyResponses.createdAt));
  } catch (error) {
    console.error('Database survey read failed:', error);
    throw new Error('Failed to load questionnaire responses.', { cause: error });
  }
}

export async function getUserChatMessages(userId: number) {
  try {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.userId, userId))
      .orderBy(chatMessages.createdAt);
  } catch (error) {
    console.error('Database chat history read failed:', error);
    throw new Error('Failed to load chat history.', { cause: error });
  }
}

export async function appendChatMessages(
  userId: number,
  entries: Array<{ role: 'user' | 'assistant'; content: string }>,
) {
  try {
    if (entries.length === 0) return [];
    return await db
      .insert(chatMessages)
      .values(
        entries.map((e) => ({
          userId,
          role: e.role,
          content: e.content,
        })),
      )
      .returning();
  } catch (error) {
    console.error('Database chat insert failed:', error);
    throw new Error('Failed to save chat messages.', { cause: error });
  }
}

export async function getPlacementAlertByUserId(userId: number) {
  try {
    const rows = await db
      .select()
      .from(placementAlerts)
      .where(eq(placementAlerts.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database placement alert read failed:', error);
    throw new Error('Failed to load placement alert preference.', { cause: error });
  }
}

export async function upsertPlacementAlert(
  userId: number,
  payload: {
    email: string;
    aspirations: string;
    faculty: string;
    enabled: boolean;
  },
) {
  try {
    const rows = await db
      .insert(placementAlerts)
      .values({
        userId,
        email: payload.email,
        aspirations: payload.aspirations,
        faculty: payload.faculty,
        enabled: payload.enabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: placementAlerts.userId,
        set: {
          email: payload.email,
          aspirations: payload.aspirations,
          faculty: payload.faculty,
          enabled: payload.enabled,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database placement alert save failed:', error);
    throw new Error('Failed to update placement alert subscription.', { cause: error });
  }
}

export async function getUserMentorRequests(userId: number) {
  try {
    return await db
      .select()
      .from(mentorRequests)
      .where(eq(mentorRequests.userId, userId))
      .orderBy(desc(mentorRequests.createdAt));
  } catch (error) {
    console.error('Database mentor requests read failed:', error);
    throw new Error('Failed to load mentorship requests.', { cause: error });
  }
}

export async function upsertMentorRequest(
  userId: number,
  payload: {
    mentorId: string;
    mentorName: string;
    careerPathId: string;
    cluster: string;
    goalNote: string;
    preferredFormat: string;
    scheduledSlot?: string;
  },
) {
  try {
    const existing = await db
      .select()
      .from(mentorRequests)
      .where(
        and(
          eq(mentorRequests.userId, userId),
          eq(mentorRequests.mentorId, payload.mentorId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(mentorRequests)
        .set({
          goalNote: payload.goalNote,
          preferredFormat: payload.preferredFormat,
          careerPathId: payload.careerPathId,
          cluster: payload.cluster,
          scheduledSlot: payload.scheduledSlot ?? '',
          mentorReplyNote: '',
          meetingLink: '',
          respondedAt: null,
          status: 'Requested',
        })
        .where(eq(mentorRequests.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(mentorRequests)
      .values({
        userId,
        mentorId: payload.mentorId,
        mentorName: payload.mentorName,
        careerPathId: payload.careerPathId,
        cluster: payload.cluster,
        goalNote: payload.goalNote,
        preferredFormat: payload.preferredFormat,
        scheduledSlot: payload.scheduledSlot ?? '',
        status: 'Requested',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database mentor request save failed:', error);
    throw new Error('Failed to save mentorship request.', { cause: error });
  }
}

export async function deleteMentorRequest(userId: number, mentorId: string) {
  try {
    await db
      .delete(mentorRequests)
      .where(and(eq(mentorRequests.userId, userId), eq(mentorRequests.mentorId, mentorId)));
    return { deleted: true, mentorId };
  } catch (error) {
    console.error('Database mentor request deletion failed:', error);
    throw new Error('Failed to withdraw mentorship request.', { cause: error });
  }
}

export async function markMentorSessionCompleted(userId: number, mentorId: string) {
  try {
    const existing = await db
      .select()
      .from(mentorRequests)
      .where(and(eq(mentorRequests.userId, userId), eq(mentorRequests.mentorId, mentorId)))
      .limit(1);

    if (existing.length === 0) {
      return null;
    }

    const updated = await db
      .update(mentorRequests)
      .set({
        status: 'Completed',
        completedAt: existing[0].completedAt ?? new Date(),
      })
      .where(eq(mentorRequests.id, existing[0].id))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('Database mentor session completion update failed:', error);
    throw new Error('Failed to mark mentorship session as completed.', { cause: error });
  }
}

export async function submitMentorSessionFeedback(
  userId: number,
  payload: { mentorId: string; rating: number; testimonial: string },
) {
  try {
    const existing = await db
      .select()
      .from(mentorRequests)
      .where(
        and(eq(mentorRequests.userId, userId), eq(mentorRequests.mentorId, payload.mentorId)),
      )
      .limit(1);

    if (existing.length === 0 || existing[0].status !== 'Completed') {
      return null;
    }

    const updated = await db
      .update(mentorRequests)
      .set({
        rating: payload.rating,
        testimonial: payload.testimonial,
        feedbackAt: new Date(),
      })
      .where(eq(mentorRequests.id, existing[0].id))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('Database mentor feedback save failed:', error);
    throw new Error('Failed to save mentorship feedback.', { cause: error });
  }
}

export async function listLiveMentorProfiles() {
  try {
    return await db
      .select()
      .from(mentorProfiles)
      .where(eq(mentorProfiles.isActive, true))
      .orderBy(desc(mentorProfiles.updatedAt));
  } catch (error) {
    console.error('Database live mentor profiles read failed:', error);
    return [];
  }
}

export async function upsertMentorProfile(
  userId: number,
  email: string,
  payload: {
    mentorSlug: string;
    name: string;
    graduationYear: number;
    programme: string;
    currentRole: string;
    organization: string;
    location: string;
    cluster: string;
    careerPathId: string;
    careerPathTitle: string;
    availability: string;
    officeHoursSlots: string[];
    focusAreas: string[];
    bio: string;
  },
) {
  try {
    const existing = await db
      .select()
      .from(mentorProfiles)
      .where(eq(mentorProfiles.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(mentorProfiles)
        .set({
          email,
          name: payload.name,
          graduationYear: payload.graduationYear,
          programme: payload.programme,
          currentRole: payload.currentRole,
          organization: payload.organization,
          location: payload.location,
          cluster: payload.cluster,
          careerPathId: payload.careerPathId,
          careerPathTitle: payload.careerPathTitle,
          availability: payload.availability,
          officeHoursSlots: payload.officeHoursSlots,
          focusAreas: payload.focusAreas,
          bio: payload.bio,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(mentorProfiles.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(mentorProfiles)
      .values({
        mentorSlug: payload.mentorSlug,
        userId,
        email,
        name: payload.name,
        graduationYear: payload.graduationYear,
        programme: payload.programme,
        currentRole: payload.currentRole,
        organization: payload.organization,
        location: payload.location,
        cluster: payload.cluster,
        careerPathId: payload.careerPathId,
        careerPathTitle: payload.careerPathTitle,
        availability: payload.availability,
        officeHoursSlots: payload.officeHoursSlots,
        focusAreas: payload.focusAreas,
        bio: payload.bio,
        isActive: true,
        updatedAt: new Date(),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database mentor profile save failed:', error);
    throw new Error('Failed to publish alumni mentor profile.', { cause: error });
  }
}

export async function getMentorInboxRequests(userId: number, email: string, isCounsellor: boolean) {
  try {
    const mentorRows = await db
      .select()
      .from(mentorProfiles)
      .where(eq(mentorProfiles.userId, userId))
      .limit(1);
    const mySlug = mentorRows[0]?.mentorSlug ?? null;

    let requests = [] as Array<typeof mentorRequests.$inferSelect>;
    if (isCounsellor) {
      requests = await db
        .select()
        .from(mentorRequests)
        .orderBy(desc(mentorRequests.createdAt))
        .limit(60);
    } else if (mySlug) {
      requests = await db
        .select()
        .from(mentorRequests)
        .where(eq(mentorRequests.mentorId, mySlug))
        .orderBy(desc(mentorRequests.createdAt));
    } else {
      return { mentorProfile: null, requests: [] };
    }

    if (requests.length === 0) {
      return { mentorProfile: mentorRows[0] ?? null, requests: [] };
    }

    const userIds = Array.from(new Set(requests.map((r) => r.userId)));
    const studentUsers = await db
      .select({ id: users.id, displayName: users.displayName, email: users.email })
      .from(users)
      .where(inArray(users.id, userIds));
    const profiles = await db
      .select({
        userId: studentProfiles.userId,
        programme: studentProfiles.programme,
        faculty: studentProfiles.faculty,
      })
      .from(studentProfiles)
      .where(inArray(studentProfiles.userId, userIds));

    const userMap = new Map(studentUsers.map((u) => [u.id, u]));
    const profMap = new Map(profiles.map((p) => [p.userId, p]));

    return {
      mentorProfile: mentorRows[0] ?? null,
      requests: requests.map((r) => {
        const u = userMap.get(r.userId);
        const p = profMap.get(r.userId);
        return {
          ...r,
          studentName: u?.displayName || 'SLAU Student',
          studentEmail: u?.email || '',
          studentProgramme: p?.programme || 'SLAU Student',
          studentFaculty: p?.faculty || '',
        };
      }),
    };
  } catch (error) {
    console.error('Database mentor inbox read failed:', error);
    throw new Error('Failed to load mentorship inbox.', { cause: error });
  }
}

export async function respondToMentorRequest(
  requestId: number,
  actorUserId: number,
  isCounsellor: boolean,
  payload: {
    status: 'Accepted' | 'Rescheduled' | 'Declined';
    scheduledSlot: string;
    mentorReplyNote: string;
    meetingLink: string;
  },
) {
  try {
    const existing = await db
      .select()
      .from(mentorRequests)
      .where(eq(mentorRequests.id, requestId))
      .limit(1);
    if (existing.length === 0) return { error: 'NOT_FOUND' as const };
    const reqRow = existing[0];

    if (!isCounsellor) {
      const mentorProfile = await db
        .select()
        .from(mentorProfiles)
        .where(eq(mentorProfiles.userId, actorUserId))
        .limit(1);
      if (mentorProfile.length === 0 || mentorProfile[0].mentorSlug !== reqRow.mentorId) {
        return { error: 'FORBIDDEN' as const };
      }
    }

    const updated = await db
      .update(mentorRequests)
      .set({
        status: payload.status,
        scheduledSlot: payload.scheduledSlot,
        mentorReplyNote: payload.mentorReplyNote,
        meetingLink: payload.meetingLink,
        respondedAt: new Date(),
      })
      .where(eq(mentorRequests.id, requestId))
      .returning();

    const studentRows = await db
      .select({ id: users.id, email: users.email, displayName: users.displayName })
      .from(users)
      .where(eq(users.id, reqRow.userId))
      .limit(1);

    return {
      record: updated[0],
      student: studentRows[0] ?? null,
    };
  } catch (error) {
    console.error('Database mentor response failed:', error);
    throw new Error('Failed to record mentor scheduling response.', { cause: error });
  }
}

/* ==================== WORK PLACEMENTS (LIVE DB + DIRECTORATE + PARTNER PORTAL) ==================== */

export async function listWorkPlacements(includeAll = false) {
  try {
    const query = includeAll
      ? db.select().from(workPlacements).orderBy(desc(workPlacements.createdAt))
      : db
          .select()
          .from(workPlacements)
          .where(
            and(
              eq(workPlacements.isActive, true),
              eq(workPlacements.approvalStatus, 'approved'),
            ),
          )
          .orderBy(desc(workPlacements.createdAt));
    return await query;
  } catch (error) {
    console.error('Database work placements read failed:', error);
    throw new Error('Failed to load institutional placements.', { cause: error });
  }
}

export async function insertWorkPlacement(payload: {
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
  approvalStatus?: 'approved' | 'pending' | 'archived';
  employerContactEmail?: string;
  source?: 'directorate' | 'employer_partner';
  portalUrl: string;
  summary: string;
  isActive?: boolean;
  createdByUserId: number | null;
}) {
  try {
    const status = payload.approvalStatus ?? 'approved';
    const inserted = await db
      .insert(workPlacements)
      .values({
        slug: payload.slug,
        title: payload.title,
        organization: payload.organization,
        location: payload.location,
        sector: payload.sector,
        type: payload.type,
        careerPathIds: payload.careerPathIds,
        duration: payload.duration,
        stipendUgx: payload.stipendUgx,
        minCgpa: payload.minCgpa,
        requiredSkills: payload.requiredSkills,
        applicationWindow: payload.applicationWindow,
        applicationDeadline: payload.applicationDeadline ?? '',
        approvalStatus: status,
        employerContactEmail: payload.employerContactEmail ?? '',
        source: payload.source ?? 'directorate',
        portalUrl: payload.portalUrl,
        summary: payload.summary,
        isActive: payload.isActive ?? status === 'approved',
        createdByUserId: payload.createdByUserId,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database work placement insert failed:', error);
    throw new Error('Failed to publish new work placement.', { cause: error });
  }
}

export async function toggleWorkPlacementActive(id: number, isActive: boolean) {
  try {
    const updated = await db
      .update(workPlacements)
      .set({ isActive })
      .where(eq(workPlacements.id, id))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database work placement toggle failed:', error);
    throw new Error('Failed to update work placement status.', { cause: error });
  }
}

export async function updateWorkPlacementApproval(
  id: number,
  approvalStatus: 'approved' | 'archived' | 'pending',
) {
  try {
    const updated = await db
      .update(workPlacements)
      .set({
        approvalStatus,
        isActive: approvalStatus === 'approved',
      })
      .where(eq(workPlacements.id, id))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database placement approval update failed:', error);
    throw new Error('Failed to update placement approval status.', { cause: error });
  }
}

/* ==================== PLACEMENT APPLICATIONS, LOGBOOKS & EVALUATIONS ==================== */

export async function getUserPlacementApplications(userId: number) {
  try {
    return await db
      .select()
      .from(placementApplications)
      .where(eq(placementApplications.userId, userId))
      .orderBy(desc(placementApplications.updatedAt));
  } catch (error) {
    console.error('Database placement applications read failed:', error);
    throw new Error('Failed to load tracked applications.', { cause: error });
  }
}

export async function upsertPlacementApplication(
  userId: number,
  payload: {
    placementId: string;
    title: string;
    organization: string;
    location: string;
    sector: string;
    stage: ApplicationStage;
    supervisorName?: string;
    supervisorEmail?: string;
    startDate?: string;
    endDate?: string;
    notes?: string;
  },
) {
  try {
    const existing = await db
      .select()
      .from(placementApplications)
      .where(
        and(
          eq(placementApplications.userId, userId),
          eq(placementApplications.placementId, payload.placementId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(placementApplications)
        .set({
          stage: payload.stage,
          ...(payload.supervisorName !== undefined ? { supervisorName: payload.supervisorName } : {}),
          ...(payload.supervisorEmail !== undefined ? { supervisorEmail: payload.supervisorEmail } : {}),
          ...(payload.startDate !== undefined ? { startDate: payload.startDate } : {}),
          ...(payload.endDate !== undefined ? { endDate: payload.endDate } : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
          updatedAt: new Date(),
        })
        .where(eq(placementApplications.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const token = crypto.randomBytes(18).toString('hex');
    const inserted = await db
      .insert(placementApplications)
      .values({
        userId,
        placementId: payload.placementId,
        title: payload.title,
        organization: payload.organization,
        location: payload.location,
        sector: payload.sector,
        stage: payload.stage,
        supervisorName: payload.supervisorName ?? '',
        supervisorEmail: payload.supervisorEmail ?? '',
        startDate: payload.startDate ?? '',
        endDate: payload.endDate ?? '',
        notes: payload.notes ?? '',
        supervisorToken: token,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database placement application save failed:', error);
    throw new Error('Failed to save placement application.', { cause: error });
  }
}

export async function markIntroLetterGenerated(
  userId: number,
  placementId: string,
  meta: {
    title: string;
    organization: string;
    location: string;
    sector: string;
    startDate: string;
    endDate: string;
  },
) {
  try {
    const existing = await db
      .select()
      .from(placementApplications)
      .where(
        and(
          eq(placementApplications.userId, userId),
          eq(placementApplications.placementId, placementId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      const nextStage =
        existing[0].stage === 'Saved' ? 'Introduction Letter Requested' : existing[0].stage;
      const updated = await db
        .update(placementApplications)
        .set({
          stage: nextStage,
          startDate: meta.startDate,
          endDate: meta.endDate,
          letterGeneratedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(placementApplications.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(placementApplications)
      .values({
        userId,
        placementId,
        title: meta.title,
        organization: meta.organization,
        location: meta.location,
        sector: meta.sector,
        stage: 'Introduction Letter Requested',
        startDate: meta.startDate,
        endDate: meta.endDate,
        supervisorToken: crypto.randomBytes(18).toString('hex'),
        letterGeneratedAt: new Date(),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database intro letter record failed:', error);
    throw new Error('Failed to record introduction letter.', { cause: error });
  }
}

export async function deletePlacementApplication(userId: number, applicationId: number) {
  try {
    const existing = await db
      .select()
      .from(placementApplications)
      .where(
        and(
          eq(placementApplications.id, applicationId),
          eq(placementApplications.userId, userId),
        ),
      )
      .limit(1);
    if (existing.length === 0) return { deleted: false };

    await db.delete(employerEvaluations).where(eq(employerEvaluations.applicationId, applicationId));
    await db.delete(internshipLogbooks).where(eq(internshipLogbooks.applicationId, applicationId));
    await db.delete(placementApplications).where(eq(placementApplications.id, applicationId));
    return { deleted: true, id: applicationId };
  } catch (error) {
    console.error('Database placement application delete failed:', error);
    throw new Error('Failed to remove tracked application.', { cause: error });
  }
}

export async function getUserLogbooks(userId: number) {
  try {
    return await db
      .select()
      .from(internshipLogbooks)
      .where(eq(internshipLogbooks.userId, userId))
      .orderBy(internshipLogbooks.weekNumber);
  } catch (error) {
    console.error('Database logbooks read failed:', error);
    throw new Error('Failed to load internship logbooks.', { cause: error });
  }
}

export async function getUserEvaluations(userId: number) {
  try {
    const apps = await db
      .select({ id: placementApplications.id })
      .from(placementApplications)
      .where(eq(placementApplications.userId, userId));
    if (apps.length === 0) return [];
    return await db
      .select()
      .from(employerEvaluations)
      .where(
        inArray(
          employerEvaluations.applicationId,
          apps.map((a) => a.id),
        ),
      );
  } catch (error) {
    console.error('Database employer evaluations read failed:', error);
    throw new Error('Failed to load employer evaluations.', { cause: error });
  }
}

export async function insertLogbookEntry(
  userId: number,
  payload: {
    applicationId: number;
    weekNumber: number;
    tasksCompleted: string;
    skillsApplied: string;
    hoursLogged: number;
  },
) {
  try {
    const appRows = await db
      .select({ id: placementApplications.id })
      .from(placementApplications)
      .where(
        and(
          eq(placementApplications.id, payload.applicationId),
          eq(placementApplications.userId, userId),
        ),
      )
      .limit(1);
    if (appRows.length === 0) {
      return null;
    }

    const inserted = await db
      .insert(internshipLogbooks)
      .values({
        applicationId: payload.applicationId,
        userId,
        weekNumber: payload.weekNumber,
        tasksCompleted: payload.tasksCompleted,
        skillsApplied: payload.skillsApplied,
        hoursLogged: payload.hoursLogged,
        supervisorStatus: 'Pending',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database logbook insert failed:', error);
    throw new Error('Failed to save weekly logbook entry.', { cause: error });
  }
}

export async function getApplicationBySupervisorToken(token: string) {
  try {
    const apps = await db
      .select()
      .from(placementApplications)
      .where(eq(placementApplications.supervisorToken, token))
      .limit(1);
    if (apps.length === 0) return null;

    const app = apps[0];
    const profileRows = await db
      .select({
        studentNumber: studentProfiles.studentNumber,
        faculty: studentProfiles.faculty,
        programme: studentProfiles.programme,
        yearOfStudy: studentProfiles.yearOfStudy,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, app.userId))
      .limit(1);
    const userRows = await db
      .select({ displayName: users.displayName })
      .from(users)
      .where(eq(users.id, app.userId))
      .limit(1);
    const logbooks = await db
      .select()
      .from(internshipLogbooks)
      .where(eq(internshipLogbooks.applicationId, app.id))
      .orderBy(internshipLogbooks.weekNumber);
    const evalRows = await db
      .select()
      .from(employerEvaluations)
      .where(eq(employerEvaluations.applicationId, app.id))
      .limit(1);

    const prof = profileRows[0];
    return {
      application: {
        id: app.id,
        title: app.title,
        organization: app.organization,
        location: app.location,
        sector: app.sector,
        stage: app.stage,
        startDate: app.startDate,
        endDate: app.endDate,
        supervisorName: app.supervisorName,
      },
      student: {
        displayName: userRows[0]?.displayName || 'St. Lawrence University Student',
        studentNumber: prof?.studentNumber || 'Pending Reg. No.',
        faculty: prof?.faculty || 'St. Lawrence University',
        programme: prof?.programme || 'Industrial Training Cohort',
        yearOfStudy: prof?.yearOfStudy || 3,
      },
      logbooks,
      evaluation: evalRows[0] ?? null,
    };
  } catch (error) {
    console.error('Database supervisor token lookup failed:', error);
    throw new Error('Failed to load supervisor verification record.', { cause: error });
  }
}

export async function reviewLogbookBySupervisorToken(
  token: string,
  entryId: number,
  status: LogbookSupervisorStatus,
  comment: string,
) {
  try {
    const apps = await db
      .select({ id: placementApplications.id })
      .from(placementApplications)
      .where(eq(placementApplications.supervisorToken, token))
      .limit(1);
    if (apps.length === 0) return null;

    const updated = await db
      .update(internshipLogbooks)
      .set({
        supervisorStatus: status,
        supervisorComment: comment,
        reviewedAt: new Date(),
      })
      .where(
        and(
          eq(internshipLogbooks.id, entryId),
          eq(internshipLogbooks.applicationId, apps[0].id),
        ),
      )
      .returning();

    return updated[0] ?? null;
  } catch (error) {
    console.error('Database supervisor logbook review failed:', error);
    throw new Error('Failed to record supervisor sign-off.', { cause: error });
  }
}

export async function upsertEmployerEvaluationByToken(
  token: string,
  payload: {
    supervisorName: string;
    supervisorRole: string;
    organization: string;
    attendanceRating: number;
    technicalRating: number;
    teamworkRating: number;
    feedbackSummary: string;
    recommendForHire: boolean;
  },
) {
  try {
    const apps = await db
      .select({ id: placementApplications.id })
      .from(placementApplications)
      .where(eq(placementApplications.supervisorToken, token))
      .limit(1);
    if (apps.length === 0) return null;

    const appId = apps[0].id;
    const saved = await db
      .insert(employerEvaluations)
      .values({
        applicationId: appId,
        ...payload,
        submittedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: employerEvaluations.applicationId,
        set: {
          ...payload,
          submittedAt: new Date(),
        },
      })
      .returning();
    return saved[0];
  } catch (error) {
    console.error('Database employer evaluation save failed:', error);
    throw new Error('Failed to submit final employer evaluation.', { cause: error });
  }
}

/* ==================== STUDENT PROGRESS, MOCK INTERVIEW HISTORY & NOTIFICATIONS ==================== */

export async function getStudentProgress(userId: number) {
  try {
    const rows = await db
      .select()
      .from(studentProgress)
      .where(eq(studentProgress.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database student progress read failed:', error);
    throw new Error('Failed to load milestone and course progress.', { cause: error });
  }
}

export async function upsertStudentProgress(
  userId: number,
  completedMilestonesByCareer: Record<string, string[]>,
  completedCourseIds: string[],
  evidenceById: Record<string, EvidenceItem> = {},
) {
  try {
    const rows = await db
      .insert(studentProgress)
      .values({
        userId,
        completedMilestonesByCareer,
        completedCourseIds,
        evidenceById,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: studentProgress.userId,
        set: {
          completedMilestonesByCareer,
          completedCourseIds,
          evidenceById,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database student progress save failed:', error);
    throw new Error('Failed to persist milestone and course progress.', { cause: error });
  }
}

export async function getUserMockInterviewSessions(userId: number) {
  try {
    return await db
      .select()
      .from(mockInterviewSessions)
      .where(eq(mockInterviewSessions.userId, userId))
      .orderBy(desc(mockInterviewSessions.createdAt))
      .limit(10);
  } catch (error) {
    console.error('Database mock interview sessions read failed:', error);
    throw new Error('Failed to load past mock interview sessions.', { cause: error });
  }
}

export async function insertMockInterviewSession(
  userId: number,
  payload: {
    careerPathId: string;
    careerPathTitle: string;
    questions: Array<Record<string, unknown>>;
    exchanges: Array<Record<string, unknown>>;
    averageScore: number;
    readinessBand: string;
  },
) {
  try {
    const rows = await db
      .insert(mockInterviewSessions)
      .values({
        userId,
        careerPathId: payload.careerPathId,
        careerPathTitle: payload.careerPathTitle,
        questions: payload.questions,
        exchanges: payload.exchanges,
        averageScore: payload.averageScore,
        readinessBand: payload.readinessBand,
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database mock interview session save failed:', error);
    throw new Error('Failed to save mock interview session.', { cause: error });
  }
}

export async function getUserNotifications(userId: number) {
  try {
    return await db
      .select()
      .from(placementNotifications)
      .where(eq(placementNotifications.userId, userId))
      .orderBy(desc(placementNotifications.createdAt))
      .limit(20);
  } catch (error) {
    console.error('Database placement notifications read failed:', error);
    throw new Error('Failed to load placement alert inbox.', { cause: error });
  }
}

export async function createPlacementNotificationsForUser(
  userId: number,
  matches: Array<{
    placementId: string;
    title: string;
    organization: string;
    matchReason: string;
  }>,
) {
  try {
    if (matches.length === 0) return [];
    const existing = await db
      .select({ placementId: placementNotifications.placementId })
      .from(placementNotifications)
      .where(eq(placementNotifications.userId, userId));
    const existingIds = new Set(existing.map((e) => e.placementId));

    const fresh = matches.filter((m) => !existingIds.has(m.placementId));
    if (fresh.length === 0) return [];

    return await db
      .insert(placementNotifications)
      .values(
        fresh.map((m) => ({
          userId,
          placementId: m.placementId,
          title: m.title,
          organization: m.organization,
          matchReason: m.matchReason,
          isRead: false,
        })),
      )
      .returning();
  } catch (error) {
    console.error('Database placement notifications insert failed:', error);
    throw new Error('Failed to dispatch placement notifications.', { cause: error });
  }
}

export async function getSubscribedPlacementAlerts() {
  try {
    return await db
      .select()
      .from(placementAlerts)
      .where(eq(placementAlerts.enabled, true));
  } catch (error) {
    console.error('Database subscribed alerts lookup failed:', error);
    return [];
  }
}

export async function markNotificationRead(userId: number, notificationId?: number) {
  try {
    if (typeof notificationId === 'number') {
      await db
        .update(placementNotifications)
        .set({ isRead: true })
        .where(
          and(
            eq(placementNotifications.userId, userId),
            eq(placementNotifications.id, notificationId),
          ),
        );
    } else {
      await db
        .update(placementNotifications)
        .set({ isRead: true })
        .where(eq(placementNotifications.userId, userId));
    }
    return await getUserNotifications(userId);
  } catch (error) {
    console.error('Database notification mark-read failed:', error);
    throw new Error('Failed to update alert inbox.', { cause: error });
  }
}

/* ==================== ACADEMIC SUPERVISION, EMAIL DISPATCH & LIVE OUTCOME ML ==================== */

export async function getAcademicAssessmentsForUser(userId: number) {
  try {
    const apps = await db
      .select({ id: placementApplications.id })
      .from(placementApplications)
      .where(eq(placementApplications.userId, userId));
    if (apps.length === 0) return [];
    return await db
      .select()
      .from(academicAssessments)
      .where(
        inArray(
          academicAssessments.applicationId,
          apps.map((a) => a.id),
        ),
      );
  } catch (error) {
    console.error('Database academic assessments read failed:', error);
    return [];
  }
}

export async function listAcademicSupervisionRecords(facultyFilter?: string) {
  try {
    const apps = await db
      .select()
      .from(placementApplications)
      .orderBy(desc(placementApplications.updatedAt));
    if (apps.length === 0) return [];

    const profiles = await db.select().from(studentProfiles);
    const allUsers = await db
      .select({ id: users.id, displayName: users.displayName, email: users.email })
      .from(users);
    const allLogbooks = await db.select().from(internshipLogbooks);
    const allEvaluations = await db.select().from(employerEvaluations);
    const allAssessments = await db.select().from(academicAssessments);

    const profMap = new Map(profiles.map((p) => [p.userId, p]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const evalMap = new Map(allEvaluations.map((e) => [e.applicationId, e]));
    const assessMap = new Map(allAssessments.map((a) => [a.applicationId, a]));

    const records = apps.map((app) => {
      const prof = profMap.get(app.userId);
      const usr = userMap.get(app.userId);
      const appLogs = allLogbooks.filter((l) => l.applicationId === app.id);
      const loggedHours = appLogs.reduce((acc, l) => acc + Number(l.hoursLogged || 0), 0);
      const approvedWeeks = appLogs.filter((l) => l.supervisorStatus === 'Approved').length;

      return {
        applicationId: app.id,
        userId: app.userId,
        studentName: usr?.displayName || 'SLAU Student',
        studentEmail: usr?.email || '',
        studentNumber: prof?.studentNumber || 'Pending Reg. No.',
        faculty: prof?.faculty || 'St. Lawrence University',
        programme: prof?.programme || 'Industrial Training Cohort',
        yearOfStudy: prof?.yearOfStudy || 3,
        placementTitle: app.title,
        organization: app.organization,
        stage: app.stage,
        startDate: app.startDate,
        endDate: app.endDate,
        loggedHours,
        totalWeeks: appLogs.length,
        approvedWeeks,
        employerEvaluation: evalMap.get(app.id) ?? null,
        academicAssessment: assessMap.get(app.id) ?? null,
      };
    });

    if (facultyFilter && facultyFilter !== 'All') {
      return records.filter((r) => r.faculty === facultyFilter);
    }
    return records;
  } catch (error) {
    console.error('Database academic supervision read failed:', error);
    throw new Error('Failed to load industrial training supervision records.', { cause: error });
  }
}

export async function upsertAcademicAssessment(payload: {
  applicationId: number;
  supervisorUserId: number;
  supervisorName: string;
  faculty: string;
  logbookScore: number;
  workplaceEvalScore: number;
  oralDefenseScore: number;
  academicRemarks: string;
  approvedForRegistrar: boolean;
}) {
  try {
    const totalScore = computeTotalTrainingScore({
      logbookScore: payload.logbookScore,
      workplaceEvalScore: payload.workplaceEvalScore,
      oralDefenseScore: payload.oralDefenseScore,
    });
    const letterGrade = scoreToSlauGrade(totalScore);

    const rows = await db
      .insert(academicAssessments)
      .values({
        applicationId: payload.applicationId,
        supervisorUserId: payload.supervisorUserId,
        supervisorName: payload.supervisorName,
        faculty: payload.faculty,
        logbookScore: payload.logbookScore,
        workplaceEvalScore: payload.workplaceEvalScore,
        oralDefenseScore: payload.oralDefenseScore,
        totalScore,
        letterGrade,
        academicRemarks: payload.academicRemarks,
        approvedForRegistrar: payload.approvedForRegistrar,
        gradedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: academicAssessments.applicationId,
        set: {
          supervisorUserId: payload.supervisorUserId,
          supervisorName: payload.supervisorName,
          faculty: payload.faculty,
          logbookScore: payload.logbookScore,
          workplaceEvalScore: payload.workplaceEvalScore,
          oralDefenseScore: payload.oralDefenseScore,
          totalScore,
          letterGrade,
          academicRemarks: payload.academicRemarks,
          approvedForRegistrar: payload.approvedForRegistrar,
          gradedAt: new Date(),
        },
      })
      .returning();

    return rows[0];
  } catch (error) {
    console.error('Database academic assessment save failed:', error);
    throw new Error('Failed to record industrial training grade.', { cause: error });
  }
}

export async function recordEmailDispatchLog(payload: {
  userId?: number | null;
  recipientEmail: string;
  category: string;
  subject: string;
  deliveryStatus: string;
  provider: string;
}) {
  try {
    const rows = await db
      .insert(emailDispatchLogs)
      .values({
        userId: payload.userId ?? null,
        recipientEmail: payload.recipientEmail,
        category: payload.category,
        subject: payload.subject,
        deliveryStatus: payload.deliveryStatus,
        provider: payload.provider,
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Database email dispatch log save failed:', error);
    return null;
  }
}

export async function getUserEmailDispatchLogs(userId: number) {
  try {
    return await db
      .select()
      .from(emailDispatchLogs)
      .where(eq(emailDispatchLogs.userId, userId))
      .orderBy(desc(emailDispatchLogs.createdAt))
      .limit(20);
  } catch (error) {
    console.error('Database email dispatch logs read failed:', error);
    return [];
  }
}

export async function getRecentEmailDispatchLogs() {
  try {
    return await db
      .select()
      .from(emailDispatchLogs)
      .orderBy(desc(emailDispatchLogs.createdAt))
      .limit(30);
  } catch (error) {
    console.error('Database recent email logs read failed:', error);
    return [];
  }
}

export async function getLiveMlTracerOutcomes() {
  try {
    const placedApps = await db
      .select()
      .from(placementApplications)
      .where(eq(placementApplications.stage, 'Placed'));
    const allEvaluations = await db.select().from(employerEvaluations);
    const evalMap = new Map(allEvaluations.map((e) => [e.applicationId, e]));

    // Include any placed applications OR evaluated applications
    const apps = await db.select().from(placementApplications);
    const qualifiedApps = apps.filter((a) => a.stage === 'Placed' || evalMap.has(a.id));
    if (qualifiedApps.length === 0) return [];

    const userIds = Array.from(new Set(qualifiedApps.map((a) => a.userId)));
    const profiles = await db
      .select()
      .from(studentProfiles)
      .where(inArray(studentProfiles.userId, userIds));
    const recs = await db
      .select()
      .from(careerRecommendations)
      .where(inArray(careerRecommendations.userId, userIds))
      .orderBy(desc(careerRecommendations.hybridScore));

    const profMap = new Map(profiles.map((p) => [p.userId, p]));
    const topRecByUser = new Map<number, (typeof recs)[number]>();
    for (const r of recs) {
      if (!topRecByUser.has(r.userId)) topRecByUser.set(r.userId, r);
    }

    return qualifiedApps
      .map((app) => {
        const prof = profMap.get(app.userId);
        const rec = topRecByUser.get(app.userId);
        const ev = evalMap.get(app.id);
        if (!prof || !rec) return null;
        return {
          careerPath: rec.careerPath,
          cgpa: prof.cgpa,
          skills: prof.skills,
          riasecScores: prof.riasecScores,
          recommendForHire: ev ? ev.recommendForHire : placedApps.some((p) => p.id === app.id),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  } catch (error) {
    console.error('Database live ML tracer outcomes lookup failed:', error);
    return [];
  }
}

export async function getLiveEmployabilityStats() {
  try {
    const apps = await db.select().from(placementApplications);
    const evals = await db.select().from(employerEvaluations);
    const assessments = await db.select().from(academicAssessments);

    const placedApplicationsCount = apps.filter((a) => a.stage === 'Placed').length;
    const totalEvaluations = evals.length;
    const avgAttendance =
      totalEvaluations > 0
        ? Math.round(
            (evals.reduce((s, e) => s + e.attendanceRating, 0) / totalEvaluations) * 10,
          ) / 10
        : 0;
    const avgTechnical =
      totalEvaluations > 0
        ? Math.round(
            (evals.reduce((s, e) => s + e.technicalRating, 0) / totalEvaluations) * 10,
          ) / 10
        : 0;
    const avgTeamwork =
      totalEvaluations > 0
        ? Math.round(
            (evals.reduce((s, e) => s + e.teamworkRating, 0) / totalEvaluations) * 10,
          ) / 10
        : 0;
    const hireRecommendRate =
      totalEvaluations > 0
        ? Math.round(
            (evals.filter((e) => e.recommendForHire).length / totalEvaluations) * 100,
          )
        : 0;

    return {
      placedApplicationsCount,
      employerEvaluationsCount: totalEvaluations,
      avgAttendance,
      avgTechnical,
      avgTeamwork,
      hireRecommendRate,
      gradedTraineesCount: assessments.length,
      registrarApprovedCount: assessments.filter((a) => a.approvedForRegistrar).length,
    };
  } catch (error) {
    console.error('Database live employability stats lookup failed:', error);
    return {
      placedApplicationsCount: 0,
      employerEvaluationsCount: 0,
      avgAttendance: 0,
      avgTechnical: 0,
      avgTeamwork: 0,
      hireRecommendRate: 0,
      gradedTraineesCount: 0,
      registrarApprovedCount: 0,
    };
  }
}

/* ==================== DIRECTORATE COHORT OVERVIEW ==================== */

export async function loadUserWorkspace(userId: number) {
  const profile = await getStudentProfileByUserId(userId);
  const recommendations = await getUserRecommendations(userId);
  const savedPlacements = await getUserSavedPlacements(userId);
  const surveys = await getUserSurveyResponses(userId);
  const chatHistory = await getUserChatMessages(userId);
  const placementAlert = await getPlacementAlertByUserId(userId);
  const mentorRequests = await getUserMentorRequests(userId);
  const progress = await getStudentProgress(userId);
  const applications = await getUserPlacementApplications(userId);
  const logbooks = await getUserLogbooks(userId);
  const evaluations = await getUserEvaluations(userId);
  const interviewSessions = await getUserMockInterviewSessions(userId);
  const notifications = await getUserNotifications(userId);
  const userAcademicAssessments = await getAcademicAssessmentsForUser(userId);
  const emailLogs = await getUserEmailDispatchLogs(userId);

  return {
    profile,
    recommendations,
    savedPlacements,
    surveys,
    chatHistory,
    placementAlert,
    mentorRequests,
    progress,
    applications,
    logbooks,
    evaluations,
    interviewSessions,
    notifications,
    academicAssessments: userAcademicAssessments,
    emailDispatchLogs: emailLogs,
  };
}

export async function getDirectorateCohortOverview(): Promise<StudentCohortRecord[]> {
  try {
    const profiles = await db
      .select()
      .from(studentProfiles)
      .orderBy(desc(studentProfiles.updatedAt));
    const allUsers = await db.select().from(users);
    const allRecs = await db
      .select()
      .from(careerRecommendations)
      .orderBy(desc(careerRecommendations.hybridScore));
    const allApps = await db.select().from(placementApplications);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    return profiles.map((p) => {
      const u = userMap.get(p.userId);
      const userRecs = allRecs.filter((r) => r.userId === p.userId);
      const topRec = userRecs[0] ?? null;
      const criticalGapCount = (topRec?.skillGaps ?? []).filter(
        (g) => g.gap >= CRITICAL_SKILL_GAP_THRESHOLD,
      ).length;
      const userApps = allApps.filter((a) => a.userId === p.userId);
      const placedCount = userApps.filter((a) => a.stage === 'Placed').length;

      return {
        userId: p.userId,
        displayName: u?.displayName || 'SLAU Student',
        email: u?.email || '',
        studentNumber: p.studentNumber || '',
        faculty: p.faculty,
        programme: p.programme,
        yearOfStudy: p.yearOfStudy,
        cgpa: p.cgpa,
        topCareerPath: topRec?.careerPath || 'Pending Assessment',
        criticalGapCount,
        trackedApplicationsCount: userApps.length,
        placedCount,
        updatedAt: p.updatedAt ? p.updatedAt.toISOString() : null,
      };
    });
  } catch (error) {
    console.error('Database Directorate cohort read failed:', error);
    throw new Error('Failed to load cohort readiness records.', { cause: error });
  }
}

