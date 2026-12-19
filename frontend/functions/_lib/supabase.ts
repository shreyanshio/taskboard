import { createClient } from '@supabase/supabase-js';
import { HttpError } from './errors';
import type { Env, VerifiedAuthUser } from './types';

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

/**
 * Executes a scoped PostgREST request using the backend-only Supabase secret key.
 * The secret key is an API key, not a user JWT: send it in the apikey header only.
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

  const headers = new Headers({
    apikey: serviceKey,
    'content-type': 'application/json',
    ...options.headers,
  });

  const resp = await fetch(endpoint, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    console.error(`[supabase] ${method} ${table} failed with HTTP ${resp.status}`);
    if (resp.status === 409) {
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

export async function checkDatabaseReadiness(env: Env): Promise<boolean> {
  try {
    await sbRequest<Array<{ id: string | number }>>(env, 'GET', 'users', {
      params: [
        ['select', 'id'],
        ['limit', '1'],
      ],
    });
    return true;
  } catch (err) {
    console.error(`[ready] database readiness check failed: ${err instanceof Error ? err.name : 'UnknownError'}`);
    return false;
  }
}
