import { format, subDays, parseISO } from 'date-fns';

export function toDateKey(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function todayDateKey(): string {
  return toDateKey(new Date());
}

export function yesterdayDateKey(): string {
  return toDateKey(subDays(new Date(), 1));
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
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}
