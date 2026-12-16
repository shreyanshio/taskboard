import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('content-type') && options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  if (isSupabaseConfigured && !headers.has('authorization')) {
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
      ...options,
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
    const detail =
      typeof data === 'object' &&
      data !== null &&
      'detail' in data &&
      typeof (data as { detail: unknown }).detail === 'string'
        ? (data as { detail: string }).detail
        : response.statusText || 'Request failed';
    throw new ApiError(detail, response.status);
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
