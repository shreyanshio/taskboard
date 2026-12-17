import { HttpError } from './errors';
import { sbRequest } from './supabase';
import type { Env, StudySubject, StudyTimer, UserProfile, VerifiedAuthUser } from './types';
import { sanitizeSafeUrl, USER_PROFILE_COLUMNS } from './validation';

const USER_SELECT = USER_PROFILE_COLUMNS.join(',');

export function getAppTimezone(env: Env): string {
  return (env.APP_TIMEZONE || 'Asia/Kolkata').trim() || 'Asia/Kolkata';
}

export function todayKey(timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Returns only allowlisted profile fields (strips legacy Telegram or internal
 * columns while preserving them untouched in PostgreSQL).
 */
export function sanitizeProfileResponse(row: Record<string, unknown>): UserProfile {
  const safe: Record<string, unknown> = {};
  for (const key of USER_PROFILE_COLUMNS) {
    if (key in row) {
      safe[key] = row[key];
    }
  }
  if (typeof safe.avatar_url === 'string') {
    try {
      safe.avatar_url = sanitizeSafeUrl(safe.avatar_url, 'avatar_url');
    } catch {
      safe.avatar_url = null;
    }
  }
  return safe as unknown as UserProfile;
}

export async function getOrCreateProfile(
  env: Env,
  authUser: VerifiedAuthUser,
): Promise<UserProfile> {
  const existing = await sbRequest<Array<Record<string, unknown>>>(env, 'GET', 'users', {
    params: [
      ['auth_id', `eq.${authUser.id}`],
      ['select', USER_SELECT],
      ['limit', '1'],
    ],
  });
  if (existing.length > 0) {
    return sanitizeProfileResponse(existing[0]);
  }

  const meta = authUser.user_metadata ?? {};
  const email = (authUser.email || '').trim();
  const name = (meta.full_name || meta.name || email.split('@')[0] || 'User').trim().slice(0, 80);
  let avatarUrl: string | undefined;
  try {
    avatarUrl = sanitizeSafeUrl(meta.avatar_url || meta.picture || '', 'avatar_url') ?? undefined;
  } catch {
    avatarUrl = undefined;
  }

  const payload: Record<string, unknown> = {
    name: name || 'User',
    email,
    auth_id: authUser.id,
  };
  if (avatarUrl) {
    payload.avatar_url = avatarUrl;
  }

  try {
    const created = await sbRequest<Array<Record<string, unknown>>>(env, 'POST', 'users', {
      headers: { prefer: 'return=representation' },
      body: payload,
    });
    if (created.length > 0) {
      return sanitizeProfileResponse(created[0]);
    }
  } catch (err) {
    // Handle concurrent first-login race cleanly by re-fetching on conflict
    if (!(err instanceof HttpError && err.status === 409)) {
      throw err;
    }
  }

  const retried = await sbRequest<Array<Record<string, unknown>>>(env, 'GET', 'users', {
    params: [
      ['auth_id', `eq.${authUser.id}`],
      ['select', USER_SELECT],
      ['limit', '1'],
    ],
  });
  if (retried.length > 0) {
    return sanitizeProfileResponse(retried[0]);
  }

  throw new HttpError(500, 'Could not initialize user profile.');
}

function sanitizeStudySubjects(raw: unknown): StudySubject[] {
  if (!Array.isArray(raw)) {
    throw new HttpError(422, 'study_subjects must be an array');
  }
  if (raw.length > 10) {
    throw new HttpError(422, 'A maximum of 10 study subjects is allowed');
  }
  const seen = new Set<string>();
  const normalized: StudySubject[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      throw new HttpError(422, 'Invalid study subject entry');
    }
    const obj = item as Record<string, unknown>;
    const id = obj.id;
    if (typeof id !== 'string' && typeof id !== 'number') {
      throw new HttpError(422, 'Study subject id must be a string or number');
    }
    const key = String(id);
    if (seen.has(key)) {
      throw new HttpError(422, 'Study subject IDs must be unique');
    }
    seen.add(key);

    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!name || name.length > 80) {
      throw new HttpError(422, 'Study subject names must be 1–80 characters');
    }

    const secs = Math.trunc(Number(obj.secs ?? 0));
    if (!Number.isFinite(secs) || secs < 0 || secs > 86400) {
      throw new HttpError(422, 'Study seconds must be between 0 and 86400 per subject');
    }

    const color =
      typeof obj.color === 'string' && obj.color.length <= 24 ? obj.color : '#55D6B0';
    normalized.push({ id, name, secs, color });
  }

  return normalized;
}

