import { create } from 'zustand';
import {
  clearInstallDismissed,
  isInstallDismissedRecently,
  isIosSafari,
  isStandaloneDisplayMode,
  markInstallDismissed,
  type BeforeInstallPromptEvent,
} from '@/lib/pwa';

interface PwaState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  iosSafari: boolean;
  isOnline: boolean;
  installDismissed: boolean;
  checkingConnection: boolean;
  setDeferredPrompt: (event: BeforeInstallPromptEvent | null) => void;
  setInstalled: (installed: boolean) => void;
  setOnline: (online: boolean) => void;
  syncEnvironment: () => void;
  dismissInstallPrompt: () => void;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  retryConnectivity: () => Promise<boolean>;
}

export const usePwaStore = create<PwaState>((set, get) => ({
  deferredPrompt: null,
  isInstalled: isStandaloneDisplayMode(),
  iosSafari: isIosSafari(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  installDismissed: isInstallDismissedRecently(),
  checkingConnection: false,

  setDeferredPrompt: (event) => set({ deferredPrompt: event }),

  setInstalled: (installed) => {
    if (installed) {
      clearInstallDismissed();
    }
    set({
      isInstalled: installed,
      deferredPrompt: installed ? null : get().deferredPrompt,
    });
  },

  setOnline: (online) => set({ isOnline: online }),

  syncEnvironment: () => {
    set({
      isInstalled: isStandaloneDisplayMode(),
      iosSafari: isIosSafari(),
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      installDismissed: isInstallDismissedRecently(),
    });
  },

  dismissInstallPrompt: () => {
    markInstallDismissed();
    set({ installDismissed: true });
  },

  promptInstall: async () => {
    const promptEvent = get().deferredPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      // Browser consumes the event once prompted; clear it regardless of outcome
      set({ deferredPrompt: null });
      if (choice.outcome === 'accepted') {
        clearInstallDismissed();
        set({ isInstalled: true, installDismissed: false });
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      set({ deferredPrompt: null });
      return 'unavailable';
    }
  },

  retryConnectivity: async () => {
    if (get().checkingConnection) return get().isOnline;
    set({ checkingConnection: true });
    try {
      const resp = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        headers: { accept: 'application/json' },
      });
      const reachable = resp.ok;
      set({ isOnline: reachable });
      return reachable;
    } catch {
      set({ isOnline: false });
      return false;
    } finally {
      set({ checkingConnection: false });
    }
  },
}));
