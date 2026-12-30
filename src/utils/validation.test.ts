import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_STUDENT_PROFILE,
  FACULTY_CORE_COURSES,
  calculateKrejcieMorganSample,
  computeAverageCoreGradePoints,
  getTopRiasecCode,
  gradeLetterToPoints,
  validateAppendixASurvey,
  validateStudentAssessment,
  StudentAssessmentForm,
} from './validation';

const validStudentProfile: StudentAssessmentForm = {
  studentNumber: 'SLAU/24/BIT/0021',
  faculty: 'Faculty of Computing & Information Technology',
  programme: 'BSc in Computer Science',
  yearOfStudy: 3,
  cgpa: 4.1,
  coreGrades: {
    Algorithms: 'A',
    Databases: 'B+',
    Statistics: 'B',
  },
  skills: {
    'Data & Quantitative Analysis': 4,
    'Software & Systems Engineering': 5,
    'Financial & Business Acumen': 2,
    'Communication & Advocacy': 3,
    'Project Management & Leadership': 3,
    'Research & Critical Inquiry': 4,
    'Creative & Visual Design': 2,
    'Community & Client Engagement': 3,
  },
  interests: ['Software & Mobile Apps'],
  extracurriculars: ['ICT Innovation Club'],
  aspirations: 'Work as a software engineer at a Ugandan fintech or telecom.',
  riasecScores: { R: 4, I: 5, A: 2, S: 2, E: 3, C: 4 },
  privacyConsentAccepted: true,
};

test('gradeLetterToPoints and computeAverageCoreGradePoints calculate 5.0 scale accurately', () => {
  assert.equal(gradeLetterToPoints('A'), 5.0);
  assert.equal(gradeLetterToPoints('B+'), 4.5);
  assert.equal(computeAverageCoreGradePoints({ c1: 'A', c2: 'B+', c3: 'B' }), 4.5);
});

test('getTopRiasecCode returns descending 3-letter Holland code', () => {
  assert.equal(
    getTopRiasecCode({ R: 4, I: 5, A: 1, S: 2, E: 3, C: 4 }),
    'IRC',
  );
});

test('validateStudentAssessment accepts valid profile and rejects missing DPPA consent or invalid CGPA', () => {
  assert.equal(validateStudentAssessment(validStudentProfile).valid, true);

  const missingConsent = validateStudentAssessment({
    ...validStudentProfile,
    privacyConsentAccepted: false,
  });
  assert.equal(missingConsent.valid, false);
  assert.ok(missingConsent.errors.privacyConsentAccepted);

  const invalidCgpa = validateStudentAssessment({
    ...validStudentProfile,
    cgpa: 5.8,
  });
  assert.equal(invalidCgpa.valid, false);
  assert.ok(invalidCgpa.errors.cgpa);
});