interface HistoryRow {
  date?: string;
  total_secs?: number | null;
  subjects?: Record<string, { secs?: number; seconds?: number }> | null;
}

async function studyHistoryTotal(
  env: Env,
  profileId: string | number,
  excludeDate: string,
): Promise<number> {
  const rows = await sbRequest<HistoryRow[]>(env, 'GET', 'study_history', {
    params: [
      ['user_id', `eq.${profileId}`],
      ['select', 'date,total_secs,subjects'],
      ['limit', '5000'],
    ],
  });

  let total = 0;
  for (const row of rows) {
    if (row.date === excludeDate) continue;
    let value = row.total_secs;
    if (value === null || value === undefined) {
      const subjects = row.subjects ?? {};
      value = Object.values(subjects).reduce((acc, entry) => {
        if (!entry || typeof entry !== 'object') return acc;
        return acc + Number(entry.secs ?? entry.seconds ?? 0);
      }, 0);
    }
    total += Math.max(0, Math.trunc(Number(value || 0)));
  }
  return total;
}

export async function syncStudySession(
  env: Env,
  profile: UserProfile,
  rawBody: unknown,
): Promise<UserProfile> {
  if (!rawBody || typeof rawBody !== 'object') {
    throw new HttpError(422, 'Invalid study sync payload');
  }
  const body = rawBody as Record<string, unknown>;
  const today = todayKey(getAppTimezone(env));
  const subjects = sanitizeStudySubjects(body.study_subjects ?? []);
  const subjectIds = new Set(subjects.map((s) => String(s.id)));

  let timer: StudyTimer | null = null;
  if (body.study_timer !== null && body.study_timer !== undefined) {
    if (typeof body.study_timer !== 'object') {
      throw new HttpError(422, 'Invalid study_timer payload');
    }
    const rawTimer = body.study_timer as Record<string, unknown>;
    const subjectId = rawTimer.subject_id;
    const startedAt = Math.trunc(Number(rawTimer.started_at));
    if (
      (typeof subjectId !== 'string' && typeof subjectId !== 'number') ||
      !subjectIds.has(String(subjectId))
    ) {
      throw new HttpError(422, 'The active timer must reference an existing subject');
    }
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(startedAt) || startedAt > now + 60 || startedAt < now - 172800) {
      throw new HttpError(422, 'The active timer timestamp is outside the allowed range');
    }
    const matchedSubject = subjects.find((s) => String(s.id) === String(subjectId));
    timer = {
      subject_id: subjectId,
      started_at: startedAt,
      subject_name: matchedSubject?.name ?? String(rawTimer.subject_name ?? 'Subject').slice(0, 80),
    };
  }

  const todayTotal = subjects.reduce((acc, s) => acc + s.secs, 0);
  const historicTotal = await studyHistoryTotal(env, profile.id, today);

  const patch = {
    study_subjects: subjects,
    study_timer: timer,
    study_date: today,
    today_study_seconds: todayTotal,
    total_study_seconds: historicTotal + todayTotal,
  };

  const rows = await sbRequest<Array<Record<string, unknown>>>(env, 'PATCH', 'users', {
    params: [['id', `eq.${profile.id}`]],
    headers: { prefer: 'return=representation' },
    body: patch,
  });

  return rows.length > 0 ? sanitizeProfileResponse(rows[0]) : { ...profile, ...patch };
}
