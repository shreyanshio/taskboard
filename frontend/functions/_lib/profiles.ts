import { HttpError } from './errors';
import { sbRequest } from './supabase';
import type { Env, UserProfile, VerifiedAuthUser } from './types';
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
 * Returns only allowlisted profile fields (strips internal or legacy columns
 * while preserving them untouched in PostgreSQL).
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
      safe.avatar_url = sanitizeSafeUrl(safe.avatar_url, 'avatar_url', { httpsOnly: true });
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
    avatarUrl =
      sanitizeSafeUrl(meta.avatar_url || meta.picture || '', 'avatar_url', { httpsOnly: true }) ??
      undefined;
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