test('validateAppendixASurvey validates required fields and consent', () => {
  const validResult = validateAppendixASurvey({
    respondentRole: 'Student',
    faculty: 'Faculty of Business & Management Sciences',
    yearOfStudy: 3,
    cgpaBand: '3.50 – 3.99',
    receivedGuidance: 'Once or twice',
    satisfactionRating: 4,
    placementChallenge: 'Limited awareness of graduate trainee deadlines.',
    desiredSupport: 'Automated skill gap diagnosis.',
    privacyConsent: true,
  });
  assert.equal(validResult.valid, true);

  const invalidResult = validateAppendixASurvey({
    respondentRole: 'Student',
    faculty: '',
    yearOfStudy: 2,
    cgpaBand: '3.00 – 3.49',
    receivedGuidance: 'Never',
    satisfactionRating: 2,
    placementChallenge: 'No',
    desiredSupport: 'More',
    privacyConsent: false,
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.faculty);
  assert.ok(invalidResult.errors.privacyConsent);
});

test('calculateKrejcieMorganSample computes ~357 for N=5000 at 95% confidence', () => {
  const sample = calculateKrejcieMorganSample(5000);
  assert.ok(sample >= 355 && sample <= 375);
});

import { WORK_PLACEMENTS } from '../data/ugandaCareerDataset';
import { buildCareerRoadmap } from './roadmap';
import { buildReportFilename } from './careerReport';
import { buildSkillRadarData } from './skillChart';
import { isValidAlertEmail, matchPlacementsToAspirations } from './alerts';
import {
  buildSkillProgressionData,
  summarizeSkillGrowth,
} from './skillProgression';
import { buildRecommendedCourses } from './courses';
import { buildSkillMilestones, computeMilestoneProgress } from './milestones';
import { buildCareerComparison } from './compareCareers';
import {
  ALUMNI_MENTORS,
  filterMentors,
  resolveDefaultMentorFilter,
  validateMentorFeedbackInput,
  validateMentorRequestInput,
} from './mentors';
import { buildLearningPathSummary } from './learningPath';
import {
  buildSurveyCsvFilename,
  buildSurveyHistoryCsv,
  escapeCsvCell,
} from './surveyExport';

test('buildCareerRoadmap creates 5 sequential stages from current studies to placement', () => {
  const roadmap = buildCareerRoadmap(
    validStudentProfile,
    {
      careerPathId: 'software-data-eng',
      careerPath: 'Software & Data Systems Engineer',
      sector: 'Information Technology & FinTech',
      hybridScore: 94.5,
      contentScore: 98.0,
      collaborativeScore: 90.0,
      knnCluster: 'ICT & Digital Economy',
      svmClass: 'Primary Match',
      svmScore: 94.0,
      annConfidence: 91.0,
      skillGaps: [
        {
          skill: 'Financial & Business Acumen',
          current: 2,
          required: 4,
          gap: 2,
        },
      ],
      matchedPlacements: ['nita-u-ict-intern', 'mtn-momo-eng'],
    },
    WORK_PLACEMENTS,
  );

  assert.equal(roadmap.length, 5);
  assert.equal(roadmap[0].stepNumber, '01');
  assert.equal(roadmap[0].status, 'Completed');
  assert.equal(roadmap[1].status, 'Active');
  assert.ok(roadmap[1].milestones[0].includes('Financial & Business Acumen'));
  assert.equal(roadmap[4].stepNumber, '05');
  assert.ok(roadmap[4].title.includes('Software & Data Systems Engineer'));
});

test('buildReportFilename produces clean offline PDF filename', () => {
  assert.equal(buildReportFilename('SLAU/23/BIT/0142'), 'SLAU_Career_Report_SLAU_23_BIT_0142.pdf');
  assert.equal(buildReportFilename('   '), 'SLAU_Career_Report_Student.pdf');
});

test('buildSkillRadarData maps all 8 skill dimensions and target career requirements', () => {
  const radarData = buildSkillRadarData(validStudentProfile.skills, 'software-data-eng');
  assert.equal(radarData.length, 8);
  const softwareAxis = radarData.find((d) => d.skill === 'Software & Systems Engineering');
  assert.ok(softwareAxis);
  assert.equal(softwareAxis.student, 5);
  assert.ok(softwareAxis.required >= 4);
});

test('isValidAlertEmail and matchPlacementsToAspirations filter opportunities accurately', () => {
  assert.equal(isValidAlertEmail('student@slau.ac.ug'), true);
  assert.equal(isValidAlertEmail('invalid-email'), false);
  const fintechMatches = matchPlacementsToAspirations(
    'Software engineering in Ugandan fintech or telecom systems',
    WORK_PLACEMENTS,
  );
  assert.ok(fintechMatches.length >= 1);
  assert.ok(
    fintechMatches.some(
      (p) =>
        p.title.toLowerCase().includes('software') ||
        p.sector.toLowerCase().includes('technology') ||
        p.organization.toLowerCase().includes('mtn'),
    ),
  );
});

test('buildSkillProgressionData orders survey history chronologically and summarizeSkillGrowth calculates deltas', () => {
  const points = buildSkillProgressionData([
    {
      id: 2,
      respondentRole: 'Student',
      faculty: 'Faculty of Computing & Information Technology',
      yearOfStudy: 3,
      cgpaBand: '3.50 – 3.99',
      receivedGuidance: 'Yes, regularly',
      satisfactionRating: 4,
      placementChallenge: 'Portfolio verification',
      desiredSupport: 'Internship matching',
      skillRatings: {
        'Data & Quantitative Analysis': 4.5,
        'Software & Systems Engineering': 5.0,
        'Communication & Advocacy': 4.0,
        'Project Management & Leadership': 4.0,
      },
      createdAt: '2026-03-15T10:00:00Z',
    },
    {
      id: 1,
      respondentRole: 'Student',
      faculty: 'Faculty of Computing & Information Technology',
      yearOfStudy: 3,
      cgpaBand: '3.50 – 3.99',
      receivedGuidance: 'Once or twice',
      satisfactionRating: 3,
      placementChallenge: 'Limited guidance',
      desiredSupport: 'Skill gap plan',
      skillRatings: {
        'Data & Quantitative Analysis': 3.0,
        'Software & Systems Engineering': 4.0,
        'Communication & Advocacy': 3.0,
        'Project Management & Leadership': 2.5,
      },
      createdAt: '2026-01-20T10:00:00Z',
    },
  ]);

  assert.equal(points.length, 2);
  assert.equal(points[0].dataAnalysis, 3);
  assert.equal(points[1].dataAnalysis, 4.5);

  const summary = summarizeSkillGrowth(points);
  const dataSummary = summary.find((s) => s.key === 'Data & Quantitative Analysis');
  assert.ok(dataSummary);
  assert.equal(dataSummary.latest, 4.5);
  assert.equal(dataSummary.delta, 1.5);
});

test('buildRecommendedCourses prioritizes courses matching detected skill gaps', () => {
  const courses = buildRecommendedCourses(
    'software-data-eng',
    validStudentProfile.skills,
    [
      {
        skill: 'Financial & Business Acumen',
        current: 2,
        required: 4,
        gap: 2,
      },
    ],
  );
  assert.ok(courses.length >= 4);
  assert.equal(courses[0].priority, 'Skill Gap');
  assert.equal(courses[0].targetSkill, 'Financial & Business Acumen');
});

test('buildSkillMilestones and computeMilestoneProgress track benchmark and manual completions', () => {
  const initial = buildSkillMilestones(validStudentProfile.skills, 'business-data-analyst');
  assert.equal(initial.length, 8);
  const baseProgress = computeMilestoneProgress(initial);
  assert.ok(baseProgress.completedCount < 8);

  const gapSkill = initial.find((m) => !m.completed);
  assert.ok(gapSkill);
  const updated = buildSkillMilestones(
    validStudentProfile.skills,
    'business-data-analyst',
    new Set([gapSkill.id]),
  );
  const updatedProgress = computeMilestoneProgress(updated);
  assert.equal(updatedProgress.completedCount, baseProgress.completedCount + 1);
});

test('buildCareerComparison outputs side-by-side skill requirements vs current profile', () => {
  const leftRec = {
    careerPathId: 'software-data-eng',
    careerPath: 'Software & Data Systems Engineer',
    sector: 'Information Technology & FinTech',
    hybridScore: 94.5,
    contentScore: 96,
    collaborativeScore: 92,
    knnCluster: 'ICT & Digital Economy',
    svmClass: 'Primary Match',
    svmScore: 93,
    annConfidence: 91,
    skillGaps: [],
    matchedPlacements: [],
  };
  const rightRec = {
    careerPathId: 'business-data-analyst',
    careerPath: 'Business Intelligence & Financial Analyst',
    sector: 'Banking, Insurance & Advisory',
    hybridScore: 76.2,
    contentScore: 78,
    collaborativeScore: 74,
    knnCluster: 'Finance, Risk & Analytics',
    svmClass: 'Secondary Fit',
    svmScore: 75,
    annConfidence: 73,
    skillGaps: [],
    matchedPlacements: [],
  };

  const comparison = buildCareerComparison(validStudentProfile.skills, leftRec, rightRec);
  assert.equal(comparison.rows.length, 8);
  const financeRow = comparison.rows.find((r) => r.skill === 'Financial & Business Acumen');
  assert.ok(financeRow);
  assert.equal(financeRow.current, 2);
  assert.equal(financeRow.leftRequired, 2);
  assert.equal(financeRow.rightRequired, 5);
  assert.equal(financeRow.leftDelta, 0);
  assert.equal(financeRow.rightDelta, -3);
});

test('buildLearningPathSummary maps Coursera and LinkedIn Learning courses to identified skill gaps', () => {
  const summary = buildLearningPathSummary(
    validStudentProfile.skills,
    'business-data-analyst',
  );
  assert.ok(summary.gapCount >= 2);
  const financeGroup = summary.groups.find((g) => g.skill === 'Financial & Business Acumen');
  assert.ok(financeGroup);
  assert.equal(financeGroup.isGap, true);
  assert.equal(financeGroup.gap, 3);
  assert.ok(financeGroup.courses.some((c) => c.platform === 'Coursera'));
  assert.ok(financeGroup.courses.some((c) => c.platform === 'LinkedIn Learning'));

  const firstCourseId = financeGroup.courses[0].id;
  const completedSummary = buildLearningPathSummary(
    validStudentProfile.skills,
    'business-data-analyst',
    new Set([firstCourseId]),
  );
  assert.equal(completedSummary.completedCourses, 1);
  assert.ok(completedSummary.remainingHours < summary.totalHours);
});

test('filterMentors, resolveDefaultMentorFilter, and validateMentorRequestInput behave accurately', () => {
  const defaultFilter = resolveDefaultMentorFilter('ICT & Digital Economy', 'software-data-eng');
  assert.equal(defaultFilter.cluster, 'ICT & Digital Economy');

  const ictMentors = filterMentors(ALUMNI_MENTORS, {
    cluster: 'ICT & Digital Economy',
    prioritizedCareerPathId: 'software-data-eng',
  });
  assert.ok(ictMentors.length >= 2);
  assert.ok(ictMentors.every((m) => m.cluster === 'ICT & Digital Economy'));

  const mtnSearch = filterMentors(ALUMNI_MENTORS, {
    cluster: 'All',
    query: 'MTN',
  });
  assert.equal(mtnSearch.length, 1);
  assert.equal(mtnSearch[0].name, 'Grace Namukasa');

  assert.equal(
    validateMentorRequestInput({
      mentorId: ictMentors[0].id,
      goalNote: 'Too short',
      preferredFormat: '30-min Virtual Google Meet',
    }).valid,
    false,
  );
  assert.equal(
    validateMentorRequestInput({
      mentorId: ictMentors[0].id,
      goalNote: 'Looking for guidance on my Year 3 industrial training portfolio in Kampala.',
      preferredFormat: '30-min Virtual Google Meet',
    }).valid,
    true,
  );
});

test('escapeCsvCell and buildSurveyHistoryCsv format chronological spreadsheet output safely', () => {
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(buildSurveyCsvFilename('SLAU/23/BIT/0142'), 'SLAU_Survey_History_SLAU_23_BIT_0142.csv');

  const csv = buildSurveyHistoryCsv([
    {
      id: 2,
      respondentRole: 'Student',
      faculty: 'Faculty of Computing & Information Technology',
      yearOfStudy: 3,
      cgpaBand: '3.50 – 3.99',
      receivedGuidance: 'Yes, regularly',
      satisfactionRating: 5,
      placementChallenge: 'Interview prep, Kampala',
      desiredSupport: 'Alumni mentor matching',
      skillRatings: {
        'Data & Quantitative Analysis': 4.5,
        'Software & Systems Engineering': 5,
        'Communication & Advocacy': 4,
        'Project Management & Leadership': 4,
      },
      createdAt: '2026-03-10T09:00:00Z',
    },
    {
      id: 1,
      respondentRole: 'Student',
      faculty: 'Faculty of Computing & Information Technology',
      yearOfStudy: 3,
      cgpaBand: '3.50 – 3.99',
      receivedGuidance: 'Once or twice',
      satisfactionRating: 3,
      placementChallenge: 'Limited guidance',
      desiredSupport: 'Skill gap plan',
      skillRatings: {
        'Data & Quantitative Analysis': 3,
        'Software & Systems Engineering': 4,
        'Communication & Advocacy': 3,
        'Project Management & Leadership': 3,
      },
      createdAt: '2026-01-15T09:00:00Z',
    },
  ]);

  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('Submission #,Submitted At,Respondent Role'));
  assert.ok(lines[1].startsWith('1,2026-01-15'));
  assert.ok(lines[2].startsWith('2,2026-03-10'));
  assert.ok(lines[2].includes('"Interview prep, Kampala"'));
});

