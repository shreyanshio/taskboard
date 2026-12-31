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
  study_history: new Set([
    'id',
    'user_id',
    'date',
    'subjects',
    'total_secs',
    'source',
    'updated_at',
    'created_at',
  ]),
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
  // public.routine_logs has columns (id, user_id, routine_id, date, done) — no created_at column
  routine_logs: new Set(['id', 'user_id', 'routine_id', 'date', 'done']),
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
  routine_logs: new Set(['date', 'routine_id']),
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
    'title',
    'description',
    'category',
    'priority',
    'date',
    'time',
    'subtasks',
    'pinned',
  ]),
  quick_notes: new Set(['content', 'updated_at']),
  routines: new Set(['name', 'icon', 'order', 'archived']),
  routine_logs: new Set(['routine_id', 'date', 'done']),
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
  routines: new Set(['name', 'icon', 'order', 'archived']),
  routine_logs: new Set(['done']),
};

export const ALLOWED_TASK_CATEGORIES = new Set(['study', 'work', 'personal', 'health', 'other']);
export const ALLOWED_TASK_PRIORITIES = new Set(['low', 'normal', 'high']);
export const ALLOWED_LAYOUT_SORTS = new Set([
  'default',
  'created_at',
  'date',
  'priority',
  'time',
  'title',
  'pinned',
  'manual',
]);

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const TIME_OF_DAY_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_RESOURCE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_COLUMN_RE = /^[a-z_][a-z0-9_]{0,63}$/;

function hasDisallowedControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      return true;
    }
  }
  return false;
}

export const MAX_REST_LIMIT = 200;
export const MAX_REST_BATCH_ITEMS = 50;
export const MAX_QUERY_PARAMS = 12;
export const MAX_QUICK_NOTE_LENGTH = 20_000;
export const MAX_SUBTASKS = 50;
export const MAX_SUBTASK_TEXT_LENGTH = 300;
export const MAX_STUDY_SUBJECTS = 10;

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function assertNoForbiddenKeys(obj: Record<string, unknown>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new HttpError(422, `Unsupported field in ${label}`);
    }
  }
}

export function requireStrictString(
  value: unknown,
  label: string,
  options: { min?: number; max: number; trim?: boolean; allowNewlines?: boolean } = { max: 200 },
): string {
  if (typeof value !== 'string') {
    throw new HttpError(422, `${label} must be a string`);
  }
  if (hasDisallowedControlChars(value)) {
    throw new HttpError(422, `${label} contains invalid control characters`);
  }
  if (options.allowNewlines === false && /[\r\n]/.test(value)) {
    throw new HttpError(422, `${label} must not contain line breaks`);
  }
  const normalized = options.trim ? value.trim() : value;
  const min = options.min ?? 0;
  if (normalized.length < min || normalized.length > options.max) {
    throw new HttpError(
      422,
      min > 0
        ? `${label} must be ${min}–${options.max} characters`
        : `${label} must be at most ${options.max} characters`,
    );
  }
  return normalized;
}

export function requireStrictBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') {
    throw new HttpError(422, `${label} must be a boolean`);
  }
  return value;
}

export function requireStrictInt(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(422, `${label} must be an integer between ${min} and ${max}`);
  }
  return value;
}

export function validateIsoDate(value: unknown, label = 'date'): string {
  if (typeof value !== 'string') {
    throw new HttpError(422, `${label} must be a string formatted as YYYY-MM-DD`);
  }
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) {
    throw new HttpError(422, `${label} must be formatted as YYYY-MM-DD`);
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 2000 || y > 2100) {
    throw new HttpError(422, `${label} year must be between 2000 and 2100`);
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) {
    throw new HttpError(422, `${label} is not a valid calendar date`);
  }
  return trimmed;
}

export function validateIsoTimestamp(value: unknown, label = 'timestamp'): string {
  if (typeof value !== 'string') {
    throw new HttpError(422, `${label} must be an ISO-8601 timestamp string`);
  }
  const trimmed = value.trim();
  if (!ISO_TIMESTAMP_RE.test(trimmed) || !Number.isFinite(Date.parse(trimmed))) {
    throw new HttpError(422, `${label} must be a valid ISO-8601 timestamp`);
  }
  return trimmed;
}

export function validateTimeOfDay(value: unknown, label = 'time'): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new HttpError(422, `${label} must be a string or null`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!TIME_OF_DAY_RE.test(trimmed)) {
    throw new HttpError(422, `${label} must be formatted as HH:MM`);
  }
  return trimmed;
}

