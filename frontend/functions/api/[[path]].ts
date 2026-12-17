import { requireAuthenticatedContext } from '../_lib/auth';
import { HttpError, toErrorResponse } from '../_lib/errors';
import { getLeaderboard } from '../_lib/leaderboard';
import { sanitizeProfileResponse, syncStudySession } from '../_lib/profiles';
import { jsonResponse, noContentResponse } from '../_lib/responses';
import { computeRoutineAnalytics } from '../_lib/routines';
import { checkDatabaseReadiness, sbRequest } from '../_lib/supabase';
import type { Env } from '../_lib/types';
import {
  ALLOWED_REST_TABLES,
  cleanPayload,
  PROFILE_EDIT_FIELDS,
  REST_PATCH_FIELDS,
  REST_POST_FIELDS,
  restrictedParams,
  validatePayloadFields,
  validateProfilePatch,
  validateResourceId,
  validateTaskCreate,
  validateTaskPatch,
} from '../_lib/validation';

const MAX_JSON_BODY_BYTES = 64 * 1024;

async function parseJsonBody(request: Request): Promise<unknown> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (Number.isFinite(len) && len > MAX_JSON_BODY_BYTES) {
      throw new HttpError(413, 'Request payload exceeds maximum allowed size');
    }
  }
  const text = await request.text();
  if (text.length > MAX_JSON_BODY_BYTES) {
    throw new HttpError(413, 'Request payload exceeds maximum allowed size');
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
  payload: unknown,
): Promise<void> {
  const items = Array.isArray(payload) ? payload : [payload];
  const routineIds = new Set<string>();
  for (const item of items) {
    const rawId = (item as Record<string, unknown>).routine_id;
    if (rawId === undefined || rawId === null || rawId === '') {
      throw new HttpError(422, 'routine_id is required');
    }
    routineIds.add(validateResourceId(String(rawId), 'routine_id'));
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

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (method === 'OPTIONS') {
      return noContentResponse();
    }

    // 1. Public liveness & readiness
    if (pathname === '/api/health') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return jsonResponse({ ok: true, status: 'alive' });
    }

    if (pathname === '/api/ready') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      const connected = await checkDatabaseReadiness(env);
      return jsonResponse(
        connected
          ? { ok: true, status: 'ready', database: 'connected' }
          : { ok: false, status: 'degraded', database: 'unavailable' },
        connected ? 200 : 503,
      );
    }

    // 2. All remaining routes require a verified Supabase session
    const { profile } = await requireAuthenticatedContext(request, env);

    // Profile endpoints
    if (pathname === '/api/me') {
      if (method === 'GET') {
        return jsonResponse(profile);
      }
      if (method === 'PATCH') {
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
        return jsonResponse(rows.length > 0 ? sanitizeProfileResponse(rows[0]) : { ...profile, ...patch });
      }
      throw new HttpError(405, 'Method not allowed');
    }

    // Bootstrap
    if (pathname === '/api/bootstrap') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      const [tasks, quickNotes, history] = await Promise.all([
        sbRequest<unknown[]>(env, 'GET', 'tasks', {
          params: [
            ['user_id', `eq.${profile.id}`],
            ['select', '*'],
            ['order', 'created_at.desc'],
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
            ['select', 'date,subjects'],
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

    // Tasks collection
    if (pathname === '/api/tasks') {
      if (method === 'GET') {
        const tasks = await sbRequest<unknown[]>(env, 'GET', 'tasks', {
          params: [
            ['user_id', `eq.${profile.id}`],
            ['select', '*'],
            ['order', 'created_at.desc'],
          ],
        });
        return jsonResponse(tasks);
      }
      if (method === 'POST') {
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
    if (pathname.startsWith('/api/tasks/')) {
      const rawTaskId = decodeURIComponent(pathname.slice('/api/tasks/'.length));
      if (!rawTaskId || rawTaskId.includes('/')) {
        throw new HttpError(404, 'Task route not found');
      }
      const taskId = validateResourceId(rawTaskId, 'task ID');
      if (method === 'PATCH') {
        const raw = await parseJsonBody(request);
        const patch = validateTaskPatch(raw);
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

    // Study sync
    if (pathname === '/api/study/sync') {
      if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
      const raw = await parseJsonBody(request);
      const updated = await syncStudySession(env, profile, raw);
      return jsonResponse(updated);
    }

    // Routines analytics
    if (pathname === '/api/routines/analytics') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      const result = await computeRoutineAnalytics(
        env,
        profile.id,
        url.searchParams.get('month'),
        url.searchParams.get('year'),
      );
      return jsonResponse(result);
    }

    // Leaderboard
    if (pathname === '/api/leaderboard') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      const rows = await getLeaderboard(env, url.searchParams.get('date'));
      return jsonResponse(rows);
    }

    // Scoped REST proxy (/api/rest/:table)
    if (pathname.startsWith('/api/rest/')) {
      const table = decodeURIComponent(pathname.slice('/api/rest/'.length));
      if (!table || table.includes('/')) {
        throw new HttpError(404, 'REST route not found');
      }
      if (!ALLOWED_REST_TABLES.has(table)) {
        throw new HttpError(403, 'Table is not allowed');
      }
      if (table === 'leaderboard_view' && method !== 'GET') {
        throw new HttpError(405, 'Leaderboard is read-only');
      }

      const params = restrictedParams(table, url.searchParams, profile);

      if (method === 'GET') {
        const rows = await sbRequest<unknown>(env, 'GET', table, { params });
        if (table === 'users' && Array.isArray(rows)) {
          return jsonResponse(rows.map((r) => sanitizeProfileResponse(r as Record<string, unknown>)));
        }
        return jsonResponse(rows);
      }

      if (method === 'POST') {
        const raw = await parseJsonBody(request);
        if (table === 'users') {
          validatePayloadFields(
            raw,
            new Set([...PROFILE_EDIT_FIELDS, 'email', 'auth_id']),
            'users',
          );
          return jsonResponse([profile]);
        }
        const allowedPost = REST_POST_FIELDS[table];
        if (!allowedPost) {
          throw new HttpError(405, `POST is not supported for ${table}`);
        }
        validatePayloadFields(raw, allowedPost, table);
        let cleaned = cleanPayload(raw);

        if (new Set(['tasks', 'quick_notes', 'routines', 'routine_logs']).has(table)) {
          cleaned = Array.isArray(cleaned)
            ? cleaned.map((item) => ({ ...(item as Record<string, unknown>), user_id: profile.id }))
            : { ...(cleaned as Record<string, unknown>), user_id: profile.id };
        }
        if (table === 'study_history') {
          cleaned = Array.isArray(cleaned)
            ? cleaned.map((item) => ({ ...(item as Record<string, unknown>), user_id: String(profile.id) }))
            : { ...(cleaned as Record<string, unknown>), user_id: String(profile.id) };
        }
        if (table === 'routine_logs') {
          await assertRoutineOwnership(env, profile.id, cleaned);
        }

        const allowUpsert =
          (table === 'study_history' || table === 'routine_logs') &&
          request.headers.get('x-upsert') === 'true';
        const prefer = allowUpsert
          ? 'resolution=merge-duplicates,return=representation'
          : 'return=representation';

        const created = await sbRequest<unknown>(env, 'POST', table, {
          params,
          headers: { prefer },
          body: cleaned,
        });
        return jsonResponse(created);
      }

      if (method === 'PATCH') {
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
        const allowedPatch = REST_PATCH_FIELDS[table];
        if (!allowedPatch) {
          throw new HttpError(405, `PATCH is not supported for ${table}`);
        }
        validatePayloadFields(raw, allowedPatch, table);
        const updated = await sbRequest<unknown>(env, 'PATCH', table, {
          params,
          headers: { prefer: 'return=representation' },
          body: raw,
        });
        return jsonResponse(updated);
      }

      if (method === 'DELETE') {
        if (table === 'users') {
          throw new HttpError(405, 'Deleting users is disabled');
        }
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