import {
  predictTopCareerSkills,
} from './predictedSkills';
import {
  resolveInterviewCareerPath,
  summarizeMockInterview,
  validateInterviewAnswer,
} from './mockInterview';

test('validateMentorFeedbackInput enforces 1-5 rating and testimonial length', () => {
  const validMentorId = ALUMNI_MENTORS[0].id;
  assert.equal(
    validateMentorFeedbackInput({
      mentorId: validMentorId,
      rating: 6,
      testimonial: 'Great advice for preparing my technical portfolio.',
    }).valid,
    false,
  );
  assert.equal(
    validateMentorFeedbackInput({
      mentorId: validMentorId,
      rating: 5,
      testimonial: 'Too short',
    }).valid,
    false,
  );
  assert.equal(
    validateMentorFeedbackInput({
      mentorId: validMentorId,
      rating: 5,
      testimonial: 'Grace reviewed my REST API repository and helped me tailor my MTN MoMo application.',
    }).valid,
    true,
  );
});

test('predictTopCareerSkills ranks top 3 career skills using historical survey trend slopes', () => {
  const baseline = predictTopCareerSkills({
    careerPathId: 'software-data-eng',
    currentSkills: validStudentProfile.skills,
    surveyHistory: [],
  });
  assert.equal(baseline.hasTrendData, false);
  assert.equal(baseline.topSkills.length, 3);
  assert.equal(baseline.topSkills[0].rank, 1);

  const trended = predictTopCareerSkills({
    careerPathId: 'software-data-eng',
    currentSkills: validStudentProfile.skills,
    surveyHistory: [
      {
        id: 1,
        respondentRole: 'Student',
        faculty: 'Faculty of Computing & Information Technology',
        yearOfStudy: 3,
        cgpaBand: '4.00 – 4.49',
        receivedGuidance: 'Once or twice',
        satisfactionRating: 3,
        placementChallenge: 'Portfolio building',
        desiredSupport: 'Technical prep',
        skillRatings: {
          'Data & Quantitative Analysis': 2.5,
          'Software & Systems Engineering': 3.5,
          'Communication & Advocacy': 3.0,
          'Project Management & Leadership': 3.0,
        },
        createdAt: '2026-01-15T10:00:00Z',
      },
      {
        id: 2,
        respondentRole: 'Student',
        faculty: 'Faculty of Computing & Information Technology',
        yearOfStudy: 3,
        cgpaBand: '4.00 – 4.49',
        receivedGuidance: 'Yes, regularly',
        satisfactionRating: 4,
        placementChallenge: 'Portfolio building',
        desiredSupport: 'Technical prep',
        skillRatings: {
          'Data & Quantitative Analysis': 4.5,
          'Software & Systems Engineering': 5.0,
          'Communication & Advocacy': 3.2,
          'Project Management & Leadership': 3.5,
        },
        createdAt: '2026-03-10T10:00:00Z',
      },
    ],
  });

  assert.equal(trended.hasTrendData, true);
  assert.equal(trended.surveyCount, 2);
  assert.equal(trended.topSkills.length, 3);
  const topNames = trended.topSkills.map((s) => s.skill);
  assert.ok(topNames.includes('Data & Quantitative Analysis'));
  assert.ok(topNames.includes('Software & Systems Engineering'));
  const dataSkill = trended.topSkills.find((s) => s.skill === 'Data & Quantitative Analysis');
  assert.ok(dataSkill);
  assert.equal(dataSkill.trendDelta, 2);
  assert.equal(dataSkill.trajectory, 'Rising Trend');
});

