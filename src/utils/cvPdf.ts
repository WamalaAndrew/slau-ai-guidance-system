import { jsPDF } from 'jspdf';
import { GeneratedCvPackage } from './cvBuilder';
import { StudentAssessmentForm } from './validation';

function sanitizeFilePart(input: string): string {
  return (
    input
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Student'
  );
}

export function downloadTailoredCvPdf(
  pkg: GeneratedCvPackage,
  profile: StudentAssessmentForm,
  studentName: string,
  email: string,
): string {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 50;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 44) {
      doc.addPage();
      y = 46;
    }
  };

  const drawHeading = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 41, 74);
    doc.text(title.toUpperCase(), margin, y);
    y += 5;
    doc.setDrawColor(15, 41, 74);
    doc.setLineWidth(0.8);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const drawParagraph = (text: string, size = 9.5, indent = 0) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
    const lh = size * 1.42;
    ensureSpace(lines.length * lh + 4);
    for (const line of lines) {
      doc.text(line, margin + indent, y);
      y += lh;
    }
  };

  // Top Header Strip
  doc.setFillColor(15, 41, 74);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 41, 74);
  doc.text(studentName.trim() || 'St. Lawrence University Candidate', margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  doc.text(pkg.headline, margin, y);
  y += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Kampala, Uganda  |  ${email || 'student@slau.ac.ug'}  |  Reg No: ${profile.studentNumber || 'Pending'}`,
    margin,
    y,
  );
  y += 18;

  drawHeading('Professional Summary');
  drawParagraph(pkg.professionalSummary);
  y += 4;

  drawHeading('Core Competencies');
  for (const comp of pkg.coreCompetencies) {
    drawParagraph(`•  ${comp}`, 9.3, 6);
  }
  y += 4;

  drawHeading('Education & Academic Highlights');
  drawParagraph(
    `St. Lawrence University (SLAU), Kampala — ${profile.programme} (${profile.faculty})`,
    9.5,
  );
  drawParagraph(
    `Year ${profile.yearOfStudy || '—'} Standing · Cumulative GPA: ${
      profile.cgpa >= 1 ? profile.cgpa.toFixed(2) : 'N/A'
    } / 5.00`,
    9.2,
  );
  y += 3;
  for (const item of pkg.academicHighlights) {
    drawParagraph(`•  ${item}`, 9.2, 6);
  }
  y += 4;

  drawHeading('Projects, Leadership & Industrial Readiness');
  for (const bullet of pkg.projectAndLeadershipBullets) {
    drawParagraph(`•  ${bullet}`, 9.2, 6);
  }

  const filename = `SLAU_ATS_CV_${sanitizeFilePart(profile.studentNumber || studentName)}.pdf`;
  doc.save(filename);
  return filename;
}

export function downloadTailoredCoverLetterPdf(
  pkg: GeneratedCvPackage,
  profile: StudentAssessmentForm,
  studentName: string,
  email: string,
): string {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 52;
  const contentWidth = pageWidth - margin * 2;
  let y = 56;

  const displayName = studentName.trim() || 'St. Lawrence University Candidate';
  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  doc.setFillColor(15, 41, 74);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 41, 74);
  doc.text(displayName, margin, y);
  y += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${profile.programme} · St. Lawrence University, Kampala`, margin, y);
  y += 13;
  doc.text(
    `Reg No: ${profile.studentNumber || 'Pending'}  |  ${email || 'student@slau.ac.ug'}  |  ${today}`,
    margin,
    y,
  );
  y += 14;

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 26;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(pkg.coverLetterSalutation, margin, y);
  y += 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 41, 74);
  const subjLines = doc.splitTextToSize(`RE: ${pkg.coverLetterSubject}`, contentWidth) as string[];
  for (const line of subjLines) {
    doc.text(line, margin, y);
    y += 15;
  }
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  for (const para of pkg.coverLetterParagraphs) {
    const lines = doc.splitTextToSize(para, contentWidth) as string[];
    if (y + lines.length * 14.5 > pageHeight - 54) {
      doc.addPage();
      y = 50;
    }
    for (const line of lines) {
      doc.text(line, margin, y);
      y += 14.5;
    }
    y += 10;
  }

  y += 10;
  doc.text(pkg.closingSignOff, margin, y);
  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 41, 74);
  doc.text(displayName, margin, y);

  const filename = `SLAU_Cover_Letter_${sanitizeFilePart(profile.studentNumber || pkg.organizationTarget)}.pdf`;
  doc.save(filename);
  return filename;
}
