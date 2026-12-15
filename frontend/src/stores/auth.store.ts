import { create } from 'zustand';
import type { AuthSession, AuthUser, UserProfile } from '@/types';
import { captureHashSession, clearStoredSession, getStoredSession, setStoredSession } from '@/lib/api';
import { authService } from '@/services/auth.service';
import { profileService } from '@/services/profile.service';

interface AuthState {
  initialized: boolean;
  loading: boolean;
  session: AuthSession | null;
  authUser: AuthUser | null;
  profile: UserProfile | null;
  isRecoveryMode: boolean;
  initialize: () => Promise<void>;
  setAuthenticated: (session: AuthSession, profile: UserProfile) => void;
  setProfile: (profile: UserProfile) => void;
  clearRecoveryMode: () => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  initialized: false,
  loading: true,
  session: null,
  authUser: null,
  profile: null,
  isRecoveryMode: false,

  initialize: async () => {
    set({ loading: true });
    const { isRecovery } = captureHashSession();
    const stored = getStoredSession();

    if (!stored?.access_token) {
      set({ initialized: true, loading: false, session: null, authUser: null, profile: null, isRecoveryMode: false });
      return;
    }

    if (isRecovery) {
      set({
        initialized: true,
        loading: false,
        session: stored,
        authUser: null,
        profile: null,
        isRecoveryMode: true,
      });
      return;
    }

    try {
      const user = await authService.getCurrentUser();
      const updatedSession: AuthSession = { ...stored, user };
      setStoredSession(updatedSession);
      const profile = await profileService.getMe();
      set({
        initialized: true,
        loading: false,
        session: updatedSession,
        authUser: user,
        profile,
        isRecoveryMode: false,
      });
    } catch {
      clearStoredSession();
      set({
        initialized: true,
        loading: false,
        session: null,
        authUser: null,
        profile: null,
        isRecoveryMode: false,
      });
    }
  },

  setAuthenticated: (session, profile) => {
    setStoredSession(session);
    set({
      initialized: true,
      loading: false,
      session,
      authUser: session.user ?? null,
      profile,
      isRecoveryMode: false,
    });
  },

  setProfile: (profile) => set({ profile }),

  clearRecoveryMode: () => set({ isRecoveryMode: false }),

  logout: async () => {
    clearStoredSession();
    set({
      session: null,
      authUser: null,
      profile: null,
      isRecoveryMode: false,
    });
  },
}));
