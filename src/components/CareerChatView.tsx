import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { CAREER_PATHS } from '../data/ugandaCareerDataset';
import {
  MockInterviewExchange,
  MockInterviewQuestion,
  resolveInterviewCareerPath,
  summarizeMockInterview,
  validateInterviewAnswer,
} from '../utils/mockInterview';

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export type CareerChatMode = 'qa' | 'interview';

export interface MockInterviewSession {
  careerPathId: string;
  questions: MockInterviewQuestion[];
  exchanges: MockInterviewExchange[];
  currentIndex: number;
  loadingQuestions: boolean;
  evaluatingAnswer: boolean;
  error: string | null;
}

export interface MockInterviewHistoryItem {
  id: number | string;
  careerPathId: string;
  careerPathTitle: string;
  averageScore: number;
  readinessBand: string;
  createdAt?: string | null;
}

interface CareerChatViewProps {
  messages: ChatTurn[];
  onSendMessage: (message: string) => Promise<void>;
  sending: boolean;
  error: string | null;
  profileSummary: {
    faculty: string;
    programme: string;
    cgpa: number;
    topCareerPath?: string;
  };
  interviewSession: MockInterviewSession;
  pastInterviewSessions?: MockInterviewHistoryItem[];
  onSelectInterviewCareer: (careerPathId: string) => void;
  onStartMockInterview: (careerPathId: string) => Promise<void>;
  onSubmitInterviewAnswer: (answer: string) => Promise<void>;
  onResetMockInterview: () => void;
}

const STARTER_PROMPTS = [
  'Which Kampala internships fit my current faculty and CGPA?',
  'How can I close my top skill gaps before Year 3 industrial training?',
  'Compare career growth in FinTech vs Public Sector ICT in Uganda (UBOS 2024).',
  'What documents and portfolio items do Ugandan employers like MTN or Stanbic expect?',
];

