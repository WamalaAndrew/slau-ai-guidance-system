import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMentorshipIcsContent, resolveSlotStartDate } from './calendar';
import {
  buildIndustrialTrainingGradeCsv,
  computeTotalTrainingScore,
  computeWorkplaceScoreFromEval,
  scoreToSlauGrade,
  validateAcademicAssessmentInput,
} from './academicGrading';
import { summarizeVerifiedEvidence, validateEvidenceItem } from './evidence';
import { getDeadlineStatus, validatePartnerSubmissionInput } from './placementsMeta';
import {
  enqueueOfflineLogbook,
  readQueuedLogbooks,
  removeQueuedLogbook,
  StorageLike,
} from './offlineLogbookQueue';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('buildMentorshipIcsContent generates valid RFC 5545 calendar event with EAT conversion', () => {
  const parsed = resolveSlotStartDate('2026-06-18 15:00 EAT');
  assert.equal(parsed.toISOString(), '2026-06-18T12:00:00.000Z');

  const ics = buildMentorshipIcsContent(
    {
      mentorName: 'Grace Namukasa',
      organization: 'MTN Uganda',
      studentName: 'Amina Nakato',
      careerPathTitle: 'Software & Data Systems Engineer',
      preferredFormat: '30-min Virtual Google Meet',
      scheduledSlot: '2026-06-18 15:00 EAT',
      meetingLink: 'https://meet.google.com/abc-defg-hij',
      goalNote: 'REST API portfolio review',
    },
    new Date('2026-06-10T08:00:00Z'),
  );

  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /DTSTART:20260618T120000Z/);
  assert.match(ics, /DTEND:20260618T124500Z/);
  assert.match(ics, /Grace Namukasa/);
  assert.match(ics, /END:VCALENDAR/);
});

test('academic grading computes weighted totals, SLAU grades, validation, and CSV export', () => {
  const work40 = computeWorkplaceScoreFromEval({
    attendanceRating: 5,
    technicalRating: 4,
    teamworkRating: 4,
  });
  assert.ok(Math.abs(work40 - 34.7) < 0.05);

  const total = computeTotalTrainingScore({
    logbookScore: 36,
    workplaceEvalScore: work40,
    oralDefenseScore: 17,
  });
  assert.equal(total, 87.7);
  assert.equal(scoreToSlauGrade(total), 'A');
  assert.equal(scoreToSlauGrade(76), 'B+');
  assert.equal(scoreToSlauGrade(45), 'F');

  assert.equal(
    validateAcademicAssessmentInput({
      applicationId: 1,
      supervisorName: 'Dr. Joseph Ssemakula',
      faculty: 'Faculty of Computing & Information Technology',
      logbookScore: 35,
      workplaceEvalScore: 34,
      oralDefenseScore: 16,
    }).valid,
    true,
  );
  assert.equal(
    validateAcademicAssessmentInput({
      applicationId: 1,
      supervisorName: 'Dr. Ssemakula',
      faculty: 'Faculty of Computing & Information Technology',
      logbookScore: 45,
      workplaceEvalScore: 30,
      oralDefenseScore: 15,
    }).valid,
    false,
  );

  const csv = buildIndustrialTrainingGradeCsv([
    {
      studentName: 'Samuel Kato',
      studentNumber: 'SLAU/23/BIT/0142',
      faculty: 'Faculty of Computing & Information Technology',
      programme: 'BSc IT',
      organization: 'NITA-U',
      placementTitle: 'Systems Intern',
      loggedHours: 320,
      logbookScore: 36,
      workplaceEvalScore: 35,
      oralDefenseScore: 18,
      totalScore: 89,
      letterGrade: 'A',
      approvedForRegistrar: true,
      supervisorName: 'Dr. Ssemakula',
    },
  ]);
  assert.match(csv, /Approved for Registrar/);
  assert.match(csv, /89\.0,A/);
});

test('portfolio evidence validation rejects unsafe protocols and accepts valid links', () => {
  const bad = validateEvidenceItem({
    url: 'javascript:alert(1)',
    label: 'Malicious',
    kind: 'project',
  });
  assert.equal(bad.valid, false);

  const ok = validateEvidenceItem({
    url: 'https://github.com/slau-student/fintech-api',
    label: 'Mobile Money Reconciliation API',
    kind: 'project',
  });
  assert.equal(ok.valid, true);
  assert.ok(ok.normalized);

  const list = summarizeVerifiedEvidence({ 'course-sql': ok.normalized! });
  assert.equal(list.length, 1);
  assert.equal(list[0].targetId, 'course-sql');
});

test('placement deadline countdowns and partner submission validation classify states accurately', () => {
  const ref = new Date('2026-06-10T10:00:00Z');
  assert.equal(getDeadlineStatus('', ref).label, 'Rolling / Open Window');
  assert.equal(getDeadlineStatus('2026-06-08', ref).expired, true);
  assert.equal(getDeadlineStatus('2026-06-10', ref).label, 'Closes today');
  const soon = getDeadlineStatus('2026-06-15', ref);
  assert.equal(soon.urgent, true);
  assert.equal(soon.label, 'Closing in 5d');

  const check = validatePartnerSubmissionInput({
    title: 'Graduate Cloud Intern',
    organization: 'Centenary Technology Services',
    location: 'Kampala',
    sector: 'Information Technology',
    employerContactEmail: 'hr@centes.co.ug',
    applicationDeadline: '2026-07-15',
    minCgpa: 3.0,
    summary: 'Assist cloud infrastructure monitoring and relational database maintenance.',
    portalUrl: 'https://centes.co.ug/careers',
  });
  assert.equal(check.valid, true);
});

test('offline logbook queue stores, reads, and removes drafts cleanly', () => {
  const mem = createMemoryStorage();
  const afterAdd = enqueueOfflineLogbook(mem, {
    applicationId: 12,
    weekNumber: 3,
    tasksCompleted: 'Collected district M&E household baseline surveys using KoboToolbox.',
    skillsApplied: 'KoboToolbox, SPSS, Community Mobilisation',
    hoursLogged: 40,
  });
  assert.equal(afterAdd.length, 1);
  assert.equal(readQueuedLogbooks(mem).length, 1);

  const afterRemove = removeQueuedLogbook(mem, afterAdd[0].localId);
  assert.equal(afterRemove.length, 0);
  assert.equal(readQueuedLogbooks(mem).length, 0);
});
