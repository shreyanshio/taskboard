import { HttpError } from '../errors';
import { decodeSegmentSafe, parseJsonBody } from '../http';
import { enforceRateLimit } from '../rateLimit';
import { jsonResponse } from '../responses';
import {
  heartbeatStudySession,
  listStudySessions,
  resetStudyDay,
  startStudySession,
  stopStudySession,
  syncStudyMetadata,
  updateStudySessionDuration,
} from '../study';
import type { Env, UserProfile } from '../types';

export async function handleStudyRoute(
  request: Request,
  env: Env,
  profile: UserProfile,
  method: string,
  userIdKey: string,
  rawPathname: string,
  url: URL,
): Promise<Response | null> {
  if (rawPathname === '/api/study/sessions') {
    if (method !== 'GET') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, {
      policy: 'read',
      identity: userIdKey,
      category: 'study_sessions',
    });
    return jsonResponse(await listStudySessions(env, profile, url.searchParams.get('limit')));
  }

  if (rawPathname === '/api/study/sessions/start') {
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
    const raw = await parseJsonBody(request);
    return jsonResponse(await startStudySession(env, profile, raw));
  }

  if (rawPathname === '/api/study/sessions/heartbeat') {
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
    const raw = await parseJsonBody(request);
    return jsonResponse(await heartbeatStudySession(env, profile, raw));
  }

  if (rawPathname === '/api/study/sessions/stop') {
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
    const raw = await parseJsonBody(request);
    return jsonResponse(await stopStudySession(env, profile, raw));
  }

  if (rawPathname.startsWith('/api/study/sessions/')) {
    const rawSessionId = decodeSegmentSafe(
      rawPathname.slice('/api/study/sessions/'.length),
      'study session',
    );
    if (method !== 'PATCH') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
    const raw = await parseJsonBody(request);
    return jsonResponse(await updateStudySessionDuration(env, profile, rawSessionId, raw));
  }

  if (rawPathname === '/api/study/reset') {
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
    const raw = await parseJsonBody(request);
    return jsonResponse(await resetStudyDay(env, profile, raw));
  }

  // Subject metadata sync (never trusts client secs or started_at)
  if (rawPathname === '/api/study/sync') {
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
    await enforceRateLimit(env, { policy: 'study_sync', identity: userIdKey, category: 'study' });
    const raw = await parseJsonBody(request);
    return jsonResponse(await syncStudyMetadata(env, profile, raw));
  }

  return null;
}
