import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, afterEach } from 'node:test';
import { z } from 'zod';
import { handleApiRequest, parseJsonBody } from '../functions/api/[[path]]';
import { getOrCreateProfile } from '../functions/_lib/profiles';
import {
  enforceRateLimit,
  getTrustedClientIp,
  hashRateLimitKey,
} from '../functions/_lib/rateLimit';
import { computeRoutineAnalytics } from '../functions/_lib/routines';
import {
  checkDatabaseReadiness,
  resetReadinessCacheForTest,
  sbRequest,
  sbRpc,
} from '../functions/_lib/supabase';
import {
  sanitizeStudySubjectMetadata,
  startStudySession,
  syncStudyMetadata,
} from '../functions/_lib/study';
import type { Env, UserProfile } from '../functions/_lib/types';
import {
  restrictedParams,
  sanitizeSafeUrl,
  validateIsoDate,
  validateProfilePatch,
  validateQuickNotePayload,
  validateRoutineCreate,
  validateRoutineLogCreate,
  validateSubtasks,
  validateTaskCreate,
  validateTaskPatch,
} from '../functions/_lib/validation';
import rateLimiterWorker, { type RateLimiterEnv } from '../../workers/rate-limiter/src/index';
import { ApiError, parseRetryAfterHeader, shouldRetryApiError } from '../src/lib/api';
import { sanitizeImageUrl } from '../src/lib/url';
import { useStudyStore } from '../src/stores/study.store';
import { todayDateKey, yesterdayDateKey, toDateKey } from '../src/lib/date';
import {
  buildMonthDays,
  formatMonthLabel,
  getDaysInMonth,
  getMonthRange,
  normalizeHabitName,
  shiftYearMonth,
} from '../src/lib/habits';
import {
  APP_UPDATES,
  DEVELOPER_AVATAR_ALT,
  DEVELOPER_AVATAR_URL,
  DEVELOPER_NAME,
  DEVELOPER_REPO_URL,
  DEVELOPER_ROLE,
  normalizeUpdates,
} from '../src/lib/about';
import {
  formatStudyDuration,
  splitSecondsToHoursMinutes,
  validateDurationParts,
} from '../src/lib/studyDuration';

const TEST_SUPABASE_URL = 'https://example-project.supabase.co';
const TEST_ANON_KEY = 'anon-test-placeholder-not-a-secret';
const TEST_SERVICE_KEY = 'sb_secret_test_placeholder_00000000';

const USER_A: UserProfile = {
  id: '11111111-1111-4111-8111-111111111111',
  auth_id: 'aaaa1111-1111-4111-8111-111111111111',
  name: 'Alice Student',
  email: 'alice@example.com',
  avatar_url: 'https://lh3.googleusercontent.com/a/alice',
  total_study_seconds: 3600,
  today_study_seconds: 600,
  study_date: '2026-12-20',
  study_subjects: [{ id: 's1', name: 'Math', secs: 600, color: '#D6F25A' }],
  study_timer: null,
};

const USER_B: UserProfile = {
  id: '22222222-2222-4222-8222-222222222222',
  auth_id: 'bbbb2222-2222-4222-8222-222222222222',
  name: 'Bob Student',
  email: 'bob@example.com',
  avatar_url: 'https://lh3.googleusercontent.com/a/bob',
  total_study_seconds: 7200,
  today_study_seconds: 1200,
  study_date: '2026-12-20',
  study_subjects: [{ id: 's2', name: 'Physics', secs: 1200, color: '#9CA7B1' }],
  study_timer: null,
};

interface LimiterCall {
  policy: string;
  category: string;
  keyHash: string;
  weight: number;
}

function createAllowAllLimiter(calls: LimiterCall[] = []): Fetcher {
  return {
    async fetch(_input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const body = JSON.parse(String(init?.body ?? '{}')) as LimiterCall;
      calls.push(body);
      return new Response(
        JSON.stringify({
          allowed: true,
          retryAfter: 0,
          policy: body.policy,
          windowSeconds: 60,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  } as Fetcher;
}

function createCountingLimiterEnv(limits: Record<string, number>): {
  env: RateLimiterEnv;
  counts: Map<string, number>;
} {
  const counts = new Map<string, number>();
  const makeBinding = (name: string, max: number) => ({
    async limit({ key }: { key: string }): Promise<{ success: boolean }> {
      const fullKey = `${name}:${key}`;
      const next = (counts.get(fullKey) ?? 0) + 1;
      counts.set(fullKey, next);
      return { success: next <= max };
    },
  });

  const env: RateLimiterEnv = {
    RL_PREAUTH_BURST: makeBinding('RL_PREAUTH_BURST', limits.preauth_burst ?? 30),
    RL_PREAUTH_SUSTAINED: makeBinding('RL_PREAUTH_SUSTAINED', limits.preauth_sustained ?? 120),
    RL_AUTH_VERIFY: makeBinding('RL_AUTH_VERIFY', limits.auth_verify ?? 45),
    RL_READ: makeBinding('RL_READ', limits.read ?? 120),
    RL_WRITE: makeBinding('RL_WRITE', limits.write ?? 40),
    RL_EXPENSIVE: makeBinding('RL_EXPENSIVE', limits.expensive ?? 20),
    RL_STUDY_SYNC: makeBinding('RL_STUDY_SYNC', limits.study_sync ?? 30),
    RL_STUDY_HISTORY: makeBinding('RL_STUDY_HISTORY', limits.study_history ?? 20),
    RL_LEADERBOARD: makeBinding('RL_LEADERBOARD', limits.leaderboard ?? 30),
    RL_BOOTSTRAP: makeBinding('RL_BOOTSTRAP', limits.bootstrap ?? 20),
    RL_READY: makeBinding('RL_READY', limits.ready ?? 10),
    RL_REST_READ: makeBinding('RL_REST_READ', limits.rest_read ?? 100),
    RL_REST_WRITE: makeBinding('RL_REST_WRITE', limits.rest_write ?? 30),
    RL_ABUSE: makeBinding('RL_ABUSE', limits.abuse ?? 20),
  };
  return { env, counts };
}

function createMockLimiterFetcher(limits: Record<string, number> = {}): {
  fetcher: Fetcher;
  calls: LimiterCall[];
} {
  const { env } = createCountingLimiterEnv(limits);
  const calls: LimiterCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const bodyStr = String(init?.body ?? '{}');
      try {
        calls.push(JSON.parse(bodyStr) as LimiterCall);
      } catch {
        // let worker reject invalid JSON
      }
      return rateLimiterWorker.fetch(
        new Request(typeof input === 'string' ? input : input.toString(), init),
        env,
      );
    },
  } as Fetcher;
  return { fetcher, calls };
}

function makeEnv(limiter?: Fetcher): Env {
  return {
    SUPABASE_URL: TEST_SUPABASE_URL,
    SUPABASE_ANON_KEY: TEST_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: TEST_SERVICE_KEY,
    APP_TIMEZONE: 'Asia/Kolkata',
    RATE_LIMITER: limiter,
  };
}

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetReadinessCacheForTest();
});

