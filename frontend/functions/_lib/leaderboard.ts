import { HttpError } from './errors';
import { getAppTimezone, todayKey } from './profiles';
import { sbRequest } from './supabase';
import type { Env } from './types';
import { validateIsoDate } from './validation';

export async function getLeaderboard(env: Env, dateParam: string | null) {
  if (dateParam === 'all') {
    try {
      return await sbRequest<Array<Record<string, unknown>>>(env, 'GET', 'leaderboard_view', {
        params: [
          [
            'select',
            'id,name,total_study_seconds,today_study_seconds,study_date,xp_total,current_level,avatar_url',
          ],
          ['order', 'total_study_seconds.desc'],
          ['limit', '50'],
        ],
      });
    } catch {
      throw new HttpError(500, 'Could not load leaderboard. Please try again.');
    }
  }

  const targetDate = dateParam
    ? validateIsoDate(dateParam, 'date')
    : todayKey(getAppTimezone(env));

  let histRows: Array<{ user_id: string | number; total_secs?: number | null }>;
  try {
    histRows = await sbRequest(env, 'GET', 'study_history', {
      params: [
        ['date', `eq.${targetDate}`],
        ['select', 'user_id,total_secs,updated_at'],
        ['order', 'total_secs.desc'],
        ['limit', '50'],
      ],
    });
  } catch {
    throw new HttpError(500, 'Could not load leaderboard. Please try again.');
  }

  if (!histRows || histRows.length === 0) {
    return [];
  }

  const userIds = [...new Set(histRows.map((r) => String(r.user_id)))];
  let usersRows: Array<{ id: string | number; name?: string | null; avatar_url?: string | null }>;
  try {
    usersRows = await sbRequest(env, 'GET', 'users', {
      params: [
        ['id', `in.(${userIds.join(',')})`],
        ['select', 'id,name,avatar_url'],
      ],
    });
  } catch {
    throw new HttpError(500, 'Could not load leaderboard. Please try again.');
  }

  const usersById = new Map(usersRows.map((u) => [String(u.id), u]));
  const result = histRows
    .map((row) => {
      const user = usersById.get(String(row.user_id));
      if (!user || !user.name) return null;
      return {
        id: user.id,
        name: user.name,
        avatar_url: user.avatar_url ?? null,
        today_study_seconds: row.total_secs ?? 0,
        study_date: targetDate,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.today_study_seconds - a.today_study_seconds);

  return result;
}
