import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import type { AuthSession, AuthUser, UserProfile } from '@/types';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { authService } from '@/services/auth.service';
import { profileService } from '@/services/profile.service';

interface AuthState {
  initialized: boolean;
  loading: boolean;
  authError: string | null;
  session: AuthSession | null;
  authUser: AuthUser | null;
  profile: UserProfile | null;
  initialize: () => Promise<void>;
  setProfile: (profile: UserProfile) => void;
  clearAuthError: () => void;
  logout: () => Promise<void>;
}

let _unsubscribeAuth: (() => void) | null = null;
let _inFlightToken: string | null = null;
let _lastSyncedToken: string | null = null;

function mapSession(sbSession: Session | null): {
  session: AuthSession | null;
  authUser: AuthUser | null;
} {
  if (!sbSession?.access_token) {
    return { session: null, authUser: null };
  }
  const user: AuthUser | null = sbSession.user
    ? {
        id: sbSession.user.id,
        email: sbSession.user.email,
        user_metadata: (sbSession.user.user_metadata ?? {}) as AuthUser['user_metadata'],
      }
    : null;
  return {
    session: {
      access_token: sbSession.access_token,
      expires_at: sbSession.expires_at ?? null,
      user,
    },
    authUser: user,
  };
}

function readOAuthUrlError(): string | null {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '',
    );
    const err =
      searchParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error_description') ||
      hashParams.get('error');
    if (!err) return null;
    window.history.replaceState(null, document.title, window.location.pathname);
    return err.toLowerCase().includes('access_denied')
      ? 'Google sign-in was cancelled. Click Continue with Google to try again.'
      : 'Google authentication could not be completed. Please try again.';
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  initialized: false,
  loading: true,
  authError: null,
  session: null,
  authUser: null,
  profile: null,

  initialize: async () => {
    set({ loading: true });

    const oauthErr = readOAuthUrlError();
    if (!isSupabaseConfigured) {
      set({
        initialized: true,
        loading: false,
        authError: oauthErr ?? 'Sign-in is temporarily unavailable. Please try again later.',
        session: null,
        authUser: null,
        profile: null,
      });
      return;
    }

    const supabase = getSupabaseClient();

    if (_unsubscribeAuth) {
      _unsubscribeAuth();
      _unsubscribeAuth = null;
    }

    const syncFromSession = async (sbSession: Session | null) => {
      const { session, authUser } = mapSession(sbSession);
      if (!session) {
        _inFlightToken = null;
        _lastSyncedToken = null;
        set({
          initialized: true,
          loading: false,
          session: null,
          authUser: null,
          profile: null,
        });
        return;
      }

      if (_inFlightToken === session.access_token || _lastSyncedToken === session.access_token) {
        return;
      }
      _inFlightToken = session.access_token;

      try {
        const profile = await profileService.getMe();
        _lastSyncedToken = session.access_token;
        set({
          initialized: true,
          loading: false,
          authError: null,
          session,
          authUser,
          profile,
        });
      } catch (err) {
        _lastSyncedToken = null;
        set({
          initialized: true,
          loading: false,
          authError:
            err instanceof Error
              ? err.message
              : 'Could not load your TaskBoard profile. Please sign in again.',
          session: null,
          authUser: null,
          profile: null,
        });
      } finally {
        if (_inFlightToken === session.access_token) {
          _inFlightToken = null;
        }
      }
    };

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || oauthErr) {
        set({
          initialized: true,
          loading: false,
          authError: oauthErr ?? 'Could not restore your session. Please sign in with Google.',
          session: null,
          authUser: null,
          profile: null,
        });
      } else {
        await syncFromSession(data.session);
      }
    } catch {
      set({
        initialized: true,
        loading: false,
        authError: 'Unable to initialize authentication.',
        session: null,
        authUser: null,
        profile: null,
      });
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        _inFlightToken = null;
        _lastSyncedToken = null;
        set({
          initialized: true,
          loading: false,
          session: null,
          authUser: null,
          profile: null,
        });
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        void syncFromSession(nextSession);
      }
    });
    _unsubscribeAuth = () => listener.subscription.unsubscribe();
  },

  setProfile: (profile) => set({ profile }),

  clearAuthError: () => set({ authError: null }),

  logout: async () => {
    try {
      if (isSupabaseConfigured) {
        await authService.signOut();
      }
    } catch {
      // Clear local state regardless of network failures on logout
    }
    _inFlightToken = null;
    _lastSyncedToken = null;
    set({
      session: null,
      authUser: null,
      profile: null,
      authError: null,
    });
  },
}));