function installSupabaseFetchMock(
  handler?: (url: URL, init: RequestInit | undefined) => Response | null,
) {
  const recorded: Array<{ url: string; method: string; headers: Headers; body: string | null }> =
    [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(rawUrl);
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === 'string' ? init.body : null;
    recorded.push({ url: rawUrl, method: (init?.method ?? 'GET').toUpperCase(), headers, body });

    if (handler) {
      const custom = handler(url, init);
      if (custom) return custom;
    }

    // Auth getUser mock
    if (url.pathname === '/auth/v1/user') {
      const auth = headers.get('authorization') || '';
      if (auth === 'Bearer token-user-a') {
        return new Response(
          JSON.stringify({
            id: USER_A.auth_id,
            email: USER_A.email,
            user_metadata: { full_name: USER_A.name },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (auth === 'Bearer token-user-b') {
        return new Response(
          JSON.stringify({
            id: USER_B.auth_id,
            email: USER_B.email,
            user_metadata: { full_name: USER_B.name },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ message: 'Invalid JWT' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    }

    // Users lookup
    if (url.pathname === '/rest/v1/users' && (init?.method ?? 'GET').toUpperCase() === 'GET') {
      const authFilter = url.searchParams.get('auth_id');
      if (authFilter === `eq.${USER_A.auth_id}`) {
        return new Response(JSON.stringify([USER_A]), { status: 200 });
      }
      if (authFilter === `eq.${USER_B.auth_id}`) {
        return new Response(JSON.stringify([USER_B]), { status: 200 });
      }
      return new Response(
        JSON.stringify([{ id: USER_A.id, name: USER_A.name, avatar_url: USER_A.avatar_url }]),
        {
          status: 200,
        },
      );
    }

    return new Response(JSON.stringify([]), { status: 200 });
  }) as typeof fetch;
  return recorded;
}

describe('Rate Limiter Worker', () => {
  it('rejects non-/check routes and non-POST methods', async () => {
    const { env } = createCountingLimiterEnv({});
    const r404 = await rateLimiterWorker.fetch(
      new Request('https://internal/other', { method: 'POST' }),
      env,
    );
    assert.equal(r404.status, 404);
    const r405 = await rateLimiterWorker.fetch(
      new Request('https://internal/check', { method: 'GET' }),
      env,
    );
    assert.equal(r405.status, 405);
  });

  it('rejects oversized body, unknown fields, invalid policy, malformed keyHash, and invalid weight', async () => {
    const { env } = createCountingLimiterEnv({});
    const validHash = 'a'.repeat(32);

    const oversized = await rateLimiterWorker.fetch(
      new Request('https://internal/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ policy: 'read', keyHash: validHash, extra: 'x'.repeat(2500) }),
      }),
      env,
    );
    assert.equal(oversized.status, 413);

    for (const payload of [
      { policy: 'unknown', keyHash: validHash },
      { policy: 'read', keyHash: 'not-hex!' },
      { policy: 'read', keyHash: validHash, weight: 11 },
      { policy: 'read', keyHash: validHash, weight: 0 },
      { policy: 'read', keyHash: validHash, category: 'bad category!' },
      { policy: 'read', keyHash: validHash, surprise: true },
    ]) {
      const resp = await rateLimiterWorker.fetch(
        new Request('https://internal/check', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        }),
        env,
      );
      assert.equal(resp.status, 400);
    }
  });

  it('enforces weighted consumption and returns Retry-After without echoing keyHash', async () => {
    const { env } = createCountingLimiterEnv({ rest_write: 5 });
    const keyHash = 'b'.repeat(32);

    const first = await rateLimiterWorker.fetch(
      new Request('https://internal/check', {
        method: 'POST',
        body: JSON.stringify({ policy: 'rest_write', category: 'tasks', keyHash, weight: 4 }),
      }),
      env,
    );
    const firstJson = (await first.json()) as Record<string, unknown>;
    assert.equal(firstJson.allowed, true);
    assert.ok(!JSON.stringify(firstJson).includes(keyHash));

    const second = await rateLimiterWorker.fetch(
      new Request('https://internal/check', {
        method: 'POST',
        body: JSON.stringify({ policy: 'rest_write', category: 'tasks', keyHash, weight: 2 }),
      }),
      env,
    );
    const secondJson = (await second.json()) as Record<string, unknown>;
    assert.equal(secondJson.allowed, false);
    assert.equal(secondJson.retryAfter, 60);
    assert.ok(!JSON.stringify(secondJson).includes(keyHash));
  });

  it('fails closed with 503 when binding throws or returns invalid result', async () => {
    const { env } = createCountingLimiterEnv({});
    env.RL_READ = {
      async limit() {
        throw new Error('binding boom');
      },
    };
    const rErr = await rateLimiterWorker.fetch(
      new Request('https://internal/check', {
        method: 'POST',
        body: JSON.stringify({ policy: 'read', keyHash: 'c'.repeat(32) }),
      }),
      env,
    );
    assert.equal(rErr.status, 503);

    env.RL_READ = {
      async limit() {
        return {} as { success: boolean };
      },
    };
    const rBad = await rateLimiterWorker.fetch(
      new Request('https://internal/check', {
        method: 'POST',
        body: JSON.stringify({ policy: 'read', keyHash: 'c'.repeat(32) }),
      }),
      env,
    );
    assert.equal(rBad.status, 503);
  });
});

describe('Pages Function Rate Limiting & Abuse Resistance', () => {
  it('uses CF-Connecting-IP only and hashes identities before calling limiter', async () => {
    const req = new Request('https://taskboard-5w6.pages.dev/api/health', {
      headers: {
        'x-forwarded-for': '1.2.3.4',
        'x-real-ip': '5.6.7.8',
        'cf-connecting-ip': '203.0.113.9',
      },
    });
    assert.equal(getTrustedClientIp(req), '203.0.113.9');

    const spoofReq = new Request('https://taskboard-5w6.pages.dev/api/health', {
      headers: { 'x-forwarded-for': '9.9.9.9' },
    });
    assert.equal(getTrustedClientIp(spoofReq), 'missing-ip');

    const hash = await hashRateLimitKey('tb-rl-v1:read:tasks:203.0.113.9');
    assert.match(hash, /^[a-f0-9]{32}$/);
    assert.ok(!hash.includes('203.0.113.9'));

    const calls: LimiterCall[] = [];
    const env = makeEnv(createAllowAllLimiter(calls));
    const resp = await handleApiRequest(req, env);
    assert.equal(resp.status, 200);
    assert.ok(calls.length >= 2);
    for (const call of calls) {
      assert.ok(!call.keyHash.includes('203.0.113.9'));
    }
  });

  it('fails safely with 503 + Retry-After when RATE_LIMITER binding is missing or broken', async () => {
    const req = new Request('https://taskboard-5w6.pages.dev/api/health');
    const missingResp = await handleApiRequest(req, makeEnv(undefined));
    assert.equal(missingResp.status, 503);
    assert.equal(missingResp.headers.get('retry-after'), '5');

    const brokenLimiter = {
      async fetch() {
        return new Response('not-json', { status: 200 });
      },
    } as Fetcher;
    const brokenResp = await handleApiRequest(req, makeEnv(brokenLimiter));
    assert.equal(brokenResp.status, 503);
    assert.equal(brokenResp.headers.get('retry-after'), '5');
  });

  it('enforces readiness limit with 429 and Retry-After', async () => {
    installSupabaseFetchMock();
    const { fetcher } = createMockLimiterFetcher({
      ready: 2,
      preauth_burst: 30,
      preauth_sustained: 120,
    });
    const env = makeEnv(fetcher);

    for (let i = 0; i < 2; i++) {
      const ok = await handleApiRequest(
        new Request('https://taskboard-5w6.pages.dev/api/ready', {
          headers: { 'cf-connecting-ip': '198.51.100.10' },
        }),
        env,
      );
      assert.equal(ok.status, 200);
    }

    const blocked = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/ready', {
        headers: { 'cf-connecting-ip': '198.51.100.10' },
      }),
      env,
    );
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('retry-after'), '60');
    assert.equal(blocked.headers.get('ratelimit-remaining'), null);
  });

  it('gives separate users independent limits and prevents /api/tasks vs /api/rest/tasks bypass', async () => {
    installSupabaseFetchMock((url, init) => {
      if (url.pathname === '/rest/v1/tasks' && init?.method === 'POST') {
        return new Response(JSON.stringify([{ id: 't1', title: 'Hello' }]), { status: 201 });
      }
      return null;
    });
    const { fetcher, calls } = createMockLimiterFetcher({
      write: 2,
      preauth_burst: 50,
      preauth_sustained: 200,
      auth_verify: 50,
    });
    const env = makeEnv(fetcher);
    const makePost = (pathUrl: string, token: string) =>
      new Request(`https://taskboard-5w6.pages.dev${pathUrl}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'cf-connecting-ip': '198.51.100.22',
        },
        body: JSON.stringify({ title: 'Study', date: '2026-12-20' }),
      });

    assert.equal((await handleApiRequest(makePost('/api/tasks', 'token-user-a'), env)).status, 200);
    assert.equal(
      (await handleApiRequest(makePost('/api/rest/tasks', 'token-user-a'), env)).status,
      200,
    );
    // 3rd write by User A across equivalent routes must hit 429
    const userABlocked = await handleApiRequest(makePost('/api/tasks///', 'token-user-a'), env);
    assert.equal(userABlocked.status, 429);
    // User B remains unaffected
    const userBOk = await handleApiRequest(makePost('/api/tasks', 'token-user-b'), env);
    assert.equal(userBOk.status, 200);
    assert.ok(calls.some((c) => c.policy === 'write' && c.category === 'tasks'));
  });

  it('blocks encoded slash, path traversal, and malformed percent-encoding with 400 under abuse policy', async () => {
    const calls: LimiterCall[] = [];
    const env = makeEnv(createAllowAllLimiter(calls));
    for (const badPath of ['/api/rest/tasks%2fusers', '/api/rest/%ZZ']) {
      const resp = await handleApiRequest(
        new Request(`https://taskboard-5w6.pages.dev${badPath}`, {
          headers: { 'cf-connecting-ip': '198.51.100.55' },
        }),
        env,
      );
      assert.equal(resp.status, 400, `Expected 400 for ${badPath}`);
    }
    // Undici's `new Request` normalizes dot-segments before our handler runs;
    // simulate an unnormalized edge request URL carrying `%2e%2e`.
    const traversalResp = await handleApiRequest(
      {
        url: 'https://taskboard-5w6.pages.dev/api/tasks/%2e%2e/me',
        method: 'GET',
        headers: new Headers({ 'cf-connecting-ip': '198.51.100.55' }),
      } as Request,
      env,
    );
    assert.equal(traversalResp.status, 400, 'Expected 400 for unnormalized %2e%2e traversal');
    assert.ok(calls.some((c) => c.policy === 'abuse'));
  });

  it('prevents enforceRateLimit from using raw identities and enforces weight clamping', async () => {
    const calls: LimiterCall[] = [];
    const env = makeEnv(createAllowAllLimiter(calls));
    await enforceRateLimit(env, {
      policy: 'rest_write',
      identity: USER_A.id.toString(),
      category: 'tasks',
      weight: 99,
    });
    assert.equal(calls[0].weight, 10);
    assert.ok(!calls[0].keyHash.includes(String(USER_A.id)));
  });
});

