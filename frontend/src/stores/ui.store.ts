import { create } from 'zustand';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  commandPaletteOpen: boolean;
  searchQuery: string;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSearchQuery: (q: string) => void;
}

const SB_KEY = 'tb_sb_collapsed';

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: localStorage.getItem(SB_KEY) === '1',
  mobileNavOpen: false,
  commandPaletteOpen: false,
  searchQuery: '',

  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarCollapsed;
      localStorage.setItem(SB_KEY, next ? '1' : '0');
      return { sidebarCollapsed: next };
    }),

  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSearchQuery: (q) => set({ searchQuery: q }),
}));
