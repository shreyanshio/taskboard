import { createClient } from '@supabase/supabase-js';
import { HttpError } from './errors';
import type { Env, VerifiedAuthUser } from './types';

const SUPABASE_FETCH_TIMEOUT_MS = 10_000;
const READINESS_CACHE_TTL_MS = 15_000;

export const ALLOWED_RPC_FUNCTIONS = new Set([
  'tb_study_start_session',
  'tb_study_heartbeat_session',
  'tb_study_stop_session',
  'tb_study_reset_day',
  'tb_study_sync_subjects',
  'tb_study_update_session_duration',
]);

function requireSupabaseEnv(env: Env): { url: string; anonKey: string; serviceKey: string } {
  const url = (env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (env.SUPABASE_ANON_KEY || '').trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !anonKey) {
    throw new HttpError(503, 'Authentication service is not configured.');
  }
  if (!serviceKey) {
    throw new HttpError(503, 'Database service is not configured.');
  }
  return { url, anonKey, serviceKey };
}

/**
 * Verifies a Supabase access token via Supabase Auth (auth.getUser) rather
 * than trusting an unverified JWT payload or client-supplied user ID.
 */
export async function verifyAccessToken(env: Env, token: string): Promise<VerifiedAuthUser> {
  const url = (env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey) {
    throw new HttpError(503, 'Authentication service is not configured.');
  }

  const supabase = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    throw new HttpError(401, 'Invalid or expired session. Please sign in again.');
  }

  return {
    id: data.user.id,
    email: data.user.email,
    user_metadata: (data.user.user_metadata ?? {}) as VerifiedAuthUser['user_metadata'],
  };
}

export interface SbRequestOptions {
  params?: Array<[string, string]>;
  headers?: Record<string, string>;
  body?: unknown;
}

function buildProtectedServiceHeaders(
  serviceKey: string,
  callerHeaders?: Record<string, string>,
): Headers {
  // Spread caller headers FIRST, then explicitly set trusted server headers so
  // caller-supplied values can never override apikey or inject Authorization.
  const headers = new Headers();
  if (callerHeaders) {
    for (const [key, value] of Object.entries(callerHeaders)) {
      headers.set(key, value);
    }
  }
  headers.delete('authorization');
  headers.set('apikey', serviceKey);
  headers.set('content-type', 'application/json');
  return headers;
}

