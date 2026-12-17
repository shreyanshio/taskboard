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

export const USER_PROFILE_COLUMNS = [
  'id',
  'auth_id',
  'name',
  'email',
  'avatar_url',
  'status_message',
  'workspace_title',
  'layout_sort',
  'xp_total',
  'current_level',
  'total_study_seconds',
  'today_study_seconds',
  'study_date',
  'study_subjects',
  'study_timer',
  'created_at',
] as const;

export const ALLOWED_REST_SELECT_COLUMNS: Record<string, Set<string>> = {
  users: new Set(USER_PROFILE_COLUMNS),
  tasks: new Set([
    'id',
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
    'created_at',
    'updated_at',
  ]),
  quick_notes: new Set(['id', 'user_id', 'content', 'updated_at', 'created_at']),
  study_history: new Set(['id', 'user_id', 'date', 'subjects', 'total_secs', 'updated_at', 'created_at']),
  leaderboard_view: new Set([
    'id',
    'name',
    'avatar_url',
    'today_study_seconds',
    'total_study_seconds',
    'study_date',
    'xp_total',
    'current_level',
  ]),
  routines: new Set(['id', 'user_id', 'name', 'icon', 'order', 'archived', 'created_at']),
  routine_logs: new Set(['id', 'user_id', 'routine_id', 'date', 'done', 'created_at']),
};

export const ALLOWED_REST_FILTER_COLUMNS: Record<string, Set<string>> = {
  users: new Set(),
  tasks: new Set(['id', 'date', 'done', 'pinned', 'category', 'priority']),
  quick_notes: new Set(['id']),
  study_history: new Set(['id', 'date']),
  leaderboard_view: new Set(['study_date']),
  routines: new Set(['id', 'archived']),
  routine_logs: new Set(['id', 'routine_id', 'date', 'done']),
};

export const ALLOWED_REST_ORDER_COLUMNS: Record<string, Set<string>> = {
  users: new Set(['id']),
  tasks: new Set(['id', 'created_at', 'date', 'priority', 'pinned']),
  quick_notes: new Set(['id', 'updated_at']),
  study_history: new Set(['date', 'total_secs', 'updated_at']),
  leaderboard_view: new Set(['total_study_seconds', 'today_study_seconds', 'xp_total']),
  routines: new Set(['id', 'order', 'created_at']),
  routine_logs: new Set(['date', 'routine_id', 'created_at']),
};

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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_RESOURCE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_COLUMN_RE = /^[a-z_][a-z0-9_]{0,63}$/;
const MAX_REST_LIMIT = 200;

export function validateIsoDate(value: string, label = 'date'): string {
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) {
    throw new HttpError(422, `${label} must be formatted as YYYY-MM-DD`);
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    throw new HttpError(422, `${label} is not a valid calendar date`);
  }
  return trimmed;
}

export function validateResourceId(id: string, label = 'resource ID'): string {
  const trimmed = id.trim();
  if (!SAFE_RESOURCE_ID_RE.test(trimmed)) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return trimmed;
}

export function sanitizeSafeUrl(value: unknown, fieldName = 'URL'): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new HttpError(422, `${fieldName} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 1000) {
    throw new HttpError(422, `${fieldName} must be at most 1000 characters`);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new HttpError(422, `${fieldName} must be a valid http(s) URL`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new HttpError(422, `${fieldName} must use https:// or http://`);
  }
  return parsed.toString();
}

export function validatePayloadFields(
  payload: unknown,
  allowed: Set<string>,
  label: string,
): void {
  const items = Array.isArray(payload) ? payload : [payload];
  if (items.length === 0 || items.length > 200) {
    throw new HttpError(422, `${label} payload count must be between 1 and 200`);
  }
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

function validateSelectParam(table: string, rawSelect: string): string {
  const allowed = ALLOWED_REST_SELECT_COLUMNS[table];
  if (!allowed) {
    throw new HttpError(403, 'Table is not allowed');
  }
  const trimmed = rawSelect.trim();
  if (trimmed === '*') {
    return [...allowed].join(',');
  }
  const cols = trimmed
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
  if (cols.length === 0 || cols.length > allowed.size) {
    throw new HttpError(400, 'Invalid select column list');
  }
  for (const col of cols) {
    if (!SAFE_COLUMN_RE.test(col) || !allowed.has(col)) {
      throw new HttpError(400, `Unsupported select column: ${col}`);
    }
  }
  return cols.join(',');
}

function validateOrderParam(table: string, rawOrder: string): string {
  const allowed = ALLOWED_REST_ORDER_COLUMNS[table] ?? new Set<string>();
  const parts = rawOrder
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 3) {
    throw new HttpError(400, 'Invalid order parameter');
  }
  for (const part of parts) {
    const segments = part.split('.');
    const col = segments[0];
    const dir = segments[1] ?? 'asc';
    const nulls = segments[2];
    if (!SAFE_COLUMN_RE.test(col) || !allowed.has(col)) {
      throw new HttpError(400, `Unsupported order column: ${col}`);
    }
    if (dir !== 'asc' && dir !== 'desc') {
      throw new HttpError(400, 'Invalid order direction');
    }
    if (nulls !== undefined && nulls !== 'nullsfirst' && nulls !== 'nullslast') {
      throw new HttpError(400, 'Invalid order nulls modifier');
    }
    if (segments.length > 3) {
      throw new HttpError(400, 'Invalid order clause');
    }
  }
  return parts.join(',');
}