test('mockInterview helpers resolve matched career path, validate answers, and compute readiness summary', () => {
  const matched = resolveInterviewCareerPath({
    topCareerPath: 'Business Intelligence & Financial Analyst',
    faculty: 'Faculty of Computing & Information Technology',
  });
  assert.equal(matched.id, 'business-data-analyst');

  assert.equal(validateInterviewAnswer('Too short').valid, false);
  assert.equal(
    validateInterviewAnswer(
      'I would audit the SQL reconciliation logs first, isolate failing records, and notify the lead engineer.',
    ).valid,
    true,
  );

  const summary = summarizeMockInterview([
    {
      question: {
        index: 1,
        competency: 'Data Quality',
        scenario: 'Scenario 1',
        question: 'Question 1',
        hint: 'Hint 1',
      },
      answer: 'Answer 1',
      feedback: {
        questionIndex: 1,
        score: 8,
        strengths: ['Clear root-cause debugging'],
        improvements: ['Quantify latency impact'],
        feedbackSummary: 'Solid analytical approach.',
        suggestedPhrase: 'I reduced reconciliation lag by 30%.',
      },
    },
    {
      question: {
        index: 2,
        competency: 'Stakeholder Communication',
        scenario: 'Scenario 2',
        question: 'Question 2',
        hint: 'Hint 2',
      },
      answer: 'Answer 2',
      feedback: {
        questionIndex: 2,
        score: 9,
        strengths: ['Structured STAR communication'],
        improvements: ['Mention SLA timelines'],
        feedbackSummary: 'Strong executive framing.',
        suggestedPhrase: 'I updated product leads within 15 minutes.',
      },
    },
    {
      question: {
        index: 3,
        competency: 'Security & Compliance',
        scenario: 'Scenario 3',
        question: 'Question 3',
        hint: 'Hint 3',
      },
      answer: 'Answer 3',
      feedback: {
        questionIndex: 3,
        score: 7,
        strengths: ['Uganda DPPA awareness'],
        improvements: ['Detail audit logging'],
        feedbackSummary: 'Good compliance mindset.',
        suggestedPhrase: 'I masked PII prior to export.',
      },
    },
  ]);

  assert.equal(summary.averageScore, 8);
  assert.equal(summary.readinessBand, 'Interview Ready');
  assert.equal(summary.topStrengths.length, 3);
  assert.equal(summary.keyFocusAreas.length, 3);
});

