import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  Clock,
  Lightbulb,
  Moon,
  Search,
  Sun,
  Trophy,
  User,
  ListChecks,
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
      { id: 'tasks', label: 'Go to Today & Task Board', hint: 'Workspace', icon: <CheckSquare className="h-4 w-4" />, action: () => navigate('/') },
      { id: 'calendar', label: 'Go to Calendar', hint: 'Schedule', icon: <Calendar className="h-4 w-4" />, action: () => navigate('/calendar') },
      { id: 'study', label: 'Go to Study Timer & Pomodoro', hint: 'Focus', icon: <Clock className="h-4 w-4" />, action: () => navigate('/study') },
      { id: 'routines', label: 'Go to Routines & Habits', hint: 'Consistency', icon: <ListChecks className="h-4 w-4" />, action: () => navigate('/routines') },
      { id: 'analytics', label: 'Go to Analytics & Graphs', hint: 'Charts', icon: <BarChart3 className="h-4 w-4" />, action: () => navigate('/analytics') },
      { id: 'insights', label: 'Go to Smart Insights', hint: 'Activity', icon: <Lightbulb className="h-4 w-4" />, action: () => navigate('/insights') },
      { id: 'leaderboard', label: 'Go to Global Leaderboard', hint: 'Rankings', icon: <Trophy className="h-4 w-4" />, action: () => navigate('/leaderboard') },
      { id: 'profile', label: 'Go to Profile & Achievements', hint: 'Account', icon: <User className="h-4 w-4" />, action: () => navigate('/profile') },
      {
        id: 'theme',
        label: `Switch to ${resolved === 'dark' ? 'Light' : 'Dark'} Theme`,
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
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or destination…"
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="rounded-md border border-[var(--border)] bg-[var(--elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No matching commands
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
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--elevated)]"
                  >
                    <span className="text-[var(--indigo)]">{item.icon}</span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    <span className="text-xs text-[var(--text-muted)]">{item.hint}</span>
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
