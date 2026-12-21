import { HttpError } from './errors';
import type { Env } from './types';

export type RateLimitPolicy =
  | 'preauth_burst'
  | 'preauth_sustained'
  | 'auth_verify'
  | 'read'
  | 'write'
  | 'expensive'
  | 'study_sync'
  | 'study_history'
  | 'leaderboard'
  | 'bootstrap'
  | 'ready'
  | 'rest_read'
  | 'rest_write'
  | 'abuse';

const MAX_WEIGHT = 10;
const FALLBACK_PERIOD_SECONDS: Record<RateLimitPolicy, number> = {
  preauth_burst: 10,
  preauth_sustained: 60,
  auth_verify: 60,
  read: 60,
  write: 60,
  expensive: 60,
  study_sync: 60,
  study_history: 60,
  leaderboard: 60,
  bootstrap: 60,
  ready: 60,
  rest_read: 60,
  rest_write: 60,
  abuse: 10,
};

/**
 * Extracts Cloudflare's trusted connecting IP header only.
 * Never trusts client-spoofable X-Forwarded-For or X-Real-IP headers.
 */
export function getTrustedClientIp(request: Request): string {
  const cfIp = (request.headers.get('cf-connecting-ip') || '').trim();
  if (cfIp && cfIp.length <= 64) {
    return cfIp;
  }
  return 'missing-ip';
}

/**
 * Produces a fixed-length lowercase SHA-256 hex digest so raw IP addresses
 * and user identifiers are not transmitted directly as rate-limit keys.
 */
export async function hashRateLimitKey(raw: string): Promise<string> {
  const encoded = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 16; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function sanitizeLimiterCategory(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 32);
  return cleaned || 'default';
}

function unavailableError(): HttpError {
  return new HttpError(
    503,
    'Request throttling is temporarily unavailable. Please try again shortly.',
    { 'retry-after': '5' },
  );
}

/**
 * Calls the internal taskboard-rate-limiter Worker via Service Binding.
 * Fails safely with HTTP 503 if the binding is missing, unreachable, or returns invalid data.
 */
export async function enforceRateLimit(
  env: Env,
  options: {
    policy: RateLimitPolicy;
    identity: string;
    category?: string;
    weight?: number;
  },
): Promise<void> {
  const limiter = env.RATE_LIMITER;
  if (!limiter || typeof limiter.fetch !== 'function') {
    throw unavailableError();
  }

  const category = sanitizeLimiterCategory(options.category ?? 'default');
  const rawWeight = options.weight ?? 1;
  const weight = Number.isInteger(rawWeight) ? Math.max(1, Math.min(MAX_WEIGHT, rawWeight)) : 1;
  const keyHash = await hashRateLimitKey(
    `tb-rl-v1:${options.policy}:${category}:${options.identity}`,
  );

  let resp: Response;
  try {
    resp = await limiter.fetch('https://rate-limiter.internal/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        policy: options.policy,
        category,
        keyHash,
        weight,
      }),
    });
  } catch {
    throw unavailableError();
  }

  if (!resp.ok) {
    throw unavailableError();
  }

  let data: unknown;
  try {
    data = await resp.json();
  } catch {
    throw unavailableError();
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw unavailableError();
  }

  const allowed = 'allowed' in data ? data.allowed : undefined;
  const retryAfterRaw = 'retryAfter' in data ? data.retryAfter : undefined;
  if (typeof allowed !== 'boolean') {
    throw unavailableError();
  }

  if (!allowed) {
    const rawRetry = Number(retryAfterRaw);
    const retryAfter =
      Number.isFinite(rawRetry) && rawRetry >= 1 && rawRetry <= 3600
        ? Math.ceil(rawRetry)
        : FALLBACK_PERIOD_SECONDS[options.policy];
    throw new HttpError(429, 'Too many requests. Please wait a moment and try again.', {
      'retry-after': String(retryAfter),
    });
  }
}

export async function enforcePreAuthLimits(
  request: Request,
  env: Env,
  category = 'api',
): Promise<string> {
  const ip = getTrustedClientIp(request);
  await enforceRateLimit(env, { policy: 'preauth_burst', identity: ip, category: 'api' });
  await enforceRateLimit(env, { policy: 'preauth_sustained', identity: ip, category });
  return ip;
}
