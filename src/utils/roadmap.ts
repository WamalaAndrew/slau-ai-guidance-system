import {
  CAREER_PATHS,
  WorkPlacementOpportunity,
} from '../data/ugandaCareerDataset';
import type { MlRecommendation } from '../components/AssessmentView';
import { getTopRiasecCode, StudentAssessmentForm } from './validation';

export interface RoadmapStep {
  stepNumber: string;
  timeframe: string;
  title: string;
  status: 'Completed' | 'Active' | 'Upcoming';
  summary: string;
  milestones: string[];
}

export function buildCareerRoadmap(
  form: StudentAssessmentForm,
  recommendation: MlRecommendation,
  placements: WorkPlacementOpportunity[],
): RoadmapStep[] {
  const pathSpec = CAREER_PATHS.find((p) => p.id === recommendation.careerPathId);
  const minCgpa = pathSpec?.minCgpa ?? 3.0;
  const cgpaMeetsTarget = form.cgpa >= minCgpa;
  const topRiasec = getTopRiasecCode(form.riasecScores);

  const relevantPlacements = placements.filter((p) =>
    recommendation.matchedPlacements.includes(p.id),
  );
  const leadPlacement = relevantPlacements[0] ?? placements[0];

  const academicStatus: RoadmapStep['status'] =
    form.yearOfStudy >= 3 && cgpaMeetsTarget ? 'Completed' : 'Active';

  const skillGapMilestones =
    recommendation.skillGaps.length > 0
      ? recommendation.skillGaps.slice(0, 3).map(
          (g) =>
            `Raise ${g.skill} from ${g.current.toFixed(1)} to ${g.required.toFixed(1)} (-${g.gap.toFixed(1)} gap)`,
        )
      : [
          `Maintain all ${recommendation.careerPath} core competencies at benchmark level`,
          'Document applied coursework and capstone artefacts for employer review',
        ];

  const yearLabel =
    form.yearOfStudy <= 2
      ? `Year ${form.yearOfStudy} Foundation`
      : form.yearOfStudy === 3
        ? 'Year 3 Industrial Training'
        : 'Year 4 Finalist Transition';

  const placementPrepStatus: RoadmapStep['status'] =
    form.yearOfStudy >= 3 ? 'Active' : 'Upcoming';

  const applicationMilestones =
    relevantPlacements.length > 0
      ? relevantPlacements.slice(0, 3).map((wp) => {
          const eligible = form.cgpa >= wp.minCgpa;
          return `${wp.organization} — ${wp.title} (${wp.applicationWindow}; ${
            eligible ? 'CGPA eligible' : `Target CGPA ${wp.minCgpa.toFixed(1)}+`
          })`;
        })
      : [
          'Monitor NITA-U, UBOS, and Kampala sector internship cohorts',
          'Prepare university industrial training introduction letter',
        ];

  return [
    {
      stepNumber: '01',
      timeframe: `Current · Year ${form.yearOfStudy} (${form.programme})`,
      title: 'Academic Foundation & Profile Baseline',
      status: academicStatus,
      summary: cgpaMeetsTarget
        ? `Your CGPA (${form.cgpa.toFixed(2)}) meets the ${minCgpa.toFixed(1)} benchmark for ${recommendation.careerPath}, aligned with Holland code ${topRiasec}.`
        : `Current CGPA is ${form.cgpa.toFixed(2)}; aim toward ${minCgpa.toFixed(1)}+ in upcoming semester coursework while leveraging Holland code ${topRiasec}.`,
      milestones: [
        `Faculty alignment: ${form.faculty}`,
        `Target CGPA benchmark: ${minCgpa.toFixed(1)} / 5.00 (Current: ${form.cgpa.toFixed(2)})`,
        `Extracurricular anchor: ${form.extracurriculars[0] ?? 'Join a faculty career or innovation society'}`,
      ],
    },
    {
      stepNumber: '02',
      timeframe: 'Next 4–8 Weeks',
      title: 'Priority Skill-Gap Closure',
      status: recommendation.skillGaps.length > 0 ? 'Active' : 'Completed',
      summary:
        recommendation.skillGaps.length > 0
          ? `Address ${recommendation.skillGaps.length} competency gap${
              recommendation.skillGaps.length > 1 ? 's' : ''
            } identified by the hybrid ML diagnostic before employer screening.`
          : 'Your self-assessed competencies already match the target profile for this career path.',
      milestones: skillGapMilestones,
    },
    {
      stepNumber: '03',
      timeframe: yearLabel,
      title: 'Portfolio, Clinic & Industrial Training Prep',
      status: placementPrepStatus,
      summary:
        form.yearOfStudy >= 3
          ? 'Convert academic transcripts, practical labs, and club projects into an employer-ready CV and placement dossier.'
          : 'Build foundational mini-projects and attend SLAU Career & Quality Directorate clinics ahead of Year 3 placement.',
      milestones: [
        `Complete practical project aligned to ${recommendation.sector}`,
        'Request SLAU industrial training recommendation letter & transcript extract',
        'Review CV and interview readiness in Career Q&A',
      ],
    },
    {
      stepNumber: '04',
      timeframe: leadPlacement ? leadPlacement.applicationWindow : '2026 Cohort Window',
      title: 'Target Work Placement Applications',
      status: 'Upcoming',
      summary: leadPlacement
        ? `Apply to matched Ugandan employers such as ${leadPlacement.organization} (${leadPlacement.location}).`
        : `Target verified Ugandan internships within ${recommendation.sector}.`,
      milestones: applicationMilestones,
    },
    {
      stepNumber: '05',
      timeframe: '12-Month Graduate Horizon',
      title: `Career Launch: ${recommendation.careerPath}`,
      status: 'Upcoming',
      summary: pathSpec
        ? `Transition from placement into full-time absorption (${pathSpec.moesPlacementRate}% MoES 12-month rate; UBOS demand ${pathSpec.ubosDemandIndex}/100).`
        : 'Transition from industrial placement into entry-level graduate employment.',
      milestones: [
        `Target cluster: ${recommendation.knnCluster}`,
        `Expected starter compensation: ${pathSpec?.medianStarterUgx ?? 'Market competitive'}`,
        'Update graduate tracer record with St. Lawrence University Career Directorate',
      ],
    },
  ];
}
