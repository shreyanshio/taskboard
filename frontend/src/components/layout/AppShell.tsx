import * as React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  ChevronLeft,
  Clock,
  Command,
  Lightbulb,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useThemeStore } from '@/stores/theme.store';
import { useUiStore } from '@/stores/ui.store';
import { computeLevel, useTasksQuery } from '@/hooks/useTaskBoardData';
import { CommandPalette } from '@/components/navigation/CommandPalette';

const NAV_ITEMS = [
  { to: '/', label: 'Today & Tasks', icon: CheckSquare, section: 'Workspace' },
  { to: '/calendar', label: 'Calendar', icon: Calendar, section: 'Workspace' },
  { to: '/study', label: 'Study & Focus', icon: Clock, section: 'Workspace' },
  { to: '/routines', label: 'Routines & Habits', icon: ListChecks, section: 'Workspace' },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, section: 'Progress' },
  { to: '/insights', label: 'Smart Insights', icon: Lightbulb, section: 'Progress' },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy, section: 'Progress' },
  { to: '/profile', label: 'Profile', icon: User, section: 'Account' },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Today & Task Board',
  '/calendar': 'Monthly Calendar',
  '/study': 'Study Timer & Pomodoro',
  '/routines': 'Routines & Habits',
  '/analytics': 'Analytics & Graphs',
  '/insights': 'Smart Insights',
  '/leaderboard': 'Global Leaderboard',
  '/profile': 'Profile & Achievements',
};

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, logout } = useAuthStore();
  const { clearOnLogout, syncToCloud } = useStudyStore();
  const { resolved, toggleTheme } = useThemeStore();
  const {
    sidebarCollapsed,
    mobileNavOpen,
    searchQuery,
    toggleSidebar,
    setMobileNavOpen,
    setCommandPaletteOpen,
    setSearchQuery,
  } = useUiStore();
  const { data: tasks = [] } = useTasksQuery();

  const levelInfo = React.useMemo(() => computeLevel(tasks), [tasks]);
  const xpPct = Math.round((levelInfo.into / levelInfo.need) * 100);

  const handleLogout = async () => {
    await syncToCloud();
    clearOnLogout();
    await logout();
    navigate('/auth');
  };

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'TaskBoard';

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <CommandPalette />

      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--border)] bg-[var(--sidebar-bg)] transition-all duration-200',
          sidebarCollapsed ? 'lg:w-[74px]' : 'lg:w-[252px]',
          mobileNavOpen ? 'w-[264px] translate-x-0' : 'w-[264px] -translate-x-full lg:translate-x-0',
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[image:var(--indigo-grad)] font-display text-sm font-extrabold text-white">
              T
            </div>
            {(!sidebarCollapsed || mobileNavOpen) && (
              <span className="font-display text-base font-extrabold tracking-tight whitespace-nowrap">
                TaskBoard
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--indigo)] hover:text-[var(--text-primary)] lg:flex"
          >
            <ChevronLeft
              className={cn('h-4 w-4 transition-transform', sidebarCollapsed && 'rotate-180')}
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                    isActive
                      ? 'text-[var(--indigo)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--elevated)] hover:text-[var(--text-primary)]',
                    sidebarCollapsed && !mobileNavOpen && 'justify-center px-0',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                        className="absolute inset-0 rounded-xl bg-[var(--indigo-soft)]"
                      />
                    )}
                    <Icon className="relative z-10 h-[18px] w-[18px] shrink-0" />
                    {(!sidebarCollapsed || mobileNavOpen) && (
                      <span className="relative z-10 truncate">{item.label}</span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] p-3">
          <button
            type="button"
            onClick={() => {
              navigate('/profile');
              setMobileNavOpen(false);
            }}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-2 text-left transition-colors hover:border-[var(--indigo)]',
              sidebarCollapsed && !mobileNavOpen && 'justify-center p-1.5',
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[image:var(--indigo-grad)] text-xs font-bold text-white">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                getInitials(profile?.name)
              )}
            </div>
            {(!sidebarCollapsed || mobileNavOpen) && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {profile?.name || 'Student'}
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="rounded bg-[var(--mint-soft)] px-1.5 py-0.2 text-[10px] font-bold text-[var(--mint)]">
                    Lv {levelInfo.level}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full rounded-full bg-[var(--mint)] transition-all duration-300"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--danger)] hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]',
            )}
          >
            <LogOut className="h-3.5 w-3.5" />
            {(!sidebarCollapsed || mobileNavOpen) && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col pb-20 transition-all duration-200 lg:pb-0',
          sidebarCollapsed ? 'lg:pl-[74px]' : 'lg:pl-[252px]',
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--glass)] px-4 backdrop-blur-md lg:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h2 className="truncate font-display text-base font-bold">{pageTitle}</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks…"
                aria-label="Search tasks"
                className="h-9 w-48 rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--indigo)] focus:outline-none md:w-60"
              />
            </div>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--indigo)] hover:text-[var(--text-primary)] md:flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--indigo)] hover:text-[var(--text-primary)]"
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-7">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t border-[var(--border)] bg-[var(--sidebar-bg)] lg:hidden"
      >
        {[
          { to: '/', label: 'Today', icon: CheckSquare },
          { to: '/calendar', label: 'Calendar', icon: Calendar },
          { to: '/study', label: 'Study', icon: Clock },
          { to: '/routines', label: 'Habits', icon: ListChecks },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-1 text-[11px] font-semibold',
                  isActive ? 'text-[var(--indigo)]' : 'text-[var(--text-secondary)]',
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]"
        >
          <Menu className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
