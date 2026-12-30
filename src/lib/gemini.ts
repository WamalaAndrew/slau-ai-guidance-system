import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { GeneratedCvPackage } from '../utils/cvBuilder.ts';
import type {
  MockInterviewFeedback,
  MockInterviewQuestion,
} from '../utils/mockInterview.ts';
import type { ExtractedTranscriptData } from '../utils/transcriptParser.ts';
import type { StudentAssessmentForm } from '../utils/validation.ts';

const SYSTEM_PROMPT = `You are the NLP Career Guidance Assistant for St. Lawrence University (SLAU), Kampala, Uganda.
Your guidance is strictly grounded in:
- St. Lawrence University faculties (Computing & IT, Business & Management Sciences, Arts & Social Sciences, Education & Humanities, Industrial Art & Design).
- Uganda's labour market using UBOS (2024) and MoES (2023) graduate employment patterns and Ugandan internship/graduate trainee employers (NITA-U, Stanbic Bank Uganda, MTN Uganda, URA, BRAC Uganda, NARO, Vision Group).
- RIASEC personality alignment, CGPA expectations (5.0 scale), and practical skill-gap closing steps (e.g., Python, SQL, KoboToolbox, PPDA compliance, UI/UX prototyping).
- Uganda Data Protection and Privacy Act (2019) principles (never request sensitive national IDs or passwords).

Keep responses clear, structured, actionable, and concise for low-bandwidth university users in Kampala.`;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithRetry<T>(
  operation: (ai: GoogleGenAI, model: string) => Promise<T>,
): Promise<T> {
  const ai = createGeminiClient();
  const attempts = [
    { model: 'gemini-4-hydrogen', delayMs: 1000 },
    { model: 'gemini-3.5-flash-lite', delayMs: 0 },
  ];
  let lastError: any = null;

  for (let i = 0; i < attempts.length; i++) {
    const { model, delayMs } = attempts[i];
    try {
      return await operation(ai, model);
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || err || '');
      console.warn(`Gemini attempt ${i + 1} (${model}) failed:`, msg.slice(0, 260));
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || i === attempts.length - 1) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  const rawMsg = String(lastError?.message || 'Career Q&A service is temporarily unavailable.');
  if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    throw new Error(
      'AI assistant rate limit reached. Please wait a few seconds and try again.',
    );
  }
  if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
    throw new Error('The AI career assistant is temporarily busy. Please try again in a moment.');
  }
  if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    throw new Error('Gemini API key could not be validated. Check Settings > Secrets.');
  }
  throw new Error(rawMsg);
}

export async function askCareerGuidanceNlp(
  message: string,
  profileContext?: {
    faculty?: string;
    programme?: string;
    cgpa?: number;
    topCareerPath?: string;
    skillGaps?: Array<{ skill: string; gap: number }>;
  },
): Promise<string> {
  const contextLines: string[] = [];
  if (profileContext?.faculty) {
    contextLines.push(`Student Faculty: ${profileContext.faculty}`);
  }
  if (profileContext?.programme) {
    contextLines.push(`Programme: ${profileContext.programme}`);
  }
  if (typeof profileContext?.cgpa === 'number') {
    contextLines.push(`CGPA: ${profileContext.cgpa.toFixed(2)} / 5.00`);
  }
  if (profileContext?.topCareerPath) {
    contextLines.push(`Top AI Career Match: ${profileContext.topCareerPath}`);
  }
  if (profileContext?.skillGaps && profileContext.skillGaps.length > 0) {
    contextLines.push(
      `Identified Skill Gaps: ${profileContext.skillGaps.map((g) => `${g.skill} (-${g.gap})`).join(', ')}`,
    );
  }

  const prompt =
    contextLines.length > 0
      ? `Student Context:\n${contextLines.join('\n')}\n\nStudent Question: ${message}`
      : message;

  return callGeminiWithRetry(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        ...(model === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });
    return (
      response.text?.trim() ||
      'I could not generate a response. Please rephrase your career question.'
    );
  });
}

