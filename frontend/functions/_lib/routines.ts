import { HttpError } from './errors';
import { getAppTimezone, todayKey } from './profiles';
import { sbRequest } from './supabase';
import type { Env } from './types';

interface RoutineRow {
  id: string | number;
  name?: string;
  icon?: string;
  order?: number;
}

interface RoutineLogRow {
  routine_id: string | number;
  date: string;
  done: boolean;
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export async function computeRoutineAnalytics(
  env: Env,
  profileId: string | number,
  monthParam: string | null,
  yearParam: string | null,
) {
  const todayStr = todayKey(getAppTimezone(env));
  const [ty, tm, td] = todayStr.split('-').map(Number);

  const month = monthParam ? Number(monthParam) : tm;
  const year = yearParam ? Number(yearParam) : ty;

  if (
    !Number.isInteger(month) ||
    !Number.isInteger(year) ||
    month < 1 ||
    month > 12 ||
    year < 2000 ||
    year > 2100
  ) {
    throw new HttpError(422, 'Invalid analytics month or year');
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const start = formatYmd(year, month, 1);
  const end = formatYmd(year, month, daysInMonth);

  const [routines, logs] = await Promise.all([
    sbRequest<RoutineRow[]>(env, 'GET', 'routines', {
      params: [
        ['user_id', `eq.${profileId}`],
        ['select', 'id,name,icon,order'],
        ['order', 'order.asc'],
      ],
    }),
    sbRequest<RoutineLogRow[]>(env, 'GET', 'routine_logs', {
      params: [
        ['user_id', `eq.${profileId}`],
        ['date', `gte.${start}`],
        ['date', `lte.${end}`],
        ['select', 'routine_id,date,done'],
      ],
    }),
  ]);

  const doneByRoutine = new Map<string, Set<string>>();
  for (const row of logs) {
    if (!row.done) continue;
    const rid = String(row.routine_id);
    const set = doneByRoutine.get(rid) ?? new Set<string>();
    set.add(row.date);
    doneByRoutine.set(rid, set);
  }

  // Clamp cursor to min(today, month_end) for streak computation
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const monthEndUtc = Date.UTC(year, month - 1, daysInMonth);
  const cursorStartUtc = Math.min(todayUtc, monthEndUtc);
  const monthStartUtc = Date.UTC(year, month - 1, 1);

  const routineStats = routines.map((routine) => {
    const rid = String(routine.id);
    const doneDates = doneByRoutine.get(rid) ?? new Set<string>();
    let streak = 0;
    let cursor = cursorStartUtc;
    while (cursor >= monthStartUtc) {
      const d = new Date(cursor);
      const key = formatYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      if (!doneDates.has(key)) break;
      streak++;
      cursor -= 86_400_000;
    }
    const daysDone = doneDates.size;
    return {
      id: routine.id,
      name: routine.name || 'Habit',
      icon: routine.icon || 'H',
      days_done: daysDone,
      completion_pct: Math.round((daysDone / daysInMonth) * 1000) / 10,
      streak,
    };
  });

  const dailySeries = Array.from({ length: daysInMonth }).map((_, idx) => {
    const dateKey = formatYmd(year, month, idx + 1);
    const done = routines.filter((r) => doneByRoutine.get(String(r.id))?.has(dateKey)).length;
    return {
      date: dateKey,
      done,
      total: routines.length,
      pct: routines.length > 0 ? Math.round((done / routines.length) * 1000) / 10 : 0,
    };
  });

  const week = Array.from({ length: 7 }).map((_, idx) => {
    const offset = 6 - idx;
    const d = new Date(cursorStartUtc - offset * 86_400_000);
    const dateKey = formatYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    const label = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
    const done = routines.filter((r) => doneByRoutine.get(String(r.id))?.has(dateKey)).length;
    return {
      label,
      date: dateKey,
      done,
      total: routines.length,
    };
  });

  let strongest = routineStats[0] ?? null;
  let weakest = routineStats[0] ?? null;
  for (const stat of routineStats) {
    if (strongest && stat.days_done > strongest.days_done) strongest = stat;
    if (weakest && stat.days_done < weakest.days_done) weakest = stat;
  }

  return {
    month,
    year,
    routines: routineStats,
    daily_series: dailySeries,
    week,
    strongest,
    weakest,
  };
}
