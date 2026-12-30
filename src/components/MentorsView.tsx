import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  Inbox,
  MessageSquarePlus,
  Search,
  Send,
  Star,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CAREER_PATHS } from '../data/ugandaCareerDataset';
import { downloadMentorshipIcs } from '../utils/calendar';
import {
  ALUMNI_MENTORS,
  AlumniMentor,
  filterMentors,
  getAvailableMentorClusters,
  MentorRequestRecord,
  resolveDefaultMentorFilter,
  validateMentorFeedbackInput,
  validateMentorProfileInput,
  validateMentorRequestInput,
  validateMentorResponseInput,
} from '../utils/mentors';

interface MentorInboxItem {
  id: number;
  mentorId: string;
  mentorName: string;
  goalNote: string;
  preferredFormat: string;
  status: string;
  scheduledSlot: string;
  mentorReplyNote: string;
  meetingLink: string;
  studentName: string;
  studentEmail: string;
  studentProgramme: string;
  studentFaculty: string;
  createdAt: string;
}

interface MentorsViewProps {
  mentors?: AlumniMentor[];
  primaryKnnCluster: string | null;
  topCareerPathId: string | null;
  topCareerPathTitle: string | null;
  mentorRequests: MentorRequestRecord[];
  onSubmitMentorRequest: (payload: {
    mentor: AlumniMentor;
    goalNote: string;
    preferredFormat: string;
    scheduledSlot?: string;
  }) => Promise<void>;
  onWithdrawMentorRequest: (mentorId: string) => Promise<void>;
  onCompleteMentorSession: (mentorId: string) => Promise<void>;
  onSubmitMentorFeedback: (payload: {
    mentorId: string;
    rating: number;
    testimonial: string;
  }) => Promise<void>;
  onGoToAssessment: () => void;
  isAuthenticated: boolean;
  onSignIn: () => void;
  getToken?: () => Promise<string | null>;
  onRefreshMentors?: (next: AlumniMentor[]) => void;
  studentName?: string;
}

const SESSION_FORMATS = [
  '30-min Virtual Google Meet',
  'Campus Career Clinic (Kampala)',
  'CV & Portfolio Review via Email',
];

const DEFAULT_OFFICE_SLOTS = [
  'Thursday 15:00 EAT',
  'Friday 14:00 EAT',
  'Saturday 10:30 EAT',
];

