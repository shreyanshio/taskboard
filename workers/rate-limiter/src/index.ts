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

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface RateLimiterEnv {
  RL_PREAUTH_BURST: RateLimitBinding;
  RL_PREAUTH_SUSTAINED: RateLimitBinding;
  RL_AUTH_VERIFY: RateLimitBinding;
  RL_READ: RateLimitBinding;
  RL_WRITE: RateLimitBinding;
  RL_EXPENSIVE: RateLimitBinding;
  RL_STUDY_SYNC: RateLimitBinding;
  RL_STUDY_HISTORY: RateLimitBinding;
  RL_LEADERBOARD: RateLimitBinding;
  RL_BOOTSTRAP: RateLimitBinding;
  RL_READY: RateLimitBinding;
  RL_REST_READ: RateLimitBinding;
  RL_REST_WRITE: RateLimitBinding;
  RL_ABUSE: RateLimitBinding;
}

interface PolicyConfig {
  binding: keyof RateLimiterEnv;
  periodSeconds: 10 | 60;
}

export const POLICY_CONFIG: Record<RateLimitPolicy, PolicyConfig> = {
  preauth_burst: { binding: 'RL_PREAUTH_BURST', periodSeconds: 10 },
  preauth_sustained: { binding: 'RL_PREAUTH_SUSTAINED', periodSeconds: 60 },
  auth_verify: { binding: 'RL_AUTH_VERIFY', periodSeconds: 60 },
  read: { binding: 'RL_READ', periodSeconds: 60 },
  write: { binding: 'RL_WRITE', periodSeconds: 60 },
  expensive: { binding: 'RL_EXPENSIVE', periodSeconds: 60 },
  study_sync: { binding: 'RL_STUDY_SYNC', periodSeconds: 60 },
  study_history: { binding: 'RL_STUDY_HISTORY', periodSeconds: 60 },
  leaderboard: { binding: 'RL_LEADERBOARD', periodSeconds: 60 },
  bootstrap: { binding: 'RL_BOOTSTRAP', periodSeconds: 60 },
  ready: { binding: 'RL_READY', periodSeconds: 60 },
  rest_read: { binding: 'RL_REST_READ', periodSeconds: 60 },
  rest_write: { binding: 'RL_REST_WRITE', periodSeconds: 60 },
  abuse: { binding: 'RL_ABUSE', periodSeconds: 10 },
};

const MAX_BODY_BYTES = 2048;
const MAX_WEIGHT = 10;
const KEY_HASH_RE = /^[a-f0-9]{16,64}$/;
const CATEGORY_RE = /^[a-z0-9_-]{1,32}$/;

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function respondJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

async function readBoundedJson(request: Request): Promise<unknown> {
  const clHeader = request.headers.get('content-length');
  if (clHeader !== null) {
    const parsedLen = Number(clHeader);
    if (!Number.isFinite(parsedLen) || parsedLen < 0 || parsedLen > MAX_BODY_BYTES) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
  }

  if (!request.body) {
    throw new Error('INVALID_JSON');
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel('Body exceeded limit');
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(value);
  }

  if (total === 0) {
    throw new Error('INVALID_JSON');
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(merged));
  } catch {
    throw new Error('INVALID_JSON');
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

const ALLOWED_REQUEST_KEYS = new Set(['policy', 'keyHash', 'category', 'weight']);

/**
 * Internal-only rate-limiting Worker invoked through a Cloudflare Service Binding.
 * Note: Cloudflare Workers Rate Limiting API counters are eventually consistent
 * and scoped per edge location (approximate protection, not strict global locking).
 */
export default {
  async fetch(request: Request, env: RateLimiterEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/check') {
      return respondJson({ error: 'Not found' }, 404);
    }
    if (request.method.toUpperCase() !== 'POST') {
      return respondJson({ error: 'Method not allowed' }, 405);
    }

    let raw: unknown;
    try {
      raw = await readBoundedJson(request);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'INVALID_JSON';
      return respondJson(
        { error: code === 'PAYLOAD_TOO_LARGE' ? 'Payload too large' : 'Invalid request body' },
        code === 'PAYLOAD_TOO_LARGE' ? 413 : 400,
      );
    }

    if (!isPlainObject(raw)) {
      return respondJson({ error: 'Invalid request body' }, 400);
    }

    for (const key of Object.keys(raw)) {
      if (!ALLOWED_REQUEST_KEYS.has(key)) {
        return respondJson({ error: 'Unsupported field' }, 400);
      }
    }

    const policy = raw.policy;
    if (typeof policy !== 'string' || !Object.prototype.hasOwnProperty.call(POLICY_CONFIG, policy)) {
      return respondJson({ error: 'Invalid policy' }, 400);
    }

    const keyHash = raw.keyHash;
    if (typeof keyHash !== 'string' || !KEY_HASH_RE.test(keyHash)) {
      return respondJson({ error: 'Invalid keyHash' }, 400);
    }

    const category = raw.category === undefined ? 'default' : raw.category;
    if (typeof category !== 'string' || !CATEGORY_RE.test(category)) {
      return respondJson({ error: 'Invalid category' }, 400);
    }

    const weight = raw.weight === undefined ? 1 : raw.weight;
    if (typeof weight !== 'number' || !Number.isInteger(weight) || weight < 1 || weight > MAX_WEIGHT) {
      return respondJson({ error: 'Invalid weight' }, 400);
    }

    const config = POLICY_CONFIG[policy as RateLimitPolicy];
    const binding = env[config.binding];
    if (!binding || typeof binding.limit !== 'function') {
      return respondJson({ error: 'Limiter binding unavailable' }, 503);
    }

    const scopedKey = `${policy}:${category}:${keyHash}`;

    try {
      for (let i = 0; i < weight; i++) {
        const result = await binding.limit({ key: scopedKey });
        if (!result || typeof result.success !== 'boolean') {
          return respondJson({ error: 'Invalid limiter response' }, 503);
        }
        if (!result.success) {
          return respondJson(
            {
              allowed: false,
              retryAfter: config.periodSeconds,
              policy,
              windowSeconds: config.periodSeconds,
            },
            200,
          );
        }
      }

      return respondJson(
        {
          allowed: true,
          retryAfter: 0,
          policy,
          windowSeconds: config.periodSeconds,
        },
        200,
      );
    } catch {
      return respondJson({ error: 'Limiter error' }, 503);
    }
  },
};
