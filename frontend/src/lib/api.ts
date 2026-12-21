import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export class ApiError extends Error {
  status: number;
  retryAfterSeconds: number | null;

  constructor(message: string, status: number, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseRetryAfterHeader(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? Math.min(secs, 3600) : null;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const diffSecs = Math.ceil((dateMs - Date.now()) / 1000);
    return Math.max(0, Math.min(diffSecs, 3600));
  }
  return null;
}

export function shouldRetryApiError(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof ApiError) {
    // Never automatically retry client, auth, validation, or rate-limit errors.
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
    return (
      error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504
    );
  }
  return false;
}

export interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { skipAuth = false, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);
  if (!headers.has('content-type') && fetchOptions.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  if (!skipAuth && isSupabaseConfigured && !headers.has('authorization')) {
    try {
      const { data } = await getSupabaseClient().auth.getSession();
      if (data.session?.access_token) {
        headers.set('authorization', `Bearer ${data.session.access_token}`);
      }
    } catch {
      // Proceed without auth header; backend enforces 401 on protected routes
    }
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new ApiError('Network error. Please check your connection and try again.', 0);
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const retryAfterSeconds = parseRetryAfterHeader(response.headers.get('retry-after'));
    const serverDetail =
      typeof data === 'object' &&
      data !== null &&
      'detail' in data &&
      typeof (data as { detail: unknown }).detail === 'string'
        ? (data as { detail: string }).detail
        : null;

    if (response.status === 429) {
      const waitHint =
        retryAfterSeconds && retryAfterSeconds > 0
          ? ` Please wait ${retryAfterSeconds}s and try again.`
          : ' Please wait a moment and try again.';
      throw new ApiError(
        serverDetail || `Too many requests.${waitHint}`,
        429,
        retryAfterSeconds ?? 10,
      );
    }

    throw new ApiError(
      serverDetail || response.statusText || 'Request failed',
      response.status,
      retryAfterSeconds,
    );
  }

  return data as T;
}

export function buildRestQuery(
  params: Array<[string, string | number | boolean | undefined | null]>,
): string {
  const sp = new URLSearchParams();
  for (const [k, v] of params) {
    if (v === undefined || v === null) continue;
    sp.append(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}