test('EMPTY_STUDENT_PROFILE starts empty and fails validation with clear per-field guidance', () => {
  assert.equal(EMPTY_STUDENT_PROFILE.studentNumber, '');
  assert.equal(EMPTY_STUDENT_PROFILE.faculty, '');
  assert.equal(EMPTY_STUDENT_PROFILE.programme, '');
  assert.equal(EMPTY_STUDENT_PROFILE.yearOfStudy, 0);
  assert.equal(EMPTY_STUDENT_PROFILE.cgpa, 0);
  assert.equal(EMPTY_STUDENT_PROFILE.interests.length, 0);
  assert.equal(EMPTY_STUDENT_PROFILE.aspirations, '');
  assert.equal(EMPTY_STUDENT_PROFILE.privacyConsentAccepted, false);
  assert.equal(getTopRiasecCode(EMPTY_STUDENT_PROFILE.riasecScores), '---');

  const res = validateStudentAssessment(EMPTY_STUDENT_PROFILE);
  assert.equal(res.valid, false);
  assert.ok(res.errors.faculty);
  assert.ok(res.errors.programme);
  assert.ok(res.errors.yearOfStudy);
  assert.ok(res.errors.cgpa);
  assert.ok(res.errors.skills);
  assert.ok(res.errors.riasecScores);
  assert.ok(res.errors.interests);
  assert.ok(res.errors.aspirations);
  assert.ok(res.errors.privacyConsentAccepted);

  // Faculty core courses map has 3 core courses per faculty and rejects empty grades once faculty is picked
  assert.equal(Object.keys(FACULTY_CORE_COURSES).length, 5);
  const partialWithFaculty = validateStudentAssessment({
    ...validStudentProfile,
    coreGrades: {
      'Data Structures & Algorithms': 'A',
      'Database Management Systems': '',
      'Research Methods & Statistics': 'B',
    },
  });
  assert.equal(partialWithFaculty.valid, false);
  assert.ok(partialWithFaculty.errors.coreGrades);
});

