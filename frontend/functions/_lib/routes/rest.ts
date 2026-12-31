import { HttpError } from '../errors';
import { decodeSegmentSafe, parseJsonBody } from '../http';
import { sanitizeProfileResponse } from '../profiles';
import { enforceRateLimit } from '../rateLimit';
import { jsonResponse } from '../responses';
import { sbRequest } from '../supabase';
import type { Env, UserProfile } from '../types';
import {
  ALLOWED_REST_TABLES,
  isPlainObject,
  MAX_REST_BATCH_ITEMS,
  restrictedParams,
  restrictedPostParams,
  validateProfilePatch,
  validateQuickNotePayload,
  validateResourceId,
  validateRoutineCreate,
  validateRoutineLogCreate,
  validateRoutineLogPatch,
  validateRoutinePatch,
  validateTaskCreate,
  validateTaskPatch,
} from '../validation';

async function assertRoutineOwnership(
  env: Env,
  profileId: string | number,
  items: Array<Record<string, unknown>>,
): Promise<void> {
  const routineIds = new Set<string>();
  for (const item of items) {
    if (typeof item.routine_id !== 'string') {
      throw new HttpError(422, 'routine_id is required');
    }
    routineIds.add(validateResourceId(item.routine_id, 'routine_id'));
  }
  if (routineIds.size === 0) {
    throw new HttpError(422, 'routine_id is required');
  }

  const ownedRows = await sbRequest<Array<{ id: string | number }>>(env, 'GET', 'routines', {
    params: [
      ['user_id', `eq.${profileId}`],
      ['id', `in.(${[...routineIds].join(',')})`],
      ['select', 'id'],
    ],
  });
  const ownedSet = new Set(ownedRows.map((r) => String(r.id)));
  for (const id of routineIds) {
    if (!ownedSet.has(id)) {
      throw new HttpError(403, 'You do not have permission to access this routine');
    }
  }
}

function batchWeight(itemCount: number): number {
  return Math.max(1, Math.min(10, Math.ceil(itemCount / 5)));
}

function validateRestBatchPost(table: string, raw: unknown): Array<Record<string, unknown>> {
  const items = Array.isArray(raw) ? raw : [raw];
  if (items.length === 0 || items.length > MAX_REST_BATCH_ITEMS) {
    throw new HttpError(
      422,
      `${table} payload count must be between 1 and ${MAX_REST_BATCH_ITEMS}`,
    );
  }
  switch (table) {
    case 'tasks':
      return items.map((item) => validateTaskCreate(item));
    case 'quick_notes':
      return items.map((item) => validateQuickNotePayload(item));
    case 'routines':
      return items.map((item) => validateRoutineCreate(item));
    case 'routine_logs':
      return items.map((item) => validateRoutineLogCreate(item));
    default:
      throw new HttpError(405, `POST is not supported for ${table}`);
  }
}

function validateRestPatch(table: string, raw: unknown): Record<string, unknown> {
  switch (table) {
    case 'tasks':
      return validateTaskPatch(raw);
    case 'quick_notes':
      return validateQuickNotePayload(raw);
    case 'routines':
      return validateRoutinePatch(raw);
    case 'routine_logs':
      return validateRoutineLogPatch(raw);
    default:
      throw new HttpError(405, `PATCH is not supported for ${table}`);
  }
}