export function validateHexColor(value: unknown, fallback = '#D6F25A'): string {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' || !HEX_COLOR_RE.test(value.trim())) {
    throw new HttpError(422, 'color must be a valid hex color (e.g. #D6F25A)');
  }
  return value.trim();
}

export function validateResourceId(id: string, label = 'resource ID'): string {
  const trimmed = id.trim();
  if (!SAFE_RESOURCE_ID_RE.test(trimmed)) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return trimmed;
}

export function validateUuid(value: unknown, label = 'ID'): string {
  if (typeof value !== 'string') {
    throw new HttpError(422, `${label} must be a valid UUID string`);
  }
  const trimmed = value.trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    throw new HttpError(422, `${label} must be a valid UUID`);
  }
  return trimmed.toLowerCase();
}

export function sanitizeSafeUrl(
  value: unknown,
  fieldName = 'URL',
  options: { httpsOnly?: boolean } = {},
): string | null {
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
  if (hasDisallowedControlChars(trimmed)) {
    throw new HttpError(422, `${fieldName} contains invalid characters`);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new HttpError(422, `${fieldName} must be a valid URL`);
  }
  if (parsed.username || parsed.password) {
    throw new HttpError(422, `${fieldName} must not contain credentials`);
  }
  const allowedProtocols = options.httpsOnly ? ['https:'] : ['https:', 'http:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new HttpError(
      422,
      options.httpsOnly
        ? `${fieldName} must use https://`
        : `${fieldName} must use https:// or http://`,
    );
  }
  return parsed.toString();
}

export function validatePayloadFields(
  payload: unknown,
  allowed: Set<string>,
  label: string,
  maxItems = MAX_REST_BATCH_ITEMS,
): void {
  const items = Array.isArray(payload) ? payload : [payload];
  if (items.length === 0 || items.length > maxItems) {
    throw new HttpError(422, `${label} payload count must be between 1 and ${maxItems}`);
  }
  if (!items.every((item) => isPlainObject(item))) {
    throw new HttpError(422, `${label} payload must be an object or list of objects`);
  }
  const unknown = new Set<string>();
  for (const item of items) {
    assertNoForbiddenKeys(item as Record<string, unknown>, label);
    for (const key of Object.keys(item as Record<string, unknown>)) {
      if (!allowed.has(key)) {
        unknown.add(key);
      }
    }
  }
  if (unknown.size > 0) {
    throw new HttpError(
      422,
      `Unsupported field(s) for ${label}: ${[...unknown].sort().join(', ')}`,
    );
  }
}

