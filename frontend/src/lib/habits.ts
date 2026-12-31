export interface HabitDayColumn {
  day: number;
  date: string;
  weekday: string;
  isWeekend: boolean;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MAX_HABIT_NAME_LENGTH = 80;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

export function makeHabitCellKey(
  year: number,
  month: number,
  routineId: string | number,
  dateStr: string,
): string {
  return `${year}-${month}::${String(routineId)}::${dateStr}`;
}

/**
 * UTC-safe count of calendar days for a 1-indexed month (1 = Jan, 12 = Dec).
 * Correctly handles leap years (including century rules) without local DST drift.
 */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getMonthRange(
  year: number,
  month: number,
): { start: string; end: string; daysInMonth: number } {
  const daysInMonth = getDaysInMonth(year, month);
  return {
    start: formatIsoDate(year, month, 1),
    end: formatIsoDate(year, month, daysInMonth),
    daysInMonth,
  };
}

export function buildMonthDays(year: number, month: number): HabitDayColumn[] {
  const daysInMonth = getDaysInMonth(year, month);
  const days: HabitDayColumn[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    days.push({
      day,
      date: formatIsoDate(year, month, day),
      weekday: WEEKDAY_SHORT[dow],
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return days;
}

export function shiftYearMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

export function parseYearMonthFromDateKey(dateKey: string): { year: number; month: number } {
  const [y, m] = dateKey.split('-').map(Number);
  return {
    year: Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : new Date().getUTCFullYear(),
    month: Number.isInteger(m) && m >= 1 && m <= 12 ? m : new Date().getUTCMonth() + 1,
  };
}

export function formatMonthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatReadableDayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export type HabitNameValidation = { ok: true; value: string } | { ok: false; error: string };

export function normalizeHabitName(raw: string): HabitNameValidation {
  if (hasControlChars(raw)) {
    return { ok: false, error: 'Habit name contains invalid control characters.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a habit name.' };
  }
  if (trimmed.length > MAX_HABIT_NAME_LENGTH) {
    return { ok: false, error: `Habit name must be at most ${MAX_HABIT_NAME_LENGTH} characters.` };
  }
  return { ok: true, value: trimmed };
}

export function deriveHabitInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'H';
  const match = trimmed.match(/[A-Za-z0-9]/);
  return (match ? match[0] : trimmed.slice(0, 1)).toUpperCase();
}

export interface RoutineLogEntry {
  routine_id: string | number;
  date: string;
  done: boolean;
}

/**
 * Applies an optimistic single-cell update to a month's routine log list and
 * returns the exact prior entry (if any) so rollbacks never insert phantom rows.
 */
export function applyRoutineLogUpdate<T extends RoutineLogEntry>(
  existing: T[] | undefined,
  routineId: string | number,
  dateStr: string,
  nextDone: boolean,
): { next: Array<T | RoutineLogEntry>; previousEntry: T | undefined } {
  const list = existing ?? [];
  const targetId = String(routineId);
  const idx = list.findIndex((l) => String(l.routine_id) === targetId && l.date === dateStr);
  if (idx >= 0) {
    const previousEntry = list[idx];
    return {
      next: list.map((l, i) => (i === idx ? { ...l, done: nextDone } : l)),
      previousEntry,
    };
  }
  return {
    next: [...list, { routine_id: routineId, date: dateStr, done: nextDone }],
    previousEntry: undefined,
  };
}

/**
 * Restores a single cell to its exact previous state: puts `previousEntry` back
 * if one existed, or removes the optimistic entry if the cell was previously absent.
 */
export function rollbackRoutineLogUpdate<T extends RoutineLogEntry>(
  existing: T[] | undefined,
  routineId: string | number,
  dateStr: string,
  previousEntry: T | undefined,
): T[] {
  const list = existing ?? [];
  const targetId = String(routineId);
  const idx = list.findIndex((l) => String(l.routine_id) === targetId && l.date === dateStr);
  if (previousEntry !== undefined) {
    if (idx >= 0) {
      return list.map((l, i) => (i === idx ? previousEntry : l));
    }
    return [...list, previousEntry];
  }
  if (idx >= 0) {
    return list.filter((_, i) => i !== idx);
  }
  return list;
}