export async function handleRestProxyRoute(
  request: Request,
  env: Env,
  profile: UserProfile,
  method: string,
  userIdKey: string,
  clientIp: string,
  rawPathname: string,
  url: URL,
): Promise<Response> {
  const table = decodeSegmentSafe(rawPathname.slice('/api/rest/'.length), 'REST');
  if (!ALLOWED_REST_TABLES.has(table)) {
    await enforceRateLimit(env, { policy: 'abuse', identity: clientIp, category: 'rest_table' });
    throw new HttpError(403, 'Table is not allowed');
  }
  if (table === 'leaderboard_view') {
    throw new HttpError(
      403,
      'Use the dedicated /api/leaderboard endpoint for public verified rankings.',
    );
  }
  if (table === 'study_history' && method !== 'GET') {
    throw new HttpError(
      405,
      'Study history is managed by server-verified study sessions and cannot be written directly.',
    );
  }
  if (table === 'users' && (method === 'POST' || method === 'DELETE')) {
    throw new HttpError(405, `${method} is not allowed on users`);
  }

  if (method === 'POST') {
    const postBaseParams = restrictedPostParams(table, url.searchParams);
    const raw = await parseJsonBody(request);
    const validatedItems = validateRestBatchPost(table, raw);
    const weight = batchWeight(validatedItems.length);
    // Share the 'write' bucket for equivalent routes (e.g. /api/tasks and /api/rest/tasks)
    const writePolicy = table === 'tasks' ? 'write' : 'rest_write';
    await enforceRateLimit(env, {
      policy: writePolicy,
      identity: userIdKey,
      category: table,
      weight,
    });

    const cleaned = validatedItems.map((item) => ({
      ...item,
      user_id: profile.id,
    }));

    if (table === 'routine_logs') {
      await assertRoutineOwnership(env, profile.id, cleaned);
    }

    const allowUpsert = table === 'routine_logs' && request.headers.get('x-upsert') === 'true';
    const prefer = allowUpsert
      ? 'resolution=merge-duplicates,return=representation'
      : 'return=representation';
    // PostgREST requires explicit on_conflict for non-PK unique constraints
    // so toggling an existing (user_id, routine_id, date) row updates instead of 409.
    // Do NOT forward GET/PATCH/DELETE filter params (like user_id=eq.<id>) on POST/UPSERT.
    const postParams: Array<[string, string]> = allowUpsert
      ? [...postBaseParams, ['on_conflict', 'user_id,routine_id,date']]
      : postBaseParams;

    const created = await sbRequest<unknown>(env, 'POST', table, {
      params: postParams,
      headers: { prefer },
      body: Array.isArray(raw) ? cleaned : cleaned[0],
    });
    return jsonResponse(created);
  }

  const params = restrictedParams(table, url.searchParams, profile);

  if (method === 'GET') {
    const readPolicy =
      table === 'study_history' ? 'study_history' : table === 'tasks' ? 'read' : 'rest_read';
    await enforceRateLimit(env, { policy: readPolicy, identity: userIdKey, category: table });
    const rows = await sbRequest<unknown>(env, 'GET', table, { params });
    if (table === 'users' && Array.isArray(rows)) {
      return jsonResponse(
        rows
          .filter((r): r is Record<string, unknown> => isPlainObject(r))
          .map(sanitizeProfileResponse),
      );
    }
    return jsonResponse(rows);
  }

  if (method === 'PATCH') {
    const hasIdFilter = url.searchParams.has('id');
    if ((table === 'routines' || table === 'routine_logs') && !hasIdFilter) {
      throw new HttpError(400, `An id filter is required to update ${table}`);
    }
    const patchPolicy = table === 'tasks' || table === 'users' ? 'write' : 'rest_write';
    await enforceRateLimit(env, {
      policy: patchPolicy,
      identity: userIdKey,
      category: table === 'users' ? 'me' : table,
    });
    const raw = await parseJsonBody(request);
    if (table === 'users') {
      const patch = validateProfilePatch(raw);
      if (Object.keys(patch).length === 0) {
        return jsonResponse([profile]);
      }
      const updated = await sbRequest<Array<Record<string, unknown>>>(env, 'PATCH', 'users', {
        params,
        headers: { prefer: 'return=representation' },
        body: patch,
      });
      return jsonResponse(updated.map((r) => sanitizeProfileResponse(r)));
    }

    const validatedPatch = validateRestPatch(table, raw);
    if (Object.keys(validatedPatch).length === 0) {
      throw new HttpError(422, 'At least one field must be provided for update');
    }
    const updated = await sbRequest<unknown>(env, 'PATCH', table, {
      params,
      headers: { prefer: 'return=representation' },
      body: validatedPatch,
    });
    return jsonResponse(updated);
  }

  if (method === 'DELETE') {
    const hasIdFilter = url.searchParams.has('id');
    if ((table === 'routines' || table === 'routine_logs') && !hasIdFilter) {
      throw new HttpError(400, `An id filter is required to delete from ${table}`);
    }
    await enforceRateLimit(env, {
      policy: table === 'tasks' && !hasIdFilter ? 'expensive' : 'rest_write',
      identity: userIdKey,
      category: table,
    });
    await sbRequest(env, 'DELETE', table, {
      params,
      headers: { prefer: 'return=minimal' },
    });
    return jsonResponse({ ok: true });
  }

  throw new HttpError(405, 'Method not allowed');
}
