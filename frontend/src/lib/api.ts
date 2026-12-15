import type { AuthSession } from '@/types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const SESSION_KEY = 'tb_api_session_v1';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Captures OAuth or password-recovery tokens from the URL hash fragment
 * (Supabase returns #access_token=...&type=recovery or #access_token=...).
 */
export function captureHashSession(): { captured: boolean; isRecovery: boolean } {
  if (!window.location.hash || !window.location.hash.includes('access_token=')) {
    return { captured: false, isRecovery: false };
  }
  const params = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = params.get('access_token');
  if (!accessToken) {
    return { captured: false, isRecovery: false };
  }
  const expiresIn = Number(params.get('expires_in') || 0);
  const type = params.get('type') || '';
  setStoredSession({
    access_token: accessToken,
    refresh_token: params.get('refresh_token') || '',
    token_type: params.get('token_type') || 'bearer',
    expires_in: expiresIn,
    expires_at: expiresIn ? Math.floor(Date.now() / 1000) + expiresIn : null,
    provider_token: params.get('provider_token') || '',
    user: null,
  });
  window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
  return { captured: true, isRecovery: type === 'recovery' };
}

export function getApiBase(): string {
  return API_BASE;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = getStoredSession();
  const headers = new Headers(options.headers);
  if (!headers.has('content-type') && options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  if (session?.access_token && !headers.has('authorization')) {
    headers.set('authorization', `Bearer ${session.access_token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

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
      typeof data === 'object' && data !== null && 'detail' in data && typeof (data as { detail: unknown }).detail === 'string'
        ? (data as { detail: string }).detail
        : text || response.statusText || 'Request failed';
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
