import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('student'),
  privacyConsent: boolean('privacy_consent').notNull().default(false),
  consentTimestamp: timestamp('consent_timestamp'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const studentProfiles = pgTable('student_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  studentNumber: text('student_number').notNull().default(''),
  faculty: text('faculty').notNull(),
  programme: text('programme').notNull(),
  yearOfStudy: integer('year_of_study').notNull(),
  cgpa: doublePrecision('cgpa').notNull(),
  coreGrades: jsonb('core_grades').$type<Record<string, string>>().notNull(),
  skills: jsonb('skills').$type<Record<string, number>>().notNull(),
  interests: jsonb('interests').$type<string[]>().notNull(),
  extracurriculars: jsonb('extracurriculars').$type<string[]>().notNull(),
  aspirations: text('aspirations').notNull(),
  riasecScores: jsonb('riasec_scores').$type<Record<string, number>>().notNull(),
  privacyConsentAccepted: boolean('privacy_consent_accepted').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const careerRecommendations = pgTable('career_recommendations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  profileId: integer('profile_id').references(() => studentProfiles.id),
  careerPath: text('career_path').notNull(),
  sector: text('sector').notNull(),
  hybridScore: doublePrecision('hybrid_score').notNull(),
  contentScore: doublePrecision('content_score').notNull(),
  collaborativeScore: doublePrecision('collaborative_score').notNull(),
  knnCluster: text('knn_cluster').notNull(),
  svmClass: text('svm_class').notNull(),
  annConfidence: doublePrecision('ann_confidence').notNull(),
  skillGaps: jsonb('skill_gaps')
    .$type<Array<{ skill: string; current: number; required: number; gap: number }>>()
    .notNull(),
  matchedPlacements: jsonb('matched_placements').$type<string[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const savedPlacements = pgTable('saved_placements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  placementId: text('placement_id').notNull(),
  title: text('title').notNull(),
  organization: text('organization').notNull(),
  location: text('location').notNull(),
  sector: text('sector').notNull(),
  status: text('status').notNull().default('Saved'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const surveyResponses = pgTable('survey_responses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  respondentRole: text('respondent_role').notNull().default('Student'),
  faculty: text('faculty').notNull(),
  yearOfStudy: integer('year_of_study').notNull(),
  cgpaBand: text('cgpa_band').notNull(),
  receivedGuidance: text('received_guidance').notNull(),
  satisfactionRating: integer('satisfaction_rating').notNull(),
  placementChallenge: text('placement_challenge').notNull(),
  desiredSupport: text('desired_support').notNull(),
  skillRatings: jsonb('skill_ratings').$type<Record<string, number>>(),
  privacyConsent: boolean('privacy_consent').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const placementAlerts = pgTable('placement_alerts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  email: text('email').notNull(),
  aspirations: text('aspirations').notNull(),
  faculty: text('faculty').notNull().default(''),
  enabled: boolean('enabled').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const mentorRequests = pgTable('mentor_requests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  mentorId: text('mentor_id').notNull(),
  mentorName: text('mentor_name').notNull(),
  careerPathId: text('career_path_id').notNull(),
  cluster: text('cluster').notNull(),
  goalNote: text('goal_note').notNull(),
  preferredFormat: text('preferred_format').notNull(),
  status: text('status').notNull().default('Requested'),
  scheduledSlot: text('scheduled_slot').notNull().default(''),
  mentorReplyNote: text('mentor_reply_note').notNull().default(''),
  meetingLink: text('meeting_link').notNull().default(''),
  respondedAt: timestamp('responded_at'),
  rating: integer('rating'),
  testimonial: text('testimonial'),
  completedAt: timestamp('completed_at'),
  feedbackAt: timestamp('feedback_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const mentorProfiles = pgTable('mentor_profiles', {
  id: serial('id').primaryKey(),
  mentorSlug: text('mentor_slug').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  email: text('email').notNull().default(''),
  name: text('name').notNull(),
  graduationYear: integer('graduation_year').notNull(),
  programme: text('programme').notNull(),
  currentRole: text('current_role').notNull(),
  organization: text('organization').notNull(),
  location: text('location').notNull(),
  cluster: text('cluster').notNull(),
  careerPathId: text('career_path_id').notNull(),
  careerPathTitle: text('career_path_title').notNull(),
  availability: text('availability').notNull(),
  officeHoursSlots: jsonb('office_hours_slots').$type<string[]>().notNull().default([]),
  focusAreas: jsonb('focus_areas').$type<string[]>().notNull().default([]),
  bio: text('bio').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const workPlacements = pgTable('work_placements', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  organization: text('organization').notNull(),
  location: text('location').notNull(),
  sector: text('sector').notNull(),
  type: text('type').notNull(),
  careerPathIds: jsonb('career_path_ids').$type<string[]>().notNull(),
  duration: text('duration').notNull(),
  stipendUgx: text('stipend_ugx').notNull(),
  minCgpa: doublePrecision('min_cgpa').notNull(),
  requiredSkills: jsonb('required_skills').$type<string[]>().notNull(),
  applicationWindow: text('application_window').notNull(),
  applicationDeadline: text('application_deadline').notNull().default(''),
  approvalStatus: text('approval_status').notNull().default('approved'),
  employerContactEmail: text('employer_contact_email').notNull().default(''),
  source: text('source').notNull().default('directorate'),
  portalUrl: text('portal_url').notNull(),
  summary: text('summary').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdByUserId: integer('created_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
});

export const placementApplications = pgTable('placement_applications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  placementId: text('placement_id').notNull(),
  title: text('title').notNull(),
  organization: text('organization').notNull(),
  location: text('location').notNull(),
  sector: text('sector').notNull(),
  stage: text('stage').notNull().default('Saved'),
  supervisorName: text('supervisor_name').notNull().default(''),
  supervisorEmail: text('supervisor_email').notNull().default(''),
  startDate: text('start_date').notNull().default(''),
  endDate: text('end_date').notNull().default(''),
  notes: text('notes').notNull().default(''),
  supervisorToken: text('supervisor_token').notNull().unique(),
  letterGeneratedAt: timestamp('letter_generated_at'),
  updatedAt: timestamp('updated_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const internshipLogbooks = pgTable('internship_logbooks', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => placementApplications.id)
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  weekNumber: integer('week_number').notNull(),
  tasksCompleted: text('tasks_completed').notNull(),
  skillsApplied: text('skills_applied').notNull(),
  hoursLogged: integer('hours_logged').notNull(),
  supervisorStatus: text('supervisor_status').notNull().default('Pending'),
  supervisorComment: text('supervisor_comment').notNull().default(''),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const employerEvaluations = pgTable('employer_evaluations', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => placementApplications.id)
    .notNull()
    .unique(),
  supervisorName: text('supervisor_name').notNull(),
  supervisorRole: text('supervisor_role').notNull(),
  organization: text('organization').notNull(),
  attendanceRating: integer('attendance_rating').notNull(),
  technicalRating: integer('technical_rating').notNull(),
  teamworkRating: integer('teamwork_rating').notNull(),
  feedbackSummary: text('feedback_summary').notNull(),
  recommendForHire: boolean('recommend_for_hire').notNull().default(true),
  submittedAt: timestamp('submitted_at').defaultNow(),
});

export const studentProgress = pgTable('student_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  completedMilestonesByCareer: jsonb('completed_milestones_by_career')
    .$type<Record<string, string[]>>()
    .notNull(),
  completedCourseIds: jsonb('completed_course_ids').$type<string[]>().notNull(),
  evidenceById: jsonb('evidence_by_id')
    .$type<
      Record<
        string,
        {
          url: string;
          label: string;
          kind: 'certificate' | 'project' | 'endorsement';
          addedAt: string;
        }
      >
    >()
    .notNull()
    .default({}),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const academicAssessments = pgTable('academic_assessments', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => placementApplications.id)
    .notNull()
    .unique(),
  supervisorUserId: integer('supervisor_user_id')
    .references(() => users.id)
    .notNull(),
  supervisorName: text('supervisor_name').notNull(),
  faculty: text('faculty').notNull(),
  logbookScore: doublePrecision('logbook_score').notNull(),
  workplaceEvalScore: doublePrecision('workplace_eval_score').notNull(),
  oralDefenseScore: doublePrecision('oral_defense_score').notNull(),
  totalScore: doublePrecision('total_score').notNull(),
  letterGrade: text('letter_grade').notNull(),
  academicRemarks: text('academic_remarks').notNull().default(''),
  approvedForRegistrar: boolean('approved_for_registrar').notNull().default(false),
  gradedAt: timestamp('graded_at').defaultNow(),
});

export const roleInvitations = pgTable('role_invitations', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  role: text('role').notNull(),
  faculty: text('faculty').notNull().default(''),
  invitedByUserId: integer('invited_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
});

export const emailDispatchLogs = pgTable('email_dispatch_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  recipientEmail: text('recipient_email').notNull(),
  category: text('category').notNull(),
  subject: text('subject').notNull(),
  deliveryStatus: text('delivery_status').notNull(),
  provider: text('provider').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const mockInterviewSessions = pgTable('mock_interview_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  careerPathId: text('career_path_id').notNull(),
  careerPathTitle: text('career_path_title').notNull(),
  questions: jsonb('questions').$type<Array<Record<string, unknown>>>().notNull(),
  exchanges: jsonb('exchanges').$type<Array<Record<string, unknown>>>().notNull(),
  averageScore: doublePrecision('average_score').notNull(),
  readinessBand: text('readiness_band').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const placementNotifications = pgTable('placement_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  placementId: text('placement_id').notNull(),
  title: text('title').notNull(),
  organization: text('organization').notNull(),
  matchReason: text('match_reason').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(studentProfiles, {
    fields: [users.id],
    references: [studentProfiles.userId],
  }),
  placementAlert: one(placementAlerts, {
    fields: [users.id],
    references: [placementAlerts.userId],
  }),
  progress: one(studentProgress, {
    fields: [users.id],
    references: [studentProgress.userId],
  }),
  recommendations: many(careerRecommendations),
  savedPlacements: many(savedPlacements),
  placementApplications: many(placementApplications),
  surveyResponses: many(surveyResponses),
  chatMessages: many(chatMessages),
  mentorRequests: many(mentorRequests),
  mockInterviewSessions: many(mockInterviewSessions),
  placementNotifications: many(placementNotifications),
}));
