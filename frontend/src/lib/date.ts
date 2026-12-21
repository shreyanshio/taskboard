import { format, parseISO } from 'date-fns';

export const APP_TIME_ZONE = import.meta.env.VITE_APP_TIMEZONE || 'Asia/Kolkata';

function zonedDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return { year: Number(value('year')), month: Number(value('month')), day: Number(value('day')) };
}

function calendarDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Format an instant using the same calendar timezone as the server. */
export function toDateKey(date: Date = new Date()): string {
  const parts = zonedDateParts(date);
  return calendarDateKey(parts.year, parts.month, parts.day);
}

export function todayDateKey(): string {
  return toDateKey(new Date());
}

export function yesterdayDateKey(): string {
  const today = zonedDateParts(new Date());
  const yesterday = new Date(Date.UTC(today.year, today.month - 1, today.day - 1));
  return calendarDateKey(
    yesterday.getUTCFullYear(),
    yesterday.getUTCMonth() + 1,
    yesterday.getUTCDate(),
  );
}

export function formatTime12h(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const hr = Number.parseInt(hStr ?? '0', 10);
  if (Number.isNaN(hr)) return timeStr;
  return `${hr % 12 || 12}:${mStr ?? '00'} ${hr < 12 ? 'AM' : 'PM'}`;
}

export function formatReadableDate(dateKey: string): string {
  try {
    return format(parseISO(dateKey), 'EEEE, MMM d, yyyy');
  } catch {
    return dateKey;
  }
}

export function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: APP_TIME_ZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
