import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  Clock,
  Info,
  Lightbulb,
  ListChecks,
  Moon,
  Search,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui.store';
import { useThemeStore } from '@/stores/theme.store';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette() {
  const navigate = useNavigate();
  const { commandPaletteOpen, setCommandPaletteOpen } = useUiStore();
  const { resolved, toggleTheme } = useThemeStore();
  const [query, setQuery] = React.useState('');
  const [selectedIdx, setSelectedIdx] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const commands: CommandItem[] = React.useMemo(
    () => [
      {
        id: 'tasks',
        label: 'Today & Task Board',
        hint: 'Planning',
        icon: <CheckSquare className="h-4 w-4" />,
        action: () => navigate('/'),
      },
      {
        id: 'calendar',
        label: 'Monthly Calendar',
        hint: 'Planning',
        icon: <Calendar className="h-4 w-4" />,
        action: () => navigate('/calendar'),
      },
      {
        id: 'study',
        label: 'Study Studio & Pomodoro',
        hint: 'Focus',
        icon: <Clock className="h-4 w-4" />,
        action: () => navigate('/study'),
      },
      {
        id: 'routines',
        label: 'Habits & Routines',
        hint: 'Planning',
        icon: <ListChecks className="h-4 w-4" />,
        action: () => navigate('/routines'),
      },
      {
        id: 'analytics',
        label: 'Progress Analytics',
        hint: 'Review',
        icon: <BarChart3 className="h-4 w-4" />,
        action: () => navigate('/analytics'),
      },
      {
        id: 'insights',
        label: 'Study Insights',
        hint: 'Review',
        icon: <Lightbulb className="h-4 w-4" />,
        action: () => navigate('/insights'),
      },
      {
        id: 'leaderboard',
        label: 'Study Leaderboard',
        hint: 'Community',
        icon: <Trophy className="h-4 w-4" />,
        action: () => navigate('/leaderboard'),
      },
      {
        id: 'profile',
        label: 'Profile & Settings',
        hint: 'Account',
        icon: <User className="h-4 w-4" />,
        action: () => navigate('/profile'),
      },
      {
        id: 'about',
        label: 'About & Updates',
        hint: 'Account',
        icon: <Info className="h-4 w-4" />,
        action: () => navigate('/about'),
      },
      {
        id: 'theme',
        label: `Switch to ${resolved === 'dark' ? 'Soft Ivory (Light)' : 'Carbon (Dark)'} Theme`,
        hint: 'Appearance',
        icon: resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        action: toggleTheme,
      },
    ],
    [navigate, resolved, toggleTheme],
  );

  const filtered = React.useMemo(
    () => commands.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase())),
    [commands, query],
  );

  const closePalette = React.useCallback(() => {
    setCommandPaletteOpen(false);
    setQuery('');
    setSelectedIdx(0);
  }, [setCommandPaletteOpen]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (commandPaletteOpen) {
          closePalette();
        } else {
          setQuery('');
          setSelectedIdx(0);
          setCommandPaletteOpen(true);
        }
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        closePalette();
      } else if (commandPaletteOpen && filtered.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIdx((i) => (i + 1) % filtered.length);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIdx((i) => (i - 1 + filtered.length) % filtered.length);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          filtered[selectedIdx]?.action();
          closePalette();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen, closePalette, filtered, selectedIdx]);

  React.useEffect(() => {
    if (commandPaletteOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [commandPaletteOpen]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            variants={MODAL_BACKDROP_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={closePalette}
            className="fixed inset-0 bg-[var(--backdrop)]"
          />
          <motion.div
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-[var(--modal-border)] bg-[var(--modal-bg)] shadow-[var(--shadow-elevated)]"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
              <Search className="h-4 w-4 text-[var(--ink-muted)]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIdx(0);
                }}
                placeholder="Jump to a page or toggle theme…"
                aria-label="Command search"
                className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              <kbd className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-2" role="listbox">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                  No matching destinations
                </div>
              ) : (
                filtered.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={idx === selectedIdx}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      item.action();
                      closePalette();
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-[9px] px-3 py-2.5 text-left text-sm transition-colors',
                      idx === selectedIdx
                        ? 'bg-[var(--surface-secondary)] text-[var(--ink)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-secondary)]/70',
                    )}
                  >
                    <span
                      className={
                        idx === selectedIdx ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                      }
                    >
                      {item.icon}
                    </span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    <span className="font-mono-tech text-[10px] tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                      {item.hint}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