export function MentorsView({
  mentors,
  primaryKnnCluster,
  topCareerPathId,
  topCareerPathTitle,
  mentorRequests,
  onSubmitMentorRequest,
  onWithdrawMentorRequest,
  onCompleteMentorSession,
  onSubmitMentorFeedback,
  onGoToAssessment,
  isAuthenticated,
  onSignIn,
  getToken,
  onRefreshMentors,
  studentName,
}: MentorsViewProps) {
  const mentorDirectory = mentors && mentors.length > 0 ? mentors : ALUMNI_MENTORS;
  const mentorIds = useMemo(() => mentorDirectory.map((m) => m.id), [mentorDirectory]);
  const clusters = useMemo(() => getAvailableMentorClusters(), []);
  const defaultFilter = useMemo(
    () => resolveDefaultMentorFilter(primaryKnnCluster, topCareerPathId),
    [primaryKnnCluster, topCareerPathId],
  );

  const [selectedCluster, setSelectedCluster] = useState<string>(defaultFilter.cluster);
  const [selectedCareerPathId, setSelectedCareerPathId] = useState<string>('All');
  const [selectedAvailability, setSelectedAvailability] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSelectedCluster(defaultFilter.cluster);
  }, [defaultFilter.cluster]);

  const [activeRequestMentorId, setActiveRequestMentorId] = useState<string | null>(null);
  const [goalNote, setGoalNote] = useState('');
  const [preferredFormat, setPreferredFormat] = useState(SESSION_FORMATS[0]);
  const [scheduledSlot, setScheduledSlot] = useState(DEFAULT_OFFICE_SLOTS[0]);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Per-session Leave Feedback draft states
  const [feedbackDrafts, setFeedbackDrafts] = useState<
    Record<string, { rating: number; testimonial: string }>
  >({});
  const [feedbackErrors, setFeedbackErrors] = useState<Record<string, string | null>>({});
  const [feedbackSubmittingId, setFeedbackSubmittingId] = useState<string | null>(null);
  const [editingFeedbackIds, setEditingFeedbackIds] = useState<Set<string>>(new Set());

  // Alumni Mentor Registration & Two-Way Inbox
  const [portalOpen, setPortalOpen] = useState(false);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxRequests, setInboxRequests] = useState<MentorInboxItem[]>([]);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [portalNotice, setPortalNotice] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [mentorForm, setMentorForm] = useState({
    name: '',
    graduationYear: String(new Date().getFullYear() - 3),
    programme: 'BSc in Information Technology',
    currentRole: '',
    organization: '',
    location: 'Kampala, Uganda',
    careerPathId: CAREER_PATHS[0]?.id || 'software-data-eng',
    availability: 'Bi-weekly Virtual',
    officeHoursSlotsText: 'Thursday 15:00 EAT, Saturday 10:30 EAT',
    focusAreasText: 'Career Preparation, Ugandan Placements, Portfolio Review',
    bio: '',
  });

  const [replyDrafts, setReplyDrafts] = useState<
    Record<
      number,
      {
        status: 'Accepted' | 'Rescheduled' | 'Declined';
        scheduledSlot: string;
        meetingLink: string;
        mentorReplyNote: string;
      }
    >
  >({});
  const [replyingId, setReplyingId] = useState<number | null>(null);

  const loadMentorInbox = useCallback(async () => {
    if (!isAuthenticated || !getToken) return;
    setLoadingInbox(true);
    setPortalError(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch('/api/mentors/inbox', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load alumni mentor inbox.');
      if (data.mentorProfile) {
        const p = data.mentorProfile;
        setMentorForm({
          name: p.name || '',
          graduationYear: String(p.graduationYear || 2021),
          programme: p.programme || 'BSc in Information Technology',
          currentRole: p.currentRole || '',
          organization: p.organization || '',
          location: p.location || 'Kampala, Uganda',
          careerPathId: p.careerPathId || CAREER_PATHS[0]?.id || 'software-data-eng',
          availability: p.availability || 'Bi-weekly Virtual',
          officeHoursSlotsText: Array.isArray(p.officeHoursSlots)
            ? p.officeHoursSlots.join(', ')
            : 'Thursday 15:00 EAT',
          focusAreasText: Array.isArray(p.focusAreas) ? p.focusAreas.join(', ') : '',
          bio: p.bio || '',
        });
      }
      setInboxRequests(Array.isArray(data.requests) ? data.requests : []);
    } catch (err: any) {
      setPortalError(err?.message || 'Failed to load alumni mentor portal.');
    } finally {
      setLoadingInbox(false);
    }
  }, [isAuthenticated, getToken]);

  useEffect(() => {
    if (portalOpen && isAuthenticated) {
      loadMentorInbox();
    }
  }, [portalOpen, isAuthenticated, loadMentorInbox]);

  const requestByMentorId = useMemo(() => {
    const map = new Map<string, MentorRequestRecord>();
    for (const req of mentorRequests) {
      map.set(req.mentorId, req);
    }
    return map;
  }, [mentorRequests]);

  const completedSessions = useMemo(
    () => mentorRequests.filter((r) => r.status === 'Completed'),
    [mentorRequests],
  );

  const filteredMentors = useMemo(
    () =>
      filterMentors(mentorDirectory, {
        cluster: selectedCluster,
        careerPathId: selectedCareerPathId,
        availability: selectedAvailability,
        query: searchQuery,
        prioritizedCareerPathId: topCareerPathId ?? undefined,
      }),
    [
      mentorDirectory,
      selectedCluster,
      selectedCareerPathId,
      selectedAvailability,
      searchQuery,
      topCareerPathId,
    ],
  );

  const openRequestForm = (mentor: AlumniMentor) => {
    setActiveRequestMentorId(mentor.id);
    setRequestError(null);
    const existing = requestByMentorId.get(mentor.id);
    const firstSlot =
      mentor.officeHoursSlots && mentor.officeHoursSlots.length > 0
        ? mentor.officeHoursSlots[0]
        : DEFAULT_OFFICE_SLOTS[0];
    setGoalNote(
      existing?.goalNote ||
        `Hello ${mentor.name.split(' ')[0]}, I am targeting ${mentor.careerPathTitle} and would value your advice on preparing for Ugandan work placements.`,
    );
    setPreferredFormat(existing?.preferredFormat || SESSION_FORMATS[0]);
    setScheduledSlot(existing?.scheduledSlot || firstSlot);
  };

  const handleSendRequest = async (mentor: AlumniMentor) => {
    const check = validateMentorRequestInput(
      {
        mentorId: mentor.id,
        goalNote,
        preferredFormat,
      },
      mentorIds,
    );
    if (!check.valid) {
      setRequestError(check.error || 'Please enter a valid mentorship note.');
      return;
    }

    setRequestError(null);
    setSubmittingId(mentor.id);
    try {
      await onSubmitMentorRequest({
        mentor,
        goalNote: goalNote.trim(),
        preferredFormat,
        scheduledSlot: scheduledSlot.trim(),
      });
      setActiveRequestMentorId(null);
      setStatusNotice(
        isAuthenticated
          ? `Mentorship request sent to ${mentor.name} (${scheduledSlot.trim() || 'flexible slot'}) and saved to Cloud SQL.`
          : `Mentorship request recorded for ${mentor.name} in this session.`,
      );
    } catch (err: any) {
      setRequestError(err?.message || 'Could not submit mentorship request.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleMarkCompleted = async (mentor: AlumniMentor) => {
    setCompletingId(mentor.id);
    try {
      await onCompleteMentorSession(mentor.id);
      setStatusNotice(
        `Session with ${mentor.name} marked completed. You can now rate and leave a testimonial below.`,
      );
    } catch (err: any) {
      setStatusNotice(err?.message || 'Could not update session status.');
    } finally {
      setCompletingId(null);
    }
  };

  const getFeedbackDraft = (record: MentorRequestRecord) => {
    return (
      feedbackDrafts[record.mentorId] ?? {
        rating: record.rating ?? 5,
        testimonial: record.testimonial ?? '',
      }
    );
  };

  const updateFeedbackDraft = (
    record: MentorRequestRecord,
    patch: Partial<{ rating: number; testimonial: string }>,
  ) => {
    const current = getFeedbackDraft(record);
    setFeedbackDrafts((prev) => ({
      ...prev,
      [record.mentorId]: {
        ...current,
        ...patch,
      },
    }));
    if (feedbackErrors[record.mentorId]) {
      setFeedbackErrors((prev) => ({ ...prev, [record.mentorId]: null }));
    }
  };

  const handleFeedbackSubmit = async (record: MentorRequestRecord) => {
    const draft = getFeedbackDraft(record);
    const check = validateMentorFeedbackInput(
      {
        mentorId: record.mentorId,
        rating: draft.rating,
        testimonial: draft.testimonial,
      },
      mentorIds,
    );

    if (!check.valid) {
      setFeedbackErrors((prev) => ({
        ...prev,
        [record.mentorId]: check.error || 'Please provide a valid rating and testimonial.',
      }));
      return;
    }

    setFeedbackErrors((prev) => ({ ...prev, [record.mentorId]: null }));
    setFeedbackSubmittingId(record.mentorId);
    try {
      await onSubmitMentorFeedback({
        mentorId: record.mentorId,
        rating: draft.rating,
        testimonial: draft.testimonial.trim(),
      });
      setEditingFeedbackIds((prev) => {
        const next = new Set(prev);
        next.delete(record.mentorId);
        return next;
      });
      setStatusNotice(
        isAuthenticated
          ? `Feedback submitted for ${record.mentorName} and saved to Cloud SQL.`
          : `Testimonial recorded for ${record.mentorName} in this session.`,
      );
    } catch (err: any) {
      setFeedbackErrors((prev) => ({
        ...prev,
        [record.mentorId]: err?.message || 'Could not submit mentorship feedback.',
      }));
    } finally {
      setFeedbackSubmittingId(null);
    }
  };

  const handleSaveMentorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!getToken) return;
    setPortalError(null);
    setPortalNotice(null);

    const payload = {
      name: mentorForm.name.trim(),
      graduationYear: Number(mentorForm.graduationYear),
      programme: mentorForm.programme.trim(),
      currentRole: mentorForm.currentRole.trim(),
      organization: mentorForm.organization.trim(),
      location: mentorForm.location.trim(),
      careerPathId: mentorForm.careerPathId,
      availability: mentorForm.availability,
      officeHoursSlots: mentorForm.officeHoursSlotsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      focusAreas: mentorForm.focusAreasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      bio: mentorForm.bio.trim(),
    };

    const check = validateMentorProfileInput(payload);
    if (!check.valid) {
      setPortalError(check.error || 'Complete all alumni mentor fields.');
      return;
    }

    setSavingProfile(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/mentors/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ profile: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not publish alumni mentor profile.');
      if (Array.isArray(data.mentors)) {
        onRefreshMentors?.(data.mentors);
      }
      setPortalNotice(
        `Published "${payload.name}" to the live SLAU Alumni Mentor directory.`,
      );
      await loadMentorInbox();
    } catch (err: any) {
      setPortalError(err?.message || 'Failed to publish alumni profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const getReplyDraft = (item: MentorInboxItem) =>
    replyDrafts[item.id] ?? {
      status: (item.status === 'Rescheduled' || item.status === 'Declined'
        ? item.status
        : 'Accepted') as 'Accepted' | 'Rescheduled' | 'Declined',
      scheduledSlot: item.scheduledSlot || DEFAULT_OFFICE_SLOTS[0],
      meetingLink: item.meetingLink || '',
      mentorReplyNote: item.mentorReplyNote || '',
    };

  const handleRespondToInboxRequest = async (item: MentorInboxItem) => {
    if (!getToken) return;
    const draft = getReplyDraft(item);
    const check = validateMentorResponseInput({
      status: draft.status,
      scheduledSlot: draft.scheduledSlot,
      mentorReplyNote: draft.mentorReplyNote,
      meetingLink: draft.meetingLink,
    });
    if (!check.valid) {
      setPortalError(check.error || 'Complete your schedule response.');
      return;
    }

    setPortalError(null);
    setPortalNotice(null);
    setReplyingId(item.id);
    try {
      const token = await getToken();
      const res = await fetch('/api/mentors/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          requestId: item.id,
          status: draft.status,
          scheduledSlot: draft.scheduledSlot.trim(),
          meetingLink: draft.meetingLink.trim(),
          mentorReplyNote: draft.mentorReplyNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send mentorship schedule reply.');
      setPortalNotice(
        `Sent "${draft.status}" confirmation and calendar notification to ${item.studentName}.`,
      );
      await loadMentorInbox();
    } catch (err: any) {
      setPortalError(err?.message || 'Failed to reply to mentorship request.');
    } finally {
      setReplyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="border-b border-slate-200 pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              St. Lawrence University Alumni Mentorship Network · Kampala, Uganda
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Find an Alumni Career Mentor
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Connect with SLAU graduates working across Uganda, confirm office hours, and export calendar invites (.ics).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="font-mono text-xs font-medium text-[#0F294A] tabular-nums">
              Active Requests: {mentorRequests.length} · Completed: {completedSessions.length}
            </div>
            <button
              type="button"
              data-testid="toggle-alumni-portal-btn"
              onClick={() => setPortalOpen((prev) => !prev)}
              aria-expanded={portalOpen}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-[#0F294A] hover:text-white whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{portalOpen ? 'Hide Alumni Portal' : 'Alumni Mentor Portal & Inbox'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Two-Way Alumni Mentor Registration & Scheduling Inbox */}
      {portalOpen && (
        <section
          data-testid="alumni-mentor-portal"
          className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Alumni Mentor Registration & Two-Way Scheduling Inbox
              </h2>
              <p className="text-xs text-slate-500">
                SLAU graduates can publish verified mentor profiles, open office hours, and accept or reschedule student requests with instant email & calendar dispatch.
              </p>
            </div>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-md bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a66] shrink-0"
              >
                Sign in with Google
              </button>
            )}
          </div>

          {portalError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {portalError}
            </p>
          )}
          {portalNotice && (
            <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {portalNotice}
            </p>
          )}

          {!isAuthenticated ? (
            <p className="text-xs text-slate-600">
              Sign in with your Google account to register as an active SLAU Alumni Mentor or manage incoming mentorship requests.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveMentorProfile}
                noValidate
                className="space-y-3 rounded-md border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  My Alumni Mentor Profile
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="alumnus-name" className="mb-1 block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="alumnus-name"
                      type="text"
                      value={mentorForm.name}
                      onChange={(e) => setMentorForm({ ...mentorForm, name: e.target.value })}
                      placeholder="e.g., Josephine Nabirye"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="alumnus-grad-year" className="mb-1 block text-xs font-medium text-slate-700">
                      SLAU Graduation Year
                    </label>
                    <input
                      id="alumnus-grad-year"
                      type="number"
                      min={1995}
                      max={new Date().getFullYear() + 1}
                      value={mentorForm.graduationYear}
                      onChange={(e) => setMentorForm({ ...mentorForm, graduationYear: e.target.value })}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="alumnus-role" className="mb-1 block text-xs font-medium text-slate-700">
                      Current Role
                    </label>
                    <input
                      id="alumnus-role"
                      type="text"
                      value={mentorForm.currentRole}
                      onChange={(e) => setMentorForm({ ...mentorForm, currentRole: e.target.value })}
                      placeholder="e.g., Data Engineer"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="alumnus-org" className="mb-1 block text-xs font-medium text-slate-700">
                      Organization
                    </label>
                    <input
                      id="alumnus-org"
                      type="text"
                      value={mentorForm.organization}
                      onChange={(e) => setMentorForm({ ...mentorForm, organization: e.target.value })}
                      placeholder="e.g., Stanbic Bank Uganda"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="alumnus-career" className="mb-1 block text-xs font-medium text-slate-700">
                      Career Path Alignment
                    </label>
                    <select
                      id="alumnus-career"
                      value={mentorForm.careerPathId}
                      onChange={(e) => setMentorForm({ ...mentorForm, careerPathId: e.target.value })}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      {CAREER_PATHS.map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="alumnus-avail" className="mb-1 block text-xs font-medium text-slate-700">
                      Availability Mode
                    </label>
                    <select
                      id="alumnus-avail"
                      value={mentorForm.availability}
                      onChange={(e) => setMentorForm({ ...mentorForm, availability: e.target.value })}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="Weekly Office Hours">Weekly Office Hours</option>
                      <option value="Bi-weekly Virtual">Bi-weekly Virtual</option>
                      <option value="In-Person Kampala">In-Person Kampala</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="alumnus-slots" className="mb-1 block text-xs font-medium text-slate-700">
                    Open Office-Hour Slots (comma-separated)
                  </label>
                  <input
                    id="alumnus-slots"
                    type="text"
                    value={mentorForm.officeHoursSlotsText}
                    onChange={(e) =>
                      setMentorForm({ ...mentorForm, officeHoursSlotsText: e.target.value })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="alumnus-focus" className="mb-1 block text-xs font-medium text-slate-700">
                    Mentoring Topics (comma-separated)
                  </label>
                  <input
                    id="alumnus-focus"
                    type="text"
                    value={mentorForm.focusAreasText}
                    onChange={(e) =>
                      setMentorForm({ ...mentorForm, focusAreasText: e.target.value })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="alumnus-bio" className="mb-1 block text-xs font-medium text-slate-700">
                    Mentorship Bio
                  </label>
                  <textarea
                    id="alumnus-bio"
                    rows={2}
                    value={mentorForm.bio}
                    onChange={(e) => setMentorForm({ ...mentorForm, bio: e.target.value })}
                    placeholder="Share how you can help SLAU students prepare for Ugandan placements..."
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full rounded-md bg-[#0F294A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60"
                >
                  {savingProfile ? 'Publishing Mentor Profile...' : 'Publish / Update Mentor Profile'}
                </button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Inbox className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Incoming Mentorship Scheduling Inbox ({inboxRequests.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={loadMentorInbox}
                    disabled={loadingInbox}
                    className="text-xs font-medium text-[#0F294A] underline"
                  >
                    {loadingInbox ? 'Refreshing...' : 'Refresh Inbox'}
                  </button>
                </div>

                {inboxRequests.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    No student mentorship requests queued for your profile yet. Publish your mentor profile on the left so students can request your open office-hour slots.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {inboxRequests.map((item) => {
                      const draft = getReplyDraft(item);
                      return (
                        <div
                          key={item.id}
                          className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">
                                {item.studentName} · {item.studentProgramme}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Target Mentor: {item.mentorName} · {item.preferredFormat}
                              </p>
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-[#0F294A]">
                              Status: {item.status}
                            </span>
                          </div>
                          <p className="rounded border border-slate-200 bg-white p-2 text-slate-700">
                            {item.goalNote}
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <select
                              aria-label="Response status"
                              value={draft.status}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    ...draft,
                                    status: e.target.value as 'Accepted' | 'Rescheduled' | 'Declined',
                                  },
                                }))
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="Accepted">Accept Slot</option>
                              <option value="Rescheduled">Propose New Slot</option>
                              <option value="Declined">Decline</option>
                            </select>
                            <input
                              type="text"
                              value={draft.scheduledSlot}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, scheduledSlot: e.target.value },
                                }))
                              }
                              placeholder="2026-06-18 15:00 EAT"
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            />
                            <input
                              type="url"
                              value={draft.meetingLink}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, meetingLink: e.target.value },
                                }))
                              }
                              placeholder="https://meet.google.com/..."
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            />
                          </div>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={draft.mentorReplyNote}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: { ...draft, mentorReplyNote: e.target.value },
                                }))
                              }
                              placeholder="Reply note for the student (e.g., Bring your latest CV draft)..."
                              className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                            />
                            <button
                              type="button"
                              disabled={replyingId === item.id}
                              onClick={() => handleRespondToInboxRequest(item)}
                              className="inline-flex items-center justify-center gap-1 rounded bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#173a66] disabled:opacity-60 shrink-0"
                            >
                              <Send className="h-3 w-3" aria-hidden="true" />
                              <span>{replyingId === item.id ? 'Sending...' : 'Send Confirmation'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Primary Recommendation Cluster Context Strip */}
      <section
        aria-label="Primary Cluster Alignment"
        data-testid="mentor-cluster-banner"
        className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="h-4 w-4 text-[#0F294A]" aria-hidden="true" />
              <span>
                {primaryKnnCluster
                  ? `Primary Recommendation Cluster: ${primaryKnnCluster}`
                  : 'Browse All Alumni Mentorship Clusters'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              {primaryKnnCluster
                ? `Search results prioritise alumni aligned with ${topCareerPathTitle || primaryKnnCluster}. You can switch clusters below to explore adjacent careers.`
                : 'Complete your Assessment profile to auto-filter alumni mentors by your primary KNN career cluster.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {primaryKnnCluster && selectedCluster !== primaryKnnCluster && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCluster(primaryKnnCluster);
                  setSelectedCareerPathId('All');
                }}
                className="rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:bg-[#0F294A] hover:text-white whitespace-nowrap shrink-0"
              >
                Use My Primary Cluster
              </button>
            )}
            {!primaryKnnCluster && (
              <button
                type="button"
                onClick={onGoToAssessment}
                className="rounded-md bg-[#0F294A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173a66] whitespace-nowrap shrink-0"
              >
                Run Career Assessment
              </button>
            )}
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onSignIn}
                className="text-xs font-medium text-[#0F294A] underline underline-offset-2 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Sign in to save requests
              </button>
            )}
          </div>
        </div>

        {statusNotice && (
          <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs font-medium text-emerald-700">
            {statusNotice}
          </p>
        )}
      </section>

      {/* Filtered Search Interface */}
      <section
        aria-label="Filter Alumni Mentors"
        className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="mentor-search" className="sr-only">
              Search mentors by name, company, role, or mentoring topic
            </label>
            <input
              id="mentor-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search alumni name, employer (MTN, Stanbic), or skill..."
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="mentor-career-select" className="sr-only">
              Filter by Career Path
            </label>
            <select
              id="mentor-career-select"
              value={selectedCareerPathId}
              onChange={(e) => setSelectedCareerPathId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            >
              <option value="All">All Career Paths</option>
              {CAREER_PATHS.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.title}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="mentor-availability-select" className="sr-only">
              Filter by Availability
            </label>
            <select
              id="mentor-availability-select"
              value={selectedAvailability}
              onChange={(e) => setSelectedAvailability(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F294A] focus:outline-none"
            >
              <option value="All">Any Availability</option>
              <option value="Weekly Office Hours">Weekly Office Hours</option>
              <option value="Bi-weekly Virtual">Bi-weekly Virtual</option>
              <option value="In-Person Kampala">In-Person Kampala</option>
            </select>
          </div>
        </div>

        {/* Cluster Filter Tabs */}
        <div
          role="group"
          aria-label="Filter by Recommendation Cluster"
          className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3"
        >
          <button
            type="button"
            onClick={() => setSelectedCluster('All')}
            aria-pressed={selectedCluster === 'All'}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCluster === 'All'
                ? 'bg-[#0F294A] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Clusters
          </button>
          {clusters.map((cluster) => {
            const active = selectedCluster === cluster;
            const isPrimary = primaryKnnCluster === cluster;
            return (
              <button
                key={cluster}
                type="button"
                onClick={() => setSelectedCluster(cluster)}
                aria-pressed={active}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cluster}
                {isPrimary ? ' (Primary)' : ''}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>
          Showing{' '}
          <strong className="font-mono text-slate-900 tabular-nums">
            {filteredMentors.length}
          </strong>{' '}
          verified SLAU alumni mentor{filteredMentors.length === 1 ? '' : 's'}
          {selectedCluster !== 'All' ? ` in ${selectedCluster}` : ''}
        </span>
        {(selectedCluster !== 'All' ||
          selectedCareerPathId !== 'All' ||
          selectedAvailability !== 'All' ||
          searchQuery.trim()) && (
          <button
            type="button"
            onClick={() => {
              setSelectedCluster('All');
              setSelectedCareerPathId('All');
              setSelectedAvailability('All');
              setSearchQuery('');
            }}
            className="font-medium text-[#0F294A] underline underline-offset-2 hover:text-slate-900"
          >
            Show All Mentors
          </button>
        )}
      </div>

      {/* Mentor Directory Cards */}
      {filteredMentors.length === 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            No alumni mentors match the selected cluster and search filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCluster('All');
              setSelectedCareerPathId('All');
              setSelectedAvailability('All');
              setSearchQuery('');
            }}
            className="mt-3 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <section
          aria-label="Alumni Mentors List"
          data-testid="mentor-results-grid"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {filteredMentors.map((mentor) => {
            const existingRequest = requestByMentorId.get(mentor.id);
            const isFormOpen = activeRequestMentorId === mentor.id;
            const isCompleted = existingRequest?.status === 'Completed';
            const isPrimaryMatch =
              primaryKnnCluster === mentor.cluster &&
              (!topCareerPathId || topCareerPathId === mentor.careerPathId);
            const slotChoices =
              mentor.officeHoursSlots && mentor.officeHoursSlots.length > 0
                ? mentor.officeHoursSlots
                : DEFAULT_OFFICE_SLOTS;

            return (
              <article
                key={mentor.id}
                data-testid={`mentor-card-${mentor.id}`}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        SLAU &apos;{String(mentor.graduationYear).slice(-2)} · {mentor.programme}
                        {isPrimaryMatch ? ' · Primary Match' : ''}
                        {mentor.isLiveDb ? ' · Live Alumni' : ''}
                      </p>
                      <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                        {mentor.name}
                      </h2>
                      <p className="text-xs font-medium text-slate-700">
                        {mentor.currentRole} · {mentor.organization}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-medium text-slate-500">
                      {mentor.location}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600">{mentor.bio}</p>

                  <p className="text-xs text-slate-500">
                    Cluster: <span className="font-medium text-slate-700">{mentor.cluster}</span> ·{' '}
                    Focus: <span className="text-slate-700">{mentor.focusAreas.join(' · ')}</span>
                  </p>

                  {existingRequest && (existingRequest.scheduledSlot || existingRequest.mentorReplyNote) && (
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 space-y-1">
                      {existingRequest.scheduledSlot && (
                        <p>
                          <span className="font-semibold text-slate-900">Slot:</span>{' '}
                          {existingRequest.scheduledSlot}
                        </p>
                      )}
                      {existingRequest.mentorReplyNote && (
                        <p>
                          <span className="font-semibold text-slate-900">Mentor Note:</span>{' '}
                          {existingRequest.mentorReplyNote}
                        </p>
                      )}
                      {existingRequest.meetingLink && (
                        <p>
                          <a
                            href={existingRequest.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0F294A] hover:underline"
                          >
                            <span>Join Session Link</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      {mentor.availability}
                    </span>

                    {isCompleted ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {existingRequest?.rating
                              ? `Session Completed · ${existingRequest.rating}/5`
                              : 'Session Completed'}
                          </span>
                        </span>
                        <a
                          href="#leave-feedback-section"
                          className="rounded-md border border-[#0F294A] bg-white px-2.5 py-1 text-xs font-medium text-[#0F294A] hover:bg-[#0F294A] hover:text-white whitespace-nowrap shrink-0"
                        >
                          {existingRequest?.rating ? 'View Feedback' : 'Leave Feedback'}
                        </a>
                      </div>
                    ) : existingRequest ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            existingRequest.status === 'Declined'
                              ? 'text-red-700'
                              : existingRequest.status === 'Accepted'
                                ? 'text-emerald-700'
                                : 'text-[#0F294A]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{existingRequest.status || 'Requested'}</span>
                        </span>
                        {existingRequest.status !== 'Declined' && (
                          <button
                            type="button"
                            data-testid={`download-ics-btn-${mentor.id}`}
                            onClick={() =>
                              downloadMentorshipIcs({
                                mentorName: mentor.name,
                                organization: mentor.organization,
                                studentName: studentName || 'St. Lawrence University Student',
                                careerPathTitle: mentor.careerPathTitle,
                                preferredFormat: existingRequest.preferredFormat,
                                scheduledSlot: existingRequest.scheduledSlot || slotChoices[0],
                                meetingLink: existingRequest.meetingLink,
                                goalNote: existingRequest.goalNote,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#0F294A] hover:text-[#0F294A] whitespace-nowrap shrink-0"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>.ics</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={completingId === mentor.id}
                          onClick={() => handleMarkCompleted(mentor)}
                          data-testid={`complete-session-btn-${mentor.id}`}
                          className="rounded-md border border-[#0F294A] bg-white px-2.5 py-1 text-xs font-medium text-[#0F294A] hover:bg-[#0F294A] hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {completingId === mentor.id
                            ? 'Updating...'
                            : 'Mark Session Completed'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onWithdrawMentorRequest(mentor.id)}
                          aria-label={`Withdraw mentorship request to ${mentor.name}`}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          Withdraw
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          isFormOpen ? setActiveRequestMentorId(null) : openRequestForm(mentor)
                        }
                        aria-expanded={isFormOpen}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#173a66] whitespace-nowrap shrink-0"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isFormOpen ? 'Close Form' : 'Request Mentorship'}</span>
                      </button>
                    )}
                  </div>

                  {isFormOpen && (
                    <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`mentor-format-${mentor.id}`}
                          className="text-xs font-medium text-slate-700"
                        >
                          Session Format & Office Hour Slot
                        </label>
                        <button
                          type="button"
                          onClick={() => setActiveRequestMentorId(null)}
                          aria-label="Cancel mentorship request"
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          id={`mentor-format-${mentor.id}`}
                          value={preferredFormat}
                          onChange={(e) => setPreferredFormat(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                        >
                          {SESSION_FORMATS.map((fmt) => (
                            <option key={fmt} value={fmt}>
                              {fmt}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Preferred office hour slot for ${mentor.name}`}
                          value={scheduledSlot}
                          onChange={(e) => setScheduledSlot(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                        >
                          {slotChoices.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`mentor-goal-${mentor.id}`}
                          className="mb-1 block text-xs font-medium text-slate-700"
                        >
                          Mentorship Goal & Questions
                        </label>
                        <textarea
                          id={`mentor-goal-${mentor.id}`}
                          rows={2}
                          value={goalNote}
                          onChange={(e) => {
                            setGoalNote(e.target.value);
                            if (requestError) setRequestError(null);
                          }}
                          placeholder="Share your target placement, semester goals, or portfolio question..."
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                        />
                      </div>

                      {requestError && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {requestError}
                        </p>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={submittingId === mentor.id}
                          onClick={() => handleSendRequest(mentor)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Send className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {submittingId === mentor.id ? 'Sending...' : 'Send Request'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Leave Feedback Section for Completed Mentorship Sessions */}
      <section
        id="leave-feedback-section"
        aria-labelledby="leave-feedback-heading"
        data-testid="leave-feedback-section"
        className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
      >
        <div className="flex flex-col gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2 id="leave-feedback-heading" className="text-base font-semibold text-slate-900">
              Leave Feedback for Completed Mentorship Sessions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Rate your completed alumni sessions and write a testimonial to guide fellow St. Lawrence University students
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#0F294A] tabular-nums shrink-0">
            {completedSessions.length} completed {completedSessions.length === 1 ? 'session' : 'sessions'}
          </span>
        </div>

        {completedSessions.length === 0 ? (
          <div
            data-testid="leave-feedback-empty"
            className="mt-4 rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center"
          >
            <p className="text-sm font-medium text-slate-800">
              No completed mentorship sessions yet
            </p>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-slate-500">
              Request mentorship from an alumni mentor above and click &ldquo;Mark Session Completed&rdquo; once you finish your meeting to rate the session and share a testimonial here.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {completedSessions.map((session) => {
              const mentorMeta = mentorDirectory.find((m) => m.id === session.mentorId);
              const hasSubmittedFeedback = Boolean(
                session.rating && session.testimonial && !editingFeedbackIds.has(session.mentorId),
              );
              const draft = getFeedbackDraft(session);
              const errMsg = feedbackErrors[session.mentorId];

              return (
                <article
                  key={session.mentorId}
                  data-testid={`feedback-session-${session.mentorId}`}
                  className="py-5 first:pt-2 last:pb-1"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {session.mentorName}
                        {mentorMeta ? ` — ${mentorMeta.currentRole}, ${mentorMeta.organization}` : ''}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {session.cluster} · {session.preferredFormat}
                      </p>
                    </div>
                    {session.rating && (
                      <div className="flex items-center gap-1 font-mono text-xs font-semibold text-amber-700 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                        <span>{session.rating}.0 / 5.0</span>
                      </div>
                    )}
                  </div>

                  {hasSubmittedFeedback ? (
                    <div className="mt-3 space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-4">
                      <blockquote className="text-xs leading-relaxed text-slate-800">
                        &ldquo;{session.testimonial}&rdquo;
                      </blockquote>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          Verified Mentee Feedback · {session.mentorName} ({mentorMeta?.organization ?? session.cluster})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFeedbackIds((prev) => {
                              const next = new Set(prev);
                              next.add(session.mentorId);
                              return next;
                            });
                          }}
                          className="font-medium text-[#0F294A] underline underline-offset-2 hover:text-slate-900"
                        >
                          Edit Feedback
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-3 rounded-md border border-slate-200 bg-slate-50/50 p-4">
                      <div>
                        <span className="mb-1.5 block text-xs font-medium text-slate-700">
                          Session Rating (1–5 Stars)
                        </span>
                        <div
                          role="group"
                          aria-label={`Rate mentorship session with ${session.mentorName}`}
                          className="flex flex-wrap items-center gap-1.5"
                        >
                          {[1, 2, 3, 4, 5].map((starValue) => {
                            const selected = draft.rating >= starValue;
                            return (
                              <button
                                key={starValue}
                                type="button"
                                onClick={() =>
                                  updateFeedbackDraft(session, { rating: starValue })
                                }
                                aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                                aria-pressed={draft.rating === starValue}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  selected
                                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    selected
                                      ? 'fill-amber-500 text-amber-500'
                                      : 'text-slate-400'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="font-mono tabular-nums">{starValue}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`feedback-testimonial-${session.mentorId}`}
                          className="mb-1 block text-xs font-medium text-slate-700"
                        >
                          Mentorship Testimonial
                        </label>
                        <textarea
                          id={`feedback-testimonial-${session.mentorId}`}
                          rows={3}
                          value={draft.testimonial}
                          onChange={(e) =>
                            updateFeedbackDraft(session, { testimonial: e.target.value })
                          }
                          placeholder="Describe how the alumni mentor helped with your career path, CV, or placement preparation..."
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                        />
                      </div>

                      {errMsg && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {errMsg}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {editingFeedbackIds.has(session.mentorId) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFeedbackIds((prev) => {
                                const next = new Set(prev);
                                next.delete(session.mentorId);
                                return next;
                              });
                            }}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={feedbackSubmittingId === session.mentorId}
                          onClick={() => handleFeedbackSubmit(session)}
                          data-testid={`submit-feedback-btn-${session.mentorId}`}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#173a66] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Send className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {feedbackSubmittingId === session.mentorId
                              ? 'Saving...'
                              : 'Submit Feedback'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