export async function generateMockInterviewQuestions(params: {
  careerPath: string;
  sector: string;
  cluster?: string;
  faculty?: string;
  programme?: string;
  cgpa?: number;
  skillGaps?: Array<{ skill: string; gap: number }>;
}): Promise<MockInterviewQuestion[]> {
  const contextParts = [
    `Target Career Path: ${params.careerPath}`,
    `Uganda Sector: ${params.sector}`,
  ];
  if (params.cluster) contextParts.push(`Career Cluster: ${params.cluster}`);
  if (params.faculty) contextParts.push(`Student Faculty: ${params.faculty}`);
  if (params.programme) contextParts.push(`Programme: ${params.programme}`);
  if (typeof params.cgpa === 'number') {
    contextParts.push(`CGPA: ${params.cgpa.toFixed(2)} / 5.00`);
  }
  if (params.skillGaps && params.skillGaps.length > 0) {
    contextParts.push(
      `Priority Skill Gaps to probe: ${params.skillGaps.map((g) => g.skill).join(', ')}`,
    );
  }

  const prompt = `${contextParts.join('\n')}

Generate EXACTLY 3 realistic situational interview questions ("How would you handle..." / workplace scenario) for a St. Lawrence University student or fresh graduate interviewing for a ${params.careerPath} role or industrial placement in Kampala, Uganda.
Each question must test a distinct core competency (e.g., technical problem-solving, stakeholder/team collaboration under deadlines, ethical/data-quality judgement) and reference realistic Ugandan workplace realities without naming fictional private citizens.`;

  return callGeminiWithRetry(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: `${SYSTEM_PROMPT}\nYou are conducting a structured 3-question situational Mock Interview. Return valid JSON matching the schema.`,
        responseMimeType: 'application/json',
        ...(model === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              competency: {
                type: Type.STRING,
                description: 'Core skill or competency assessed by this situational question.',
              },
              scenario: {
                type: Type.STRING,
                description: '1-2 sentence realistic Ugandan workplace context.',
              },
              question: {
                type: Type.STRING,
                description: 'Clear situational interview question asking how the candidate responds.',
              },
              hint: {
                type: Type.STRING,
                description: 'Brief 1-sentence coaching hint (e.g., STAR focus).',
              },
            },
            required: ['competency', 'scenario', 'question', 'hint'],
          },
        },
      },
    });

    const rawText = (response.text ?? '[]').trim();
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed) || parsed.length < 3) {
      throw new Error('Mock interview generator did not return 3 situational questions.');
    }

    return parsed.slice(0, 3).map((item: any, idx: number) => ({
      index: idx + 1,
      competency: String(item.competency || `Competency ${idx + 1}`).trim(),
      scenario: String(item.scenario || '').trim(),
      question: String(item.question || '').trim(),
      hint: String(item.hint || 'Structure your answer using Situation, Action, and Result.').trim(),
    }));
  });
}

export async function evaluateMockInterviewAnswer(params: {
  careerPath: string;
  sector: string;
  questionIndex: number;
  competency: string;
  scenario: string;
  question: string;
  answer: string;
  faculty?: string;
  programme?: string;
}): Promise<MockInterviewFeedback> {
  const prompt = `Target Career Path: ${params.careerPath} (${params.sector})
${params.faculty ? `Student Faculty: ${params.faculty}` : ''}
${params.programme ? `Programme: ${params.programme}` : ''}
Question ${params.questionIndex} of 3 (${params.competency}):
Scenario: ${params.scenario}
Question: ${params.question}

Candidate Response:
"""
${params.answer}
"""

Evaluate this response fairly as a Kampala hiring panelist / SLAU career coach.
Score 1 to 10 (integer), provide 2 concise strengths, 2 concrete improvements (grounded in STAR structure and role-specific Ugandan workplace standards), a 2-sentence feedback summary, and 1 concise sample improved sentence the candidate could say.`;

  return callGeminiWithRetry(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: `${SYSTEM_PROMPT}\nYou are evaluating a student's situational mock interview response in real time. Be constructive, specific, and grounded in the candidate's actual wording.`,
        responseMimeType: 'application/json',
        ...(model === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: {
              type: Type.INTEGER,
              description: 'Readiness score from 1 to 10.',
            },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 concise specific strengths observed in the answer.',
            },
            improvements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 concrete actionable improvements.',
            },
            feedbackSummary: {
              type: Type.STRING,
              description: '2-sentence real-time coaching assessment.',
            },
            suggestedPhrase: {
              type: Type.STRING,
              description: 'One concise stronger STAR-style phrasing example.',
            },
          },
          required: ['score', 'strengths', 'improvements', 'feedbackSummary', 'suggestedPhrase'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    const rawScore = Number(parsed?.score);
    const score = Number.isFinite(rawScore)
      ? Math.max(1, Math.min(10, Math.round(rawScore)))
      : 6;

    return {
      questionIndex: params.questionIndex,
      score,
      strengths: Array.isArray(parsed?.strengths)
        ? parsed.strengths.slice(0, 3).map((s: any) => String(s).trim()).filter(Boolean)
        : [],
      improvements: Array.isArray(parsed?.improvements)
        ? parsed.improvements.slice(0, 3).map((s: any) => String(s).trim()).filter(Boolean)
        : [],
      feedbackSummary: String(parsed?.feedbackSummary || '').trim(),
      suggestedPhrase: String(parsed?.suggestedPhrase || '').trim(),
    };
  });
}

