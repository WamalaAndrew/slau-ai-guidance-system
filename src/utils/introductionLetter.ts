import { jsPDF } from 'jspdf';

export interface IntroLetterInput {
  referenceNumber: string;
  studentName: string;
  studentNumber: string;
  faculty: string;
  programme: string;
  yearOfStudy: number;
  organization: string;
  recipientTitle: string;
  location: string;
  startDate: string;
  endDate: string;
}

export function buildIntroLetterReference(studentNumber: string): string {
  const cleanReg =
    studentNumber
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(-8) || 'STUDENT';
  const yr = new Date().getFullYear();
  return `SLAU/IT/${yr}/${cleanReg}`;
}

export function generateIntroductionLetterPdf(input: IntroLetterInput): string {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 48;

  const issueDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Institutional Letterhead Banner
  doc.setFillColor(15, 41, 74);
  doc.rect(0, 0, pageWidth, 84, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('ST. LAWRENCE UNIVERSITY (SLAU)', margin, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text('Directorate of Career Guidance, Alumni Relations & Industrial Training', margin, 51);
  doc.text('P.O. Box 24930, Mengo / Rubaga Campus, Kampala, Uganda', margin, 66);

  y = 110;

  // Date & Reference Row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 41, 74);
  doc.text(`Our Ref: ${input.referenceNumber}`, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Date: ${issueDate}`, pageWidth - margin, y, { align: 'right' });
  y += 28;

  // Recipient Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(input.recipientTitle.trim(), margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.text(input.organization.trim(), margin, y);
  y += 14;
  if (input.location.trim()) {
    doc.text(input.location.trim(), margin, y);
    y += 14;
  }
  y += 18;

  doc.text('Dear Sir / Madam,', margin, y);
  y += 22;

  // Subject
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 41, 74);
  const subject = `RE: INTRODUCTION FOR INDUSTRIAL TRAINING / FIELD PLACEMENT — ${input.studentName.toUpperCase()} (${input.studentNumber})`;
  const subjectLines = doc.splitTextToSize(subject, contentWidth) as string[];
  for (const line of subjectLines) {
    doc.text(line, margin, y);
    y += 14;
  }
  doc.setDrawColor(15, 41, 74);
  doc.setLineWidth(0.75);
  doc.line(margin, y - 8, pageWidth - margin, y - 8);
  y += 12;

  const drawBodyPara = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    for (const line of lines) {
      doc.text(line, margin, y);
      y += 15;
    }
    y += 10;
  };

  drawBodyPara(
    `This serves to formally introduce ${input.studentName}, a bonafide Year ${input.yearOfStudy} student at St. Lawrence University enrolled in the ${input.programme} under the ${input.faculty} (Registration No.: ${input.studentNumber}).`,
  );

  drawBodyPara(
    `In fulfillment of the National Council for Higher Education (NCHE) and St. Lawrence University undergraduate curriculum requirements, every candidate is required to undertake supervised Industrial Training / Field Attachment to bridge theoretical coursework with practical workplace competencies.`,
  );

  // Verification Summary Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 72, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 41, 74);
  doc.text('PLACEMENT VERIFICATION SUMMARY', margin + 12, y + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(30, 41, 59);
  doc.text(`Student Name: ${input.studentName}   |   Reg. No.: ${input.studentNumber}`, margin + 12, y + 34);
  doc.text(`Programme: ${input.programme} (${input.faculty})`, margin + 12, y + 48);
  doc.text(`Requested Placement Period: ${input.startDate} to ${input.endDate}`, margin + 12, y + 62);
  y += 92;

  drawBodyPara(
    `We kindly request your esteemed organisation to grant the student a supervised industrial placement opportunity during the dates indicated above. Any support in assigning a Workplace Supervisor to verify weekly logbooks and complete the final employer evaluation will be greatly appreciated.`,
  );

  drawBodyPara(
    `All student academic records are shared strictly for placement verification in accordance with the Uganda Data Protection and Privacy Act (2019).`,
  );

  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Yours faithfully,', margin, y);
  y += 32;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 41, 74);
  doc.text('Office of Career Guidance & Industrial Training', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Directorate of Academic & Career Services · St. Lawrence University, Kampala', margin, y);

  const cleanReg =
    input.studentNumber
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Student';
  const filename = `SLAU_Introduction_Letter_${cleanReg}.pdf`;
  doc.save(filename);
  return filename;
}
