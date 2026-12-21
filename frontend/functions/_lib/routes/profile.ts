import { HttpError } from '../errors';
import { parseJsonBody } from '../http';
import { sanitizeProfileResponse } from '../profiles';
import { enforceRateLimit } from '../rateLimit';
import { jsonResponse } from '../responses';
import { sbRequest } from '../supabase';
import type { Env, UserProfile } from '../types';
import { validateProfilePatch } from '../validation';

export async function handleProfileRoute(
  request: Request,
  env: Env,
  profile: UserProfile,
  method: string,
  userIdKey: string,
): Promise<Response> {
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

export async function handleBootstrapRoute(
  env: Env,
  profile: UserProfile,
  method: string,
  userIdKey: string,
): Promise<Response> {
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
