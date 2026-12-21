import { format, subDays } from 'date-fns';
import { todayDateKey, toDateKey } from '@/lib/date';
import type { StudyHistoryRow, StudySubject, Task } from '@/types';

export type AnalyticsPeriod = 'today' | '7d' | '30d' | 'all';

/**
 * Safely derives the local yyyy-MM-dd key from a task completion timestamp (`done_at`).
 * Returns null if `done_at` is missing or invalid (never silently substitutes scheduled `date`).
 */
export function taskCompletedDateKey(task: Task): string | null {
  if (!task.done || !task.done_at) return null;
  const dt = new Date(task.done_at);
  if (Number.isNaN(dt.getTime())) return null;
  return toDateKey(dt);
}

export function getRowTotalSeconds(row: StudyHistoryRow): number {
  if (
    typeof row.total_secs === 'number' &&
    Number.isFinite(row.total_secs) &&
    row.total_secs >= 0
  ) {
    return row.total_secs;
  }
  return Object.values(row.subjects || {}).reduce(
    (acc, s) => acc + Math.max(0, Number(s?.secs || 0)),
    0,
  );
}

/**
 * Builds a date->seconds map merging recorded study history with today's live timer
 * without ever double-counting today's history row.
 */
export function buildDailyStudyMap(
  history: StudyHistoryRow[],
  liveTodaySeconds: number,
  today = todayDateKey(),
): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of history) {
    if (!row.date || row.date === today) continue;
    map.set(row.date, (map.get(row.date) ?? 0) + getRowTotalSeconds(row));
  }
  if (liveTodaySeconds > 0) {
    map.set(today, liveTodaySeconds);
  }
  return map;
}

export function computeLongestStreak(tasks: Task[], today = todayDateKey()): number {
  const completedDates = new Set<string>();
  for (const t of tasks) {
    const dk = taskCompletedDateKey(t) ?? (t.done ? t.date || today : null);
    if (dk) completedDates.add(dk);
  }
  if (completedDates.size === 0) return 0;

  const sorted = [...completedDates].sort();
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00`);
    const curr = new Date(`${sorted[i]}T12:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86_400_000);
    if (diffDays === 1) {
      current += 1;
      if (current > longest) longest = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return longest;
}

export interface AggregatedSubject {
  key: string;
  name: string;
  color: string;
  todaySecs: number;
  weekSecs: number;
  monthSecs: number;
  allTimeSecs: number;
  periodSecs: number;
  sharePct: number;
}

const FALLBACK_COLORS = ['#D6F25A', '#A8C4B4', '#E7B96A', '#B8A8DB', '#82A9B2', '#8FD6A0'];

export function aggregateSubjects(
  history: StudyHistoryRow[],
  liveSubjects: Array<StudySubject & { liveSecs: number }>,
  period: AnalyticsPeriod,
  today = todayDateKey(),
): AggregatedSubject[] {
  const now = new Date();
  const weekStart = toDateKey(subDays(now, 6));
  const monthStart = toDateKey(subDays(now, 29));

  const map = new Map<
    string,
    {
      name: string;
      color: string;
      todaySecs: number;
      weekSecs: number;
      monthSecs: number;
      allTimeSecs: number;
    }
  >();

  const ensureEntry = (name: string, color?: string) => {
    const cleanName = (name || 'Subject').trim();
    const key = cleanName.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      if (color && !existing.color) existing.color = color;
      return existing;
    }
    const created = {
      name: cleanName,
      color: color || FALLBACK_COLORS[map.size % FALLBACK_COLORS.length],
      todaySecs: 0,
      weekSecs: 0,
      monthSecs: 0,
      allTimeSecs: 0,
    };
    map.set(key, created);
    return created;
  };

  // Historical days (strictly excluding today to avoid double-counting live timer)
  for (const row of history) {
    if (!row.date || row.date === today) continue;
    const inWeek = row.date >= weekStart && row.date <= today;
    const inMonth = row.date >= monthStart && row.date <= today;
    for (const subj of Object.values(row.subjects || {})) {
      const secs = Math.max(0, Number(subj?.secs || 0));
      if (secs <= 0) continue;
      const entry = ensureEntry(subj.name, subj.color);
      entry.allTimeSecs += secs;
      if (inMonth) entry.monthSecs += secs;
      if (inWeek) entry.weekSecs += secs;
    }
  }

  // Live configured subjects for today
  for (const subj of liveSubjects) {
    const secs = Math.max(0, Number(subj.liveSecs || 0));
    const entry = ensureEntry(subj.name, subj.color);
    entry.color = subj.color || entry.color;
    entry.todaySecs += secs;
    entry.weekSecs += secs;
    entry.monthSecs += secs;
    entry.allTimeSecs += secs;
  }

  const rows = [...map.entries()].map(([key, item]) => {
    const periodSecs =
      period === 'today'
        ? item.todaySecs
        : period === '7d'
          ? item.weekSecs
          : period === '30d'
            ? item.monthSecs
            : item.allTimeSecs;
    return { key, ...item, periodSecs, sharePct: 0 };
  });

  const totalPeriodSecs = rows.reduce((acc, r) => acc + r.periodSecs, 0);
  return rows
    .map((r) => ({
      ...r,
      sharePct: totalPeriodSecs > 0 ? Math.round((r.periodSecs / totalPeriodSecs) * 100) : 0,
    }))
    .sort((a, b) => b.periodSecs - a.periodSecs || b.allTimeSecs - a.allTimeSecs);
}

