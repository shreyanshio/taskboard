import { HttpError } from './errors';
import type { UserProfile } from './types';

export const ALLOWED_REST_TABLES = new Set([
  'users',
  'tasks',
  'quick_notes',
  'study_history',
  'leaderboard_view',
  'routines',
  'routine_logs',
]);

export const PROFILE_EDIT_FIELDS = new Set([
  'name',
  'status_message',
  'workspace_title',
  'layout_sort',
  'avatar_url',
]);

export const REST_POST_FIELDS: Record<string, Set<string>> = {
  tasks: new Set([
    'user_id',
    'title',
    'description',
    'category',
    'priority',
    'date',
    'time',
    'subtasks',
    'done',
    'pinned',
    'done_at',
  ]),
  quick_notes: new Set(['user_id', 'content', 'updated_at']),
  study_history: new Set(['user_id', 'date', 'subjects', 'total_secs', 'updated_at']),
  routines: new Set(['user_id', 'name', 'icon', 'order', 'archived']),
  routine_logs: new Set(['user_id', 'routine_id', 'date', 'done']),
};

export const REST_PATCH_FIELDS: Record<string, Set<string>> = {
  users: PROFILE_EDIT_FIELDS,
  tasks: new Set([
    'title',
    'description',
    'category',
    'priority',
    'date',
    'time',
    'subtasks',
    'done',
    'pinned',
    'done_at',
  ]),
  quick_notes: new Set(['content', 'updated_at']),
  study_history: new Set(['date', 'subjects', 'total_secs', 'updated_at']),
  routines: new Set(['name', 'icon', 'order', 'archived']),
  routine_logs: new Set(['done']),
};

export function validatePayloadFields(
  payload: unknown,
  allowed: Set<string>,
  label: string,
): void {
  const items = Array.isArray(payload) ? payload : [payload];
  if (!items.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))) {
    throw new HttpError(422, `${label} payload must be an object or list of objects`);
  }
  const unknown = new Set<string>();
  for (const item of items) {
    for (const key of Object.keys(item as Record<string, unknown>)) {
      if (!allowed.has(key)) {
        unknown.add(key);
      }
    }
  }
  if (unknown.size > 0) {
    throw new HttpError(422, `Unsupported field(s) for ${label}: ${[...unknown].sort().join(', ')}`);
  }
}

export function cleanPayload(payload: unknown): unknown {
  if (Array.isArray(payload)) {
    return payload.map(cleanPayload);
  }
  if (!payload || typeof payload !== 'object') {
    return payload;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
    if (v !== null && v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function restrictedParams(
  table: string,
  searchParams: URLSearchParams,
  profile: UserProfile,
): Array<[string, string]> {
  const raw: Array<[string, string]> = [];
  searchParams.forEach((value, key) => {
    raw.push([key, value]);
  });

  if (new Set(['tasks', 'quick_notes', 'routines', 'routine_logs', 'study_history']).has(table)) {
    const filtered = raw.filter(([k]) => k !== 'user_id');
    filtered.push(['user_id', `eq.${profile.id}`]);
    return filtered;
  }

  if (table === 'users') {
    const filtered = raw.filter(([k]) => k !== 'id');
    filtered.push(['id', `eq.${profile.id}`]);
    return filtered;
  }

  return raw;
}

export function validateProfilePatch(rawBody: unknown): Record<string, unknown> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new HttpError(422, 'Profile patch must be a JSON object');
  }
  validatePayloadFields(rawBody, PROFILE_EDIT_FIELDS, 'profile');
  const body = rawBody as Record<string, unknown>;
  const patch: Record<string, unknown> = {};

  if (body.name !== undefined && body.name !== null) {
    const name = String(body.name).trim();
    if (!name || name.length > 80) {
      throw new HttpError(422, 'Name must be 1–80 characters');
    }
    patch.name = name;
  }
  if (body.status_message !== undefined && body.status_message !== null) {
    patch.status_message = String(body.status_message).slice(0, 120);
  }
  if (body.workspace_title !== undefined && body.workspace_title !== null) {
    patch.workspace_title = String(body.workspace_title).slice(0, 80);
  }
  if (body.layout_sort !== undefined && body.layout_sort !== null) {
    patch.layout_sort = String(body.layout_sort).slice(0, 40);
  }
  if (body.avatar_url !== undefined && body.avatar_url !== null) {
    patch.avatar_url = String(body.avatar_url).slice(0, 1000);
  }
  return patch;
}

export function validateTaskCreate(rawBody: unknown): Record<string, unknown> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new HttpError(422, 'Task payload must be a JSON object');
  }
  const body = rawBody as Record<string, unknown>;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title || title.length > 300) {
    throw new HttpError(422, 'Task title must be 1–300 characters');
  }
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  if (!date) {
    throw new HttpError(422, 'Task date is required');
  }

  return {
    title,
    description: typeof body.description === 'string' ? body.description.slice(0, 5000) : '',
    category: typeof body.category === 'string' ? body.category : 'study',
    priority: typeof body.priority === 'string' ? body.priority : 'normal',
    date,
    time: typeof body.time === 'string' && body.time ? body.time : null,
    subtasks: Array.isArray(body.subtasks) ? body.subtasks : [],
    pinned: Boolean(body.pinned),
    done: false,
  };
}

export function validateTaskPatch(rawBody: unknown): Record<string, unknown> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new HttpError(422, 'Task update payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_PATCH_FIELDS.tasks, 'tasks');
  const body = rawBody as Record<string, unknown>;
  const patch: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined) {
      patch[k] = v;
    }
  }
  return patch;
}
