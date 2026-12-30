import { CAREER_PATHS, SKILL_DIMENSIONS } from '../data/ugandaCareerDataset';

export type LearningPlatform = 'Coursera' | 'LinkedIn Learning' | 'Google Skillshop' | 'edX';

export interface OnlineCourseResource {
  id: string;
  title: string;
  platform: LearningPlatform;
  partner: string;
  targetSkill: string;
  durationHours: number;
  level: 'Beginner' | 'Intermediate' | 'Applied';
  url: string;
  outcomeSummary: string;
}

export interface LearningPathGapGroup {
  skill: string;
  current: number;
  required: number;
  gap: number;
  isGap: boolean;
  courses: Array<OnlineCourseResource & { completed: boolean }>;
}

export interface LearningPathSummary {
  careerPathId: string;
  careerPathTitle: string;
  gapCount: number;
  totalCourses: number;
  completedCourses: number;
  completionPercent: number;
  remainingHours: number;
  totalHours: number;
  groups: LearningPathGapGroup[];
}

const ONLINE_SKILL_COURSE_CATALOG: Record<string, OnlineCourseResource[]> = {
  'Data & Quantitative Analysis': [
    {
      id: 'coursera-google-data-analytics',
      title: 'Ask Questions to Make Data-Driven Decisions',
      platform: 'Coursera',
      partner: 'Google Career Certificates',
      targetSkill: 'Data & Quantitative Analysis',
      durationHours: 18,
      level: 'Beginner',
      url: 'https://www.coursera.org/learn/ask-questions-make-decisions',
      outcomeSummary: 'Master structured spreadsheet modeling, SQL querying, and KPI analysis.',
    },
    {
      id: 'linkedin-powerbi-essential',
      title: 'Power BI Essential Training & Business Dashboards',
      platform: 'LinkedIn Learning',
      partner: 'LinkedIn Learning',
      targetSkill: 'Data & Quantitative Analysis',
      durationHours: 6,
      level: 'Applied',
      url: 'https://www.linkedin.com/learning/topics/power-bi',
      outcomeSummary: 'Build interactive executive dashboards from cleaned operational datasets.',
    },
    {
      id: 'coursera-ibm-python-data',
      title: 'Data Analysis with Python & Pandas',
      platform: 'Coursera',
      partner: 'IBM Skills Network',
      targetSkill: 'Data & Quantitative Analysis',
      durationHours: 15,
      level: 'Intermediate',
      url: 'https://www.coursera.org/learn/data-analysis-with-python',
      outcomeSummary: 'Automate exploratory statistics, regression checks, and data cleaning pipelines.',
    },
  ],
  'Software & Systems Engineering': [
    {
      id: 'coursera-meta-backend',
      title: 'APIs, Django & Production Web Architecture',
      platform: 'Coursera',
      partner: 'Meta Engineering',
      targetSkill: 'Software & Systems Engineering',
      durationHours: 20,
      level: 'Intermediate',
      url: 'https://www.coursera.org/learn/apis',
      outcomeSummary: 'Design authenticated REST APIs, relational schemas, and automated unit tests.',
    },
    {
      id: 'linkedin-git-devops',
      title: 'Git Essential Training & CI/CD Workflows',
      platform: 'LinkedIn Learning',
      partner: 'LinkedIn Learning',
      targetSkill: 'Software & Systems Engineering',
      durationHours: 5,
      level: 'Beginner',
      url: 'https://www.linkedin.com/learning/topics/git',
      outcomeSummary: 'Adopt clean branching, pull request reviews, and cloud deployment checklists.',
    },
  ],
  'Financial & Business Acumen': [
    {
      id: 'coursera-wharton-finance',
      title: 'Fundamentals of Quantitative Financial Modeling',
      platform: 'Coursera',
      partner: 'Wharton Online',
      targetSkill: 'Financial & Business Acumen',
      durationHours: 14,
      level: 'Intermediate',
      url: 'https://www.coursera.org/learn/wharton-quantitative-modeling',
      outcomeSummary: 'Build cash-flow forecasts, sensitivity models, and credit risk evaluations.',
    },
    {
      id: 'linkedin-financial-accounting',
      title: 'Financial Accounting & Corporate Budgeting Foundations',
      platform: 'LinkedIn Learning',
      partner: 'NASBA · LinkedIn Learning',
      targetSkill: 'Financial & Business Acumen',
      durationHours: 4,
      level: 'Beginner',
      url: 'https://www.linkedin.com/learning/topics/financial-accounting',
      outcomeSummary: 'Interpret balance sheets, P&L ratios, and procurement cost structures.',
    },
  ],
  'Communication & Advocacy': [
    {
      id: 'linkedin-executive-storytelling',
      title: 'Data Storytelling & Executive Stakeholder Briefings',
      platform: 'LinkedIn Learning',
      partner: 'LinkedIn Learning',
      targetSkill: 'Communication & Advocacy',
      durationHours: 4,
      level: 'Applied',
      url: 'https://www.linkedin.com/learning/topics/presentation-skills',
      outcomeSummary: 'Translate technical diagnostics into concise memos and stakeholder pitches.',
    },
    {
      id: 'coursera-technical-writing',
      title: 'Writing in the Sciences & Policy Advocacy',
      platform: 'Coursera',
      partner: 'Stanford Online',
      targetSkill: 'Communication & Advocacy',
      durationHours: 12,
      level: 'Intermediate',
      url: 'https://www.coursera.org/learn/sciwrite',
      outcomeSummary: 'Draft clear grant reports, project proposals, and user-facing documentation.',
    },
  ],
  'Project Management & Leadership': [
    {
      id: 'coursera-google-pm',
      title: 'Foundations of Project Management & Agile Execution',
      platform: 'Coursera',
      partner: 'Google Career Certificates',
      targetSkill: 'Project Management & Leadership',
      durationHours: 16,
      level: 'Beginner',
      url: 'https://www.coursera.org/learn/project-management-foundations',
      outcomeSummary: 'Scope milestones, manage delivery risk registers, and coordinate cross-functional teams.',
    },
    {
      id: 'linkedin-agile-scrum',
      title: 'Agile Foundations & Sprint Planning for Teams',
      platform: 'LinkedIn Learning',
      partner: 'PMI · LinkedIn Learning',
      targetSkill: 'Project Management & Leadership',
      durationHours: 5,
      level: 'Applied',
      url: 'https://www.linkedin.com/learning/topics/agile',
      outcomeSummary: 'Run structured standups, backlog grooming, and internship project retrospectives.',
    },
  ],
  'Research & Critical Inquiry': [
    {
      id: 'coursera-umich-survey',
      title: 'Questionnaire Design for Social & Market Research',
      platform: 'Coursera',
      partner: 'University of Michigan',
      targetSkill: 'Research & Critical Inquiry',
      durationHours: 12,
      level: 'Intermediate',
      url: 'https://www.coursera.org/learn/questionnaire-design',
      outcomeSummary: 'Design valid KoboToolbox instruments, sampling plans, and bias controls.',
    },
    {
      id: 'edx-impact-evaluation',
      title: 'Designing & Running Field Impact Evaluations',
      platform: 'edX',
      partner: 'MITx / J-PAL',
      targetSkill: 'Research & Critical Inquiry',
      durationHours: 14,
      level: 'Applied',
      url: 'https://www.edx.org/learn/data-analysis',
      outcomeSummary: 'Evaluate programme outcomes using baseline-endline evidence and tracer metrics.',
    },
  ],
  'Creative & Visual Design': [
    {
      id: 'coursera-calarts-uiux',
      title: 'Visual Elements of User Interface Design',
      platform: 'Coursera',
      partner: 'CalArts',
      targetSkill: 'Creative & Visual Design',
      durationHours: 14,
      level: 'Beginner',
      url: 'https://www.coursera.org/learn/visual-elements-user-interface-design',
      outcomeSummary: 'Apply grid systems, typographic hierarchy, and accessible colour contrast.',
    },
    {
      id: 'linkedin-figma-design-systems',
      title: 'Figma for UX/UI Prototyping & Design Handoff',
      platform: 'LinkedIn Learning',
      partner: 'LinkedIn Learning',
      targetSkill: 'Creative & Visual Design',
      durationHours: 6,
      level: 'Applied',
      url: 'https://www.linkedin.com/learning/topics/figma',
      outcomeSummary: 'Produce responsive mobile wireframes, component libraries, and interactive prototypes.',
    },
  ],
  'Community & Client Engagement': [
    {
      id: 'linkedin-client-discovery',
      title: 'Consultative Discovery & Stakeholder Trust Building',
      platform: 'LinkedIn Learning',
      partner: 'LinkedIn Learning',
      targetSkill: 'Community & Client Engagement',
      durationHours: 4,
      level: 'Applied',
      url: 'https://www.linkedin.com/learning/topics/customer-service',
      outcomeSummary: 'Conduct structured beneficiary interviews, requirements workshops, and follow-ups.',
    },
    {
      id: 'coursera-social-impact',
      title: 'Community Engagement & Participatory Development',
      platform: 'Coursera',
      partner: 'University of Cape Town',
      targetSkill: 'Community & Client Engagement',
      durationHours: 10,
      level: 'Intermediate',
      url: 'https://www.coursera.org/learn/social-impact',
      outcomeSummary: 'Co-design sustainable district outreach and client onboarding programmes.',
    },
  ],
};

