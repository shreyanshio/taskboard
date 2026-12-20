import { requireAuthenticatedContext } from '../_lib/auth';
import { HttpError, toErrorResponse } from '../_lib/errors';
import { getLeaderboard, validateLeaderboardQuery } from '../_lib/leaderboard';
import { sanitizeProfileResponse } from '../_lib/profiles';
import { enforcePreAuthLimits, enforceRateLimit, getTrustedClientIp } from '../_lib/rateLimit';
import { jsonResponse, noContentResponse } from '../_lib/responses';
import { computeRoutineAnalytics } from '../_lib/routines';
import {
  heartbeatStudySession,
  listStudySessions,
  resetStudyDay,
  startStudySession,
  stopStudySession,
  syncStudyMetadata,
  updateStudySessionDuration,
} from '../_lib/study';
import { checkDatabaseReadiness, sbRequest } from '../_lib/supabase';
import type { Env } from '../_lib/types';
import {
  ALLOWED_REST_TABLES,
  MAX_REST_BATCH_ITEMS,
  restrictedParams,
  validateProfilePatch,
  validateQuickNotePayload,
  validateResourceId,
  validateRoutineCreate,
  validateRoutineLogCreate,
  validateRoutineLogPatch,
  validateRoutinePatch,
  validateTaskCreate,
  validateTaskPatch,
} from '../_lib/validation';

const MAX_JSON_BODY_BYTES = 64 * 1024;

function decodeSegmentSafe(rawSegment: string, label: string): string {
  if (!rawSegment) {
    throw new HttpError(404, `${label} route not found`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSegment);
  } catch {
    throw new HttpError(400, `Malformed ${label} path encoding`);
  }
  if (!decoded || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..') || decoded.includes('\0')) {
    throw new HttpError(400, `Invalid ${label} path`);
  }
  return decoded;
}

function canonicalizePathname(rawPath: string): string {
  if (/%2f|%5c/i.test(rawPath)) {
    throw new HttpError(400, 'Encoded path separators are not allowed');
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    throw new HttpError(400, 'Malformed request path encoding');
  }
  if (decoded.includes('\0') || decoded.includes('\\') || decoded.split('/').includes('..')) {
    throw new HttpError(400, 'Invalid request path');
  }
  // Collapse consecutive slashes and strip trailing slashes for consistent policy matching
  const collapsed = decoded.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return collapsed || '/';
}

/**
 * Reads and parses a JSON request body with a strict streaming UTF-8 byte cap.
 * Does not rely solely on client-supplied Content-Length headers.
 */
