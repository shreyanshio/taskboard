import { create } from 'zustand';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeState {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setTheme: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  initTheme: () => void;
}

const THEME_KEY = 'tb_theme';
let mediaListenerAttached = false;

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return pref;
}

function applyThemeToDom(resolved: 'light' | 'dark'): void {
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0F1713' : '#F5F2E9');
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: 'light',
  resolved: 'light',

  initTheme: () => {
    const saved = (localStorage.getItem(THEME_KEY) as ThemePreference | null) || 'light';
    const valid: ThemePreference = saved === 'dark' || saved === 'system' ? saved : 'light';
    const resolved = resolveTheme(valid);
    applyThemeToDom(resolved);
    set({ preference: valid, resolved });

    if (!mediaListenerAttached && typeof window !== 'undefined' && window.matchMedia) {
      mediaListenerAttached = true;
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', () => {
        if (get().preference === 'system') {
          const next = resolveTheme('system');
          applyThemeToDom(next);
          set({ resolved: next });
        }
      });
    }
  },

  setTheme: (pref) => {
    localStorage.setItem(THEME_KEY, pref);
    const resolved = resolveTheme(pref);
    applyThemeToDom(resolved);
    set({ preference: pref, resolved });
  },

  toggleTheme: () => {
    const next: ThemePreference = get().resolved === 'light' ? 'dark' : 'light';
    get().setTheme(next);
  },
}));