export function validateSubtasks(raw: unknown): Array<{ text: string; done: boolean }> {
  if (!Array.isArray(raw)) {
    throw new HttpError(422, 'subtasks must be an array');
  }
  if (raw.length > MAX_SUBTASKS) {
    throw new HttpError(422, `subtasks must contain at most ${MAX_SUBTASKS} items`);
  }
  const allowedKeys = new Set(['text', 'done']);
  return raw.map((item) => {
    if (!isPlainObject(item)) {
      throw new HttpError(422, 'Each subtask must be an object with text and done fields');
    }
    assertNoForbiddenKeys(item, 'subtasks');
    for (const k of Object.keys(item)) {
      if (!allowedKeys.has(k)) {
        throw new HttpError(422, `Unsupported subtask field: ${k}`);
      }
    }
    const text = requireStrictString(item.text, 'Subtask text', {
      min: 1,
      max: MAX_SUBTASK_TEXT_LENGTH,
      trim: true,
      allowNewlines: false,
    });
    const done = requireStrictBoolean(item.done, 'Subtask done');
    return { text, done };
  });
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
  const seen = new Set<string>();
  for (const col of cols) {
    if (!SAFE_COLUMN_RE.test(col) || !allowed.has(col)) {
      throw new HttpError(400, `Unsupported select column: ${col}`);
    }
    if (seen.has(col)) {
      throw new HttpError(400, 'Duplicate select column');
    }
    seen.add(col);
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
  if (column === 'category') {
    if (!ALLOWED_TASK_CATEGORIES.has(operand)) {
      throw new HttpError(400, `Invalid category filter: ${operand}`);
    }
    return `${op}.${operand}`;
  }
  if (column === 'priority') {
    if (!ALLOWED_TASK_PRIORITIES.has(operand)) {
      throw new HttpError(400, `Invalid priority filter: ${operand}`);
    }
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
  let hasOrder = false;
  let hasLimit = false;
  let hasOffset = false;
  let paramCount = 0;
  const filterCounts = new Map<string, number>();

  searchParams.forEach((value, key) => {
    paramCount++;
    if (paramCount > MAX_QUERY_PARAMS) {
      throw new HttpError(400, 'Too many query parameters');
    }
    if (hasDisallowedControlChars(key) || hasDisallowedControlChars(value)) {
      throw new HttpError(400, 'Invalid query parameter characters');
    }
    // Never accept caller-supplied ownership filters
    if (key === 'user_id' || (table === 'users' && key === 'id')) {
      throw new HttpError(400, `Query parameter '${key}' cannot be supplied by clients`);
    }
    if (key === 'select') {
      if (hasSelect) throw new HttpError(400, 'Duplicate select parameter');
      sanitized.push(['select', validateSelectParam(table, value)]);
      hasSelect = true;
      return;
    }
    if (key === 'order') {
      if (hasOrder) throw new HttpError(400, 'Duplicate order parameter');
      sanitized.push(['order', validateOrderParam(table, value)]);
      hasOrder = true;
      return;
    }
    if (key === 'limit') {
      if (hasLimit) throw new HttpError(400, 'Duplicate limit parameter');
      if (!/^\d{1,4}$/.test(value)) {
        throw new HttpError(400, `limit must be an integer between 1 and ${MAX_REST_LIMIT}`);
      }
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > MAX_REST_LIMIT) {
        throw new HttpError(400, `limit must be an integer between 1 and ${MAX_REST_LIMIT}`);
      }
      sanitized.push(['limit', String(n)]);
      hasLimit = true;
      return;
    }
    if (key === 'offset') {
      if (hasOffset) throw new HttpError(400, 'Duplicate offset parameter');
      if (!/^\d{1,5}$/.test(value)) {
        throw new HttpError(400, 'offset must be an integer between 0 and 10000');
      }
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0 || n > 10000) {
        throw new HttpError(400, 'offset must be an integer between 0 and 10000');
      }
      sanitized.push(['offset', String(n)]);
      hasOffset = true;
      return;
    }
    if (!allowedFilterCols.has(key)) {
      throw new HttpError(400, `Unsupported query parameter: ${key}`);
    }
    const maxForCol = key === 'date' ? 2 : 1;
    const prevCount = filterCounts.get(key) ?? 0;
    if (prevCount >= maxForCol) {
      throw new HttpError(400, `Duplicate filter parameter: ${key}`);
    }
    filterCounts.set(key, prevCount + 1);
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

/**
 * Validates query parameters specifically for PostgREST POST / UPSERT requests.
 * Only allows safe `select` projection (defaulting to the table's allowlisted columns).
 * Rejects row filters, ordering, pagination, `user_id`, and client-supplied `on_conflict`
 * because PostgREST INSERT/UPSERT ownership is enforced strictly via the server-written body.
 */
export function restrictedPostParams(
  table: string,
  searchParams: URLSearchParams,
): Array<[string, string]> {
  const sanitized: Array<[string, string]> = [];
  let hasSelect = false;
  let paramCount = 0;

  searchParams.forEach((value, key) => {
    paramCount++;
    if (paramCount > MAX_QUERY_PARAMS) {
      throw new HttpError(400, 'Too many query parameters');
    }
    if (hasDisallowedControlChars(key) || hasDisallowedControlChars(value)) {
      throw new HttpError(400, 'Invalid query parameter characters');
    }
    if (key === 'select') {
      if (hasSelect) throw new HttpError(400, 'Duplicate select parameter');
      sanitized.push(['select', validateSelectParam(table, value)]);
      hasSelect = true;
      return;
    }
    throw new HttpError(400, `Query parameter '${key}' is not allowed on POST`);
  });

  if (!hasSelect) {
    sanitized.push(['select', [...ALLOWED_REST_SELECT_COLUMNS[table]].join(',')]);
  }

  return sanitized;
}

export function validateProfilePatch(rawBody: unknown): Record<string, unknown> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Profile patch must be a JSON object');
  }
  validatePayloadFields(rawBody, PROFILE_EDIT_FIELDS, 'profile');
  const patch: Record<string, unknown> = {};

  if (rawBody.name !== undefined) {
    patch.name = requireStrictString(rawBody.name, 'Name', {
      min: 1,
      max: 80,
      trim: true,
      allowNewlines: false,
    });
  }
  if (rawBody.status_message !== undefined) {
    patch.status_message =
      rawBody.status_message === null
        ? ''
        : requireStrictString(rawBody.status_message, 'Status message', {
            min: 0,
            max: 120,
            trim: false,
            allowNewlines: false,
          });
  }
  if (rawBody.workspace_title !== undefined) {
    patch.workspace_title =
      rawBody.workspace_title === null
        ? null
        : requireStrictString(rawBody.workspace_title, 'Workspace title', {
            min: 0,
            max: 80,
            trim: true,
            allowNewlines: false,
          });
  }
  if (rawBody.layout_sort !== undefined) {
    if (rawBody.layout_sort === null) {
      patch.layout_sort = null;
    } else {
      const sortVal = requireStrictString(rawBody.layout_sort, 'layout_sort', {
        min: 1,
        max: 40,
        trim: true,
        allowNewlines: false,
      });
      if (!ALLOWED_LAYOUT_SORTS.has(sortVal)) {
        throw new HttpError(
          422,
          `layout_sort must be one of: ${[...ALLOWED_LAYOUT_SORTS].join(', ')}`,
        );
      }
      patch.layout_sort = sortVal;
    }
  }
  if (rawBody.avatar_url !== undefined) {
    patch.avatar_url = sanitizeSafeUrl(rawBody.avatar_url, 'avatar_url', { httpsOnly: true });
  }
  return patch;
}

export function validateTaskCreate(rawBody: unknown): Record<string, unknown> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Task payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_POST_FIELDS.tasks, 'tasks');

  const title = requireStrictString(rawBody.title, 'Task title', {
    min: 1,
    max: 300,
    trim: true,
    allowNewlines: false,
  });
  const date = validateIsoDate(rawBody.date, 'Task date');
  const description =
    rawBody.description === undefined || rawBody.description === null
      ? ''
      : requireStrictString(rawBody.description, 'Task description', {
          min: 0,
          max: 5000,
          trim: false,
          allowNewlines: true,
        });

  let category = 'study';
  if (rawBody.category !== undefined && rawBody.category !== null) {
    const c = requireStrictString(rawBody.category, 'Task category', {
      min: 1,
      max: 40,
      trim: true,
      allowNewlines: false,
    });
    if (!ALLOWED_TASK_CATEGORIES.has(c)) {
      throw new HttpError(422, `Invalid task category: ${c}`);
    }
    category = c;
  }

  let priority = 'normal';
  if (rawBody.priority !== undefined && rawBody.priority !== null) {
    const p = requireStrictString(rawBody.priority, 'Task priority', {
      min: 1,
      max: 20,
      trim: true,
      allowNewlines: false,
    });
    if (!ALLOWED_TASK_PRIORITIES.has(p)) {
      throw new HttpError(422, `Invalid task priority: ${p}`);
    }
    priority = p;
  }

  const time = validateTimeOfDay(rawBody.time, 'Task time');
  const subtasks = rawBody.subtasks === undefined ? [] : validateSubtasks(rawBody.subtasks);
  const pinned =
    rawBody.pinned === undefined ? false : requireStrictBoolean(rawBody.pinned, 'pinned');

  return {
    title,
    description,
    category,
    priority,
    date,
    time,
    subtasks,
    pinned,
    done: false,
  };
}