export function CareerChatView({
  messages,
  onSendMessage,
  sending,
  error,
  profileSummary,
  interviewSession,
  pastInterviewSessions,
  onSelectInterviewCareer,
  onStartMockInterview,
  onSubmitInterviewAnswer,
  onResetMockInterview,
}: CareerChatViewProps) {
  const [mode, setMode] = useState<CareerChatMode>('qa');
  const [draft, setDraft] = useState('');
  const [answerDraft, setAnswerDraft] = useState('');
  const [answerValidationError, setAnswerValidationError] = useState<string | null>(null);

  const recommendedFallback = resolveInterviewCareerPath({
    topCareerPath: profileSummary.topCareerPath,
    faculty: profileSummary.faculty,
  });

  const activeCareer =
    CAREER_PATHS.find((c) => c.id === interviewSession.careerPathId) ??
    recommendedFallback;

  const isTopMatchedRole = Boolean(
    profileSummary.topCareerPath &&
      activeCareer.title.toLowerCase() === profileSummary.topCareerPath.trim().toLowerCase(),
  );

  const totalQuestions = interviewSession.questions.length;
  const completedCount = interviewSession.exchanges.length;
  const isCompleted = totalQuestions === 3 && completedCount === 3;
  const activeQuestion =
    totalQuestions > 0 && !isCompleted
      ? interviewSession.questions[interviewSession.currentIndex]
      : null;

  const summary = summarizeMockInterview(interviewSession.exchanges);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateInterviewAnswer(answerDraft);
    if (!check.valid) {
      setAnswerValidationError(check.error || 'Please enter a complete response.');
      return;
    }
    setAnswerValidationError(null);
    const submitted = answerDraft.trim();
    await onSubmitInterviewAnswer(submitted);
    setAnswerDraft('');
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            NLP Chatbot & Mock Interview Coach · Grounded in SLAU Curricula & Uganda Labour Market
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Career Guidance & Work Placement Q&A
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Active Context: {profileSummary.faculty || 'Faculty not selected'} ·{' '}
            {profileSummary.programme || 'Programme not selected'} · CGPA{' '}
            <span className="font-mono tabular-nums">
              {Number.isFinite(profileSummary.cgpa) && profileSummary.cgpa >= 1
                ? profileSummary.cgpa.toFixed(2)
                : 'Not set'}
            </span>
            {profileSummary.topCareerPath ? ` · Top Match: ${profileSummary.topCareerPath}` : ''}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          role="group"
          aria-label="Assistant Interaction Mode"
          className="inline-flex w-full items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1 sm:w-auto shrink-0"
        >
          <button
            type="button"
            data-testid="mode-career-qa"
            onClick={() => setMode('qa')}
            aria-pressed={mode === 'qa'}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-initial ${
              mode === 'qa'
                ? 'bg-white text-[#0F294A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Career Q&A</span>
          </button>

          <button
            type="button"
            data-testid="mode-mock-interview"
            onClick={() => setMode('interview')}
            aria-pressed={mode === 'interview'}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-initial ${
              mode === 'interview'
                ? 'bg-white text-[#0F294A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mock Interview</span>
          </button>
        </div>
      </section>

      {mode === 'qa' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Quick Prompt Starters */}
          <aside className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-4">
            <h2 className="text-sm font-semibold text-slate-900">Suggested Career Queries</h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Select a question or type your own query regarding Ugandan internships, RIASEC fit, or skill-gap training.
            </p>
            <div className="space-y-2 pt-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => onSendMessage(prompt)}
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white disabled:opacity-60"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </aside>

          {/* Conversation Panel */}
          <section className="flex min-h-[380px] min-w-0 flex-col justify-between rounded-lg border border-slate-200 bg-white sm:min-h-[460px] lg:col-span-8">
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-slate-800">
                    Ask the SLAU Career Guidance Assistant
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Your faculty, CGPA, and AI match results are automatically shared for tailored Ugandan placement advice.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-lg px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-[#0F294A] text-white'
                        : 'mr-auto max-w-[92%] border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="mb-1 text-[11px] font-medium opacity-75">
                      {msg.role === 'user' ? 'Student' : 'SLAU Career Guidance NLP'}
                    </p>
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>
                ))
              )}

              {sending && (
                <div className="mr-auto max-w-[75%] rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  Analysing your career question...
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 p-4">
              {error && (
                <div
                  role="alert"
                  className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {error}
                </div>
              )}
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <label htmlFor="chat-input" className="sr-only">
                  Ask a career guidance question
                </label>
                <input
                  id="chat-input"
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask about Kampala internships, CV preparation, or skill gaps..."
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </section>
        </div>
      ) : (
        /* Mock Interview Mode */
        <div
          data-testid="mock-interview-workspace"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left Panel: Role Setup & 3-Question Progress */}
          <aside className="min-w-0 space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                3-Question Situational Mock Interview
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Practice 3 Ugandan workplace scenarios tailored to your matched career path and receive instant coaching after each answer.
              </p>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <label
                htmlFor="interview-career-select"
                className="block text-xs font-medium text-slate-700"
              >
                Target Career Path {isTopMatchedRole ? '(Top AI Match)' : ''}
              </label>
              <select
                id="interview-career-select"
                value={activeCareer.id}
                disabled={
                  interviewSession.loadingQuestions ||
                  interviewSession.evaluatingAnswer ||
                  (totalQuestions > 0 && !isCompleted)
                }
                onChange={(e) => onSelectInterviewCareer(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-[#0F294A] focus:outline-none disabled:bg-slate-50"
              >
                {CAREER_PATHS.map((career) => (
                  <option key={career.id} value={career.id}>
                    {career.title}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500">
                Sector: {activeCareer.sector} · Cluster: {activeCareer.cluster}
              </p>
            </div>

            {/* 3-Step Progress List */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>Interview Progress</span>
                <span className="font-mono tabular-nums">
                  {completedCount} / 3 answered
                </span>
              </div>

              <div className="space-y-1.5">
                {[1, 2, 3].map((stepNum) => {
                  const exchange = interviewSession.exchanges.find(
                    (e) => e.question.index === stepNum,
                  );
                  const isCurrent =
                    activeQuestion && activeQuestion.index === stepNum;
                  return (
                    <div
                      key={stepNum}
                      className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs ${
                        exchange
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : isCurrent
                            ? 'border-[#0F294A] bg-slate-50 font-semibold text-[#0F294A]'
                            : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      <span className="truncate">
                        Question 0{stepNum}
                        {interviewSession.questions[stepNum - 1]?.competency
                          ? ` · ${interviewSession.questions[stepNum - 1].competency}`
                          : ''}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums shrink-0 ml-2">
                        {exchange ? `${exchange.feedback.score}/10` : isCurrent ? 'Active' : 'Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {totalQuestions > 0 && (
              <button
                type="button"
                data-testid="reset-mock-interview-btn"
                onClick={() => {
                  setAnswerDraft('');
                  setAnswerValidationError(null);
                  onResetMockInterview();
                }}
                disabled={interviewSession.loadingQuestions || interviewSession.evaluatingAnswer}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restart Interview</span>
              </button>
            )}

            {pastInterviewSessions && pastInterviewSessions.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-semibold text-slate-900">
                  Saved Practice History ({pastInterviewSessions.length})
                </h3>
                <div className="space-y-1.5">
                  {pastInterviewSessions.slice(0, 4).map((hist) => (
                    <div
                      key={hist.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">
                          {hist.careerPathTitle}
                        </p>
                        <p className="text-slate-500">{hist.readinessBand}</p>
                      </div>
                      <span className="font-mono font-semibold text-[#0F294A] tabular-nums shrink-0">
                        {hist.averageScore.toFixed(1)}/10
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Right Panel: Active Situational Question, Response Box & Real-Time Feedback */}
          <section className="min-w-0 space-y-5 lg:col-span-8">
            {interviewSession.error && (
              <div
                role="alert"
                data-testid="mock-interview-error"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
              >
                {interviewSession.error}
              </div>
            )}

            {/* Start Screen */}
            {totalQuestions === 0 && (
              <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>AI Panel Preparation · {activeCareer.title}</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">
                  Ready for Your 3-Question Situational Mock Interview?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  You will face three real-world workplace scenarios tailored to{' '}
                  <strong className="font-semibold text-slate-800">
                    {activeCareer.title}
                  </strong>{' '}
                  roles in Uganda. After each response, you receive real-time scoring, strengths, and STAR-method coaching before moving to the next question.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="start-mock-interview-btn"
                    onClick={() => onStartMockInterview(activeCareer.id)}
                    disabled={interviewSession.loadingQuestions}
                    className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {interviewSession.loadingQuestions
                        ? 'Preparing 3 Situational Questions...'
                        : 'Start 3-Question Mock Interview'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Final Completed Summary Card */}
            {isCompleted && (
              <div
                data-testid="mock-interview-summary"
                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6"
              >
                <div className="flex flex-col gap-3 border-b border-emerald-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wide">
                        Mock Interview Complete · {summary.readinessBand}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">
                      {activeCareer.title} Panel Readiness
                    </h3>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                      {summary.averageScore.toFixed(1)} / 10
                    </span>
                    <p className="text-[11px] text-slate-600">Average across 3 questions</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-emerald-900">Top Demonstrated Strengths</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                      {summary.topStrengths.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-amber-900">Priority Coaching Focus</h4>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                      {summary.keyFocusAreas.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-emerald-200/70">
                  <button
                    type="button"
                    data-testid="restart-mock-interview-btn"
                    onClick={() => onStartMockInterview(activeCareer.id)}
                    disabled={interviewSession.loadingQuestions}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {interviewSession.loadingQuestions
                        ? 'Preparing New Round...'
                        : 'Practice Another Round'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Active Question Form */}
            {activeQuestion && (
              <div
                data-testid="mock-interview-question-card"
                className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums">
                    Question {activeQuestion.index} of 3
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    {activeQuestion.competency}
                  </span>
                </div>

                {activeQuestion.scenario && (
                  <p className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                    <strong className="font-semibold text-slate-900">Scenario: </strong>
                    {activeQuestion.scenario}
                  </p>
                )}

                <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900">
                  {activeQuestion.question}
                </h3>
                <p className="mt-1.5 text-xs text-slate-500">
                  Coaching Tip: {activeQuestion.hint}
                </p>

                <form onSubmit={handleSubmitAnswer} noValidate className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="mock-interview-answer"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Your Situational Response (STAR format recommended)
                    </label>
                    <textarea
                      id="mock-interview-answer"
                      rows={4}
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      disabled={interviewSession.evaluatingAnswer}
                      placeholder="Describe the concrete steps you would take, tools or stakeholders involved, and expected measurable outcome..."
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none disabled:bg-slate-50"
                    />
                  </div>

                  {answerValidationError && (
                    <div
                      role="alert"
                      data-testid="interview-answer-validation-error"
                      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                    >
                      {answerValidationError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      Real-time feedback generated after submitting each answer.
                    </span>
                    <button
                      type="submit"
                      data-testid="submit-interview-answer-btn"
                      disabled={interviewSession.evaluatingAnswer}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {interviewSession.evaluatingAnswer
                          ? 'Evaluating Response...'
                          : 'Submit Answer & Get Feedback'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Real-Time Feedback History Cards */}
            {interviewSession.exchanges.length > 0 && (
              <div
                data-testid="mock-interview-feedback-list"
                className="space-y-4"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  Real-Time Panel Feedback ({interviewSession.exchanges.length} of 3)
                </h3>

                {[...interviewSession.exchanges].reverse().map((item) => (
                  <article
                    key={item.question.index}
                    data-testid={`interview-feedback-card-${item.question.index}`}
                    className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                          Question 0{item.question.index} · {item.question.competency}
                        </span>
                        <h4 className="mt-0.5 text-sm font-semibold text-slate-900">
                          {item.question.question}
                        </h4>
                      </div>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          item.feedback.score >= 8
                            ? 'text-emerald-700'
                            : item.feedback.score >= 6
                              ? 'text-[#0F294A]'
                              : 'text-amber-700'
                        }`}
                      >
                        {item.feedback.score} / 10
                      </span>
                    </div>

                    <p className="mt-3 rounded bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <strong className="font-semibold text-slate-900">Your Answer: </strong>
                      {item.answer}
                    </p>

                    <p className="mt-3 text-xs leading-relaxed text-slate-800">
                      {item.feedback.feedbackSummary}
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div className="rounded-md border border-emerald-100 bg-emerald-50/50 p-3">
                        <h5 className="font-semibold text-emerald-900">Strengths</h5>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                          {item.feedback.strengths.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-md border border-amber-100 bg-amber-50/50 p-3">
                        <h5 className="font-semibold text-amber-900">How to Improve</h5>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                          {item.feedback.improvements.map((imp, idx) => (
                            <li key={idx}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {item.feedback.suggestedPhrase && (
                      <blockquote className="mt-3 border-l-2 border-[#0F294A] pl-3 text-xs italic text-slate-700">
                        “{item.feedback.suggestedPhrase}”
                      </blockquote>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