describe('Authentication & Profile Initialization', () => {
  it('returns 401 for missing, empty, or invalid bearer tokens', async () => {
    installSupabaseFetchMock();
    const env = makeEnv(createAllowAllLimiter());

    const noTok = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/me'),
      env,
    );
    assert.equal(noTok.status, 401);

    const emptyTok = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/me', {
        headers: { authorization: 'Bearer   ' },
      }),
      env,
    );
    assert.equal(emptyTok.status, 401);

    const badTok = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/me', {
        headers: { authorization: 'Bearer invalid-jwt' },
      }),
      env,
    );
    assert.equal(badTok.status, 401);
  });

  it('recovers cleanly from concurrent first-login 409 conflict', async () => {
    let getCount = 0;
    installSupabaseFetchMock((url, init) => {
      if (url.pathname === '/rest/v1/users' && (init?.method ?? 'GET') === 'GET') {
        getCount++;
        return new Response(JSON.stringify(getCount === 1 ? [] : [USER_A]), { status: 200 });
      }
      if (url.pathname === '/rest/v1/users' && init?.method === 'POST') {
        return new Response(JSON.stringify({ message: 'duplicate key' }), { status: 409 });
      }
      return null;
    });
    const profile = await getOrCreateProfile(makeEnv(createAllowAllLimiter()), {
      id: USER_A.auth_id,
      email: USER_A.email,
      user_metadata: { full_name: USER_A.name },
    });
    assert.equal(profile.id, USER_A.id);
    assert.equal(getCount, 2);
  });
});

describe('Input Validation, REST Proxy & Body Size Guards', () => {
  it('enforces streaming UTF-8 body size cap even without Content-Length header', async () => {
    const oversizedStream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(70 * 1024).fill(0x61));
        controller.close();
      },
    });
    const req = new Request('https://taskboard-5w6.pages.dev/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: oversizedStream,
      duplex: 'half',
    } as RequestInit);

    await assert.rejects(
      () => parseJsonBody(req),
      (err: unknown) => {
        return err instanceof Error && (err as { status?: number }).status === 413;
      },
    );
  });

  it('rejects non-JSON Content-Type with 415', async () => {
    const req = new Request('https://taskboard-5w6.pages.dev/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: '{"title":"hi"}',
    });
    await assert.rejects(
      () => parseJsonBody(req),
      (err: unknown) => {
        return err instanceof Error && (err as { status?: number }).status === 415;
      },
    );
  });

  it('strictly validates dates, booleans, enums, subtasks, quick notes, routines, and URLs', () => {
    assert.throws(() => validateIsoDate('2026-02-30'));
    assert.throws(() => validateIsoDate('1999-12-31'));
    assert.equal(validateIsoDate('2026-12-20'), '2026-12-20');

    // No silent coercion of "false" -> true
    assert.throws(() => validateTaskCreate({ title: 'Test', date: '2026-12-20', pinned: 'false' }));
    assert.throws(() => validateTaskPatch({ done: 'false' }));
    assert.throws(() =>
      validateTaskCreate({ title: 'Test', date: '2026-12-20', category: 'invalid' }),
    );
    assert.throws(() =>
      validateTaskCreate({ title: 'Test', date: '2026-12-20', priority: 'urgent' }),
    );
    assert.throws(() => validateTaskCreate({ title: 'Test', date: '2026-12-20', time: '25:99' }));
    assert.throws(() => validateSubtasks([{ text: 'ok', done: 'yes' }]));
    assert.throws(() => validateSubtasks([{ text: 'ok', done: true, extra: 1 }]));
    assert.throws(() =>
      validateSubtasks(Array.from({ length: 51 }, () => ({ text: 'x', done: false }))),
    );
    assert.throws(() => validateQuickNotePayload({ content: 'a'.repeat(20_001) }));
    assert.throws(() => validateRoutineCreate({ name: 'Read', order: 1.5 }));
    assert.throws(() =>
      validateRoutineLogCreate({ routine_id: 'r1', date: '2026-12-20', done: 1 }),
    );

    // Server overwrites quick_notes.updated_at
    const note = validateQuickNotePayload({ content: 'hello', updated_at: '2099-01-01T00:00:00Z' });
    assert.ok(note.updated_at.startsWith(String(new Date().getUTCFullYear())));

    // Profile validation rejects protected fields, bad layout_sort, non-https avatar, credentials
    assert.throws(() => validateProfilePatch({ xp_total: 999999 }));
    assert.throws(() => validateProfilePatch({ layout_sort: 'arbitrary-sql' }));
    assert.throws(() => validateProfilePatch({ name: { bad: true } }));
    assert.throws(() =>
      sanitizeSafeUrl('http://example.com/a.png', 'avatar_url', { httpsOnly: true }),
    );
    assert.throws(() =>
      sanitizeSafeUrl('https://user:pass@example.com/a.png', 'avatar_url', { httpsOnly: true }),
    );
    assert.throws(() => sanitizeSafeUrl('javascript:alert(1)', 'avatar_url', { httpsOnly: true }));
    assert.equal(
      sanitizeSafeUrl('https://lh3.googleusercontent.com/pic.png', 'avatar_url', {
        httpsOnly: true,
      }),
      'https://lh3.googleusercontent.com/pic.png',
    );
  });

  it('rejects caller-supplied user_id, duplicate params, and invalid filters in restrictedParams', () => {
    assert.throws(() => restrictedParams('tasks', new URLSearchParams('user_id=eq.other'), USER_A));
    assert.throws(() =>
      restrictedParams('tasks', new URLSearchParams('select=id&select=title'), USER_A),
    );
    assert.throws(() =>
      restrictedParams('tasks', new URLSearchParams('limit=10&limit=20'), USER_A),
    );
    assert.throws(() =>
      restrictedParams('tasks', new URLSearchParams('category=eq.DROP_TABLE'), USER_A),
    );

    const ok = restrictedParams(
      'routine_logs',
      new URLSearchParams('date=gte.2026-12-01&date=lte.2026-12-31'),
      USER_A,
    );
    assert.ok(ok.some(([k, v]) => k === 'user_id' && v === `eq.${USER_A.id}`));
  });

  it('blocks disallowed tables, POST/DELETE users, direct study_history writes, and cross-user routine logs', async () => {
    const recorded = installSupabaseFetchMock((url) => {
      if (url.pathname === '/rest/v1/routines') {
        // Return empty set so foreign routine_id fails ownership check
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return null;
    });
    const env = makeEnv(createAllowAllLimiter());
    const authHeaders = {
      authorization: 'Bearer token-user-a',
      'content-type': 'application/json',
      'cf-connecting-ip': '198.51.100.30',
    };

    const badTable = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/pg_shadow', { headers: authHeaders }),
      env,
    );
    assert.equal(badTable.status, 403);

    const postUsers = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/users', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'Spoof' }),
      }),
      env,
    );
    assert.equal(postUsers.status, 405);

    for (const method of ['POST', 'PATCH', 'DELETE']) {
      const shResp = await handleApiRequest(
        new Request('https://taskboard-5w6.pages.dev/api/rest/study_history', {
          method,
          headers: authHeaders,
          body:
            method === 'DELETE'
              ? undefined
              : JSON.stringify({ date: '2026-12-20', total_secs: 999999 }),
        }),
        env,
      );
      assert.equal(shResp.status, 405);
    }

    const foreignRoutine = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ routine_id: 'foreign-routine-99', date: '2026-12-20', done: true }),
      }),
      env,
    );
    assert.equal(foreignRoutine.status, 403);

    const bulkDelRoutines = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routines', {
        method: 'DELETE',
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(bulkDelRoutines.status, 400);

    // Ensure routines analytics uses valid PostgREST separate gte/lte filters
    await computeRoutineAnalytics(env, USER_A.id, '12', '2026');
    const routineLogQuery = recorded.find((r) => r.url.includes('/rest/v1/routine_logs'));
    assert.ok(routineLogQuery);
    assert.ok(routineLogQuery.url.includes('date=gte.2026-12-01'));
    assert.ok(routineLogQuery.url.includes('date=lte.2026-12-31'));
  });
});

