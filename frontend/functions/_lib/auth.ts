import { HttpError } from './errors';
import { getOrCreateProfile } from './profiles';
import { verifyAccessToken } from './supabase';
import type { AuthenticatedContext, Env } from './types';

export async function requireAuthenticatedContext(
  request: Request,
  env: Env,
): Promise<AuthenticatedContext> {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    throw new HttpError(401, 'Missing bearer token');
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096 || /\s/.test(token)) {
    throw new HttpError(401, 'Invalid or missing bearer token');
  }

  const authUser = await verifyAccessToken(env, token);
  const profile = await getOrCreateProfile(env, authUser);
  return { authUser, profile };
}