async function fetchWithTimeout(endpoint: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SUPABASE_FETCH_TIMEOUT_MS);
  try {
    return await fetch(endpoint, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new HttpError(504, 'Database request timed out. Please try again.');
    }
    throw new HttpError(502, 'Database request failed. Please try again.');
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Executes a scoped PostgREST request using the backend-only Supabase secret key.
 * The secret key is an API key, not a user JWT: sent solely via the apikey header
 * and never overridable by caller-supplied headers.
 * All caller identity checks and user_id scoping happen before this helper is called.
 */
export async function sbRequest<T>(
  env: Env,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  table: string,
  options: SbRequestOptions = {},
): Promise<T> {
  const { url, serviceKey } = requireSupabaseEnv(env);
  const qs = new URLSearchParams();
  for (const [k, v] of options.params ?? []) {
    qs.append(k, v);
  }
  const queryStr = qs.toString();
  const endpoint = `${url}/rest/v1/${encodeURIComponent(table)}${queryStr ? `?${queryStr}` : ''}`;
  const headers = buildProtectedServiceHeaders(serviceKey, options.headers);

  const resp = await fetchWithTimeout(endpoint, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    // Log only the safe PostgreSQL/PostgREST error code (never body text, SQL, or secrets).
    let pgCode = '';
    try {
      const parsed = JSON.parse(rawText) as { code?: unknown };
      if (typeof parsed.code === 'string' && /^[A-Z0-9_]{3,16}$/i.test(parsed.code)) {
        pgCode = parsed.code;
      }
    } catch {
      // ignore non-JSON error body
    }
    const codeSuffix = pgCode ? ` code=${pgCode}` : '';
    console.error(`[supabase] ${method} ${table} failed with HTTP ${resp.status}${codeSuffix}`);
    if (pgCode === '42P10' || pgCode === '42703' || pgCode === 'PGRST204') {
      throw new HttpError(
        503,
        'Database schema mismatch detected. Please try again after the required migration is applied.',
      );
    }
    if (resp.status === 409 || pgCode === '23505') {
      throw new HttpError(409, 'Conflict with existing database record.');
    }
    if (resp.status >= 400 && resp.status < 500) {
      throw new HttpError(400, 'Database rejected the request payload.');
    }
    throw new HttpError(502, 'Database request failed. Please try again.');
  }

  if (!rawText) {
    return [] as unknown as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    return [] as unknown as T;
  }
}

/**
 * Invokes an allowlisted PostgreSQL RPC function via PostgREST using the
 * server-only Supabase secret key in the apikey header.
 */
export async function sbRpc<T>(
  env: Env,
  fnName: string,
  args: Record<string, unknown>,
  options: { headers?: Record<string, string> } = {},
): Promise<T> {
  if (!ALLOWED_RPC_FUNCTIONS.has(fnName)) {
    throw new HttpError(403, 'Database operation is not allowed.');
  }

  const { url, serviceKey } = requireSupabaseEnv(env);
  const endpoint = `${url}/rest/v1/rpc/${encodeURIComponent(fnName)}`;
  const headers = buildProtectedServiceHeaders(serviceKey, options.headers);

  const resp = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(args),
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    console.error(`[supabase-rpc] ${fnName} failed with HTTP ${resp.status}`);
    // Preserve clear PostgreSQL error codes without leaking response bodies or secrets
    let pgCode = '';
    try {
      const parsed = JSON.parse(rawText) as { code?: unknown };
      if (typeof parsed.code === 'string') pgCode = parsed.code;
    } catch {
      // ignore non-JSON error body
    }
    if (resp.status === 404 || pgCode === 'PGRST202' || pgCode === '42883') {
      throw new HttpError(
        503,
        'Study tracking service upgrade is pending. Please try again after the database migration is applied.',
      );
    }
    if (pgCode === 'P0002' || pgCode === '22023') {
      throw new HttpError(422, 'The requested study session could not be processed.');
    }
    if (pgCode === '42501') {
      throw new HttpError(403, 'You do not have permission to access this resource.');
    }
    if (resp.status === 409 || pgCode === '23505') {
      throw new HttpError(409, 'Conflict with an active study session.');
    }
    if (resp.status >= 400 && resp.status < 500) {
      throw new HttpError(400, 'Database rejected the request payload.');
    }
    throw new HttpError(502, 'Database request failed. Please try again.');
  }

  if (!rawText) {
    return null as unknown as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new HttpError(502, 'Received an invalid response from the database.');
  }
}

// Short-lived per-isolate readiness cache and in-flight coalescing.
// Note: This only reduces repeated DB probe load; it is NOT a rate limiter.
let readinessCache: { ok: boolean; expiresAt: number } | null = null;
let readinessInFlight: Promise<boolean> | null = null;

export function resetReadinessCacheForTest(): void {
  readinessCache = null;
  readinessInFlight = null;
}

export async function checkDatabaseReadiness(env: Env): Promise<boolean> {
  const now = Date.now();
  if (readinessCache && now < readinessCache.expiresAt) {
    return readinessCache.ok;
  }
  if (readinessInFlight) {
    return readinessInFlight;
  }

  readinessInFlight = (async () => {
    let ok = false;
    try {
      await sbRequest<Array<{ id: string | number }>>(env, 'GET', 'users', {
        params: [
          ['select', 'id'],
          ['limit', '1'],
        ],
      });
      ok = true;
    } catch (err) {
      console.error(
        `[ready] database readiness check failed: ${err instanceof Error ? err.name : 'UnknownError'}`,
      );
      ok = false;
    }
    readinessCache = { ok, expiresAt: Date.now() + READINESS_CACHE_TTL_MS };
    readinessInFlight = null;
    return ok;
  })();

  return readinessInFlight;
}
