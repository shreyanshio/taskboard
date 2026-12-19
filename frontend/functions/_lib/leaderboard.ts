import { HttpError } from './errors';
import { getAppTimezone, todayKey } from './profiles';
import { sbRequest } from './supabase';
import type { Env } from './types';
import { sanitizeSafeUrl, validateIsoDate, validateResourceId } from './validation';

function sanitizeAvatar(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    return sanitizeSafeUrl(raw, 'avatar_url', { httpsOnly: true });
  } catch {
    return null;
  }
}

export function validateLeaderboardQuery(searchParams: URLSearchParams): string | null {
  let dateParam: string | null = null;
  let seenDate = false;
  searchParams.forEach((value, key) => {
    if (key !== 'date') {
      throw new HttpError(400, `Unsupported query parameter: ${key}`);
    }
    if (seenDate) {
      throw new HttpError(400, 'Duplicate date parameter');
    }
    seenDate = true;
    const trimmed = value.trim();
    if (trimmed === 'all') {
      dateParam = 'all';
    } else {
      dateParam = validateIsoDate(trimmed, 'date');
    }
  });
  return dateParam;
}

/**
 * Returns server-verified leaderboard standings ONLY.
 * Legacy unverified study_history rows are preserved for personal history
 * but strictly excluded from both daily and all-time public rankings.
 */
export async function getLeaderboard(env: Env, dateParam: string | null) {
  if (dateParam === 'all') {
    try {
      const rows = await sbRequest<Array<Record<string, unknown>>>(
        env,
        'GET',
        'leaderboard_verified_view',
        {
          params: [
            ['select', 'id,name,avatar_url,total_study_seconds,xp_total,current_level'],
            ['order', 'total_study_seconds.desc'],
            ['limit', '50'],
          ],
        },
      );
      return rows
        .filter(
          (row) =>
            typeof row.name === 'string' &&
            row.name.trim().length > 0 &&
            Math.max(0, Math.trunc(Number(row.total_study_seconds ?? 0))) > 0,
        )
        .map((row) => ({
          id: row.id,
          name: row.name,
          avatar_url: sanitizeAvatar(typeof row.avatar_url === 'string' ? row.avatar_url : null),
          total_study_seconds: Math.max(0, Math.trunc(Number(row.total_study_seconds ?? 0))),
          xp_total: Math.max(0, Math.trunc(Number(row.xp_total ?? 0))),
          current_level: Math.max(1, Math.trunc(Number(row.current_level ?? 1))),
        }));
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
        ['source', 'eq.server_verified'],
        ['total_secs', 'gt.0'],
        ['select', 'user_id,total_secs'],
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

  const userIds: string[] = [];
  const seenIds = new Set<string>();
  for (const row of histRows) {
    try {
      const safeId = validateResourceId(String(row.user_id), 'user ID');
      if (!seenIds.has(safeId)) {
        seenIds.add(safeId);
        userIds.push(safeId);
      }
    } catch {
      // skip unexpected identifier values defensively
    }
  }
  if (userIds.length === 0) {
    return [];
  }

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
  return histRows
    .map((row) => {
      const user = usersById.get(String(row.user_id));
      const secs = Math.max(0, Math.trunc(Number(row.total_secs ?? 0)));
      if (!user || !user.name || secs <= 0) return null;
      return {
        id: user.id,
        name: user.name,
        avatar_url: sanitizeAvatar(user.avatar_url),
        today_study_seconds: secs,
        study_date: targetDate,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.today_study_seconds - a.today_study_seconds);
}