export function buildLearningPathSummary(
  studentSkills: Record<string, number>,
  careerPathId: string,
  completedCourseIds: Set<string> = new Set(),
): LearningPathSummary {
  const pathSpec = CAREER_PATHS.find((c) => c.id === careerPathId) ?? CAREER_PATHS[0];

  const evaluated = SKILL_DIMENSIONS.map((skill) => {
    const current = Math.max(1, Math.min(5, Number(studentSkills[skill] ?? 3)));
    const required = Math.max(1, Math.min(5, Number(pathSpec?.requiredSkills[skill] ?? 3)));
    const gap = Math.max(0, Math.round((required - current) * 10) / 10);
    return { skill, current, required, gap, isGap: gap > 0 };
  });

  const gapsOnly = evaluated.filter((item) => item.isGap).sort((a, b) => b.gap - a.gap);

  // If the student already meets every benchmark, surface the top 2 highest-weighted skills as mastery tracks
  const targetDimensions =
    gapsOnly.length > 0
      ? gapsOnly
      : [...evaluated].sort((a, b) => b.required - a.required).slice(0, 2);

  const groups: LearningPathGapGroup[] = targetDimensions.map((dim) => {
    const rawCourses = ONLINE_SKILL_COURSE_CATALOG[dim.skill] ?? [];
    return {
      skill: dim.skill,
      current: dim.current,
      required: dim.required,
      gap: dim.gap,
      isGap: dim.isGap,
      courses: rawCourses.map((course) => ({
        ...course,
        completed: completedCourseIds.has(course.id),
      })),
    };
  });

  const allCourses = groups.flatMap((g) => g.courses);
  const totalCourses = allCourses.length;
  const completedCourses = allCourses.filter((c) => c.completed).length;
  const totalHours = allCourses.reduce((acc, c) => acc + c.durationHours, 0);
  const remainingHours = allCourses
    .filter((c) => !c.completed)
    .reduce((acc, c) => acc + c.durationHours, 0);
  const completionPercent =
    totalCourses > 0 ? Math.round((completedCourses / totalCourses) * 100) : 0;

  return {
    careerPathId: pathSpec.id,
    careerPathTitle: pathSpec.title,
    gapCount: gapsOnly.length,
    totalCourses,
    completedCourses,
    completionPercent,
    remainingHours,
    totalHours,
    groups,
  };
}