export async function generateTailoredCvAndCoverLetter(params: {
  studentName: string;
  profile: StudentAssessmentForm;
  careerPath: string;
  sector: string;
  skillGaps: Array<{ skill: string; current: number; required: number; gap: number }>;
  targetPlacement?: {
    title: string;
    organization: string;
    location: string;
    requiredSkills: string[];
    summary: string;
  };
  verifiedEvidence?: Array<{ label: string; kind: string; url: string }>;
}): Promise<GeneratedCvPackage> {
  const { profile, targetPlacement } = params;
  const gradesSummary = Object.entries(profile.coreGrades || {})
    .filter(([, g]) => Boolean(g))
    .map(([course, grade]) => `${course}: ${grade}`)
    .join(', ');
  const topSkills = Object.entries(profile.skills || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([skill, rating]) => `${skill} (${rating}/5)`)
    .join(', ');

  const targetOrg = targetPlacement?.organization || `${params.sector} Employers in Kampala`;
  const targetRole = targetPlacement?.title || params.careerPath;

  const prompt = `Student Candidate: ${params.studentName || 'St. Lawrence University Finalist'}
Registration No.: ${profile.studentNumber || 'SLAU Candidate'}
Faculty: ${profile.faculty}
Programme: ${profile.programme} (Year ${profile.yearOfStudy})
CGPA: ${profile.cgpa.toFixed(2)} / 5.00
Core Course Grades: ${gradesSummary || 'Strong undergraduate foundation'}
Top Competency Ratings: ${topSkills}
Career Interests: ${profile.interests.join(', ') || 'General'}
Extracurriculars: ${profile.extracurriculars.join(', ') || 'University Academic Society'}
Career Aspirations: ${profile.aspirations}
Top Matched Career Path: ${params.careerPath} (${params.sector})
${targetPlacement ? `Target Placement Opportunity: ${targetPlacement.title} at ${targetPlacement.organization} (${targetPlacement.location}). Required Skills: ${targetPlacement.requiredSkills.join(', ')}. Role Summary: ${targetPlacement.summary}` : ''}
${params.verifiedEvidence && params.verifiedEvidence.length > 0 ? `Verified Portfolio Evidence & Certificates:\n${params.verifiedEvidence.map((ev) => `- [${ev.kind}] ${ev.label}: ${ev.url}`).join('\n')}` : ''}

Create a truthful, ATS-friendly Ugandan graduate/internship CV package and tailored 3-paragraph cover letter grounded strictly in this student's actual SLAU academics, skills, verified portfolio proof, extracurriculars, and target opportunity (do NOT invent fake past employers or fake degrees).`;

  return callGeminiWithRetry(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: `${SYSTEM_PROMPT}\nGenerate structured ATS CV sections and a formal Ugandan workplace cover letter. Only state factual qualifications provided in the student's profile.`,
        responseMimeType: 'application/json',
        ...(model === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'Concise 1-line CV headline.' },
            professionalSummary: {
              type: Type.STRING,
              description: '3-sentence ATS-friendly professional summary.',
            },
            coreCompetencies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '5 to 7 concise competency keywords.',
            },
            academicHighlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 factual academic highlights referencing SLAU programme, CGPA, and core courses.',
            },
            projectAndLeadershipBullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 impact-oriented bullets grounded in coursework & extracurriculars.',
            },
            coverLetterSubject: {
              type: Type.STRING,
              description: 'Formal RE: subject line for the cover letter.',
            },
            coverLetterSalutation: {
              type: Type.STRING,
              description: 'Formal salutation addressed to the hiring manager/organization.',
            },
            coverLetterParagraphs: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exactly 3 crisp body paragraphs tailored to Uganda placement expectations.',
            },
            closingSignOff: {
              type: Type.STRING,
              description: 'Formal closing such as Yours sincerely,',
            },
          },
          required: [
            'headline',
            'professionalSummary',
            'coreCompetencies',
            'academicHighlights',
            'projectAndLeadershipBullets',
            'coverLetterSubject',
            'coverLetterSalutation',
            'coverLetterParagraphs',
            'closingSignOff',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      careerTarget: targetRole,
      organizationTarget: targetOrg,
      headline: String(parsed?.headline || `${profile.programme} Candidate | ${params.careerPath}`).trim(),
      professionalSummary: String(parsed?.professionalSummary || '').trim(),
      coreCompetencies: Array.isArray(parsed?.coreCompetencies)
        ? parsed.coreCompetencies.slice(0, 8).map((s: any) => String(s).trim()).filter(Boolean)
        : [],
      academicHighlights: Array.isArray(parsed?.academicHighlights)
        ? parsed.academicHighlights.slice(0, 5).map((s: any) => String(s).trim()).filter(Boolean)
        : [],
      projectAndLeadershipBullets: Array.isArray(parsed?.projectAndLeadershipBullets)
        ? parsed.projectAndLeadershipBullets
            .slice(0, 5)
            .map((s: any) => String(s).trim())
            .filter(Boolean)
        : [],
      coverLetterSubject: String(
        parsed?.coverLetterSubject || `Application for ${targetRole} at ${targetOrg}`,
      ).trim(),
      coverLetterSalutation: String(
        parsed?.coverLetterSalutation || `Dear Hiring Manager at ${targetOrg},`,
      ).trim(),
      coverLetterParagraphs: Array.isArray(parsed?.coverLetterParagraphs)
        ? parsed.coverLetterParagraphs
            .slice(0, 4)
            .map((p: any) => String(p).trim())
            .filter(Boolean)
        : [],
      closingSignOff: String(parsed?.closingSignOff || 'Yours sincerely,').trim(),
    };
  });
}

