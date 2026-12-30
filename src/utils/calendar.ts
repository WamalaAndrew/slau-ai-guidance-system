export interface MentorshipCalendarInput {
  mentorName: string;
  organization?: string;
  studentName?: string;
  careerPathTitle: string;
  preferredFormat: string;
  scheduledSlot: string;
  meetingLink?: string;
  goalNote?: string;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

/**
 * Resolves a human-readable slot label (e.g., "2026-05-14 15:00" or "Thursday 3:00 PM EAT")
 * into a concrete future Date for calendar exports.
 */
export function resolveSlotStartDate(slotText: string, referenceDate = new Date()): Date {
  const isoMatch = slotText.match(/(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
  if (isoMatch) {
    const [, datePart, hh = '14', mm = '00'] = isoMatch;
    // Uganda EAT is UTC+3 -> convert local EAT hour to UTC
    const utcHour = Math.max(0, Number(hh) - 3);
    const parsed = new Date(`${datePart}T${String(utcHour).padStart(2, '0')}:${mm}:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  // Fallback: next weekday at 14:00 EAT (11:00 UTC)
  const fallback = new Date(referenceDate.getTime());
  fallback.setUTCDate(fallback.getUTCDate() + 2);
  while (fallback.getUTCDay() === 0 || fallback.getUTCDay() === 6) {
    fallback.setUTCDate(fallback.getUTCDate() + 1);
  }
  fallback.setUTCHours(11, 0, 0, 0);
  return fallback;
}

export function buildMentorshipIcsContent(
  input: MentorshipCalendarInput,
  referenceDate = new Date(),
): string {
  const start = resolveSlotStartDate(input.scheduledSlot, referenceDate);
  const end = new Date(start.getTime() + 45 * 60 * 1000);
  const uid = `slau-mentor-${start.getTime()}@slau.ac.ug`;

  const summary = `SLAU Alumni Mentorship: ${input.mentorName} (${input.careerPathTitle})`;
  const descriptionParts = [
    `Student: ${input.studentName || 'St. Lawrence University Student'}`,
    `Mentor: ${input.mentorName}${input.organization ? ` (${input.organization})` : ''}`,
    `Format: ${input.preferredFormat}`,
    `Scheduled Slot: ${input.scheduledSlot || 'Confirmed Office Hours'}`,
    input.meetingLink ? `Meeting Link: ${input.meetingLink}` : '',
    input.goalNote ? `Session Focus: ${input.goalNote}` : '',
  ].filter(Boolean);

  const location =
    input.meetingLink?.trim() ||
    (input.preferredFormat.toLowerCase().includes('campus')
      ? 'St. Lawrence University Career Directorate, Kampala'
      : 'Virtual Google Meet');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//St. Lawrence University//SLAU Career Guidance//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtc(referenceDate)}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    `LOCATION:${escapeIcsText(location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadMentorshipIcs(input: MentorshipCalendarInput): void {
  const ics = buildMentorshipIcsContent(input);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = input.mentorName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `slau-mentorship-${slug || 'session'}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
