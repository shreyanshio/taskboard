import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  Clock,
  Lightbulb,
  ListChecks,
  Moon,
  Search,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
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
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  React.useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [commandPaletteOpen]);

  const commands: CommandItem[] = React.useMemo(
    () => [
      { id: 'tasks', label: 'Today & Task Board', hint: 'Planning', icon: <CheckSquare className="h-4 w-4" />, action: () => navigate('/') },
      { id: 'calendar', label: 'Calendar', hint: 'Planning', icon: <Calendar className="h-4 w-4" />, action: () => navigate('/calendar') },
      { id: 'study', label: 'Study Studio & Pomodoro', hint: 'Focus', icon: <Clock className="h-4 w-4" />, action: () => navigate('/study') },
      { id: 'routines', label: 'Habits & Routines', hint: 'Planning', icon: <ListChecks className="h-4 w-4" />, action: () => navigate('/routines') },
      { id: 'analytics', label: 'Analytics', hint: 'Progress', icon: <BarChart3 className="h-4 w-4" />, action: () => navigate('/analytics') },
      { id: 'insights', label: 'Insights', hint: 'Progress', icon: <Lightbulb className="h-4 w-4" />, action: () => navigate('/insights') },
      { id: 'leaderboard', label: 'Leaderboard', hint: 'Community', icon: <Trophy className="h-4 w-4" />, action: () => navigate('/leaderboard') },
      { id: 'profile', label: 'Profile & Settings', hint: 'Account', icon: <User className="h-4 w-4" />, action: () => navigate('/profile') },
      {
        id: 'theme',
        label: `Switch to ${resolved === 'dark' ? 'Warm Paper (Light)' : 'Deep Forest (Dark)'} Theme`,
        hint: 'Appearance',
        icon: resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        action: toggleTheme,
      },
    ],
    [navigate, resolved, toggleTheme],
  );

  const filtered = commands.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCommandPaletteOpen(false)}
            className="fixed inset-0 bg-[#0B120F]/65 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-elevated)]"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--ink-muted)]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a section or toggle theme…"
                className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              <kbd className="rounded-[5px] border border-[var(--border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
                  No matching destinations
                </div>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.action();
                      setCommandPaletteOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-[9px] px-3 py-2.5 text-left text-sm text-[var(--ink)] transition-colors hover:bg-[var(--surface-secondary)]"
                  >
                    <span className="text-[var(--moss)]">{item.icon}</span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">{item.hint}</span>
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
