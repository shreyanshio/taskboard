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

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return pref;
}

function applyThemeToDom(resolved: 'light' | 'dark'): void {
  document.documentElement.setAttribute('data-theme', resolved);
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