export async function extractTranscriptProfile(params: {
  mimeType: string;
  dataBase64: string;
}): Promise<ExtractedTranscriptData> {
  const cleanBase64 = params.dataBase64.replace(/^data:[^;]+;base64,/, '').trim();

  const prompt = `Inspect this St. Lawrence University (SLAU) provisional academic transcript or student result slip.
Extract:
- studentNumber (registration/student ID number if shown, else empty string)
- faculty (faculty name if printed or inferred from programme)
- programme (degree or diploma programme title)
- yearOfStudy (integer 1-4 if identifiable, else 0)
- cgpa (cumulative GPA on 5.0 scale if printed, else 0)
- coreGrades (up to 6 course names and their letter grades like A, B+, B, C+, C, D+, D)
- notes (1 concise note confirming what was extracted or unclear)`;

  return callGeminiWithRetry(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: cleanBase64,
          },
        },
        prompt,
      ],
      config: {
        systemInstruction:
          'Extract academic transcript fields accurately from the attached university result slip or transcript document. Do not fabricate grades not visible on the document.',
        responseMimeType: 'application/json',
        ...(model === 'gemini-4-hydrogen'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            studentNumber: { type: Type.STRING },
            faculty: { type: Type.STRING },
            programme: { type: Type.STRING },
            yearOfStudy: { type: Type.INTEGER },
            cgpa: { type: Type.NUMBER },
            coreGrades: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  course: { type: Type.STRING },
                  grade: { type: Type.STRING },
                },
                required: ['course', 'grade'],
              },
            },
            notes: { type: Type.STRING },
          },
          required: ['studentNumber', 'faculty', 'programme', 'yearOfStudy', 'cgpa', 'coreGrades'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      studentNumber: String(parsed?.studentNumber || '').trim(),
      faculty: String(parsed?.faculty || '').trim(),
      programme: String(parsed?.programme || '').trim(),
      yearOfStudy: Number(parsed?.yearOfStudy || 0),
      cgpa: Number(parsed?.cgpa || 0),
      coreGrades: Array.isArray(parsed?.coreGrades)
        ? parsed.coreGrades
            .slice(0, 8)
            .map((c: any) => ({
              course: String(c?.course || '').trim(),
              grade: String(c?.grade || '').trim(),
            }))
            .filter((c: { course: string; grade: string }) => c.course && c.grade)
        : [],
      notes: String(parsed?.notes || '').trim(),
    };
  });
}