describe('Study-Time Integrity & SQL Migration Checks', () => {
  it('ignores client-supplied secs and rejects unknown subjects or client timestamps on study endpoints', async () => {
    const recorded = installSupabaseFetchMock((url) => {
      if (url.pathname === '/rest/v1/rpc/tb_study_sync_subjects') {
        return new Response(JSON.stringify(USER_A), { status: 200 });
      }
      if (url.pathname === '/rest/v1/rpc/tb_study_start_session') {
        return new Response(JSON.stringify(USER_A), { status: 200 });
      }
      return null;
    });
    const env = makeEnv(createAllowAllLimiter());

    // Client tries to pass forged secs=86400
    await syncStudyMetadata(env, USER_A, {
      study_subjects: [{ id: 's1', name: 'Math', secs: 86400, color: '#D6F25A' }],
    });
    const syncCall = recorded.find((r) => r.url.endsWith('/rpc/tb_study_sync_subjects'));
    assert.ok(syncCall?.body);
    const parsedArgs = JSON.parse(syncCall.body) as {
      p_subjects: Array<Record<string, unknown>>;
      p_timezone: string;
    };
    assert.equal('secs' in parsedArgs.p_subjects[0], false);
    assert.equal(parsedArgs.p_timezone, 'Asia/Kolkata');

    // Valid existing subject succeeds and forwards trusted server timezone
    await startStudySession(env, USER_A, { subject_id: 's1' });
    const startCall = recorded.find((r) => r.url.endsWith('/rpc/tb_study_start_session'));
    assert.ok(startCall?.body);
    assert.equal(JSON.parse(startCall.body).p_timezone, 'Asia/Kolkata');

    // Rejects unknown subject ID
    await assert.rejects(() => startStudySession(env, USER_A, { subject_id: 'does-not-exist' }));
    // Client tries to backdate started_at or override subject_name
    await assert.rejects(() =>
      startStudySession(env, USER_A, { subject_id: 's1', started_at: 1000000000 }),
    );
    await assert.rejects(() =>
      startStudySession(env, USER_A, { subject_id: 's1', subject_name: 'Fake' }),
    );
    // Rejects invalid subject metadata
    assert.throws(() =>
      sanitizeStudySubjectMetadata([{ id: 's1', name: 'Math', color: 'not-a-color' }]),
    );
    assert.throws(() =>
      sanitizeStudySubjectMetadata([
        { id: 'dup', name: 'A', color: '#D6F25A' },
        { id: 'dup', name: 'B', color: '#D6F25A' },
      ]),
    );
    assert.throws(() =>
      sanitizeStudySubjectMetadata(
        Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, name: `Sub ${i}`, color: '#D6F25A' })),
      ),
    );
  });

  it('returns 503 instead of insecure fallback when study RPC migration is missing', async () => {
    installSupabaseFetchMock((url) => {
      if (url.pathname.startsWith('/rest/v1/rpc/')) {
        return new Response(JSON.stringify({ code: 'PGRST202', message: 'not found' }), {
          status: 404,
        });
      }
      return null;
    });
    const env = makeEnv(createAllowAllLimiter());
    const resp = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/study/sessions/start', {
        method: 'POST',
        headers: {
          authorization: 'Bearer token-user-a',
          'content-type': 'application/json',
          'cf-connecting-ip': '198.51.100.70',
        },
        body: JSON.stringify({ subject_id: 's1' }),
      }),
      env,
    );
    assert.equal(resp.status, 503);
  });

  it('does not show a previous-day heartbeat gap as current-day study time after midnight', () => {
    const origWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      setInterval: () => 1,
      clearInterval: () => {},
    };
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      useStudyStore.getState().clearOnLogout();
      useStudyStore.getState().hydrateFromProfile({
        ...USER_A,
        study_date: yesterdayDateKey(),
        study_subjects: [{ id: 's1', name: 'Math', secs: 1800, color: '#D6F25A' }],
        study_timer: {
          session_id: '99999999-9999-4999-8999-999999999999',
          subject_id: 's1',
          subject_name: 'Math',
          subject_color: '#D6F25A',
          started_at: nowSec - 3600,
          last_heartbeat_at: nowSec - 300,
        },
      });

      const state = useStudyStore.getState();
      assert.equal(state.subjects[0].secs, 0);
      assert.equal(state.liveAnchorEpoch, nowSec);
      assert.equal(state.getLiveSubjectSeconds(state.subjects[0]), 0);
    } finally {
      useStudyStore.getState().clearOnLogout();
      (globalThis as { window?: unknown }).window = origWindow;
    }
  });

  it('prevents study timer double-counting after reload using server last_heartbeat_at', () => {
    const origWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      setInterval: () => 1,
      clearInterval: () => {},
    };
    try {
      const today = todayDateKey();
      const nowSec = Math.floor(Date.now() / 1000);
      const startedAt = nowSec - 310;
      const lastHeartbeatAt = nowSec - 10;

      // Fresh store hydration simulating page reload right after a 300s heartbeat credit
      useStudyStore.getState().clearOnLogout();
      useStudyStore.getState().hydrateFromProfile({
        ...USER_A,
        study_date: today,
        study_subjects: [{ id: 's1', name: 'Math', secs: 300, color: '#D6F25A' }],
        study_timer: {
          session_id: '99999999-9999-4999-8999-999999999999',
          subject_id: 's1',
          subject_name: 'Math',
          subject_color: '#D6F25A',
          started_at: startedAt,
          last_heartbeat_at: lastHeartbeatAt,
        },
      });

      const state = useStudyStore.getState();
      const displayed = state.getLiveSubjectSeconds(state.subjects[0]);
      // Must be ~310s (300 credited + 10 since heartbeat), NOT ~610s!
      assert.ok(
        displayed >= 309 && displayed <= 315,
        `Expected ~310s after reload, got ${displayed}s`,
      );

      // Subsequent heartbeat advances both secs and last_heartbeat_at — still no double count
      useStudyStore.getState().hydrateFromProfile(
        {
          ...USER_A,
          study_date: today,
          study_subjects: [{ id: 's1', name: 'Math', secs: 310, color: '#D6F25A' }],
          study_timer: {
            session_id: '99999999-9999-4999-8999-999999999999',
            subject_id: 's1',
            subject_name: 'Math',
            subject_color: '#D6F25A',
            started_at: startedAt,
            last_heartbeat_at: nowSec,
          },
        },
        true,
      );
      const afterHb = useStudyStore.getState();
      const displayedAfterHb = afterHb.getLiveSubjectSeconds(afterHb.subjects[0]);
      assert.ok(
        displayedAfterHb >= 310 && displayedAfterHb <= 312,
        `Expected ~310s right after heartbeat, got ${displayedAfterHb}s`,
      );

      // Stopping clears active timer cleanly
      useStudyStore.getState().hydrateFromProfile({
        ...USER_A,
        study_date: today,
        study_subjects: [{ id: 's1', name: 'Math', secs: 310, color: '#D6F25A' }],
        study_timer: null,
      });
      assert.equal(useStudyStore.getState().activeTimer, null);
      assert.equal(
        useStudyStore.getState().getLiveSubjectSeconds(useStudyStore.getState().subjects[0]),
        310,
      );

      // Malformed timer missing both timestamps is safely ignored
      useStudyStore.getState().hydrateFromProfile({
        ...USER_A,
        study_date: today,
        study_subjects: [{ id: 's1', name: 'Math', secs: 100, color: '#D6F25A' }],
        study_timer: {
          subject_id: 's1',
          subject_name: 'Math',
          started_at: 0,
        },
      });
      assert.equal(useStudyStore.getState().activeTimer, null);
    } finally {
      useStudyStore.getState().clearOnLogout();
      (globalThis as { window?: unknown }).window = origWindow;
    }
  });
});

