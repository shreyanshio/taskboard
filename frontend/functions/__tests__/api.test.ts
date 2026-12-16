import { describe, expect, it, vi, beforeEach } from 'vitest';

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

const TEST_ENV: Env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-secret',
  APP_TIMEZONE: 'Asia/Kolkata',
};

const PROFILE = {
  id: 42,
  auth_id: 'auth-uuid-1',
  name: 'Maya Lin',
  email: 'maya@example.com',
  study_subjects: [],
  study_timer: null,
  today_study_seconds: 0,
  total_study_seconds: 0,
};

function makeFetchMock(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    return Promise.resolve(handler(url, init));
  }) as unknown as typeof fetch;
}

describe('Cloudflare Pages Functions API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: 'auth-uuid-1',
          email: 'maya@example.com',
          user_metadata: { name: 'Maya Lin' },
        },
      },
      error: null,
    });
  });

  it('serves /api/health and /api/ready without exposing secrets', async () => {
    globalThis.fetch = makeFetchMock(() => new Response(JSON.stringify([{ id: 42 }]), { status: 200 }));

    const h = await handleApiRequest(new Request('https://taskboard.pages.dev/api/health'), TEST_ENV);
    expect(h.status).toBe(200);
    expect(await h.json()).toEqual({ ok: true, status: 'alive' });

    const r = await handleApiRequest(new Request('https://taskboard.pages.dev/api/ready'), TEST_ENV);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, status: 'ready', database: 'connected' });

    globalThis.fetch = makeFetchMock(() => Promise.reject(new Error('secret-connection-error')));
    const rFail = await handleApiRequest(new Request('https://taskboard.pages.dev/api/ready'), TEST_ENV);
    expect(rFail.status).toBe(503);
    const bodyText = await rFail.text();
    expect(bodyText).not.toContain('secret-connection-error');
    expect(bodyText).not.toContain('test-service-role-secret');
  });

  it('rejects unauthenticated requests with 401 across protected endpoints', async () => {
    for (const path of ['/api/me', '/api/bootstrap', '/api/tasks', '/api/routines/analytics', '/api/leaderboard', '/api/rest/tasks']) {
      const res = await handleApiRequest(new Request(`https://taskboard.pages.dev${path}`), TEST_ENV);
      expect(res.status).toBe(401);
    }
  });

  it('returns profile on /api/me stripping legacy telegram fields', async () => {
    globalThis.fetch = makeFetchMock((url) => {
      if (url.includes('/rest/v1/users')) {
        return new Response(
          JSON.stringify([{ ...PROFILE, telegram_username: 'legacy_tg', telegram_chat_id: '12345' }]),
          { status: 200 },
        );
      }
      return new Response('[]', { status: 200 });
    });

    const res = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/me', {
        headers: { authorization: 'Bearer valid-token' },
      }),
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as Record<string, unknown>;
    expect(data.name).toBe('Maya Lin');
    expect(data.telegram_username).toBeUndefined();
    expect(data.telegram_chat_id).toBeUndefined();
  });

  it('enforces user_id scoping, blocks protected fields, and preserves duplicate date filters on /api/rest/:table', async () => {
    let capturedUrl = '';
    let capturedBody = '';
    globalThis.fetch = makeFetchMock((url, init) => {
      if (url.includes('/rest/v1/users')) {
        return new Response(JSON.stringify([PROFILE]), { status: 200 });
      }
      capturedUrl = url;
      capturedBody = String(init?.body ?? '');
      return new Response(JSON.stringify([]), { status: 200 });
    });

    // Duplicate date bounds & user_id override prevention on GET
    const getLogs = await handleApiRequest(
      new Request(
        'https://taskboard.pages.dev/api/rest/routine_logs?date=gte.2026-12-01&date=lte.2026-12-31&user_id=eq.999',
        { headers: { authorization: 'Bearer valid-token' } },
      ),
      TEST_ENV,
    );
    expect(getLogs.status).toBe(200);
    expect(capturedUrl).toContain('date=gte.2026-12-01');
    expect(capturedUrl).toContain('date=lte.2026-12-31');
    expect(capturedUrl).toContain('user_id=eq.42');
    expect(capturedUrl).not.toContain('user_id=eq.999');

    // Protected field injection blocked on PATCH users
    const badPatch = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/users', {
        method: 'PATCH',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ auth_id: 'hijack' }),
      }),
      TEST_ENV,
    );
    expect(badPatch.status).toBe(422);

    // Client-supplied user_id overwritten on POST tasks
    const createTask = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/tasks', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ user_id: 999, title: 'Read chapter 1', date: '2026-12-16' }),
      }),
      TEST_ENV,
    );
    expect(createTask.status).toBe(200);
    expect(JSON.parse(capturedBody).user_id).toBe(42);

    // Disallowed table & read-only leaderboard
    const forbiddenTbl = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/telegram_login_tokens', {
        headers: { authorization: 'Bearer valid-token' },
      }),
      TEST_ENV,
    );
    expect(forbiddenTbl.status).toBe(403);

    const roLb = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/rest/leaderboard_view', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token' },
        body: '{}',
      }),
      TEST_ENV,
    );
    expect(roLb.status).toBe(405);
  });

  it('computes /api/routines/analytics and handles unknown routes & invalid methods', async () => {
    globalThis.fetch = makeFetchMock((url) => {
      if (url.includes('/rest/v1/users')) return new Response(JSON.stringify([PROFILE]), { status: 200 });
      if (url.includes('/rest/v1/routines')) {
        return new Response(JSON.stringify([{ id: 1, name: 'Read', icon: 'R', order: 0 }]), { status: 200 });
      }
      if (url.includes('/rest/v1/routine_logs')) {
        return new Response(JSON.stringify([{ routine_id: 1, date: '2026-12-16', done: true }]), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    });

    const analytics = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/routines/analytics?month=12&year=2026', {
        headers: { authorization: 'Bearer valid-token' },
      }),
      TEST_ENV,
    );
    expect(analytics.status).toBe(200);
    const json = (await analytics.json()) as { routines: Array<{ days_done: number }> };
    expect(json.routines[0].days_done).toBe(1);

    const unknown = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/does-not-exist', {
        headers: { authorization: 'Bearer valid-token' },
      }),
      TEST_ENV,
    );
    expect(unknown.status).toBe(404);

    const badMethod = await handleApiRequest(
      new Request('https://taskboard.pages.dev/api/health', { method: 'POST' }),
      TEST_ENV,
    );
    expect(badMethod.status).toBe(405);
  });
});
