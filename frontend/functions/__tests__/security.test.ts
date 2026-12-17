import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUser = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}));

import { handleApiRequest } from '../api/[[path]]';
import type { Env } from '../_lib/types';
import { sanitizeImageUrl } from '../../src/lib/url';

const TEST_ENV: Env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-secret',
  APP_TIMEZONE: 'Asia/Kolkata',
};

const USER_A = {
  id: 1,
  auth_id: 'auth-user-a',
  name: 'User A',
  email: 'a@example.com',
  avatar_url: 'https://example.com/a.png',
  study_subjects: [],
  study_timer: null,
  today_study_seconds: 0,
  total_study_seconds: 0,
};

const USER_B = {
  id: 2,
  auth_id: 'auth-user-b',
  name: 'User B',
  email: 'b@example.com',
  avatar_url: 'https://example.com/b.png',
  study_subjects: [],
  study_timer: null,
  today_study_seconds: 0,
  total_study_seconds: 0,
};

function authAs(user: typeof USER_A | typeof USER_B) {
  mockGetUser.mockImplementation(async (token: string) => {
    if (token === `token-${user.auth_id}`) {
      return {
        data: {
          user: {
            id: user.auth_id,
            email: user.email,
            user_metadata: { name: user.name },
          },
        },
        error: null,
      };
    }
    return { data: { user: null }, error: new Error('Invalid token') };
  });
}

function makeStatefulStoreFetch() {
  const tasks = [
    { id: 101, user_id: 1, title: 'User A secret task', date: '2026-12-17', done: false },
    { id: 102, user_id: 2, title: 'User B own task', date: '2026-12-17', done: false },
  ];
  const routines = [{ id: 500, user_id: 1, name: 'User A Routine', icon: 'R', order: 0 }];

  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const url = new URL(urlStr);
    const method = (init?.method || 'GET').toUpperCase();
    const table = url.pathname.replace('/rest/v1/', '');

    if (table === 'users') {
      const authIdFilter = url.searchParams.get('auth_id');
      const idFilter = url.searchParams.get('id');
      if (authIdFilter === 'eq.auth-user-a' || idFilter === 'eq.1') {
        return new Response(JSON.stringify([USER_A]), { status: 200 });
      }
      if (authIdFilter === 'eq.auth-user-b' || idFilter === 'eq.2') {
        return new Response(JSON.stringify([USER_B]), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    }

    if (table === 'tasks') {
      const userFilter = url.searchParams.get('user_id');
      const idFilter = url.searchParams.get('id');
      const ownerId = userFilter?.startsWith('eq.') ? Number(userFilter.slice(3)) : null;
      const targetId = idFilter?.startsWith('eq.') ? Number(idFilter.slice(3)) : null;

      if (method === 'GET') {
        const matched = tasks.filter(
          (t) => (ownerId === null || t.user_id === ownerId) && (targetId === null || t.id === targetId),
        );
        return new Response(JSON.stringify(matched), { status: 200 });
      }
      if (method === 'PATCH') {
        const matched = tasks.filter((t) => t.user_id === ownerId && t.id === targetId);
        return new Response(JSON.stringify(matched), { status: 200 });
      }
      if (method === 'POST') {
        const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify([{ id: 999, ...body }]), { status: 200 });
      }
      if (method === 'DELETE') {
        return new Response('', { status: 204 });
      }
    }

    if (table === 'routines') {
      const userFilter = url.searchParams.get('user_id');
      const idFilter = url.searchParams.get('id');
      const ownerId = userFilter?.startsWith('eq.') ? Number(userFilter.slice(3)) : null;
      const inIds = idFilter?.startsWith('in.(')
        ? idFilter
            .slice(4, -1)
            .split(',')
            .map(Number)
        : null;
      const matched = routines.filter(
        (r) => (ownerId === null || r.user_id === ownerId) && (!inIds || inIds.includes(r.id)),
      );
      return new Response(JSON.stringify(matched), { status: 200 });
    }

    if (table === 'routine_logs' && method === 'POST') {
      const body = JSON.parse(String(init?.body || '{}'));
      return new Response(JSON.stringify(Array.isArray(body) ? body : [body]), { status: 200 });
    }

    return new Response('[]', { status: 200 });
  }) as unknown as typeof fetch;
}