describe('Supabase Secret-Key Header Protection', () => {
  it('prevents caller headers from overriding apikey or injecting Authorization', async () => {
    const recorded = installSupabaseFetchMock();
    await sbRequest(makeEnv(createAllowAllLimiter()), 'GET', 'tasks', {
      headers: {
        apikey: 'evil-caller-key',
        APIKEY: 'evil-upper-key',
        authorization: 'Bearer evil-jwt',
      },
      params: [['select', 'id']],
    });
    assert.equal(recorded[0].headers.get('apikey'), TEST_SERVICE_KEY);
    assert.equal(recorded[0].headers.get('authorization'), null);
  });

  it('blocks disallowed RPC names and never leaks secret key values on upstream failure', async () => {
    installSupabaseFetchMock((url) => {
      if (url.pathname === '/rest/v1/tasks') {
        return new Response(`upstream leaked ${TEST_SERVICE_KEY}`, { status: 500 });
      }
      return null;
    });
    const env = makeEnv(createAllowAllLimiter());
    await assert.rejects(
      () => sbRpc(env, 'pg_terminate_backend', {}),
      (err: unknown) => {
        return (err as { status?: number }).status === 403;
      },
    );
    await assert.rejects(
      () => sbRequest(env, 'GET', 'tasks'),
      (err: unknown) => {
        return !(err instanceof Error && err.message.includes(TEST_SERVICE_KEY));
      },
    );
  });
});

describe('Leaderboard, Readiness & Liveness', () => {
  it('serves verified /api/leaderboard publicly without PII, enforces IP rate limits, and keeps private routes 401', async () => {
    const recorded = installSupabaseFetchMock((url) => {
      if (url.pathname === '/rest/v1/leaderboard_verified_view') {
        return new Response(
          JSON.stringify([
            {
              id: USER_B.id,
              name: USER_B.name,
              email: USER_B.email,
              auth_id: USER_B.auth_id,
              avatar_url: 'javascript:alert(1)',
              total_study_seconds: 7200,
              xp_total: 100,
              current_level: 2,
            },
          ]),
          { status: 200 },
        );
      }
      if (url.pathname === '/rest/v1/study_history_verified') {
        return new Response(JSON.stringify([{ user_id: USER_A.id, total_secs: 900 }]), {
          status: 200,
        });
      }
      return null;
    });
    const { fetcher } = createMockLimiterFetcher({
      leaderboard: 2,
      preauth_burst: 50,
      preauth_sustained: 200,
    });
    const env = makeEnv(fetcher);

    // Anonymous all-time leaderboard succeeds WITHOUT hitting /auth/v1/user
    const anonAll = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/leaderboard?date=all', {
        headers: { 'cf-connecting-ip': '198.51.100.80' },
      }),
      env,
    );
    assert.equal(anonAll.status, 200);
    assert.equal(
      anonAll.headers.get('cache-control'),
      'public, max-age=30, stale-while-revalidate=30',
    );
    const rows = (await anonAll.json()) as Array<Record<string, unknown>>;
    assert.equal(rows.length, 1);
    assert.equal('email' in rows[0], false);
    assert.equal('auth_id' in rows[0], false);
    assert.equal(rows[0].avatar_url, null);
    assert.ok(!recorded.some((r) => r.url.includes('/auth/v1/user')));

    // Daily public rankings read the isolated verified ledger, not personal history.
    const anonDaily = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/leaderboard?date=2026-12-20', {
        headers: { 'cf-connecting-ip': '198.51.100.80' },
      }),
      env,
    );
    assert.equal(anonDaily.status, 200);
    const histCall = recorded.find((r) => r.url.includes('/rest/v1/study_history_verified'));
    assert.ok(histCall);
    assert.ok(histCall.url.includes('date=eq.2026-12-20'));
    assert.ok(histCall.url.includes('total_secs=gt.0'));
    assert.equal(histCall.url.includes('source='), false);
    assert.equal(
      recorded.some((r) => r.url.includes('/rest/v1/study_history?')),
      false,
    );

    // 3rd anonymous hit hits IP leaderboard rate limit (429)
    const anonLimited = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/leaderboard?date=all', {
        headers: { 'cf-connecting-ip': '198.51.100.80' },
      }),
      env,
    );
    assert.equal(anonLimited.status, 429);
    assert.equal(anonLimited.headers.get('retry-after'), '60');

    // Invalid query parameters rejected
    const badParam = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/leaderboard?date=all&extra=1', {
        headers: { 'cf-connecting-ip': '198.51.100.81' },
      }),
      env,
    );
    assert.equal(badParam.status, 400);

    // Private routes remain strictly 401 without Bearer token
    for (const priv of ['/api/me', '/api/tasks', '/api/rest/users', '/api/rest/leaderboard_view']) {
      const privResp = await handleApiRequest(
        new Request(`https://taskboard-5w6.pages.dev${priv}`, {
          headers: { 'cf-connecting-ip': '198.51.100.82' },
        }),
        env,
      );
      assert.equal(privResp.status, 401, `Expected 401 for anonymous ${priv}`);
    }

    // Authenticated callers cannot bypass /api/leaderboard via generic REST
    const bypass = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/leaderboard_view', {
        headers: {
          authorization: 'Bearer token-user-a',
          'cf-connecting-ip': '198.51.100.83',
        },
      }),
      env,
    );
    assert.equal(bypass.status, 403);
  });

  it('verifies enforced CSP narrows img-src to Google avatars and Worker uses pinned Wrangler', () => {
    const headersFile = fs.readFileSync(path.resolve(process.cwd(), 'public', '_headers'), 'utf8');
    assert.match(headersFile, /img-src 'self' https:\/\/\*\.googleusercontent\.com data:/);
    assert.doesNotMatch(headersFile, /img-src 'self' https:(?!\/\/)/);
    assert.doesNotMatch(headersFile, /Content-Security-Policy-Report-Only/);

    const workerPkg = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), '..', 'workers', 'rate-limiter', 'package.json'),
        'utf8',
      ),
    ) as { scripts: Record<string, string> };
    assert.match(workerPkg.scripts.deploy, /wrangler\.js deploy --config wrangler\.jsonc/);
    assert.doesNotMatch(workerPkg.scripts.deploy, /npx\s+wrangler/);
  });

  it('caches readiness probe briefly and never hits DB for /api/health', async () => {
    const recorded = installSupabaseFetchMock();
    const env = makeEnv(createAllowAllLimiter());

    const health = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/health'),
      env,
    );
    assert.equal(health.status, 200);
    assert.equal(recorded.length, 0);

    const ok1 = await checkDatabaseReadiness(env);
    const ok2 = await checkDatabaseReadiness(env);
    assert.equal(ok1, true);
    assert.equal(ok2, true);
    assert.equal(recorded.length, 1);
  });
});

describe('Application calendar timezone', () => {
  it('uses the app timezone rather than browser timezone at midnight', () => {
    assert.equal(toDateKey(new Date('2026-12-20T18:29:59.000Z')), '2026-12-20');
    assert.equal(toDateKey(new Date('2026-12-20T18:30:00.000Z')), '2026-12-21');
  });
});

