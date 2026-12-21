import { requireAuthenticatedContext } from '../_lib/auth';
import { HttpError, toErrorResponse } from '../_lib/errors';
import { canonicalizePathname, parseJsonBody } from '../_lib/http';
import { getLeaderboard, validateLeaderboardQuery } from '../_lib/leaderboard';
import { enforcePreAuthLimits, enforceRateLimit, getTrustedClientIp } from '../_lib/rateLimit';
import { jsonResponse, noContentResponse } from '../_lib/responses';
import { computeRoutineAnalytics } from '../_lib/routines';
import { handleBootstrapRoute, handleProfileRoute } from '../_lib/routes/profile';
import { handleRestProxyRoute } from '../_lib/routes/rest';
import { handleStudyRoute } from '../_lib/routes/study';
import { handleTaskItemRoute, handleTasksCollectionRoute } from '../_lib/routes/tasks';
import { checkDatabaseReadiness } from '../_lib/supabase';
import type { Env } from '../_lib/types';

export { parseJsonBody };

function isKnownAuthenticatedRoute(pathname: string): boolean {
  return (
    pathname === '/api/me' ||
    pathname === '/api/bootstrap' ||
    pathname === '/api/tasks' ||
    pathname.startsWith('/api/tasks/') ||
    pathname === '/api/study/sync' ||
    pathname === '/api/study/sessions' ||
    pathname.startsWith('/api/study/sessions/') ||
    pathname === '/api/study/reset' ||
    pathname === '/api/routines/analytics' ||
    pathname.startsWith('/api/rest/')
  );
}

function preAuthCategoryForPath(pathname: string): string {
  if (pathname.startsWith('/api/leaderboard')) return 'leaderboard';
  if (pathname === '/api/ready') return 'ready';
  if (pathname === '/api/health') return 'health';
  return 'api';
}

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    // Pre-authentication IP rate limits run before any expensive parsing or auth work
    const rawPathPart =
      request.url.replace(/^[a-z]+:\/\/[^/?#]*/i, '').split(/[?#]/)[0] || url.pathname;
    let rawPathname: string;
    try {
      rawPathname = canonicalizePathname(rawPathPart);
    } catch (err) {
      await enforceRateLimit(env, {
        policy: 'abuse',
        identity: getTrustedClientIp(request),
        category: 'malformed_path',
      });
      throw err;
    }

    const clientIp = await enforcePreAuthLimits(request, env, preAuthCategoryForPath(rawPathname));

    if (method === 'OPTIONS') {
      return noContentResponse();
    }

    // 1. Public liveness (never touches DB)
    if (rawPathname === '/api/health') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      return jsonResponse({ ok: true, status: 'alive' });
    }

    // 2. Public readiness (strictly rate-limited + short-lived isolate cache)
    if (rawPathname === '/api/ready') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, { policy: 'ready', identity: clientIp, category: 'ready' });
      const connected = await checkDatabaseReadiness(env);
      return jsonResponse(
        connected ? { ok: true, status: 'ready' } : { ok: false, status: 'unavailable' },
        connected ? 200 : 503,
      );
    }

    // 3. Public read-only verified leaderboard (no Bearer token required; IP rate-limited)
    if (rawPathname === '/api/leaderboard') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, {
        policy: 'leaderboard',
        identity: clientIp,
        category: 'leaderboard_ip',
      });
      const dateParam = validateLeaderboardQuery(url.searchParams);
      const rows = await getLeaderboard(env, dateParam);
      return jsonResponse(rows, 200, {
        'cache-control': 'public, max-age=30, stale-while-revalidate=30',
      });
    }

    // 4. Reject unknown routes under abuse limiter before calling Supabase Auth
    if (!isKnownAuthenticatedRoute(rawPathname)) {
      await enforceRateLimit(env, {
        policy: 'abuse',
        identity: clientIp,
        category: 'unknown_route',
      });
      throw new HttpError(404, 'API route not found');
    }

    // 5. Protect Supabase Auth verification and profile initialization against token-spam
    await enforceRateLimit(env, { policy: 'auth_verify', identity: clientIp, category: 'auth' });

    // 6. All remaining routes require a verified Supabase session
    const { profile } = await requireAuthenticatedContext(request, env);
    const userIdKey = String(profile.id);

    if (rawPathname === '/api/me') {
      return await handleProfileRoute(request, env, profile, method, userIdKey);
    }

    if (rawPathname === '/api/bootstrap') {
      return await handleBootstrapRoute(env, profile, method, userIdKey);
    }

    if (rawPathname === '/api/tasks') {
      return await handleTasksCollectionRoute(request, env, profile, method, userIdKey);
    }

    if (rawPathname.startsWith('/api/tasks/')) {
      return await handleTaskItemRoute(request, env, profile, method, userIdKey, rawPathname);
    }

    const studyResponse = await handleStudyRoute(
      request,
      env,
      profile,
      method,
      userIdKey,
      rawPathname,
      url,
    );
    if (studyResponse) {
      return studyResponse;
    }

    if (rawPathname === '/api/routines/analytics') {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
      await enforceRateLimit(env, {
        policy: 'expensive',
        identity: userIdKey,
        category: 'routine_analytics',
      });
      const result = await computeRoutineAnalytics(
        env,
        profile.id,
        url.searchParams.get('month'),
        url.searchParams.get('year'),
      );
      return jsonResponse(result);
    }

    if (rawPathname.startsWith('/api/rest/')) {
      return await handleRestProxyRoute(
        request,
        env,
        profile,
        method,
        userIdKey,
        clientIp,
        rawPathname,
        url,
      );
    }

    throw new HttpError(404, 'API route not found');
  } catch (err) {
    return toErrorResponse(err, 'pages-api');
  }
}

export const onRequest: PagesFunction<Env> = async (context) => {
  return handleApiRequest(context.request, context.env);
};