export async function parseJsonBody(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<unknown> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType && !contentType.includes('application/json') && !contentType.includes('+json')) {
    throw new HttpError(415, 'Content-Type must be application/json');
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const len = Number(contentLengthHeader);
    if (!Number.isFinite(len) || len < 0 || len > maxBytes) {
      throw new HttpError(413, 'Request payload exceeds maximum allowed size');
    }
  }

  if (!request.body) {
    throw new HttpError(400, 'Request body is required');
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel('Payload exceeded maximum allowed size');
      throw new HttpError(413, 'Request payload exceeds maximum allowed size');
    }
    chunks.push(value);
  }

  if (totalBytes === 0) {
    throw new HttpError(400, 'Request body is required');
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
  } catch {
    throw new HttpError(400, 'Request body must be valid UTF-8');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON request body');
  }
}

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
    throw new HttpError(422, `${table} payload count must be between 1 and ${MAX_REST_BATCH_ITEMS}`);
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

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    // Pre-authentication IP rate limits run before any expensive parsing or auth work
    const rawPathPart = request.url.replace(/^[a-z]+:\/\/[^/?#]*/i, '').split(/[?#]/)[0] || url.pathname;
    let rawPathname: string;
    try {
      rawPathname = canonicalizePathname(rawPathPart);
    } catch (err) {
      await enforceRateLimit(env, {
        policy: 'abuse',
        identity: getTrustedClientIp(request),
        category: 'malformed_path',
      });
      throw err;
    }

    const clientIp = await enforcePreAuthLimits(
      request,
      env,
      rawPathname.startsWith('/api/leaderboard')
        ? 'leaderboard'
        : rawPathname === '/api/ready'
          ? 'ready'
          : rawPathname === '/api/health'
            ? 'health'
            : 'api',
    );

    if (method === 'OPTIONS') {
      return noContentResponse();
    }

    // 1. Public liveness (never touches DB)
    if (rawPathname === '/api/health') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return jsonResponse({ ok: true, status: 'alive' });
    }

    // 2. Public readiness (strictly rate-limited + short-lived isolate cache)
    if (rawPathname === '/api/ready') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'ready', identity: clientIp, category: 'ready' });
      const connected = await checkDatabaseReadiness(env);
      return jsonResponse(
        connected ? { ok: true, status: 'ready' } : { ok: false, status: 'unavailable' },
        connected ? 200 : 503,
      );
    }

    // 3. Public read-only verified leaderboard (no Bearer token required; IP rate-limited)
    if (rawPathname === '/api/leaderboard') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, {
        policy: 'leaderboard',
        identity: clientIp,
        category: 'leaderboard_ip',
      });
      const dateParam = validateLeaderboardQuery(url.searchParams);
      const rows = await getLeaderboard(env, dateParam);
      return jsonResponse(rows, 200, {
        'cache-control': 'public, max-age=30, stale-while-revalidate=30',
      });
    }

    // 4. Reject unknown routes under abuse limiter before calling Supabase Auth
    const isKnownRoute =
      rawPathname === '/api/me' ||
      rawPathname === '/api/bootstrap' ||
      rawPathname === '/api/tasks' ||
      rawPathname.startsWith('/api/tasks/') ||
      rawPathname === '/api/study/sync' ||
      rawPathname === '/api/study/sessions' ||
      rawPathname.startsWith('/api/study/sessions/') ||
      rawPathname === '/api/study/reset' ||
      rawPathname === '/api/routines/analytics' ||
      rawPathname.startsWith('/api/rest/');

    if (!isKnownRoute) {
      await enforceRateLimit(env, { policy: 'abuse', identity: clientIp, category: 'unknown_route' });
      throw new HttpError(404, 'API route not found');
    }

    // 5. Protect Supabase Auth verification and profile initialization against token-spam
    await enforceRateLimit(env, { policy: 'auth_verify', identity: clientIp, category: 'auth' });

    // 6. All remaining routes require a verified Supabase session
    const { profile } = await requireAuthenticatedContext(request, env);
    const userIdKey = String(profile.id);

    // Profile endpoints
    if (rawPathname === '/api/me') {
      if (method === 'GET') {
        await enforceRateLimit(env, { policy: 'read', identity: userIdKey, category: 'me' });
        return jsonResponse(profile);
      }
      if (method === 'PATCH') {
        await enforceRateLimit(env, { policy: 'write', identity: userIdKey, category: 'me' });
        const raw = await parseJsonBody(request);
        const patch = validateProfilePatch(raw);
        if (Object.keys(patch).length === 0) {
          return jsonResponse(profile);
        }
        const rows = await sbRequest<Array<Record<string, unknown>>>(env, 'PATCH', 'users', {
          params: [['id', `eq.${profile.id}`]],
          headers: { prefer: 'return=representation' },
          body: patch,
        });
        return jsonResponse(
          rows.length > 0 ? sanitizeProfileResponse(rows[0]) : { ...profile, ...patch },
        );
      }
      throw new HttpError(405, 'Method not allowed');
    }

    // Bootstrap (triggers 3 parallel queries)
    if (rawPathname === '/api/bootstrap') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, {
        policy: 'bootstrap',
        identity: userIdKey,
        category: 'bootstrap',
      });
      const [tasks, quickNotes, history] = await Promise.all([
        sbRequest<unknown[]>(env, 'GET', 'tasks', {
          params: [
            ['user_id', `eq.${profile.id}`],
            ['select', '*'],
            ['order', 'created_at.desc'],
            ['limit', '200'],
          ],
        }),
        sbRequest<Array<{ id: string | number; content: string }>>(env, 'GET', 'quick_notes', {
          params: [
            ['user_id', `eq.${profile.id}`],
            ['select', 'id,content'],
            ['limit', '1'],
          ],
        }),
        sbRequest<unknown[]>(env, 'GET', 'study_history', {
          params: [
            ['user_id', `eq.${profile.id}`],
            ['select', 'date,subjects,total_secs,source'],
            ['limit', '365'],
          ],
        }),
      ]);
      return jsonResponse({
        profile,
        tasks,
        quick_note: quickNotes[0] ?? null,
        study_history: history,
      });
    }

    // Tasks collection (shares 'tasks' category with /api/rest/tasks)
    if (rawPathname === '/api/tasks') {
      if (method === 'GET') {
        await enforceRateLimit(env, { policy: 'read', identity: userIdKey, category: 'tasks' });
        const tasks = await sbRequest<unknown[]>(env, 'GET', 'tasks', {
          params: [
            ['user_id', `eq.${profile.id}`],
            ['select', '*'],
            ['order', 'created_at.desc'],
            ['limit', '200'],
          ],
        });
        return jsonResponse(tasks);
      }
      if (method === 'POST') {
        await enforceRateLimit(env, { policy: 'write', identity: userIdKey, category: 'tasks' });
        const raw = await parseJsonBody(request);
        const taskPayload = validateTaskCreate(raw);
        const rows = await sbRequest<unknown[]>(env, 'POST', 'tasks', {
          headers: { prefer: 'return=representation' },
          body: { ...taskPayload, user_id: profile.id },
        });
        return jsonResponse(rows[0] ?? null, 200);
      }
      throw new HttpError(405, 'Method not allowed');
    }

    // Single task item (/api/tasks/:taskId)
    if (rawPathname.startsWith('/api/tasks/')) {
      const rawTaskId = decodeSegmentSafe(rawPathname.slice('/api/tasks/'.length), 'task');
      const taskId = validateResourceId(rawTaskId, 'task ID');
      if (method === 'PATCH') {
        await enforceRateLimit(env, { policy: 'write', identity: userIdKey, category: 'tasks' });
        const raw = await parseJsonBody(request);
        const patch = validateTaskPatch(raw);
        if (Object.keys(patch).length === 0) {
          throw new HttpError(422, 'At least one field must be provided for update');
        }
        const rows = await sbRequest<unknown[]>(env, 'PATCH', 'tasks', {
          params: [
            ['id', `eq.${taskId}`],
            ['user_id', `eq.${profile.id}`],
          ],
          headers: { prefer: 'return=representation' },
          body: patch,
        });
        if (!rows || rows.length === 0) {
          throw new HttpError(404, 'Task not found');
        }
        return jsonResponse(rows[0]);
      }
      if (method === 'DELETE') {
        await enforceRateLimit(env, { policy: 'write', identity: userIdKey, category: 'tasks' });
        await sbRequest(env, 'DELETE', 'tasks', {
          params: [
            ['id', `eq.${taskId}`],
            ['user_id', `eq.${profile.id}`],
          ],
          headers: { prefer: 'return=minimal' },
        });
        return jsonResponse({ ok: true });
      }
      throw new HttpError(405, 'Method not allowed');
    }

    // Server-authoritative study endpoints
    if (rawPathname === '/api/study/sessions') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'read', identity: userIdKey, category: 'study_sessions' });
      return jsonResponse(
        await listStudySessions(env, profile, url.searchParams.get('limit')),
      );
    }

    if (
      rawPathname.startsWith('/api/study/sessions/') &&
      rawPathname !== '/api/study/sessions/start' &&
      rawPathname !== '/api/study/sessions/heartbeat' &&
      rawPathname !== '/api/study/sessions/stop'
    ) {
      const rawSessionId = decodeSegmentSafe(
        rawPathname.slice('/api/study/sessions/'.length),
        'study session',
      );
      if (method !== 'PATCH') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
      const raw = await parseJsonBody(request);
      return jsonResponse(await updateStudySessionDuration(env, profile, rawSessionId, raw));
    }

    if (rawPathname === '/api/study/sessions/start') {
      if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
      const raw = await parseJsonBody(request);
      return jsonResponse(await startStudySession(env, profile, raw));
    }

    if (rawPathname === '/api/study/sessions/heartbeat') {
      if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
      const raw = await parseJsonBody(request);
      return jsonResponse(await heartbeatStudySession(env, profile, raw));
    }

    if (rawPathname === '/api/study/sessions/stop') {
      if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
      const raw = await parseJsonBody(request);
      return jsonResponse(await stopStudySession(env, profile, raw));
    }

    if (rawPathname === '/api/study/reset') {
      if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
      const raw = await parseJsonBody(request);
      return jsonResponse(await resetStudyDay(env, profile, raw));
    }

    // Subject metadata sync (never trusts client secs or started_at)
    if (rawPathname === '/api/study/sync') {
      if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
      const raw = await parseJsonBody(request);
      return jsonResponse(await syncStudyMetadata(env, profile, raw));
    }

    // Routines analytics
    if (rawPathname === '/api/routines/analytics') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, {
        policy: 'expensive',
        identity: userIdKey,
        category: 'routine_analytics',
      });
      const result = await computeRoutineAnalytics(
        env,
        profile.id,
        url.searchParams.get('month'),
        url.searchParams.get('year'),
      );
      return jsonResponse(result);
    }

    // Scoped REST proxy (/api/rest/:table)
    if (rawPathname.startsWith('/api/rest/')) {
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

      const params = restrictedParams(table, url.searchParams, profile);

      if (method === 'GET') {
        const readPolicy =
          table === 'leaderboard_view'
            ? 'leaderboard'
            : table === 'study_history'
              ? 'study_history'
              : table === 'tasks'
                ? 'read'
                : 'rest_read';
        await enforceRateLimit(env, { policy: readPolicy, identity: userIdKey, category: table });
        const rows = await sbRequest<unknown>(env, 'GET', table, { params });
        if (table === 'users' && Array.isArray(rows)) {
          return jsonResponse(
            rows.map((r) => sanitizeProfileResponse(r as Record<string, unknown>)),
          );
        }
        return jsonResponse(
          rows,
          200,
          table === 'leaderboard_view' ? { 'cache-control': 'private, max-age=15' } : {},
        );
      }

      if (method === 'POST') {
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

        const allowUpsert =
          table === 'routine_logs' && request.headers.get('x-upsert') === 'true';
        const prefer = allowUpsert
          ? 'resolution=merge-duplicates,return=representation'
          : 'return=representation';
        // PostgREST requires explicit on_conflict for non-PK unique constraints
        // so toggling an existing (user_id, routine_id, date) row updates instead of 409.
        const postParams: Array<[string, string]> = allowUpsert
          ? [...params, ['on_conflict', 'user_id,routine_id,date']]
          : params;

        const created = await sbRequest<unknown>(env, 'POST', table, {
          params: postParams,
          headers: { prefer },
          body: Array.isArray(raw) ? cleaned : cleaned[0],
        });
        return jsonResponse(created);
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

    throw new HttpError(404, 'API route not found');
  } catch (err) {
    return toErrorResponse(err, 'pages-api');
  }
}

export const onRequest: PagesFunction<Env> = async (context) => {
  return handleApiRequest(context.request, context.env);
};
