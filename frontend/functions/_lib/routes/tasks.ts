import { HttpError } from '../errors';
import { decodeSegmentSafe, parseJsonBody } from '../http';
import { enforceRateLimit } from '../rateLimit';
import { jsonResponse } from '../responses';
import { sbRequest } from '../supabase';
import type { Env, UserProfile } from '../types';
import { validateResourceId, validateTaskCreate, validateTaskPatch } from '../validation';

export async function handleTasksCollectionRoute(
  request: Request,
  env: Env,
  profile: UserProfile,
  method: string,
  userIdKey: string,
): Promise<Response> {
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

export async function handleTaskItemRoute(
  request: Request,
  env: Env,
  profile: UserProfile,
  method: string,
  userIdKey: string,
  rawPathname: string,
): Promise<Response> {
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
