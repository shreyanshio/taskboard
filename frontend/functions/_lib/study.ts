import { HttpError } from './errors';
import { getAppTimezone, sanitizeProfileResponse, todayKey } from './profiles';
import { sbRpc } from './supabase';
import type { Env, UserProfile } from './types';
import {
  isPlainObject,
  MAX_STUDY_SUBJECTS,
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
const ALLOWED_START_KEYS = new Set(['subject_id', 'subject_name', 'subject_color']);
const ALLOWED_SESSION_KEYS = new Set(['session_id']);
const ALLOWED_RESET_KEYS = new Set(['subject_id']);
const ALLOWED_SYNC_KEYS = new Set(['study_subjects', 'study_timer']);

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
  const existingSubject = (profile.study_subjects ?? []).find(
    (s) => String(s.id) === subjectId,
  );
  const subjectName =
    rawBody.subject_name !== undefined
      ? requireStrictString(rawBody.subject_name, 'subject_name', {
          min: 1,
          max: 80,
          trim: true,
          allowNewlines: false,
        })
      : existingSubject?.name || 'Subject';
  const subjectColor =
    rawBody.subject_color !== undefined
      ? validateHexColor(rawBody.subject_color, '#D6F25A')
      : existingSubject?.color || '#D6F25A';

  const result = await sbRpc<unknown>(env, 'tb_study_start_session', {
    p_user_id: String(profile.id),
    p_subject_id: subjectId,
    p_subject_name: subjectName,
    p_subject_color: subjectColor,
    p_study_date: todayKey(getAppTimezone(env)),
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
    p_study_date: todayKey(getAppTimezone(env)),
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
    p_study_date: todayKey(getAppTimezone(env)),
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
    p_study_date: todayKey(getAppTimezone(env)),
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
  const studyDate = todayKey(getAppTimezone(env));

  const synced = await sbRpc<unknown>(env, 'tb_study_sync_subjects', {
    p_user_id: String(profile.id),
    p_subjects: subjects,
    p_study_date: studyDate,
  });
  return unwrapProfileResult(synced);
}