describe('Security Hardening & Two-User IDOR Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('prevents User B from reading, updating, or deleting User A tasks (IDOR/BOLA)', async () => {
    authAs(USER_B);
    const fetchMock = makeStatefulStoreFetch();
    globalThis.fetch = fetchMock;

    // Attempt to tamper with user_id query param on /api/rest/tasks
    const getRes = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/tasks?user_id=eq.1&id=eq.101', {
        headers: { authorization: 'Bearer token-auth-user-b' },
      }),
      TEST_ENV,
    );
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual([]);

    // Attempt to PATCH User A's task 101 via /api/tasks/101
    const patchRes = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/tasks/101', {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: 'Hacked' }),
      }),
      TEST_ENV,
    );
    expect(patchRes.status).toBe(404);

    // Verify DELETE /api/tasks/101 scopes PostgREST query to User B (user_id=eq.2)
    await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/tasks/101', {
        method: 'DELETE',
        headers: { authorization: 'Bearer token-auth-user-b' },
      }),
      TEST_ENV,
    );
    const deleteCallUrl = String((fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[0]);
    expect(deleteCallUrl).toContain('user_id=eq.2');
    expect(deleteCallUrl).toContain('id=eq.101');
  });

  it('prevents nested-resource IDOR when User B posts routine_logs for User A routine_id', async () => {
    globalThis.fetch = makeStatefulStoreFetch();

    // User B tries to log User A's routine 500
    authAs(USER_B);
    const resB = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ routine_id: 500, date: '2026-12-17', done: true }),
      }),
      TEST_ENV,
    );
    expect(resB.status).toBe(403);

    // User A logging own routine 500 succeeds
    authAs(USER_A);
    const resA = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/routine_logs', {
        method: 'POST',
        headers: {
          authorization: 'Bearer token-auth-user-a',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ routine_id: 500, date: '2026-12-17', done: true }),
      }),
      TEST_ENV,
    );
    expect(resA.status).toBe(200);
  });

  it('blocks PostgREST query parameter & filter injection', async () => {
    authAs(USER_B);
    globalThis.fetch = makeStatefulStoreFetch();

    // Reject arbitrary `or` parameter
    const orRes = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/tasks?or=(user_id.eq.1,id.eq.101)', {
        headers: { authorization: 'Bearer token-auth-user-b' },
      }),
      TEST_ENV,
    );
    expect(orRes.status).toBe(400);

    // Reject non-allowlisted select column on users
    const selectRes = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/users?select=id,telegram_chat_id', {
        headers: { authorization: 'Bearer token-auth-user-b' },
      }),
      TEST_ENV,
    );
    expect(selectRes.status).toBe(400);

    // Reject excessive limit
    const limitRes = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/tasks?limit=999999', {
        headers: { authorization: 'Bearer token-auth-user-b' },
      }),
      TEST_ENV,
    );
    expect(limitRes.status).toBe(400);

    // Reject malformed task ID containing PostgREST operators
    const badTaskId = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/tasks/101,or(id.eq.1)', {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: 'Test' }),
      }),
      TEST_ENV,
    );
    expect(badTaskId.status).toBe(400);

    // Reject invalid leaderboard date
    const badDate = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/leaderboard?date=2026-01-01;DROP', {
        headers: { authorization: 'Bearer token-auth-user-b' },
      }),
      TEST_ENV,
    );
    expect(badDate.status).toBe(422);
  });

  it('prevents mass assignment on /api/me, /api/rest/users, and /api/rest/tasks', async () => {
    authAs(USER_B);
    globalThis.fetch = makeStatefulStoreFetch();

    const meMass = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/me', {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ xp_total: 99999, current_level: 50 }),
      }),
      TEST_ENV,
    );
    expect(meMass.status).toBe(422);

    const restUsersMass = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/users', {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ xp_total: 99999 }),
      }),
      TEST_ENV,
    );
    expect(restUsersMass.status).toBe(422);

    // Spoofed user_id in POST /api/rest/tasks is overwritten to User B (id=2)
    const spoofTask = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/tasks', {
        method: 'POST',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ user_id: 1, title: 'Spoof attempt', date: '2026-12-17' }),
      }),
      TEST_ENV,
    );
    expect(spoofTask.status).toBe(200);
    const created = (await spoofTask.json()) as Array<{ user_id: number }>;
    expect(created[0].user_id).toBe(2);
  });

  it('blocks unsafe URL schemes in avatar_url and sanitizeImageUrl', async () => {
    authAs(USER_B);
    globalThis.fetch = makeStatefulStoreFetch();

    for (const badUrl of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)']) {
      const res = await handleApiRequest(
        new Request('https://taskboard.pages.dev/api/me', {
          method: 'PATCH',
          headers: {
            authorization: 'Bearer token-auth-user-b',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ avatar_url: badUrl }),
        }),
        TEST_ENV,
      );
      expect(res.status).toBe(422);
      expect(sanitizeImageUrl(badUrl)).toBeNull();
    }

    expect(sanitizeImageUrl('https://cdn.example.com/u/avatar.png')).toBe(
      'https://cdn.example.com/u/avatar.png',
    );
  });

  it('includes security headers on API responses and rejects oversized payloads', async () => {
    const res = await handleApiRequest(new Request('https://taskboard.pages.dev/api/health'), TEST_ENV);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('cache-control')).toContain('no-store');

    authAs(USER_B);
    globalThis.fetch = makeStatefulStoreFetch();
    const hugeBody = JSON.stringify({ title: 'a'.repeat(70_000), date: '2026-12-17' });
    const bigRes = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/tasks', {
        method: 'POST',
        headers: {
          authorization: 'Bearer token-auth-user-b',
          'content-type': 'application/json',
        },
        body: hugeBody,
      }),
      TEST_ENV,
    );
    expect(bigRes.status).toBe(413);
  });
});