import {
  computeApplicationPipelineCounts,
  computeLogbookTotalHours,
  isValidApplicationStage,
  validateEmployerEvaluation,
  validateIntroLetterInput,
  validateLogbookEntry,
} from './applications';
import {
  buildAccreditationCsv,
  evaluateStudentRiskFlags,
  slugifyPlacementTitle,
  summarizeFacultyReadiness,
  validateNewPlacementInput,
} from './directorate';
import {
  buildProfilePatchFromTranscript,
  mapFacultyAndProgrammeToCanonical,
  normalizeExtractedGrade,
  validateTranscriptFilePayload,
} from './transcriptParser';
import {
  formatCoverLetterPlainText,
  formatCvPlainText,
  validateCvPackageEdit,
} from './cvBuilder';
import { buildIntroLetterReference } from './introductionLetter';

test('application pipeline counts, logbook validation, and employer evaluation rules work cleanly', () => {
  assert.equal(isValidApplicationStage('Introduction Letter Requested'), true);
  assert.equal(isValidApplicationStage('UnknownStage'), false);

  const counts = computeApplicationPipelineCounts([
    {
      id: 1,
      placementId: 'nita-u-ict-intern',
      title: 'Software Intern',
      organization: 'NITA-U',
      location: 'Kampala',
      sector: 'ICT',
      stage: 'Saved',
      supervisorName: '',
      supervisorEmail: '',
      startDate: '',
      endDate: '',
      notes: '',
      supervisorToken: 'tok-1',
      letterGeneratedAt: null,
      updatedAt: null,
      createdAt: null,
    },
    {
      id: 2,
      placementId: 'mtn-momo-eng',
      title: 'FinTech Placement',
      organization: 'MTN Uganda',
      location: 'Kampala',
      sector: 'FinTech',
      stage: 'Placed',
      supervisorName: 'Eng. Kato',
      supervisorEmail: 'kato@mtn.co.ug',
      startDate: '2026-06-01',
      endDate: '2026-08-30',
      notes: '',
      supervisorToken: 'tok-2',
      letterGeneratedAt: '2026-05-01T10:00:00Z',
      updatedAt: null,
      createdAt: null,
    },
  ]);

  assert.equal(counts.total, 2);
  assert.equal(counts.Saved, 1);
  assert.equal(counts.Placed, 1);
  assert.equal(counts.active, 2);

  assert.equal(
    validateLogbookEntry({
      weekNumber: 1,
      tasksCompleted: 'Too short',
      skillsApplied: 'SQL',
      hoursLogged: 40,
    }).valid,
    false,
  );
  assert.equal(
    validateLogbookEntry({
      weekNumber: 2,
      tasksCompleted: 'Built automated merchant reconciliation SQL queries and tested endpoints.',
      skillsApplied: 'SQL, Python',
      hoursLogged: 40,
    }).valid,
    true,
  );

  const logStats = computeLogbookTotalHours([
    {
      id: 1,
      applicationId: 2,
      weekNumber: 1,
      tasksCompleted: 'Week 1 onboarding tasks completed cleanly.',
      skillsApplied: 'Linux',
      hoursLogged: 36,
      supervisorStatus: 'Approved',
      supervisorComment: 'Well done.',
      reviewedAt: null,
      createdAt: null,
    },
    {
      id: 2,
      applicationId: 2,
      weekNumber: 2,
      tasksCompleted: 'Week 2 REST API debugging completed.',
      skillsApplied: 'Python',
      hoursLogged: 40,
      supervisorStatus: 'Pending',
      supervisorComment: '',
      reviewedAt: null,
      createdAt: null,
    },
  ]);
  assert.equal(logStats.totalHours, 76);
  assert.equal(logStats.approvedWeeks, 1);
  assert.equal(logStats.pendingWeeks, 1);

  assert.equal(
    validateEmployerEvaluation({
      supervisorName: 'Grace',
      supervisorRole: 'Engineering Lead',
      organization: 'MTN Uganda',
      attendanceRating: 5,
      technicalRating: 6,
      teamworkRating: 4,
      feedbackSummary: 'Strong learner during industrial attachment.',
    }).valid,
    false,
  );
  assert.equal(
    validateEmployerEvaluation({
      supervisorName: 'Grace Namukasa',
      supervisorRole: 'Engineering Lead',
      organization: 'MTN Uganda',
      attendanceRating: 5,
      technicalRating: 5,
      teamworkRating: 4,
      feedbackSummary: 'Consistently delivered API features on schedule and collaborated well.',
    }).valid,
    true,
  );

  assert.equal(
    validateIntroLetterInput({
      studentName: 'Amina Nabwire',
      studentNumber: 'SLAU/23/BIT/0142',
      faculty: 'Faculty of Computing & Information Technology',
      programme: 'BSc in Information Technology',
      organization: 'MTN Uganda',
      recipientTitle: 'Human Resource Manager',
      startDate: '2026-06-01',
      endDate: '2026-08-31',
    }).valid,
    true,
  );
  assert.equal(buildIntroLetterReference('SLAU/23/BIT/0142').startsWith('SLAU/IT/'), true);
});

