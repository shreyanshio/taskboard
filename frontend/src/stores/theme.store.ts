import { create } from 'zustand';

export type ThemePreference = 'dark' | 'light' | 'system';

interface ThemeState {
  preference: ThemePreference;
  resolved: 'dark' | 'light';
  setTheme: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  initTheme: () => void;
}

const THEME_KEY = 'tb_theme';

function resolveTheme(pref: ThemePreference): 'dark' | 'light' {
  if (pref === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return pref;
}

function applyThemeToDom(resolved: 'dark' | 'light'): void {
  document.documentElement.setAttribute('data-theme', resolved);
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: 'dark',
  resolved: 'dark',

  initTheme: () => {
    const saved = (localStorage.getItem(THEME_KEY) as ThemePreference | null) || 'dark';
    const valid: ThemePreference = saved === 'light' || saved === 'system' ? saved : 'dark';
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
    const next: ThemePreference = get().resolved === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },
}));
