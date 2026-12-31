import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  ALLOWED_REST_ORDER_COLUMNS,
  ALLOWED_REST_SELECT_COLUMNS,
  restrictedParams,
  restrictedPostParams,
  validateRoutineLogCreate,
  validateRoutineLogPatch,
} from '../functions/_lib/validation';
import { handleApiRequest } from '../functions/api/[[path]]';
import type { Env, UserProfile } from '../functions/_lib/types';
import {
  applyRoutineLogUpdate,
  buildMonthDays,
  getMonthRange,
  makeHabitCellKey,
  normalizeHabitName,
  parseYearMonthFromDateKey,
  rollbackRoutineLogUpdate,
  shiftYearMonth,
} from '../src/lib/habits';
import { routinesService } from '../src/services/routines.service';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function createAllowAllLimiter(): Fetcher {
  return {
    fetch: async () =>
      new Response(JSON.stringify({ allowed: true, retryAfter: 0 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
  } as Fetcher;
}

function makeEnv(): Env {
  return {
    SUPABASE_URL: 'https://test-project.supabase.co',
    SUPABASE_ANON_KEY: 'anon-test-key',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test_placeholder_00000000',
    APP_TIMEZONE: 'Asia/Kolkata',
    RATE_LIMITER: createAllowAllLimiter(),
  };
}

const USER_A: UserProfile = {
  id: '00000000-0000-4000-8000-00000000000a',
  auth_id: 'auth-a',
  name: 'User A',
  email: 'a@example.com',
};

const ROUTINE_A_ID = '11111111-1111-4111-8111-11111111111a';
const ROUTINE_B_ID = '22222222-2222-4222-8222-22222222222b';

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function installStatefulHabitMock(options?: {
  forcePostError?: { status: number; body: Record<string, unknown> };
}) {
  const recorded: RecordedRequest[] = [];
  const routines = [
    { id: ROUTINE_A_ID, user_id: USER_A.id, name: 'Read', icon: 'R', order: 0 },
    { id: ROUTINE_B_ID, user_id: 'other-user-id', name: 'Other', icon: 'O', order: 0 },
  ];
  // In-memory store keyed by (user_id, routine_id, date), mirroring UNIQUE (user_id, routine_id, date)
  const logStore = new Map<
    string,
    { id: string; user_id: string; routine_id: string; date: string; done: boolean }
  >();

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(rawUrl);
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === 'string' ? init.body : '';

    if (url.pathname === '/auth/v1/user') {
      return new Response(
        JSON.stringify({ id: USER_A.auth_id, email: USER_A.email, user_metadata: {} }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    recorded.push({ url: url.toString(), method, headers, body });

    if (url.pathname.endsWith('/rest/v1/users')) {
      return new Response(JSON.stringify([USER_A]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.pathname.endsWith('/rest/v1/routines') && method === 'GET') {
      const userFilter = url.searchParams.get('user_id');
      const idFilter = url.searchParams.get('id');
      const owned = routines.filter((r) => {
        if (userFilter && `eq.${r.user_id}` !== userFilter) return false;
        if (idFilter?.startsWith('in.(') && idFilter.endsWith(')')) {
          const ids = idFilter.slice(4, -1).split(',');
          if (!ids.includes(r.id)) return false;
        }
        return true;
      });
      return new Response(JSON.stringify(owned), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.pathname.endsWith('/rest/v1/routine_logs') && method === 'POST') {
      // Simulate real PostgreSQL rejecting unknown column `created_at`
      const selectParam = url.searchParams.get('select') ?? '';
      if (selectParam.split(',').includes('created_at')) {
        return new Response(
          JSON.stringify({
            code: '42703',
            message: 'column routine_logs.created_at does not exist',
          }),
          { status: 400, headers: { 'content-type': 'application/json' } },
        );
      }
      if (options?.forcePostError) {
        return new Response(JSON.stringify(options.forcePostError.body), {
          status: options.forcePostError.status,
          headers: { 'content-type': 'application/json' },
        });
      }
      const parsed = JSON.parse(body) as {
        user_id: string;
        routine_id: string;
        date: string;
        done: boolean;
      };
      const prefer = headers.get('prefer') ?? '';
      const onConflict = url.searchParams.get('on_conflict') ?? '';
      const key = `${parsed.user_id}::${parsed.routine_id}::${parsed.date}`;

      if (logStore.has(key) && !prefer.includes('resolution=merge-duplicates')) {
        return new Response(JSON.stringify({ code: '23505', message: 'duplicate key value' }), {
          status: 409,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (
        prefer.includes('resolution=merge-duplicates') &&
        onConflict !== 'user_id,routine_id,date'
      ) {
        return new Response(
          JSON.stringify({ code: '42P10', message: 'missing on_conflict target' }),
          { status: 400, headers: { 'content-type': 'application/json' } },
        );
      }

      const row = {
        id: logStore.get(key)?.id ?? `log-${logStore.size + 1}`,
        user_id: parsed.user_id,
        routine_id: parsed.routine_id,
        date: parsed.date,
        done: parsed.done,
      };
      logStore.set(key, row);
      return new Response(JSON.stringify([row]), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.pathname.endsWith('/rest/v1/routine_logs') && method === 'GET') {
      const userFilter = url.searchParams.get('user_id');
      const rows = [...logStore.values()].filter((r) => `eq.${r.user_id}` === userFilter);
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  };

  return { recorded, logStore };
}

describe('Habit Completion Persistence: Schema & Validation', () => {
  it('excludes non-existent created_at from routine_logs select/order allowlists', () => {
    assert.equal(ALLOWED_REST_SELECT_COLUMNS.routine_logs.has('created_at'), false);
    assert.equal(ALLOWED_REST_ORDER_COLUMNS.routine_logs.has('created_at'), false);
    assert.deepEqual([...ALLOWED_REST_SELECT_COLUMNS.routine_logs].sort(), [
      'date',
      'done',
      'id',
      'routine_id',
      'user_id',
    ]);
  });

  it('separates POST params from GET/PATCH/DELETE filter params', () => {
    const getParams = restrictedParams('routine_logs', new URLSearchParams(), USER_A);
    assert.ok(getParams.some(([k, v]) => k === 'user_id' && v === `eq.${USER_A.id}`));
    const getSelect = getParams.find(([k]) => k === 'select')?.[1] ?? '';
    assert.equal(getSelect.includes('created_at'), false);

    const postParams = restrictedPostParams('routine_logs', new URLSearchParams());
    assert.equal(
      postParams.some(([k]) => k === 'user_id'),
      false,
      'POST must not forward user_id=eq.* filter param',
    );
    const postSelect = postParams.find(([k]) => k === 'select')?.[1] ?? '';
    assert.equal(postSelect.includes('created_at'), false);

    assert.throws(() =>
      restrictedPostParams('routine_logs', new URLSearchParams('user_id=eq.evil')),
    );
    assert.throws(() =>
      restrictedPostParams('routine_logs', new URLSearchParams('on_conflict=id')),
    );
    assert.throws(() => restrictedPostParams('routine_logs', new URLSearchParams('limit=5')));
    assert.throws(() =>
      restrictedPostParams('routine_logs', new URLSearchParams('select=created_at')),
    );
  });

  it('validates routine_logs create and patch payloads strictly', () => {
    assert.deepEqual(
      validateRoutineLogCreate({ routine_id: ROUTINE_A_ID, date: '2024-02-29', done: true }),
      { routine_id: ROUTINE_A_ID, date: '2024-02-29', done: true },
    );
    assert.throws(() =>
      validateRoutineLogCreate({ routine_id: ROUTINE_A_ID, date: '2026-02-29', done: true }),
    );
    assert.throws(() =>
      validateRoutineLogCreate({ routine_id: 'bad/id', date: '2026-12-20', done: true }),
    );
    assert.throws(() =>
      validateRoutineLogCreate({ routine_id: ROUTINE_A_ID, date: '2026-12-20', done: 'yes' }),
    );
    assert.throws(() =>
      validateRoutineLogCreate({
        routine_id: ROUTINE_A_ID,
        date: '2026-12-20',
        done: true,
        user_id: 'forged',
      }),
    );
    assert.deepEqual(validateRoutineLogPatch({ done: false }), { done: false });
    assert.throws(() => validateRoutineLogPatch({ done: 1 }));
  });
});

describe('Habit Completion Persistence: End-to-End Upsert & Ownership', () => {
  it('inserts, updates true->false, and avoids duplicates with clean PostgREST upsert params', async () => {
    const { recorded, logStore } = installStatefulHabitMock();
    const env = makeEnv();
    const headers = {
      authorization: 'Bearer token-a',
      'content-type': 'application/json',
      'x-upsert': 'true',
      'cf-connecting-ip': '203.0.113.55',
    };

    // First-time completion (INSERT path)
    const r1 = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers,
        body: JSON.stringify({ routine_id: ROUTINE_A_ID, date: '2026-12-31', done: true }),
      }),
      env,
    );
    assert.equal(r1.status, 200);
    const body1 = (await r1.json()) as Array<{ routine_id: string; date: string; done: boolean }>;
    assert.equal(body1.length, 1);
    assert.equal(body1[0].done, true);
    assert.equal(logStore.size, 1);

    const postReq = recorded.find(
      (r) => r.method === 'POST' && r.url.includes('/rest/v1/routine_logs'),
    );
    assert.ok(postReq);
    const upstreamUrl = new URL(postReq.url);
    assert.equal(upstreamUrl.searchParams.get('on_conflict'), 'user_id,routine_id,date');
    assert.equal(upstreamUrl.searchParams.has('user_id'), false);
    assert.equal((upstreamUrl.searchParams.get('select') ?? '').includes('created_at'), false);
    assert.equal(
      postReq.headers.get('prefer'),
      'resolution=merge-duplicates,return=representation',
    );
    assert.equal(JSON.parse(postReq.body).user_id, USER_A.id);

    // Toggle back to incomplete (UPDATE path on same conflict key)
    const r2 = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers,
        body: JSON.stringify({ routine_id: ROUTINE_A_ID, date: '2026-12-31', done: false }),
      }),
      env,
    );
    assert.equal(r2.status, 200);
    const body2 = (await r2.json()) as Array<{ done: boolean }>;
    assert.equal(body2[0].done, false);
    assert.equal(logStore.size, 1, 'Repeated upsert must not create duplicate rows');

    // Repeated true upsert remains idempotent
    const r3 = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers,
        body: JSON.stringify({ routine_id: ROUTINE_A_ID, date: '2026-12-31', done: true }),
      }),
      env,
    );
    assert.equal(r3.status, 200);
    assert.equal(logStore.size, 1);

    // Cross-account routine ID rejected with 403
    const cross = await handleApiRequest(
      new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers,
        body: JSON.stringify({ routine_id: ROUTINE_B_ID, date: '2026-12-31', done: true }),
      }),
      env,
    );
    assert.equal(cross.status, 403);
  });

  it('maps PostgREST 42P10 (missing unique constraint) and 42703 safely to 503 without leaking SQL', async () => {
    for (const pgCode of ['42P10', '42703', 'PGRST204']) {
      installStatefulHabitMock({
        forcePostError: {
          status: 400,
          body: { code: pgCode, message: 'SECRET INTERNAL SQL DETAILS' },
        },
      });
      const resp = await handleApiRequest(
        new Request('https://taskboard-5w6.pages.dev/api/rest/routine_logs', {
          method: 'POST',
          headers: {
            authorization: 'Bearer token-a',
            'content-type': 'application/json',
            'x-upsert': 'true',
            'cf-connecting-ip': '203.0.113.56',
          },
          body: JSON.stringify({ routine_id: ROUTINE_A_ID, date: '2026-12-31', done: true }),
        }),
        makeEnv(),
      );
      assert.equal(resp.status, 503);
      const text = await resp.text();
      assert.equal(text.includes('SECRET'), false);
    }
  });
});

describe('Habit Completion Frontend Helpers & Service Contract', () => {
  it('requests explicit safe columns in routinesService.toggleLog', async () => {
    let seenUrl = '';
    let seenUpsert = '';
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      seenUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : '';
      seenUpsert = new Headers(init?.headers).get('x-upsert') ?? '';
      return new Response(
        JSON.stringify([{ routine_id: ROUTINE_A_ID, date: '2026-12-31', done: true }]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const rows = await routinesService.toggleLog({
      routine_id: ROUTINE_A_ID,
      date: '2026-12-31',
      done: true,
    });
    assert.equal(seenUrl, '/api/rest/routine_logs?select=routine_id%2Cdate%2Cdone');
    assert.equal(seenUpsert, 'true');
    assert.equal(rows[0].done, true);
  });

  it('removes phantom optimistic rows on rollback while preserving unrelated cells', () => {
    const initial = [{ routine_id: ROUTINE_A_ID, date: '2026-12-10', done: true }];

    // Case 1: absent cell toggled true -> failure must REMOVE the synthetic row
    const opt1 = applyRoutineLogUpdate(initial, ROUTINE_A_ID, '2026-12-31', true);
    assert.equal(opt1.previousEntry, undefined);
    assert.equal(opt1.next.length, 2);

    // Simulate concurrent toggle on a different cell succeeding meanwhile
    const opt2 = applyRoutineLogUpdate(opt1.next, ROUTINE_A_ID, '2026-12-20', true);
    assert.equal(opt2.next.length, 3);

    const rolled1 = rollbackRoutineLogUpdate(
      opt2.next,
      ROUTINE_A_ID,
      '2026-12-31',
      opt1.previousEntry,
    );
    assert.equal(rolled1.length, 2);
    assert.equal(
      rolled1.some((r) => r.date === '2026-12-31'),
      false,
      'Absent cell must be removed on rollback, not left as done:false',
    );
    assert.equal(rolled1.find((r) => r.date === '2026-12-20')?.done, true);

    // Case 2: existing cell toggled false -> failure must restore exact previous row
    const opt3 = applyRoutineLogUpdate(initial, ROUTINE_A_ID, '2026-12-10', false);
    assert.deepEqual(opt3.previousEntry, initial[0]);
    const rolled3 = rollbackRoutineLogUpdate(
      opt3.next,
      ROUTINE_A_ID,
      '2026-12-10',
      opt3.previousEntry,
    );
    assert.deepEqual(rolled3, initial);
  });

  it('handles calendar boundaries, leap years, and habit input helpers cleanly', () => {
    assert.deepEqual(getMonthRange(2024, 2), {
      start: '2024-02-01',
      end: '2024-02-29',
      daysInMonth: 29,
    });
    assert.equal(buildMonthDays(2026, 2).length, 28);
    assert.deepEqual(shiftYearMonth(2026, 12, 1), { year: 2027, month: 1 });
    assert.deepEqual(parseYearMonthFromDateKey('2026-12-31'), { year: 2026, month: 12 });
    assert.equal(makeHabitCellKey(2026, 12, 'r1', '2026-12-31'), '2026-12::r1::2026-12-31');
    assert.equal(normalizeHabitName('   ').ok, false);
    assert.deepEqual(normalizeHabitName('  Stretch  '), { ok: true, value: 'Stretch' });

    const routinesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'features', 'habits', 'RoutinesPage.tsx'),
      'utf8',
    );
    assert.match(routinesSrc, /applyRoutineLogUpdate/);
    assert.match(routinesSrc, /rollbackRoutineLogUpdate/);
    assert.match(routinesSrc, /parseYearMonthFromDateKey\(dateStr\)/);
  });
});