test('Directorate risk flagging, faculty readiness summaries, accreditation CSV, and placement validation work accurately', () => {
  const cohort = [
    {
      userId: 1,
      displayName: 'Student One',
      email: 's1@slau.ac.ug',
      studentNumber: 'SLAU/23/BIT/0001',
      faculty: 'Faculty of Computing & Information Technology',
      programme: 'BSc in Information Technology',
      yearOfStudy: 3,
      cgpa: 2.55,
      topCareerPath: 'Software & Data Systems Engineer',
      criticalGapCount: 2,
      trackedApplicationsCount: 0,
      placedCount: 0,
      updatedAt: '2026-04-01T10:00:00Z',
    },
    {
      userId: 2,
      displayName: 'Student Two',
      email: 's2@slau.ac.ug',
      studentNumber: 'SLAU/23/BBA/0002',
      faculty: 'Faculty of Business & Management Sciences',
      programme: 'BSc in Accounting & Finance',
      yearOfStudy: 4,
      cgpa: 4.1,
      topCareerPath: 'Business Intelligence & Financial Analyst',
      criticalGapCount: 0,
      trackedApplicationsCount: 2,
      placedCount: 1,
      updatedAt: '2026-04-01T10:00:00Z',
    },
  ];

  const flagged = evaluateStudentRiskFlags(cohort[0]);
  assert.equal(flagged.isAtRisk, true);
  assert.equal(flagged.readinessStatus, 'Flagged');
  assert.equal(flagged.riskReasons.length, 3);

  const placed = evaluateStudentRiskFlags(cohort[1]);
  assert.equal(placed.isAtRisk, false);
  assert.equal(placed.readinessStatus, 'Placed');

  const summaries = summarizeFacultyReadiness(cohort);
  assert.equal(summaries.length, 5);
  const itSummary = summaries.find((f) => f.faculty.includes('Computing'));
  assert.ok(itSummary);
  assert.equal(itSummary.registeredStudents, 1);
  assert.equal(itSummary.flaggedCount, 1);

  const csv = buildAccreditationCsv(summaries, cohort);
  assert.ok(csv.includes('Faculty Readiness Summary'));
  assert.ok(csv.includes('Student Readiness Record'));
  assert.ok(csv.includes('SLAU/23/BIT/0001'));

  assert.equal(
    validateNewPlacementInput({
      title: 'Junior Cloud Intern',
      organization: 'NITA-U',
      location: 'Kololo, Kampala',
      sector: 'Public Sector ICT',
      type: 'Internship',
      careerPathIds: ['software-data-eng'],
      duration: '4 Months',
      stipendUgx: 'UGX 700,000 / month',
      minCgpa: 3.0,
      requiredSkills: ['Linux', 'PostgreSQL'],
      applicationWindow: 'June 2026',
      portalUrl: 'https://www.nita.go.ug/careers',
      summary: 'Hands-on public sector infrastructure internship in Kampala.',
    }).valid,
    true,
  );
  assert.ok(slugifyPlacementTitle('Cloud Intern', 'NITA-U').startsWith('nita-u-cloud-intern'));
});

