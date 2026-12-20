import { APP_TIME_ZONE } from '@/lib/date';

export const MAX_STUDY_SESSION_SECONDS = 43_200; // 12 hours
export const MAX_STUDY_SESSION_MINUTES = 720; // 12 hours

export interface DurationParts {
  hours: number;
  minutes: number;
}

export type DurationValidationResult =
  | { ok: true; totalSeconds: number; hours: number; minutes: number }
  | { ok: false; error: string };

export function splitSecondsToHoursMinutes(totalSeconds: number): DurationParts {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const totalMinutes = Math.round(safe / 60);
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

/**
 * Validates editable Hours + Minutes inputs and converts to total seconds.
 * Rejects empty-both, negative numbers, decimals, invalid text, minutes >= 60
 * when hours > 0, and totals exceeding 12 hours (43,200 seconds).
 */
export function validateDurationParts(
  hoursRaw: string,
  minutesRaw: string,
): DurationValidationResult {
  const hStr = hoursRaw.trim();
  const mStr = minutesRaw.trim();

  if (hStr === '' && mStr === '') {
    return { ok: false, error: 'Enter hours or minutes to save.' };
  }

  if (hStr !== '' && !/^\d+$/.test(hStr)) {
    return { ok: false, error: 'Hours must be a non-negative whole number.' };
  }
  if (mStr !== '' && !/^\d+$/.test(mStr)) {
    return { ok: false, error: 'Minutes must be a non-negative whole number.' };
  }

  const hours = hStr === '' ? 0 : Number.parseInt(hStr, 10);
  const minutes = mStr === '' ? 0 : Number.parseInt(mStr, 10);

  if (!Number.isSafeInteger(hours) || !Number.isSafeInteger(minutes)) {
    return { ok: false, error: 'Enter a valid duration.' };
  }

  if (hours > 0 && minutes >= 60) {
    return { ok: false, error: 'Minutes must be between 0 and 59 when hours are entered.' };
  }

  const totalMinutes = hours * 60 + minutes;
  if (totalMinutes > MAX_STUDY_SESSION_MINUTES) {
    return { ok: false, error: 'Session duration cannot exceed 12 hours.' };
  }

  return {
    ok: true,
    totalSeconds: totalMinutes * 60,
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

export function formatStudyDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (safe === 0) return '0m';
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.round(safe / 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatShortStudyDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatSessionClockRange(
  startedAt: string | null | undefined,
  endedAt: string | null | undefined,
): string | null {
  if (!startedAt) return null;
  const startDate = new Date(startedAt);
  if (!Number.isFinite(startDate.getTime())) return null;
  const fmt = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: APP_TIME_ZONE,
  });
  const startLabel = fmt.format(startDate);
  if (!endedAt) return startLabel;
  const endDate = new Date(endedAt);
  if (!Number.isFinite(endDate.getTime())) return startLabel;
  return `${startLabel} – ${fmt.format(endDate)}`;
}