function validateFilterValue(column: string, rawValue: string): string {
  const trimmed = rawValue.trim();
  const opMatch = /^(eq|neq|gt|gte|lt|lte)\.(.+)$/.exec(trimmed);
  if (!opMatch) {
    throw new HttpError(400, `Unsupported filter expression for ${column}`);
  }
  const [, op, operand] = opMatch;
  if (column === 'id' || column === 'routine_id') {
    validateResourceId(operand, column);
    return `${op}.${operand}`;
  }
  if (column === 'date' || column === 'study_date') {
    validateIsoDate(operand, column);
    return `${op}.${operand}`;
  }
  if (column === 'done' || column === 'pinned' || column === 'archived') {
    if (operand !== 'true' && operand !== 'false') {
      throw new HttpError(400, `Boolean filter required for ${column}`);
    }
    return `${op}.${operand}`;
  }
  if (/^[a-zA-Z0-9_-]{1,40}$/.test(operand)) {
    return `${op}.${operand}`;
  }
  throw new HttpError(400, `Invalid filter value for ${column}`);
}

export function restrictedParams(
  table: string,
  searchParams: URLSearchParams,
  profile: UserProfile,
): Array<[string, string]> {
  const allowedFilterCols = ALLOWED_REST_FILTER_COLUMNS[table] ?? new Set<string>();
  const sanitized: Array<[string, string]> = [];
  let hasSelect = false;

  searchParams.forEach((value, key) => {
    // Ownership keys are always overwritten server-side below
    if (key === 'user_id' || (table === 'users' && key === 'id')) {
      return;
    }
    if (key === 'select') {
      sanitized.push(['select', validateSelectParam(table, value)]);
      hasSelect = true;
      return;
    }
    if (key === 'order') {
      sanitized.push(['order', validateOrderParam(table, value)]);
      return;
    }
    if (key === 'limit') {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > MAX_REST_LIMIT) {
        throw new HttpError(400, `limit must be an integer between 1 and ${MAX_REST_LIMIT}`);
      }
      sanitized.push(['limit', String(n)]);
      return;
    }
    if (key === 'offset') {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0 || n > 10000) {
        throw new HttpError(400, 'offset must be an integer between 0 and 10000');
      }
      sanitized.push(['offset', String(n)]);
      return;
    }
    if (!allowedFilterCols.has(key)) {
      throw new HttpError(400, `Unsupported query parameter: ${key}`);
    }
    sanitized.push([key, validateFilterValue(key, value)]);
  });

  if (!hasSelect) {
    sanitized.push(['select', [...ALLOWED_REST_SELECT_COLUMNS[table]].join(',')]);
  }

  if (new Set(['tasks', 'quick_notes', 'routines', 'routine_logs', 'study_history']).has(table)) {
    sanitized.push(['user_id', `eq.${profile.id}`]);
  } else if (table === 'users') {
    sanitized.push(['id', `eq.${profile.id}`]);
  }

  return sanitized;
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
  if (body.avatar_url !== undefined) {
    patch.avatar_url = sanitizeSafeUrl(body.avatar_url, 'avatar_url');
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
  const rawDate = typeof body.date === 'string' ? body.date.trim() : '';
  if (!rawDate) {
    throw new HttpError(422, 'Task date is required');
  }
  const date = validateIsoDate(rawDate, 'Task date');
  const subtasks = Array.isArray(body.subtasks) ? body.subtasks.slice(0, 50) : [];

  return {
    title,
    description: typeof body.description === 'string' ? body.description.slice(0, 5000) : '',
    category: typeof body.category === 'string' ? body.category.trim().slice(0, 40) || 'study' : 'study',
    priority: typeof body.priority === 'string' ? body.priority.trim().slice(0, 20) || 'normal' : 'normal',
    date,
    time: typeof body.time === 'string' && body.time ? body.time.slice(0, 20) : null,
    subtasks,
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

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 300) {
      throw new HttpError(422, 'Task title must be 1–300 characters');
    }
    patch.title = title;
  }
  if (body.description !== undefined) {
    patch.description = typeof body.description === 'string' ? body.description.slice(0, 5000) : '';
  }
  if (body.category !== undefined) {
    patch.category = typeof body.category === 'string' ? body.category.trim().slice(0, 40) : 'study';
  }
  if (body.priority !== undefined) {
    patch.priority = typeof body.priority === 'string' ? body.priority.trim().slice(0, 20) : 'normal';
  }
  if (body.date !== undefined && body.date !== null) {
    patch.date = validateIsoDate(String(body.date), 'Task date');
  }
  if (body.time !== undefined) {
    patch.time = typeof body.time === 'string' && body.time ? body.time.slice(0, 20) : null;
  }
  if (body.subtasks !== undefined) {
    if (!Array.isArray(body.subtasks) || body.subtasks.length > 50) {
      throw new HttpError(422, 'subtasks must be an array of at most 50 items');
    }
    patch.subtasks = body.subtasks;
  }
  if (body.done !== undefined) {
    patch.done = Boolean(body.done);
  }
  if (body.pinned !== undefined) {
    patch.pinned = Boolean(body.pinned);
  }
  if (body.done_at !== undefined) {
    patch.done_at = body.done_at === null ? null : String(body.done_at).slice(0, 64);
  }

  return patch;
}