describe('Frontend 429 Handling, URL Sanitizer & Zod v4', () => {
  it('parses Retry-After and refuses to auto-retry 429/4xx errors', () => {
    assert.equal(parseRetryAfterHeader('30'), 30);
    assert.equal(parseRetryAfterHeader('invalid'), null);
    assert.equal(shouldRetryApiError(0, new ApiError('Rate limited', 429, 30)), false);
    assert.equal(shouldRetryApiError(0, new ApiError('Unauthorized', 401)), false);
    assert.equal(shouldRetryApiError(0, new ApiError('Bad input', 422)), false);
    assert.equal(shouldRetryApiError(0, new ApiError('Server unavailable', 503)), true);
    assert.equal(shouldRetryApiError(1, new ApiError('Server unavailable', 503)), false);
  });

  it('sanitizes external image URLs to credential-free https:// only', () => {
    assert.equal(
      sanitizeImageUrl('https://lh3.googleusercontent.com/avatar'),
      'https://lh3.googleusercontent.com/avatar',
    );
    assert.equal(sanitizeImageUrl('http://example.com/avatar.png'), null);
    assert.equal(sanitizeImageUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeImageUrl('data:image/svg+xml,<svg/>'), null);
    assert.equal(sanitizeImageUrl('https://user:pass@example.com/avatar.png'), null);
  });

  it('validates task form schema cleanly under patched Zod v4', () => {
    const taskSchema = z.object({
      title: z.string().trim().min(1).max(300),
      category: z.enum(['study', 'work', 'personal', 'health', 'other']),
      priority: z.enum(['low', 'normal', 'high']),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    });
    assert.equal(
      taskSchema.safeParse({
        title: 'Calculus',
        category: 'study',
        priority: 'high',
        date: '2026-12-20',
      }).success,
      true,
    );
    assert.equal(
      taskSchema.safeParse({
        title: '   ',
        category: 'study',
        priority: 'high',
        date: '2026-12-20',
      }).success,
      false,
    );
    assert.equal(
      taskSchema.safeParse({
        title: 'Calculus',
        category: 'other',
        priority: 'urgent',
        date: '2026-12-20',
      }).success,
      false,
    );
  });
});

describe('PWA Manifest, Service Worker, Security Headers & Native Install Eligibility', () => {
  it('does not intercept beforeinstallprompt or add custom in-app install UI', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const walk = (dir: string): string[] => {
      const results: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) results.push(...walk(full));
        else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full);
      }
      return results;
    };

    for (const file of walk(srcRoot)) {
      const content = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(
        content,
        /addEventListener\s*\(\s*['"]beforeinstallprompt['"]/,
        `Unexpected beforeinstallprompt listener in ${file}`,
      );
      assert.doesNotMatch(content, /<install\b/i, `Unexpected <install> element in ${file}`);
      assert.doesNotMatch(
        content,
        /\bdeferredPrompt\b/,
        `Unexpected deferredPrompt state in ${file}`,
      );
      assert.doesNotMatch(
        content,
        /Install TASKBOARD/,
        `Unexpected custom install UI copy in ${file}`,
      );
    }
  });

  it('keeps strict CSP directives for service worker/manifest and prevents caching /sw.js', () => {
    const headersFile = fs.readFileSync(path.resolve(process.cwd(), 'public', '_headers'), 'utf8');
    assert.match(headersFile, /worker-src 'self'/);
    assert.match(headersFile, /manifest-src 'self'/);
    assert.match(headersFile, /script-src 'self'/);
    assert.match(
      headersFile,
      /\/sw\.js[\s\S]*Cache-Control:\s*no-cache, no-store, must-revalidate/i,
    );
    assert.match(headersFile, /\/manifest\.webmanifest[\s\S]*application\/manifest\+json/i);

    const offlineHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'offline.html'),
      'utf8',
    );
    assert.doesNotMatch(offlineHtml, /<script/i);
    assert.match(offlineHtml, /internet connection/i);
  });

  it('validates generated PWA icons, manifest fields, and conservative service worker rules when dist exists', () => {
    const distDir = path.resolve(process.cwd(), 'dist');
    const manifestPath = path.join(distDir, 'manifest.webmanifest');
    const swPath = path.join(distDir, 'sw.js');

    for (const icon of [
      'icon-192.png',
      'icon-512.png',
      'icon-maskable-512.png',
      'apple-touch-icon.png',
    ]) {
      assert.ok(
        fs.existsSync(path.resolve(process.cwd(), 'public', 'icons', icon)),
        `Missing public icon ${icon}`,
      );
    }

    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
        name: string;
        short_name: string;
        start_url: string;
        scope: string;
        display: string;
        theme_color: string;
        background_color: string;
        icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
        shortcuts?: Array<{ url: string; icons?: Array<{ src: string }> }>;
      };
      assert.equal(manifest.name, 'TASKBOARD');
      assert.equal(manifest.short_name, 'TASKBOARD');
      assert.equal(manifest.start_url, '/');
      assert.equal(manifest.scope, '/');
      assert.equal(manifest.display, 'standalone');
      assert.equal(manifest.theme_color, '#111418');
      assert.equal(manifest.background_color, '#111418');
      assert.ok(manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
      assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
      assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
      for (const icon of manifest.icons) {
        const iconFile = path.join(distDir, icon.src.replace(/^\//, ''));
        assert.ok(fs.existsSync(iconFile), `Manifest icon missing in dist/: ${icon.src}`);
      }
      for (const sc of manifest.shortcuts ?? []) {
        assert.ok(['/', '/study', '/calendar', '/leaderboard'].includes(sc.url));
      }
    }

    if (fs.existsSync(swPath)) {
      const swCode = fs.readFileSync(swPath, 'utf8');
      assert.match(swCode, /NetworkOnly/);
      assert.match(swCode, /\/api\//);
      assert.match(swCode, /supabase\.co/);
      assert.match(swCode, /authorization/);
      assert.match(swCode, /cleanupOutdatedCaches/);
      assert.match(swCode, /auth/);
      assert.match(swCode, /handlerDidError/);
      assert.doesNotMatch(swCode, /NavigationRoute\(/);
      assert.doesNotMatch(swCode, /clientsClaim\(\)/);
    }
  });
});

describe('Monthly Habit Tracker & Input Bug Regressions', () => {
  it('handles leap years, century rules, 30/31-day months, and month wraparound accurately', () => {
    // Leap year vs non-leap year vs century rules
    assert.equal(getDaysInMonth(2024, 2), 29);
    assert.equal(getDaysInMonth(2000, 2), 29);
    assert.equal(getDaysInMonth(2026, 2), 28);
    assert.equal(getDaysInMonth(2100, 2), 28);

    // 30-day and 31-day months
    for (const m30 of [4, 6, 9, 11]) {
      assert.equal(getDaysInMonth(2026, m30), 30, `Month ${m30} must have 30 days`);
    }
    for (const m31 of [1, 3, 5, 7, 8, 10, 12]) {
      assert.equal(getDaysInMonth(2026, m31), 31, `Month ${m31} must have 31 days`);
    }

    // Dynamic column generation produces valid YYYY-MM-DD dates with weekdays
    const feb2024 = buildMonthDays(2024, 2);
    assert.equal(feb2024.length, 29);
    assert.equal(feb2024[0].date, '2024-02-01');
    assert.equal(feb2024[28].date, '2024-02-29');
    assert.ok(feb2024.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.weekday.length === 3));

    const decRange = getMonthRange(2026, 12);
    assert.equal(decRange.start, '2026-12-01');
    assert.equal(decRange.end, '2026-12-31');
    assert.equal(decRange.daysInMonth, 31);

    // Wraparound across years
    assert.deepEqual(shiftYearMonth(2026, 12, 1), { year: 2027, month: 1 });
    assert.deepEqual(shiftYearMonth(2026, 1, -1), { year: 2025, month: 12 });
    assert.equal(formatMonthLabel(2026, 12), 'December 2026');
  });

  it('validates and trims habit names safely without rejecting punctuation', () => {
    assert.deepEqual(normalizeHabitName(''), { ok: false, error: 'Enter a habit name.' });
    assert.deepEqual(normalizeHabitName('    '), { ok: false, error: 'Enter a habit name.' });
    assert.deepEqual(normalizeHabitName('  Read 20 mins — Ch. 3!  '), {
      ok: true,
      value: 'Read 20 mins — Ch. 3!',
    });
    assert.deepEqual(normalizeHabitName('<script>alert(1)</script>'), {
      ok: true,
      value: '<script>alert(1)</script>',
    });
    assert.equal(normalizeHabitName('a'.repeat(81)).ok, false);
    assert.equal(normalizeHabitName('bad\x00name').ok, false);
  });

  it('upserts routine_logs using explicit on_conflict=user_id,routine_id,date and rejects client-supplied on_conflict', async () => {
    const recorded = installSupabaseFetchMock((url, init) => {
      if (url.pathname === '/rest/v1/routines' && init.method === 'GET') {
        return new Response(JSON.stringify([{ id: 'r-101' }]), { status: 200 });
      }
      if (url.pathname === '/rest/v1/routine_logs' && init.method === 'POST') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(JSON.stringify([body]), { status: 200 });
      }
      return null;
    });
    const env = makeEnv(createAllowAllLimiter());
    const authHeaders = {
      authorization: 'Bearer token-user-a',
      'content-type': 'application/json',
      'x-upsert': 'true',
      'cf-connecting-ip': '198.51.100.90',
    };

    // Check date (true) then uncheck same date (false) — both must carry on_conflict
    for (const done of [true, false]) {
      const resp = await handleApiRequest(
        new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ routine_id: 'r-101', date: '2026-12-20', done }),
        }),
        env,
      );
      assert.equal(resp.status, 200);
      const rows = (await resp.json()) as Array<Record<string, unknown>>;
      assert.equal(rows[0].done, done);
      assert.equal(rows[0].user_id, USER_A.id);
    }

    const logPosts = recorded.filter(
      (r) => r.url.includes('/rest/v1/routine_logs') && r.method === 'POST',
    );
    assert.equal(logPosts.length, 2);
    for (const post of logPosts) {
      assert.ok(post.url.includes('on_conflict=user_id%2Croutine_id%2Cdate'));
      assert.ok((post.headers.get('prefer') || '').includes('resolution=merge-duplicates'));
    }

    // Client must NOT be allowed to inject custom on_conflict param
    const injected = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs?on_conflict=id', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ routine_id: 'r-101', date: '2026-12-20', done: true }),
      }),
      env,
    );
    assert.equal(injected.status, 400);

    // Backend analytics handles leap-year vs non-leap-year February accurately
    const feb2024Analytics = await computeRoutineAnalytics(env, USER_A.id, '2', '2024');
    assert.equal(feb2024Analytics.daily_series.length, 29);
    const feb2026Analytics = await computeRoutineAnalytics(env, USER_A.id, '2', '2026');
    assert.equal(feb2026Analytics.daily_series.length, 28);
  });

  it('removes the focus-stealing Code input from RoutinesPage and keeps habit inputs independent', () => {
    const routinesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'features', 'habits', 'RoutinesPage.tsx'),
      'utf8',
    );
    const manageDialogSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'features', 'habits', 'ManageHabitDialog.tsx'),
      'utf8',
    );
    const habitRowSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'features', 'habits', 'HabitRow.tsx'),
      'utf8',
    );
    const combinedHabitsSrc = `${routinesSrc}\n${manageDialogSrc}\n${habitRowSrc}`;
    assert.doesNotMatch(combinedHabitsSrc, /id="habit-code"/);
    assert.doesNotMatch(combinedHabitsSrc, /habitTag/);
    assert.match(routinesSrc, /id="new-habit-input"/);
    assert.match(manageDialogSrc, /id="rename-habit-input"/);
    assert.match(manageDialogSrc, /initialFocusRef=\{renameInputRef\}/);
    assert.doesNotMatch(combinedHabitsSrc, /dangerouslySetInnerHTML/);
    assert.doesNotMatch(combinedHabitsSrc, /localStorage/);

    const dialogSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'components', 'ui', 'Dialog.tsx'),
      'utf8',
    );
    assert.match(dialogSrc, /initialFocusRef\?: React\.RefObject<HTMLElement \| null>/);
  });
});

