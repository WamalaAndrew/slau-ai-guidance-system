import { jsPDF } from 'jspdf';
import {
  CAREER_PATHS,
  SKILL_DIMENSIONS,
  WorkPlacementOpportunity,
} from '../data/ugandaCareerDataset';
import type {
  MlAnalysisResult,
  MlRecommendation,
} from '../components/AssessmentView';
import { buildRecommendedCourses } from './courses';
import { buildCareerRoadmap } from './roadmap';
import { buildSkillRadarData } from './skillChart';
import {
  computeAverageCoreGradePoints,
  getTopRiasecCode,
  StudentAssessmentForm,
} from './validation';

export interface CareerReportSummary {
  filename: string;
  studentLabel: string;
  topCareerPath: string;
  generatedDate: string;
  recommendedCoursesCount: number;
  placementsCount: number;
}

export function buildReportFilename(studentNumber: string): string {
  const cleanId = studentNumber
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `SLAU_Career_Report_${cleanId || 'Student'}.pdf`;
}

export function generateCareerReportPdf(
  form: StudentAssessmentForm,
  mlResult: MlAnalysisResult,
  selectedRec: MlRecommendation,
  matchedPlacements: WorkPlacementOpportunity[],
): CareerReportSummary {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  let y = 46;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 44) {
      doc.addPage();
      y = 44;
      return true;
    }
    return false;
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(36);
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 41, 74);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const drawWrappedText = (
    text: string,
    x: number,
    maxWidth: number,
    fontSize = 9.2,
    color: [number, number, number] = [51, 65, 85],
    bold = false,
  ) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    const lineHeight = fontSize * 1.38;
    ensureSpace(lines.length * lineHeight + 4);
    for (const line of lines) {
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  const drawFormattedTable = (
    headers: string[],
    rows: string[][],
    colWidths: number[],
    alignments: Array<'left' | 'right'> = [],
  ) => {
    const cellPadX = 6;
    const cellPadY = 5;
    const headerHeight = 22;
    const lineHeight = 10.5;

    const renderHeaderRow = () => {
      doc.setFillColor(15, 41, 74);
      doc.rect(margin, y, contentWidth, headerHeight, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(255, 255, 255);

      let cx = margin;
      headers.forEach((hdr, i) => {
        const align = alignments[i] ?? 'left';
        const textX = align === 'right' ? cx + colWidths[i] - cellPadX : cx + cellPadX;
        doc.text(hdr, textX, y + 14, { align });
        cx += colWidths[i];
      });
      y += headerHeight;
    };

    ensureSpace(headerHeight + 24);
    renderHeaderRow();

    rows.forEach((row, rowIndex) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const wrappedCells = row.map((cellText, colIdx) =>
        doc.splitTextToSize(cellText, Math.max(24, colWidths[colIdx] - cellPadX * 2)) as string[],
      );
      const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
      const rowHeight = maxLines * lineHeight + cellPadY * 2;

      if (ensureSpace(rowHeight + 6)) {
        renderHeaderRow();
      }

      if (rowIndex % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowHeight, 'F');
      }

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.rect(margin, y, contentWidth, rowHeight, 'S');

      let cx = margin;
      wrappedCells.forEach((lines, colIdx) => {
        const align = alignments[colIdx] ?? 'left';
        const isFirstCol = colIdx === 0;
        doc.setFont('helvetica', isFirstCol ? 'bold' : 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(isFirstCol ? 15 : 51, isFirstCol ? 23 : 65, isFirstCol ? 42 : 85);

        lines.forEach((line, lIdx) => {
          const textX = align === 'right' ? cx + colWidths[colIdx] - cellPadX : cx + cellPadX;
          doc.text(line, textX, y + cellPadY + 8 + lIdx * lineHeight, { align });
        });
        cx += colWidths[colIdx];
      });

      y += rowHeight;
    });

    y += 8;
  };

  const generatedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // Top Header Banner
  doc.setFillColor(15, 41, 74);
  doc.rect(0, 0, pageWidth, 80, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(255, 255, 255);
  doc.text('St. Lawrence University — AI Career Guidance Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `Kampala, Uganda  |  Generated: ${generatedDate}  |  Uganda DPPA (2019) Compliant`,
    margin,
    52,
  );
  y = 98;

  // Executive KPI Strip
  const coreAvg = computeAverageCoreGradePoints(form.coreGrades);
  const topRiasec = getTopRiasecCode(form.riasecScores);
  const studentLabel = form.studentNumber.trim() || 'Unregistered Student';
  const kpiWidth = (contentWidth - 16) / 3;
  const kpiCards = [
    {
      label: 'Selected Career Target',
      value: `${selectedRec.careerPath} (${selectedRec.hybridScore.toFixed(1)}%)`,
    },
    {
      label: 'Academic Standing · Holland Code',
      value: `CGPA ${mlResult.cleanedCgpa.toFixed(2)} / 5.00 · ${topRiasec}`,
    },
    {
      label: 'Primary KNN Cluster',
      value: mlResult.primaryKnnCluster,
    },
  ];

  kpiCards.forEach((card, idx) => {
    const bx = margin + idx * (kpiWidth + 8);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(bx, y, kpiWidth, 42, 3, 3, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, bx + 8, y + 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 41, 74);
    const valLines = doc.splitTextToSize(card.value, kpiWidth - 16) as string[];
    doc.text(valLines[0] ?? '', bx + 8, y + 29);
  });
  y += 54;

  // Section 1: Student Profile
  drawSectionHeading('1. Student Academic & RIASEC Profile');
  const profileRows = [
    `Registration No.: ${studentLabel}    |    Year of Study: Year ${form.yearOfStudy}`,
    `Faculty: ${form.faculty}`,
    `Programme: ${form.programme}`,
    `Core Course Average: ${coreAvg.toFixed(2)} / 5.00    |    RIASEC Scores: R=${form.riasecScores.R}, I=${form.riasecScores.I}, A=${form.riasecScores.A}, S=${form.riasecScores.S}, E=${form.riasecScores.E}, C=${form.riasecScores.C}`,
    `Interests: ${form.interests.join(', ') || 'None specified'}`,
    `Career Aspirations: ${form.aspirations}`,
  ];
  for (const line of profileRows) {
    drawWrappedText(line, margin, contentWidth, 9, [30, 41, 59]);
  }

  // Section 2: Graphical Summary of AI-Generated Career Insights
  drawSectionHeading('2. Graphical Summary of AI-Generated Career Insights');

  // Chart A: Top Career Match Confidence Bars (%)
  const topRecs = mlResult.recommendations.slice(0, 4);
  const barChartHeight = 24 + topRecs.length * 24 + 12;
  ensureSpace(barChartHeight);
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, barChartHeight, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text('A. Hybrid AI/ML Career Path Match Scores (%)', margin + 10, y + 16);

  let chartY = y + 32;
  const labelColW = 195;
  const scoreColW = 46;
  const maxBarW = contentWidth - labelColW - scoreColW - 24;

  topRecs.forEach((rec, idx) => {
    const spec = CAREER_PATHS.find((c) => c.id === rec.careerPathId);
    const barW = Math.max(4, Math.min(maxBarW, (rec.hybridScore / 100) * maxBarW));
    const isSelected = rec.careerPathId === selectedRec.careerPathId;

    doc.setFont('helvetica', isSelected ? 'bold' : 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    const shortTitle =
      rec.careerPath.length > 34 ? `${rec.careerPath.slice(0, 32)}...` : rec.careerPath;
    doc.text(`0${idx + 1}. ${shortTitle}`, margin + 10, chartY + 4);

    // Track
    doc.setFillColor(241, 245, 249);
    doc.rect(margin + labelColW, chartY - 4, maxBarW, 9, 'F');
    // Score Fill
    if (idx === 0) {
      doc.setFillColor(4, 120, 87);
    } else {
      doc.setFillColor(15, 41, 74);
    }
    doc.rect(margin + labelColW, chartY - 4, barW, 9, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 41, 74);
    doc.text(`${rec.hybridScore.toFixed(1)}%`, margin + labelColW + maxBarW + 8, chartY + 4);

    if (spec) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `UBOS Demand ${spec.ubosDemandIndex}/100 · MoES ${spec.moesPlacementRate}% · ${spec.medianStarterUgx}`,
        margin + labelColW,
        chartY + 13,
      );
    }

    chartY += 24;
  });

  y += barChartHeight + 10;

  // Chart B: Competency Profile vs Target Career Benchmark (1.0 - 5.0)
  const radarData = buildSkillRadarData(form.skills, selectedRec.careerPathId);
  const skillChartHeight = 32 + SKILL_DIMENSIONS.length * 16 + 10;
  ensureSpace(skillChartHeight);
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, skillChartHeight, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `B. Competency Profile vs. ${selectedRec.careerPath} Requirement (1.0 – 5.0)`,
    margin + 10,
    y + 16,
  );

  // Legend
  doc.setFillColor(15, 41, 74);
  doc.rect(pageWidth - margin - 175, y + 9, 8, 6, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Your Score', pageWidth - margin - 163, y + 14.5);

  doc.setFillColor(217, 119, 6);
  doc.rect(pageWidth - margin - 102, y + 9, 2.5, 8, 'F');
  doc.text('Target Benchmark', pageWidth - margin - 95, y + 14.5);

  let sChartY = y + 32;
  const skillBarMaxW = contentWidth - 195 - 58;

  radarData.forEach((pt) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(pt.shortLabel, margin + 10, sChartY + 3);

    const barStartX = margin + 125;
    doc.setFillColor(241, 245, 249);
    doc.rect(barStartX, sChartY - 4, skillBarMaxW, 8, 'F');

    const studentW = (pt.student / 5) * skillBarMaxW;
    doc.setFillColor(15, 41, 74);
    doc.rect(barStartX, sChartY - 4, studentW, 8, 'F');

    const reqX = barStartX + (pt.required / 5) * skillBarMaxW;
    doc.setFillColor(217, 119, 6);
    doc.rect(reqX - 1.2, sChartY - 6, 2.4, 12, 'F');

    const isGap = pt.student < pt.required;
    doc.setFont('helvetica', isGap ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(isGap ? 180 : 21, isGap ? 83 : 128, isGap ? 9 : 61);
    doc.text(
      `${pt.student.toFixed(1)} / ${pt.required.toFixed(1)}`,
      barStartX + skillBarMaxW + 10,
      sChartY + 3,
    );

    sChartY += 16;
  });

  y += skillChartHeight + 8;

  // Section 3: Skill-Gap Identification
  drawSectionHeading(`3. Skill-Gap Diagnostic (${selectedRec.careerPath})`);
  if (selectedRec.skillGaps.length === 0) {
    drawWrappedText(
      `All assessed competencies meet or exceed the benchmark required for ${selectedRec.careerPath}.`,
      margin,
      contentWidth,
      9.2,
      [21, 128, 61],
    );
  } else {
    drawFormattedTable(
      ['Competency Area', 'Current', 'Required', 'Priority Gap'],
      selectedRec.skillGaps.map((g) => [
        g.skill,
        g.current.toFixed(1),
        g.required.toFixed(1),
        `-${g.gap.toFixed(1)}`,
      ]),
      [contentWidth - 210, 65, 65, 80],
      ['left', 'right', 'right', 'right'],
    );
  }

  // Section 4: Formatted Table of Recommended Courses
  const recommendedCourses = buildRecommendedCourses(
    selectedRec.careerPathId,
    form.skills,
    selectedRec.skillGaps,
  );
  drawSectionHeading(`4. Recommended Courses & Training Modules (${selectedRec.careerPath})`);
  drawFormattedTable(
    ['Code & Course Title', 'Target Competency', 'Format / Duration', 'Priority'],
    recommendedCourses.map((c) => [
      `${c.code} — ${c.title}\n(${c.provider})`,
      c.targetSkill,
      c.duration,
      c.priority,
    ]),
    [contentWidth - 255, 130, 68, 57],
    ['left', 'left', 'left', 'right'],
  );

  // Section 5: Formatted Table of Relevant Internship & Work Placement Opportunities
  drawSectionHeading('5. Relevant Ugandan Internship & Work Placement Opportunities');
  if (matchedPlacements.length === 0) {
    drawWrappedText('No matching placements found for this profile.', margin, contentWidth, 9.2);
  } else {
    drawFormattedTable(
      ['Role & Organization', 'Type & Location', 'Eligibility', 'Stipend & Window'],
      matchedPlacements.map((wp) => {
        const eligible = form.cgpa >= wp.minCgpa;
        return [
          `${wp.title}\n${wp.organization}`,
          `${wp.type} · ${wp.location}\n${wp.duration}`,
          `Min ${wp.minCgpa.toFixed(1)}\n${eligible ? 'Eligible' : 'Target CGPA'}`,
          `${wp.stipendUgx}\n${wp.applicationWindow}`,
        ];
      }),
      [contentWidth - 305, 125, 65, 115],
      ['left', 'left', 'right', 'right'],
    );
  }

  // Section 6: Study-to-Placement Roadmap
  drawSectionHeading(`6. Step-by-Step Roadmap (${selectedRec.careerPath})`);
  const roadmapSteps = buildCareerRoadmap(form, selectedRec, matchedPlacements);
  for (const step of roadmapSteps) {
    ensureSpace(46);
    drawWrappedText(
      `${step.stepNumber}. ${step.title} [${step.status}] — ${step.timeframe}`,
      margin,
      contentWidth,
      9.4,
      [15, 41, 74],
      true,
    );
    drawWrappedText(step.summary, margin + 10, contentWidth - 10, 8.8, [51, 65, 85]);
    for (const m of step.milestones) {
      drawWrappedText(`- ${m}`, margin + 14, contentWidth - 14, 8.5, [71, 85, 105]);
    }
    y += 4;
  }

  const filename = buildReportFilename(form.studentNumber);
  doc.save(filename);

  return {
    filename,
    studentLabel,
    topCareerPath: selectedRec.careerPath,
    generatedDate,
    recommendedCoursesCount: recommendedCourses.length,
    placementsCount: matchedPlacements.length,
  };
}