export interface StudySeriesPoint {
  date: string;
  label: string;
  seconds: number;
  minutes: number;
}

export function buildStudySeries(
  dailyStudyMap: Map<string, number>,
  days: number,
  endDate = new Date(),
): StudySeriesPoint[] {
  return Array.from({ length: days }).map((_, idx) => {
    const d = subDays(endDate, days - 1 - idx);
    const dk = toDateKey(d);
    const seconds = dailyStudyMap.get(dk) ?? 0;
    return {
      date: dk,
      label: days <= 7 ? format(d, 'EEE') : format(d, 'MMM d'),
      seconds,
      minutes: Math.round(seconds / 60),
    };
  });
}

export function sumStudyWindow(
  dailyStudyMap: Map<string, number>,
  startOffset: number,
  days: number,
): number {
  const now = new Date();
  let sum = 0;
  for (let i = startOffset; i < startOffset + days; i++) {
    sum += dailyStudyMap.get(toDateKey(subDays(now, i))) ?? 0;
  }
  return sum;
}

export function computePercentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function findBestStudyDay(
  dailyStudyMap: Map<string, number>,
): { date: string; seconds: number } | null {
  let best: { date: string; seconds: number } | null = null;
  for (const [date, seconds] of dailyStudyMap.entries()) {
    if (seconds <= 0) continue;
    if (!best || seconds > best.seconds) {
      best = { date, seconds };
    }
  }
  return best;
}

export interface HeatmapCell {
  date: string;
  label: string;
  studySeconds: number;
  tasksCompleted: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function buildActivityHeatmap(
  tasks: Task[],
  dailyStudyMap: Map<string, number>,
  days = 56,
): HeatmapCell[] {
  const completedByDate = new Map<string, number>();
  for (const t of tasks) {
    const dk = taskCompletedDateKey(t);
    if (!dk) continue;
    completedByDate.set(dk, (completedByDate.get(dk) ?? 0) + 1);
  }

  const now = new Date();
  const raw = Array.from({ length: days }).map((_, idx) => {
    const d = subDays(now, days - 1 - idx);
    const dk = toDateKey(d);
    const studySeconds = dailyStudyMap.get(dk) ?? 0;
    const tasksCompleted = completedByDate.get(dk) ?? 0;
    const score = tasksCompleted + Math.round(studySeconds / 1800); // 1 point per 30m study
    return { date: dk, label: format(d, 'MMM d'), studySeconds, tasksCompleted, score };
  });

  const maxScore = Math.max(...raw.map((r) => r.score), 1);
  return raw.map((r) => ({
    date: r.date,
    label: r.label,
    studySeconds: r.studySeconds,
    tasksCompleted: r.tasksCompleted,
    level:
      r.score === 0
        ? 0
        : (Math.min(4, Math.max(1, Math.ceil((r.score / maxScore) * 4))) as 1 | 2 | 3 | 4),
  }));
}