describe('Editable Study Sessions & Duration Validation', () => {
  it('validates hours/minutes inputs, rejects invalid values, and formats durations cleanly', () => {
    assert.deepEqual(validateDurationParts('0', '35'), {
      ok: true,
      totalSeconds: 2100,
      hours: 0,
      minutes: 35,
    });
    assert.deepEqual(validateDurationParts('1', '20'), {
      ok: true,
      totalSeconds: 4800,
      hours: 1,
      minutes: 20,
    });
    assert.deepEqual(validateDurationParts('2', '0'), {
      ok: true,
      totalSeconds: 7200,
      hours: 2,
      minutes: 0,
    });
    assert.deepEqual(validateDurationParts('', '90'), {
      ok: true,
      totalSeconds: 5400,
      hours: 1,
      minutes: 30,
    });

    assert.equal(validateDurationParts('', '').ok, false);
    assert.equal(validateDurationParts('-1', '10').ok, false);
    assert.equal(validateDurationParts('0', '-5').ok, false);
    assert.equal(validateDurationParts('1.5', '0').ok, false);
    assert.equal(validateDurationParts('abc', '10').ok, false);
    assert.equal(validateDurationParts('1', '75').ok, false);
    assert.equal(validateDurationParts('13', '0').ok, false);

    assert.deepEqual(splitSecondsToHoursMinutes(2400), { hours: 0, minutes: 40 });
    assert.deepEqual(splitSecondsToHoursMinutes(4800), { hours: 1, minutes: 20 });
    assert.equal(formatStudyDuration(0), '0m');
    assert.equal(formatStudyDuration(2100), '35m');
    assert.equal(formatStudyDuration(4800), '1h 20m');
    assert.equal(formatStudyDuration(7200), '2h');
  });

  it('lists and updates study sessions via allowlisted RPC with strict ownership and input validation', async () => {
    const sessionId = '11111111-2222-3333-4444-555555555555';
    const recorded = installSupabaseFetchMock((url, init) => {
      if (url.pathname === '/rest/v1/study_sessions' && init.method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: sessionId,
              subject_id: 'math-1',
              subject_name: 'Mathematics',
              study_date: '2026-12-20',
              started_at: '2026-12-20T08:00:00Z',
              ended_at: '2026-12-20T08:40:00Z',
              actual_seconds: 2400,
              status: 'completed',
            },
          ]),
          { status: 200 },
        );
      }
      if (url.pathname === '/rest/v1/rpc/tb_study_update_session_duration') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        if (body.p_session_id === '99999999-9999-9999-9999-999999999999') {
          return new Response(JSON.stringify({ code: '42501', message: 'Forbidden' }), {
            status: 403,
          });
        }
        return new Response(
          JSON.stringify({
            session: {
              id: sessionId,
              subject_id: 'math-1',
              subject_name: 'Mathematics',
              study_date: '2026-12-20',
              started_at: '2026-12-20T08:00:00Z',
              ended_at: '2026-12-20T08:40:00Z',
              actual_seconds: body.p_duration_seconds,
              original_seconds: 2400,
              status: 'completed',
            },
            profile: {
              ...USER_A,
              total_study_seconds: 2100,
              today_study_seconds: 2100,
            },
          }),
          { status: 200 },
        );
      }
      return null;
    });

    const env = makeEnv(createAllowAllLimiter());
    const authHeaders = {
      authorization: 'Bearer token-user-a',
      'content-type': 'application/json',
      'cf-connecting-ip': '198.51.100.95',
    };

    // Anonymous list blocked
    const anonList = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/study/sessions', {
        headers: { 'cf-connecting-ip': '198.51.100.95' },
      }),
      env,
    );
    assert.equal(anonList.status, 401);

    // Generic /api/rest/study_sessions remains blocked
    const restBypass = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/study_sessions', {
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(restBypass.status, 403);

    // Authenticated GET scoped to USER_A
    const listResp = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/study/sessions?limit=25', {
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(listResp.status, 200);
    const listQuery = recorded.find((r) => r.url.includes('/rest/v1/study_sessions'));
    assert.ok(listQuery?.url.includes(`user_id=eq.${USER_A.id}`));

    // Invalid limit rejected
    const badLimit = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/study/sessions?limit=999', {
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(badLimit.status, 400);

    // Acceptance test: Mathematics 40m (2400s) -> 35m (2100s)
    const patchResp = await handleApiRequest(
      new Request(`https://taskboard-5w6.pages.dev/api/study/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ duration_seconds: 2100 }),
      }),
      env,
    );
    assert.equal(patchResp.status, 200);
    const updated = (await patchResp.json()) as {
      session: {
        actual_seconds: number;
        original_seconds: number;
        started_at: string;
        ended_at: string;
      };
      profile: { total_study_seconds: number; today_study_seconds: number };
    };
    assert.equal(updated.session.actual_seconds, 2100);
    assert.equal(updated.session.original_seconds, 2400);
    assert.equal(updated.session.started_at, '2026-12-20T08:00:00Z');
    assert.equal(updated.session.ended_at, '2026-12-20T08:40:00Z');
    assert.equal(updated.profile.total_study_seconds, 2100);

    // Invalid payloads rejected
    for (const badBody of [
      { duration_seconds: -60 },
      { duration_seconds: 12.5 },
      { duration_seconds: '2100' },
      { duration_seconds: 43201 },
      { duration_seconds: 2100, user_id: USER_B.id },
      { duration_seconds: 2100, started_at: '2026-12-20T07:00:00Z' },
    ]) {
      const badResp = await handleApiRequest(
        new Request(`https://taskboard-5w6.pages.dev/api/study/sessions/${sessionId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify(badBody),
        }),
        env,
      );
      assert.equal(badResp.status, 422, `Expected 422 for ${JSON.stringify(badBody)}`);
    }

    // Foreign session returns 403
    const foreignResp = await handleApiRequest(
      new Request(
        'https://taskboard-5w6.pages.dev/api/study/sessions/99999999-9999-9999-9999-999999999999',
        {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ duration_seconds: 1800 }),
        },
      ),
      env,
    );
    assert.equal(foreignResp.status, 403);
  });

  it('returns 503 instead of insecure fallback when editable session migration is missing', async () => {
    installSupabaseFetchMock((url) => {
      if (url.pathname === '/rest/v1/rpc/tb_study_update_session_duration') {
        return new Response(JSON.stringify({ code: 'PGRST202', message: 'not found' }), {
          status: 404,
        });
      }
      return null;
    });
    const env = makeEnv(createAllowAllLimiter());
    const resp = await handleApiRequest(
      new Request(
        'https://taskboard-5w6.pages.dev/api/study/sessions/11111111-2222-3333-4444-555555555555',
        {
          method: 'PATCH',
          headers: {
            authorization: 'Bearer token-user-a',
            'content-type': 'application/json',
            'cf-connecting-ip': '198.51.100.96',
          },
          body: JSON.stringify({ duration_seconds: 2100 }),
        },
      ),
      env,
    );
    assert.equal(resp.status, 503);
  });
});