test('transcript parser validates uploads and normalizes SLAU faculty, programme, grades, and profile patch', () => {
  assert.equal(
    validateTranscriptFilePayload({
      mimeType: 'text/plain',
      dataBase64: 'SGVsbG8=',
    }).valid,
    false,
  );
  assert.equal(
    validateTranscriptFilePayload({
      mimeType: 'image/png',
      dataBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAE=',
    }).valid,
    true,
  );

  assert.equal(normalizeExtractedGrade('A+'), 'A');
  assert.equal(normalizeExtractedGrade('B+'), 'B+');
  assert.equal(normalizeExtractedGrade('F'), 'D');

  const mapped = mapFacultyAndProgrammeToCanonical(
    'Computing and IT',
    'Bachelor of Software Engineering',
  );
  assert.equal(mapped.faculty, 'Faculty of Computing & Information Technology');
  assert.equal(mapped.programme, 'Bachelor of Software Engineering');

  const patched = buildProfilePatchFromTranscript(
    {
      studentNumber: 'SLAU/24/BSE/0419',
      faculty: 'Computing & Information Technology',
      programme: 'Software Engineering',
      yearOfStudy: 3,
      cgpa: 4.28,
      coreGrades: [
        { course: 'Data Structures and Algorithms', grade: 'A' },
        { course: 'Database Systems', grade: 'B+' },
        { course: 'Research Methods', grade: 'A-' },
      ],
    },
    EMPTY_STUDENT_PROFILE,
  );

  assert.equal(patched.nextForm.studentNumber, 'SLAU/24/BSE/0419');
  assert.equal(patched.nextForm.faculty, 'Faculty of Computing & Information Technology');
  assert.equal(patched.nextForm.programme, 'Bachelor of Software Engineering');
  assert.equal(patched.nextForm.yearOfStudy, 3);
  assert.equal(patched.nextForm.cgpa, 4.28);
  assert.equal(patched.nextForm.coreGrades['Data Structures & Algorithms'], 'A');
  assert.equal(patched.nextForm.coreGrades['Database Management Systems'], 'B+');
  assert.equal(patched.nextForm.coreGrades['Research Methods & Statistics'], 'B+');
});

test('CV and cover letter builders validate edits and format ATS plain text cleanly', () => {
  const pkg = {
    careerTarget: 'Software & Data Systems Engineer',
    organizationTarget: 'MTN Uganda',
    headline: 'Finalist BSc IT Candidate | Python, PostgreSQL & FinTech APIs',
    professionalSummary:
      'St. Lawrence University Year 3 Information Technology candidate with 4.15 CGPA and hands-on SQL and Python project delivery.',
    coreCompetencies: ['Python & FastAPI', 'PostgreSQL Schema Design', 'REST API Testing'],
    academicHighlights: ['4.15 / 5.00 Cumulative GPA across 3 core computing courses'],
    projectAndLeadershipBullets: ['Led ICT Innovation Club peer coding clinic for 40 students'],
    coverLetterSubject: 'Application for FinTech & Mobile Money API Industrial Placement',
    coverLetterSalutation: 'Dear Hiring Team at MTN Uganda,',
    coverLetterParagraphs: [
      'I am writing to express strong interest in joining MTN Uganda MoMo Engineering.',
      'My academic background at St. Lawrence University prepared me with strong database and Python skills.',
    ],
    closingSignOff: 'Yours sincerely,',
  };

  assert.equal(validateCvPackageEdit(pkg).valid, true);
  const cvText = formatCvPlainText(pkg, validStudentProfile, 'Amina Nabwire', 'amina@slau.ac.ug');
  assert.ok(cvText.includes('AMINA NABWIRE'));
  assert.ok(cvText.includes('PROFESSIONAL SUMMARY'));

  const letterText = formatCoverLetterPlainText(
    pkg,
    validStudentProfile,
    'Amina Nabwire',
    'amina@slau.ac.ug',
  );
  assert.ok(letterText.includes('RE: Application for FinTech'));
  assert.ok(letterText.includes('Dear Hiring Team at MTN Uganda'));
});

