import { HttpError } from './errors';
import { getAppTimezone, sanitizeProfileResponse } from './profiles';
import { sbRequest, sbRpc } from './supabase';
import type { Env, UserProfile } from './types';
import {
  isPlainObject,
  MAX_STUDY_SUBJECTS,
  requireStrictInt,
  requireStrictString,
  validateHexColor,
  validateResourceId,
  validateUuid,
} from './validation';

export interface SubjectMetadata {
  id: string;
  name: string;
  color: string;
}

const ALLOWED_SUBJECT_KEYS = new Set(['id', 'name', 'color', 'secs']);
const ALLOWED_START_KEYS = new Set(['subject_id']);
const ALLOWED_SESSION_KEYS = new Set(['session_id']);
const ALLOWED_RESET_KEYS = new Set(['subject_id']);
const ALLOWED_SYNC_KEYS = new Set(['study_subjects', 'study_timer']);
const ALLOWED_DURATION_UPDATE_KEYS = new Set(['duration_seconds']);
const MAX_STUDY_SESSION_SECONDS = 43_200; // 12 hours, matching DB CHECK constraint

function assertAllowedKeys(obj: Record<string, unknown>, allowed: Set<string>, label: string) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      throw new HttpError(422, `Unsupported field in ${label}: ${key}`);
    }
  }
}

/**
 * Validates subject metadata ONLY. Any client-supplied `secs` value is ignored
 * here because elapsed study time is computed solely by PostgreSQL using server now().
 */
export function sanitizeStudySubjectMetadata(raw: unknown): SubjectMetadata[] {
  if (!Array.isArray(raw)) {
    throw new HttpError(422, 'study_subjects must be an array');
  }
  if (raw.length > MAX_STUDY_SUBJECTS) {
    throw new HttpError(422, `A maximum of ${MAX_STUDY_SUBJECTS} study subjects is allowed`);
  }
  const seen = new Set<string>();
  const normalized: SubjectMetadata[] = [];

  for (const item of raw) {
    if (!isPlainObject(item)) {
      throw new HttpError(422, 'Invalid study subject entry');
    }
    assertAllowedKeys(item, ALLOWED_SUBJECT_KEYS, 'study_subjects');

    if (typeof item.id !== 'string' && typeof item.id !== 'number') {
      throw new HttpError(422, 'Study subject id must be a string or number');
    }
    const id = validateResourceId(String(item.id), 'subject ID');
    if (seen.has(id)) {
      throw new HttpError(422, 'Study subject IDs must be unique');
    }
    seen.add(id);

    const name = requireStrictString(item.name, 'Study subject name', {
      min: 1,
      max: 80,
      trim: true,
      allowNewlines: false,
    });
    const color = validateHexColor(item.color, '#D6F25A');
    normalized.push({ id, name, color });
  }

  return normalized;
}

function unwrapProfileResult(result: unknown): UserProfile {
  const row = Array.isArray(result) ? result[0] : result;
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw new HttpError(502, 'Unexpected response from study tracking service.');
  }
  return sanitizeProfileResponse(row as Record<string, unknown>);
}

export async function startStudySession(
  env: Env,
  profile: UserProfile,
  rawBody: unknown,
): Promise<UserProfile> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Invalid study session start payload');
  }
  assertAllowedKeys(rawBody, ALLOWED_START_KEYS, 'study session start');

  if (typeof rawBody.subject_id !== 'string' && typeof rawBody.subject_id !== 'number') {
    throw new HttpError(422, 'subject_id is required');
  }
  const subjectId = validateResourceId(String(rawBody.subject_id), 'subject_id');

  // Strictly reject unknown subjects — new subjects must be created via metadata sync first
  const existingSubject = (profile.study_subjects ?? []).find(
    (s) => String(s.id) === subjectId,
  );
  if (!existingSubject) {
    throw new HttpError(422, 'Selected study subject does not exist. Add the subject first.');
  }

  const result = await sbRpc<unknown>(env, 'tb_study_start_session', {
    p_user_id: String(profile.id),
    p_subject_id: subjectId,
    p_timezone: getAppTimezone(env),
  });
  return unwrapProfileResult(result);
}

export async function heartbeatStudySession(
  env: Env,
  profile: UserProfile,
  rawBody: unknown,
): Promise<UserProfile> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Invalid study heartbeat payload');
  }
  assertAllowedKeys(rawBody, ALLOWED_SESSION_KEYS, 'study heartbeat');
  const sessionId =
    rawBody.session_id !== undefined && rawBody.session_id !== null
      ? validateUuid(rawBody.session_id, 'session_id')
      : null;

  const result = await sbRpc<unknown>(env, 'tb_study_heartbeat_session', {
    p_user_id: String(profile.id),
    p_session_id: sessionId,
    p_timezone: getAppTimezone(env),
  });
  return unwrapProfileResult(result);
}