describe('About & Updates Page & Developer Profile Config', () => {
  it('uses exact developer identity, official GitHub URL, safe avatar config, and zero fake updates', () => {
    assert.equal(DEVELOPER_NAME, 'Shreyansh Pathak');
    assert.equal(DEVELOPER_ROLE, 'DEVELOPER · TASKBOARD');
    assert.equal(DEVELOPER_AVATAR_ALT, 'Shreyansh Pathak — TASKBOARD developer');
    assert.equal(DEVELOPER_REPO_URL, 'https://github.com/shreyanshio/taskboard');
    if (DEVELOPER_AVATAR_URL.trim().length > 0) {
      assert.ok(
        sanitizeImageUrl(DEVELOPER_AVATAR_URL),
        'Configured DEVELOPER_AVATAR_URL must be a valid credential-free https:// URL',
      );
    }
    assert.ok(Array.isArray(APP_UPDATES));
    assert.equal(APP_UPDATES.length, 0);
  });

  it('places About & Updates directly below Profile & Settings and isolates visitor auth state', () => {
    const appShellSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'components', 'layout', 'AppShell.tsx'),
      'utf8',
    );
    const profileIdx = appShellSrc.indexOf("to: '/profile', label: 'Profile & Settings'");
    const aboutIdx = appShellSrc.indexOf("to: '/about', label: 'About & Updates'");
    assert.ok(profileIdx > 0, 'Profile & Settings nav item must remain present');
    assert.ok(
      aboutIdx > profileIdx,
      'About & Updates must appear directly below Profile & Settings',
    );

    const routerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'app', 'router.tsx'),
      'utf8',
    );
    assert.match(routerSrc, /path="\/about"/);

    const aboutPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'features', 'about', 'AboutUpdatesPage.tsx'),
      'utf8',
    );
    assert.doesNotMatch(aboutPageSrc, /useAuthStore/);
    assert.doesNotMatch(aboutPageSrc, /dangerouslySetInnerHTML/);
    assert.match(aboutPageSrc, /target="_blank"/);
    assert.match(aboutPageSrc, /rel="noopener noreferrer"/);
    assert.match(aboutPageSrc, /View Source Code/);
    assert.match(aboutPageSrc, /Star on GitHub/);
    assert.match(aboutPageSrc, /max-w-\[640px\]/);
    assert.match(aboutPageSrc, /font-display/);

    const updatesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'components', 'about', 'UpdatesList.tsx'),
      'utf8',
    );
    assert.match(updatesSrc, /No new updates right now\./);
    assert.match(updatesSrc, /normalizeUpdates/);
    assert.match(updatesSrc, /isLoading/);
    assert.match(updatesSrc, /ErrorState/);
    assert.doesNotMatch(updatesSrc, /api\.github\.com/);
    assert.doesNotMatch(updatesSrc, /dangerouslySetInnerHTML/);

    assert.match(aboutPageSrc, /min-h-\[46px\]/);
    assert.match(aboutPageSrc, /touch-manipulation/);
    assert.match(aboutPageSrc, /width=\{96\}/);
    assert.match(aboutPageSrc, /height=\{96\}/);
  });

  it('deduplicates, drops incomplete entries, and sorts updates newest-first by publication date', () => {
    const normalized = normalizeUpdates([
      { id: 'u-old', title: 'Older', description: 'First', date: '2026-01-10', category: 'Fixes' },
      { id: 'u-bad', title: '   ', description: 'Missing title', date: '2026-12-01' },
      {
        id: 'u-new',
        title: 'Newer',
        description: 'Latest',
        date: '2026-12-15',
        category: 'Features',
      },
      { id: 'u-new', title: 'Duplicate', description: 'Should be ignored', date: '2026-12-20' },
      { id: 'u-invalid-date', title: 'Undated', description: 'No valid date', date: 'not-a-date' },
    ]);

    assert.deepEqual(
      normalized.map((e) => e.id),
      ['u-new', 'u-old', 'u-invalid-date'],
    );
    assert.equal(normalized[0].title, 'Newer');
  });
});

describe('Security Audit Hardening Regressions', () => {
  it('rejects oversized or malformed bearer tokens before calling Supabase Auth', async () => {
    const recorded = installSupabaseFetchMock();
    const env = makeEnv(createAllowAllLimiter());

    for (const badHeader of [`Bearer ${'a'.repeat(4097)}`, 'Bearer token with spaces', 'Bearer ']) {
      const resp = await handleApiRequest(
        new Request('https://taskboard-5w6.pages.dev/api/me', {
          headers: {
            authorization: badHeader,
            'cf-connecting-ip': '198.51.100.120',
          },
        }),
        env,
      );
      assert.equal(resp.status, 401);
    }
    assert.equal(
      recorded.some((r) => r.url.includes('/auth/v1/user')),
      false,
      'Malformed/oversized tokens must not hit Supabase Auth',
    );
  });

  it('requires an explicit id filter for PATCH on routines and routine_logs', async () => {
    installSupabaseFetchMock();
    const env = makeEnv(createAllowAllLimiter());
    const authHeaders = {
      authorization: 'Bearer token-user-a',
      'content-type': 'application/json',
      'cf-connecting-ip': '198.51.100.121',
    };

    const patchRoutines = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routines', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ name: 'Bulk rename' }),
      }),
      env,
    );
    assert.equal(patchRoutines.status, 400);

    const patchLogs = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ done: true }),
      }),
      env,
    );
    assert.equal(patchLogs.status, 400);
  });

  it('verifies local editable session SQL migration keeps verified leaderboard capped at original_seconds', () => {
    const sqlPath = path.resolve(
      process.cwd(),
      '..',
      'supabase',
      'migrations',
      '20261220000400_editable_study_sessions.sql',
    );
    if (fs.existsSync(sqlPath)) {
      const sql = fs.readFileSync(sqlPath, 'utf8');
      assert.match(sql, /study_history_manual_adjustments/);
      assert.match(
        sql,
        /revoke all on public\.study_history_manual_adjustments from public, anon, authenticated, service_role/i,
      );
      assert.match(sql, /v_verified_new := least\(p_duration_seconds, v_orig_secs\)/);
      assert.match(sql, /revoke all on function public\.tb_study_update_session_duration/i);
    }
  });
});
