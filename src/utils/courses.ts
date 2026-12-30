export interface RecommendedCourse {
  code: string;
  title: string;
  provider: string;
  targetSkill: string;
  duration: string;
  priority: 'Skill Gap' | 'Core Focus' | 'Elective';
}

const CAREER_COURSE_CATALOG: Record<string, Omit<RecommendedCourse, 'priority'>[]> = {
  'software-data-eng': [
    {
      code: 'BIT 3104',
      title: 'Enterprise Web & REST API Engineering',
      provider: 'SLAU Computing & IT',
      targetSkill: 'Software & Systems Engineering',
      duration: '1 Semester',
    },
    {
      code: 'BCS 3202',
      title: 'Applied Data Analytics & SQL Warehousing',
      provider: 'SLAU Computing & IT',
      targetSkill: 'Data & Quantitative Analysis',
      duration: '1 Semester',
    },
    {
      code: 'BSE 3105',
      title: 'Agile Software Project Delivery & DevOps',
      provider: 'SLAU Computing & IT',
      targetSkill: 'Project Management & Leadership',
      duration: '12 Weeks',
    },
    {
      code: 'SLAU-FIN-10',
      title: 'FinTech Compliance & Digital Payments Primer',
      provider: 'SLAU Career Readiness Track',
      targetSkill: 'Financial & Business Acumen',
      duration: '4 Weeks',
    },
    {
      code: 'BCS 2204',
      title: 'Technical Writing & Client Systems Discovery',
      provider: 'SLAU Computing & IT',
      targetSkill: 'Communication & Advocacy',
      duration: '8 Weeks',
    },
  ],
  'business-data-analyst': [
    {
      code: 'BAF 3102',
      title: 'Financial Modeling, Risk & Treasury Analytics',
      provider: 'SLAU Business & Management',
      targetSkill: 'Financial & Business Acumen',
      duration: '1 Semester',
    },
    {
      code: 'BBA 3201',
      title: 'Quantitative Business Intelligence (Power BI / SQL)',
      provider: 'SLAU Business & Management',
      targetSkill: 'Data & Quantitative Analysis',
      duration: '1 Semester',
    },
    {
      code: 'BIT 2108',
      title: 'Python & Spreadsheet Automation for Analysts',
      provider: 'SLAU Computing & IT',
      targetSkill: 'Software & Systems Engineering',
      duration: '10 Weeks',
    },
    {
      code: 'BBA 3107',
      title: 'Executive Briefing & Stakeholder Reporting',
      provider: 'SLAU Business & Management',
      targetSkill: 'Communication & Advocacy',
      duration: '6 Weeks',
    },
    {
      code: 'BAF 2205',
      title: 'URA Tax Compliance & Audit Research Methods',
      provider: 'SLAU Career Readiness Track',
      targetSkill: 'Research & Critical Inquiry',
      duration: '6 Weeks',
    },
  ],
  'procurement-supply-lead': [
    {
      code: 'BPL 3101',
      title: 'PPDA Public Procurement Law & Tender Management',
      provider: 'SLAU Business & Management',
      targetSkill: 'Financial & Business Acumen',
      duration: '1 Semester',
    },
    {
      code: 'BPL 3204',
      title: 'East African Logistics & Inventory Control Systems',
      provider: 'SLAU Business & Management',
      targetSkill: 'Project Management & Leadership',
      duration: '1 Semester',
    },
    {
      code: 'BBA 2203',
      title: 'Vendor Negotiation & Contract Communication',
      provider: 'SLAU Business & Management',
      targetSkill: 'Communication & Advocacy',
      duration: '8 Weeks',
    },
    {
      code: 'BPL 2106',
      title: 'Supply Demand Forecasting & Excel Analytics',
      provider: 'SLAU Business & Management',
      targetSkill: 'Data & Quantitative Analysis',
      duration: '8 Weeks',
    },
    {
      code: 'SLAU-NGO-12',
      title: 'Humanitarian & Agri-Supply Chain Operations',
      provider: 'SLAU Career Readiness Track',
      targetSkill: 'Community & Client Engagement',
      duration: '4 Weeks',
    },
  ],
  'development-monitoring-officer': [
    {
      code: 'BDS 3102',
      title: 'Monitoring, Evaluation & KoboToolbox Field Survey Design',
      provider: 'SLAU Arts & Social Sciences',
      targetSkill: 'Research & Critical Inquiry',
      duration: '1 Semester',
    },
    {
      code: 'BDS 3205',
      title: 'Community Mobilisation & Policy Advocacy',
      provider: 'SLAU Arts & Social Sciences',
      targetSkill: 'Community & Client Engagement',
      duration: '1 Semester',
    },
    {
      code: 'SWSA 3103',
      title: 'Donor Grant Reporting & Impact Communication',
      provider: 'SLAU Arts & Social Sciences',
      targetSkill: 'Communication & Advocacy',
      duration: '10 Weeks',
    },
    {
      code: 'BDS 2201',
      title: 'Quantitative Programme Evaluation (SPSS / Excel)',
      provider: 'SLAU Arts & Social Sciences',
      targetSkill: 'Data & Quantitative Analysis',
      duration: '8 Weeks',
    },
    {
      code: 'BPA 3104',
      title: 'District Project Planning & Budget Oversight',
      provider: 'SLAU Arts & Social Sciences',
      targetSkill: 'Project Management & Leadership',
      duration: '8 Weeks',
    },
  ],
  'edtech-guidance-educator': [
    {
      code: 'BGC 3101',
      title: 'Career Counselling Practice & Psychometric Assessment',
      provider: 'SLAU Education & Humanities',
      targetSkill: 'Community & Client Engagement',
      duration: '1 Semester',
    },
    {
      code: 'EDU 3204',
      title: 'Digital Curriculum Design & Low-Bandwidth LMS Delivery',
      provider: 'SLAU Education & Humanities',
      targetSkill: 'Software & Systems Engineering',
      duration: '1 Semester',
    },
    {
      code: 'EDU 3102',
      title: 'Instructional Communication & Youth Mentorship',
      provider: 'SLAU Education & Humanities',
      targetSkill: 'Communication & Advocacy',
      duration: '10 Weeks',
    },
    {
      code: 'EDU 2205',
      title: 'Action Research & Tracer Study Methodology',
      provider: 'SLAU Education & Humanities',
      targetSkill: 'Research & Critical Inquiry',
      duration: '8 Weeks',
    },
    {
      code: 'BGC 2103',
      title: 'Academic Programme Coordination & Workshop Leadership',
      provider: 'SLAU Education & Humanities',
      targetSkill: 'Project Management & Leadership',
      duration: '6 Weeks',
    },
  ],
  'product-ux-brand-designer': [
    {
      code: 'IAD 3101',
      title: 'Human-Centered UI/UX Prototyping & Design Systems',
      provider: 'SLAU Industrial Art & Design',
      targetSkill: 'Creative & Visual Design',
      duration: '1 Semester',
    },
    {
      code: 'BJC 3203',
      title: 'Digital Brand Storytelling & Campaign Production',
      provider: 'SLAU Arts & Social Sciences',
      targetSkill: 'Communication & Advocacy',
      duration: '1 Semester',
    },
    {
      code: 'IAD 3204',
      title: 'Front-End Web Prototyping & Design Handoff',
      provider: 'SLAU Industrial Art & Design',
      targetSkill: 'Software & Systems Engineering',
      duration: '10 Weeks',
    },
    {
      code: 'IAD 2202',
      title: 'User Usability Testing & Design Research',
      provider: 'SLAU Industrial Art & Design',
      targetSkill: 'Research & Critical Inquiry',
      duration: '8 Weeks',
    },
    {
      code: 'SLAU-CRT-08',
      title: 'Creative Agency Client Pitching & Project Scoping',
      provider: 'SLAU Career Readiness Track',
      targetSkill: 'Community & Client Engagement',
      duration: '4 Weeks',
    },
  ],
};

export function buildRecommendedCourses(
  careerPathId: string,
  studentSkills: Record<string, number>,
  skillGaps: Array<{ skill: string; current: number; required: number; gap: number }>,
): RecommendedCourse[] {
  const catalog =
    CAREER_COURSE_CATALOG[careerPathId] ?? CAREER_COURSE_CATALOG['software-data-eng'];
  const gapSkillSet = new Set(skillGaps.map((g) => g.skill));

  const enriched: RecommendedCourse[] = catalog.map((course) => {
    const score = Number(studentSkills[course.targetSkill] ?? 3);
    let priority: RecommendedCourse['priority'] = 'Elective';
    if (gapSkillSet.has(course.targetSkill)) {
      priority = 'Skill Gap';
    } else if (score >= 4) {
      priority = 'Core Focus';
    }
    return {
      ...course,
      priority,
    };
  });

  const order: Record<RecommendedCourse['priority'], number> = {
    'Skill Gap': 0,
    'Core Focus': 1,
    Elective: 2,
  };

  return enriched.sort((a, b) => order[a.priority] - order[b.priority]);
}
