import { CAREER_PATHS, type CareerPathSpec } from '../data/ugandaCareerDataset.ts';

export interface MockInterviewQuestion {
  index: number;
  competency: string;
  scenario: string;
  question: string;
  hint: string;
}

export interface MockInterviewFeedback {
  questionIndex: number;
  score: number;
  strengths: string[];
  improvements: string[];
  feedbackSummary: string;
  suggestedPhrase: string;
}

export interface MockInterviewExchange {
  question: MockInterviewQuestion;
  answer: string;
  feedback: MockInterviewFeedback;
}

export interface MockInterviewSummary {
  completedCount: number;
  totalQuestions: number;
  averageScore: number;
  readinessBand: 'Interview Ready' | 'Competitive' | 'Developing';
  topStrengths: string[];
  keyFocusAreas: string[];
}

export function resolveInterviewCareerPath(params: {
  topCareerPath?: string;
  faculty?: string;
}): CareerPathSpec {
  if (params.topCareerPath) {
    const exact = CAREER_PATHS.find(
      (c) => c.title.toLowerCase() === params.topCareerPath!.trim().toLowerCase(),
    );
    if (exact) return exact;
  }

  if (params.faculty) {
    const byFaculty = CAREER_PATHS.find((c) => c.faculties.includes(params.faculty!));
    if (byFaculty) return byFaculty;
  }

  return CAREER_PATHS[0];
}

export function validateInterviewAnswer(answer: string): {
  valid: boolean;
  error?: string;
} {
  const trimmed = answer.trim();
  if (trimmed.length < 15) {
    return {
      valid: false,
      error:
        'Please write at least 15 characters describing how you would handle the situation (try using Situation, Action, Result).',
    };
  }
  if (trimmed.length > 2500) {
    return {
      valid: false,
      error: 'Please keep your interview response under 2,500 characters.',
    };
  }
  return { valid: true };
}

export function summarizeMockInterview(
  exchanges: MockInterviewExchange[],
): MockInterviewSummary {
  const completedCount = exchanges.length;
  const totalQuestions = 3;

  if (completedCount === 0) {
    return {
      completedCount: 0,
      totalQuestions,
      averageScore: 0,
      readinessBand: 'Developing',
      topStrengths: [],
      keyFocusAreas: [],
    };
  }

  const totalScore = exchanges.reduce(
    (sum, item) => sum + Math.max(1, Math.min(10, Number(item.feedback.score) || 1)),
    0,
  );
  const averageScore = Math.round((totalScore / completedCount) * 10) / 10;

  let readinessBand: MockInterviewSummary['readinessBand'] = 'Developing';
  if (averageScore >= 8) {
    readinessBand = 'Interview Ready';
  } else if (averageScore >= 6) {
    readinessBand = 'Competitive';
  }

  const topStrengths = exchanges
    .map((e) => e.feedback.strengths[0])
    .filter((s): s is string => Boolean(s));

  const keyFocusAreas = exchanges
    .map((e) => e.feedback.improvements[0])
    .filter((s): s is string => Boolean(s));

  return {
    completedCount,
    totalQuestions,
    averageScore,
    readinessBand,
    topStrengths,
    keyFocusAreas,
  };
}