export function validateTaskPatch(rawBody: unknown): Record<string, unknown> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Task update payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_PATCH_FIELDS.tasks, 'tasks');
  const patch: Record<string, unknown> = {};

  if (rawBody.title !== undefined) {
    patch.title = requireStrictString(rawBody.title, 'Task title', {
      min: 1,
      max: 300,
      trim: true,
      allowNewlines: false,
    });
  }
  if (rawBody.description !== undefined) {
    patch.description =
      rawBody.description === null
        ? ''
        : requireStrictString(rawBody.description, 'Task description', {
            min: 0,
            max: 5000,
            trim: false,
            allowNewlines: true,
          });
  }
  if (rawBody.category !== undefined) {
    const c = requireStrictString(rawBody.category, 'Task category', {
      min: 1,
      max: 40,
      trim: true,
      allowNewlines: false,
    });
    if (!ALLOWED_TASK_CATEGORIES.has(c)) {
      throw new HttpError(422, `Invalid task category: ${c}`);
    }
    patch.category = c;
  }
  if (rawBody.priority !== undefined) {
    const p = requireStrictString(rawBody.priority, 'Task priority', {
      min: 1,
      max: 20,
      trim: true,
      allowNewlines: false,
    });
    if (!ALLOWED_TASK_PRIORITIES.has(p)) {
      throw new HttpError(422, `Invalid task priority: ${p}`);
    }
    patch.priority = p;
  }
  if (rawBody.date !== undefined) {
    patch.date = validateIsoDate(rawBody.date, 'Task date');
  }
  if (rawBody.time !== undefined) {
    patch.time = validateTimeOfDay(rawBody.time, 'Task time');
  }
  if (rawBody.subtasks !== undefined) {
    patch.subtasks = validateSubtasks(rawBody.subtasks);
  }
  if (rawBody.done !== undefined) {
    patch.done = requireStrictBoolean(rawBody.done, 'done');
  }
  if (rawBody.pinned !== undefined) {
    patch.pinned = requireStrictBoolean(rawBody.pinned, 'pinned');
  }
  if (rawBody.done_at !== undefined) {
    patch.done_at =
      rawBody.done_at === null ? null : validateIsoTimestamp(rawBody.done_at, 'done_at');
  }

  return patch;
}

