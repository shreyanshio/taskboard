import { create } from 'zustand';

interface PwaState {
  isOnline: boolean;
  checkingConnection: boolean;
  setOnline: (online: boolean) => void;
  retryConnectivity: () => Promise<boolean>;
}

/**
 * Tracks network connectivity state for the offline banner and retry action.
 * Installation is intentionally controlled solely by the browser (no custom prompt hooks).
 */
export const usePwaStore = create<PwaState>((set, get) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  checkingConnection: false,

  setOnline: (online) => set({ isOnline: online }),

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
