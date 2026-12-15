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
  Plus,
  Search,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { CommandPalette } from '@/components/navigation/CommandPalette';
import { cn, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useThemeStore } from '@/stores/theme.store';
import { useUiStore } from '@/stores/ui.store';
import { computeLevel, useTasksQuery } from '@/hooks/useTaskBoardData';

const NAV_GROUPS = [
  {
    label: 'Planning',
    items: [
      { to: '/', label: 'Today & Tasks', icon: CheckSquare },
      { to: '/calendar', label: 'Calendar', icon: Calendar },
      { to: '/study', label: 'Study & Focus', icon: Clock },
      { to: '/routines', label: 'Habits', icon: ListChecks },
    ],
  },
  {
    label: 'Analytics',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/insights', label: 'Insights', icon: Lightbulb },
      { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    ],
  },
  {
    label: 'Account',
    items: [{ to: '/profile', label: 'Profile & Settings', icon: User }],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Today',
  '/calendar': 'Calendar',
  '/study': 'Study Studio',
  '/routines': 'Habits & Routines',
  '/analytics': 'Analytics',
  '/insights': 'Insights',
  '/leaderboard': 'Leaderboard',
  '/profile': 'Profile',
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
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <CommandPalette />

      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-[#0B120F]/65 backdrop-blur-[2px] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Deep Forest Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] transition-all duration-200',
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-[244px]',
          mobileNavOpen ? 'w-[258px] translate-x-0' : 'w-[258px] -translate-x-full lg:translate-x-0',
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[var(--sidebar-border)] px-4">
          <div className="overflow-hidden">
            <BrandMark
              tone="on-forest"
              size={28}
              showWordmark={!sidebarCollapsed || mobileNavOpen}
            />
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-7 w-7 items-center justify-center rounded-[7px] border border-[var(--sidebar-border)] text-[var(--sidebar-text-muted)] transition-colors hover:bg-[var(--sidebar-surface)] hover:text-[var(--sidebar-text)] lg:flex"
          >
            <ChevronLeft
              className={cn('h-3.5 w-3.5 transition-transform', sidebarCollapsed && 'rotate-180')}
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--sidebar-border)] text-[var(--sidebar-text-muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {(!sidebarCollapsed || mobileNavOpen) && (
                <div className="mb-1.5 px-2.5 font-mono-tech text-[10px] font-medium tracking-[0.16em] text-[var(--sidebar-text-muted)]/75 uppercase">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'relative flex h-9.5 items-center gap-3 rounded-[8px] px-2.5 text-[13.5px] font-medium transition-colors',
                          isActive
                            ? 'bg-[var(--sidebar-surface)] text-[#FBF9F3]'
                            : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-surface)]/55 hover:text-[#FBF9F3]',
                          sidebarCollapsed && !mobileNavOpen && 'justify-center px-0',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-ember-indicator"
                              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                              className="absolute top-2 bottom-2 left-0 w-[2.5px] rounded-r-full bg-[var(--ember)]"
                            />
                          )}
                          <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.7} />
                          {(!sidebarCollapsed || mobileNavOpen) && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Profile & Theme Controls */}
        <div className="space-y-2 border-t border-[var(--sidebar-border)] p-3">
          <button
            type="button"
            onClick={() => {
              navigate('/profile');
              setMobileNavOpen(false);
            }}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-[9px] border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)]/75 p-2 text-left transition-colors hover:bg-[var(--sidebar-surface)]',
              sidebarCollapsed && !mobileNavOpen && 'justify-center p-1.5',
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[7px] bg-[#263A30] font-mono-tech text-xs font-semibold text-[#F2EBDD]">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                getInitials(profile?.name)
              )}
            </div>
            {(!sidebarCollapsed || mobileNavOpen) && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-[#FBF9F3]">
                  {profile?.name || 'Student'}
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="font-mono-tech text-[10px] text-[#C5A56B]">
                    Lv.{levelInfo.level}
                  </span>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#263A30]">
                    <div
                      className="h-full rounded-full bg-[#A8B69F] transition-all duration-300"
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
            className="flex h-8.5 w-full items-center justify-center gap-2 rounded-[8px] border border-[var(--sidebar-border)] text-xs font-medium text-[var(--sidebar-text-muted)] transition-colors hover:border-[var(--ember)]/50 hover:text-[#FBF9F3]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.7} />
            {(!sidebarCollapsed || mobileNavOpen) && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col pb-20 transition-all duration-200 lg:pb-0',
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[244px]',
        )}
      >
        {/* Minimal Editorial Topbar */}
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--glass)] px-4 backdrop-blur-md lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-mono-tech text-xs font-medium tracking-[0.14em] text-[var(--ink-secondary)] uppercase">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks…"
                aria-label="Search tasks"
                className="h-9 w-48 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] pr-3 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--moss)] focus:outline-none md:w-56"
              />
            </div>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="hidden h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono-tech text-[11px] text-[var(--ink-secondary)] hover:border-[var(--moss)] hover:text-[var(--ink)] md:flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (location.pathname !== '/') navigate('/');
                window.setTimeout(() => {
                  document.getElementById('task-composer-title')?.focus();
                }, 80);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[var(--primary)] px-3 text-xs font-medium text-[var(--primary-fg)] transition-opacity hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New task</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--moss)] hover:text-[var(--ink)]"
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-7 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] lg:hidden"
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
                  'flex flex-col items-center justify-center gap-1 text-[11px] font-medium',
                  isActive ? 'text-[var(--ember)]' : 'text-[var(--sidebar-text-muted)]',
                )
              }
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--sidebar-text-muted)]"
        >
          <Menu className="h-4 w-4" strokeWidth={1.75} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