export function validateQuickNotePayload(rawBody: unknown): {
  content: string;
  updated_at: string;
} {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Quick note payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_POST_FIELDS.quick_notes, 'quick_notes');
  const content = requireStrictString(rawBody.content, 'Note content', {
    min: 0,
    max: MAX_QUICK_NOTE_LENGTH,
    trim: false,
    allowNewlines: true,
  });
  // updated_at is always server-controlled
  return { content, updated_at: new Date().toISOString() };
}

export function validateRoutineCreate(rawBody: unknown): Record<string, unknown> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Routine payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_POST_FIELDS.routines, 'routines');
  const name = requireStrictString(rawBody.name, 'Routine name', {
    min: 1,
    max: 80,
    trim: true,
    allowNewlines: false,
  });
  const icon =
    rawBody.icon === undefined
      ? 'H'
      : requireStrictString(rawBody.icon, 'Routine icon', {
          min: 1,
          max: 8,
          trim: true,
          allowNewlines: false,
        });
  const order =
    rawBody.order === undefined ? 0 : requireStrictInt(rawBody.order, 'Routine order', 0, 1000);
  const archived =
    rawBody.archived === undefined ? false : requireStrictBoolean(rawBody.archived, 'archived');
  return { name, icon, order, archived };
}

export function validateRoutinePatch(rawBody: unknown): Record<string, unknown> {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Routine update payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_PATCH_FIELDS.routines, 'routines');
  const patch: Record<string, unknown> = {};
  if (rawBody.name !== undefined) {
    patch.name = requireStrictString(rawBody.name, 'Routine name', {
      min: 1,
      max: 80,
      trim: true,
      allowNewlines: false,
    });
  }
  if (rawBody.icon !== undefined) {
    patch.icon = requireStrictString(rawBody.icon, 'Routine icon', {
      min: 1,
      max: 8,
      trim: true,
      allowNewlines: false,
    });
  }
  if (rawBody.order !== undefined) {
    patch.order = requireStrictInt(rawBody.order, 'Routine order', 0, 1000);
  }
  if (rawBody.archived !== undefined) {
    patch.archived = requireStrictBoolean(rawBody.archived, 'archived');
  }
  return patch;
}

export function validateRoutineLogCreate(rawBody: unknown): {
  routine_id: string;
  date: string;
  done: boolean;
} {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Routine log payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_POST_FIELDS.routine_logs, 'routine_logs');
  const rawId = rawBody.routine_id;
  if (typeof rawId !== 'string' && typeof rawId !== 'number') {
    throw new HttpError(422, 'routine_id is required');
  }
  const routine_id = validateResourceId(String(rawId), 'routine_id');
  const date = validateIsoDate(rawBody.date, 'Routine log date');
  const done = requireStrictBoolean(rawBody.done, 'done');
  return { routine_id, date, done };
}

export function validateRoutineLogPatch(rawBody: unknown): { done: boolean } {
  if (!isPlainObject(rawBody)) {
    throw new HttpError(422, 'Routine log update payload must be a JSON object');
  }
  validatePayloadFields(rawBody, REST_PATCH_FIELDS.routine_logs, 'routine_logs');
  return { done: requireStrictBoolean(rawBody.done, 'done') };
}