export async function stopStudySession(
  env: Env,
  profile: UserProfile,
  rawBody: unknown,
): Promise<UserProfile> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Invalid study session stop payload');
  }
  assertAllowedKeys(rawBody, ALLOWED_SESSION_KEYS, 'study session stop');
  const sessionId =
    rawBody.session_id !== undefined && rawBody.session_id !== null
      ? validateUuid(rawBody.session_id, 'session_id')
      : null;

  const result = await sbRpc<unknown>(env, 'tb_study_stop_session', {
    p_user_id: String(profile.id),
    p_session_id: sessionId,
    p_timezone: getAppTimezone(env),
  });
  return unwrapProfileResult(result);
}

export async function resetStudyDay(
  env: Env,
  profile: UserProfile,
  rawBody: unknown,
): Promise<UserProfile> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Invalid study reset payload');
  }
  assertAllowedKeys(rawBody, ALLOWED_RESET_KEYS, 'study reset');
  let subjectId: string | null = null;
  if (rawBody.subject_id !== undefined && rawBody.subject_id !== null) {
    if (typeof rawBody.subject_id !== 'string' && typeof rawBody.subject_id !== 'number') {
      throw new HttpError(422, 'subject_id must be a string or number');
    }
    subjectId = validateResourceId(String(rawBody.subject_id), 'subject_id');
  }

  const result = await sbRpc<unknown>(env, 'tb_study_reset_day', {
    p_user_id: String(profile.id),
    p_subject_id: subjectId,
    p_timezone: getAppTimezone(env),
  });
  return unwrapProfileResult(result);
}

/**
 * Syncs subject metadata ONLY (add/rename/remove/recolor).
 * Client-supplied `secs` and `started_at` are never trusted or written to aggregates.
 */
export async function syncStudyMetadata(
  env: Env,
  profile: UserProfile,
  rawBody: unknown,
): Promise<UserProfile> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Invalid study sync payload');
  }
  assertAllowedKeys(rawBody, ALLOWED_SYNC_KEYS, 'study sync');
  const subjects = sanitizeStudySubjectMetadata(rawBody.study_subjects ?? []);

  const synced = await sbRpc<unknown>(env, 'tb_study_sync_subjects', {
    p_user_id: String(profile.id),
    p_subjects: subjects,
    p_timezone: getAppTimezone(env),
  });
  return unwrapProfileResult(synced);
}

/**
 * Lists the authenticated user's recorded study sessions (excluding reset rows).
 * Scoped strictly to profile.id so users can only view their own sessions.
 */
export async function listStudySessions(
  env: Env,
  profile: UserProfile,
  limitParam: string | null,
) {
  let limit = 50;
  if (limitParam !== null && limitParam.trim() !== '') {
    if (!/^\d{1,3}$/.test(limitParam.trim())) {
      throw new HttpError(400, 'limit must be an integer between 1 and 100');
    }
    const parsed = Number(limitParam.trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      throw new HttpError(400, 'limit must be an integer between 1 and 100');
    }
    limit = parsed;
  }

  const rows = await sbRequest<Array<Record<string, unknown>>>(env, 'GET', 'study_sessions', {
    params: [
      ['user_id', `eq.${profile.id}`],
      ['status', 'in.(completed,interrupted,active)'],
      [
        'select',
        'id,subject_id,subject_name,subject_color,study_date,started_at,ended_at,actual_seconds,status,source,created_at',
      ],
      ['order', 'started_at.desc'],
      ['limit', String(limit)],
    ],
  });

  return Array.isArray(rows) ? rows : [];
}

/**
 * Updates the authoritative recorded duration of a single completed/interrupted
 * study session via a locked server-only PostgreSQL RPC that atomically
 * recalculates study_history_verified, study_history, and user totals while
 * preserving original started_at/ended_at timestamps.
 */
export async function updateStudySessionDuration(
  env: Env,
  profile: UserProfile,
  rawSessionId: string,
  rawBody: unknown,
): Promise<{ session: Record<string, unknown>; profile: UserProfile }> {
  const sessionId = validateUuid(rawSessionId, 'session ID');
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Invalid study session update payload');
  }
  assertAllowedKeys(rawBody, ALLOWED_DURATION_UPDATE_KEYS, 'study session duration');

  const durationSeconds = requireStrictInt(
    rawBody.duration_seconds,
    'duration_seconds',
    0,
    MAX_STUDY_SESSION_SECONDS,
  );

  const result = await sbRpc<unknown>(env, 'tb_study_update_session_duration', {
    p_user_id: String(profile.id),
    p_session_id: sessionId,
    p_duration_seconds: durationSeconds,
    p_timezone: getAppTimezone(env),
  });

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new HttpError(502, 'Unexpected response from study tracking service.');
  }

  const payload = result as { session?: unknown; profile?: unknown };
  if (
    !payload.session ||
    typeof payload.session !== 'object' ||
    Array.isArray(payload.session) ||
    !payload.profile ||
    typeof payload.profile !== 'object' ||
    Array.isArray(payload.profile)
  ) {
    throw new HttpError(502, 'Unexpected response from study tracking service.');
  }

  return {
    session: payload.session as Record<string, unknown>,
    profile: sanitizeProfileResponse(payload.profile as Record<string, unknown>),
  };
}
