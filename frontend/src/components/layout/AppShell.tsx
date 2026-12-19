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
import { sanitizeImageUrl } from '@/lib/url';
import { CommandPalette } from '@/components/navigation/CommandPalette';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { Tooltip } from '@/components/ui/Tooltip';
import { MOTION_EASE } from '@/lib/motion';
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

const ROUTE_META: Record<string, { title: string; section: string }> = {
  '/': { title: 'Today & Tasks', section: 'Planning' },
  '/calendar': { title: 'Calendar', section: 'Planning' },
  '/study': { title: 'Study Studio', section: 'Focus' },
  '/routines': { title: 'Habits & Routines', section: 'Planning' },
  '/analytics': { title: 'Analytics', section: 'Review' },
  '/insights': { title: 'Insights', section: 'Review' },
  '/leaderboard': { title: 'Leaderboard', section: 'Community' },
  '/profile': { title: 'Profile & Learning Portfolio', section: 'Account' },
};

/**
 * Isolated tiny pulsing indicator in the sidebar/topbar showing when a study timer
 * is running without subscribing AppShell to 1-second nowEpoch ticks.
 */
function ActiveStudyDot() {
  const isRunning = useStudyStore((s) => Boolean(s.activeTimer));
  if (!isRunning) return null;
  return (
    <span
      title="Study timer running"
      aria-label="Study timer running"
      className="h-2 w-2 shrink-0 rounded-full bg-[var(--ember)]"
    />
  );
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const profile = useAuthStore((s) => s.profile);
  const logout = useAuthStore((s) => s.logout);
  // Fine-grained selectors so 1s timer ticks in study.store never re-render AppShell
  const clearOnLogout = useStudyStore((s) => s.clearOnLogout);
  const syncToCloud = useStudyStore((s) => s.syncToCloud);

  const resolved = useThemeStore((s) => s.resolved);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const searchQuery = useUiStore((s) => s.searchQuery);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setSearchQuery = useUiStore((s) => s.setSearchQuery);

  const { data: tasks = [] } = useTasksQuery();

  const levelInfo = React.useMemo(() => computeLevel(tasks), [tasks]);
  const xpPct = Math.round((levelInfo.into / levelInfo.need) * 100);
  const safeAvatar = sanitizeImageUrl(profile?.avatar_url);

  const handleLogout = React.useCallback(async () => {
    await syncToCloud();
    clearOnLogout();
    await logout();
    navigate('/auth');
  }, [syncToCloud, clearOnLogout, logout, navigate]);

  const routeInfo = ROUTE_META[location.pathname] ?? { title: 'TaskBoard', section: 'Workspace' };
  const isCompactDesktop = sidebarCollapsed && !mobileNavOpen;

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-[8px] focus:bg-[var(--primary)] focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--primary-fg)]"
      >
        Skip to content
      </a>

      <CommandPalette />

      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-[#070E0B]/70 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Deep Forest Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] transition-[width,transform] duration-200 ease-out',
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[256px]',
          mobileNavOpen ? 'w-[274px] translate-x-0' : 'w-[274px] -translate-x-full lg:translate-x-0',
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'flex h-16 items-center border-b border-[var(--sidebar-border)] px-4',
            isCompactDesktop ? 'justify-center px-2' : 'justify-between',
          )}
        >
          <div className="min-w-0 overflow-hidden">
            <BrandMark
              tone="on-forest"
              size={30}
              showWordmark={!isCompactDesktop}
              subtitle={!isCompactDesktop ? 'Academic Studio' : undefined}
            />
          </div>
          {!isCompactDesktop && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden h-7.5 w-7.5 items-center justify-center rounded-[8px] border border-[var(--sidebar-border)] text-[var(--sidebar-text-muted)] transition-colors hover:bg-[var(--sidebar-surface)] hover:text-[#FCFAF5] lg:flex"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--sidebar-border)] text-[var(--sidebar-text-muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Expand control when collapsed */}
        {isCompactDesktop && (
          <div className="hidden justify-center pt-3 lg:flex">
            <Tooltip label="Expand sidebar" side="right">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Expand sidebar"
                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--sidebar-border)] text-[var(--sidebar-text-muted)] transition-colors hover:bg-[var(--sidebar-surface)] hover:text-[#FCFAF5]"
              >
                <ChevronLeft className="h-3.5 w-3.5 rotate-180" />
              </button>
            </Tooltip>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!isCompactDesktop ? (
                <div className="mb-2 px-3 font-mono-tech text-[10px] font-medium tracking-[0.16em] text-[var(--sidebar-text-muted)]/70 uppercase">
                  {group.label}
                </div>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-[var(--sidebar-border)]" aria-hidden="true" />
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const link = (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileNavOpen(false)}
                      aria-label={isCompactDesktop ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'relative flex h-10 items-center rounded-[10px] text-[13.5px] font-medium transition-colors duration-150',
                          isCompactDesktop ? 'w-11 mx-auto justify-center px-0' : 'gap-3 px-3 w-full',
                          isActive
                            ? 'border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] text-[#FCFAF5] shadow-[var(--shadow-xs)]'
                            : 'border border-transparent text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-surface)]/55 hover:text-[#FCFAF5]',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-ember-indicator"
                              transition={{ duration: 0.2, ease: MOTION_EASE }}
                              className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-[var(--ember)]"
                            />
                          )}
                          <Icon
                            className={cn('h-[17px] w-[17px] shrink-0', isActive && 'text-[#E3A586]')}
                            strokeWidth={1.8}
                          />
                          {!isCompactDesktop && (
                            <span className="flex-1 truncate">{item.label}</span>
                          )}
                          {!isCompactDesktop && item.to === '/study' && <ActiveStudyDot />}
                        </>
                      )}
                    </NavLink>
                  );
                  return isCompactDesktop ? (
                    <div key={item.to} className="flex justify-center">
                      <Tooltip label={item.label} side="right">
                        {link}
                      </Tooltip>
                    </div>
                  ) : (
                    link
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Profile & Session Controls */}
        <div className="space-y-2 border-t border-[var(--sidebar-border)] p-3">
          <Tooltip label={profile?.name || 'Profile'} side="right" disabled={!isCompactDesktop} className="w-full justify-center">
            <button
              type="button"
              onClick={() => {
                navigate('/profile');
                setMobileNavOpen(false);
              }}
              className={cn(
                'flex items-center rounded-[11px] border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)]/80 text-left transition-colors hover:bg-[var(--sidebar-elevated)]/75',
                isCompactDesktop ? 'mx-auto h-11 w-11 justify-center p-1' : 'w-full gap-2.5 p-2.5',
              )}
            >
              <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-[var(--sidebar-elevated)] font-mono-tech text-xs font-semibold text-[#F6F2EA]">
                {safeAvatar ? (
                  <img src={safeAvatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  getInitials(profile?.name)
                )}
              </div>
              {!isCompactDesktop && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-[#FCFAF5]">
                    {profile?.name || 'Workspace'}
                  </div>
                  {levelInfo.totalDone > 0 ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="font-mono-tech text-[10px] font-medium text-[#D4AB60]">
                        Lv.{levelInfo.level}
                      </span>
                      <ProgressIndicator
                        value={xpPct}
                        customColor="#A3B29E"
                        height="thin"
                        className="bg-[#28493A]"
                      />
                    </div>
                  ) : (
                    <div className="mt-0.5 truncate font-mono-tech text-[10px] text-[var(--sidebar-text-muted)]">
                      Clean workspace
                    </div>
                  )}
                </div>
              )}
            </button>
          </Tooltip>

          <Tooltip label="Sign out" side="right" disabled={!isCompactDesktop} className="w-full justify-center">
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className={cn(
                'flex h-9 items-center justify-center gap-2 rounded-[9px] border border-[var(--sidebar-border)] text-xs font-medium text-[var(--sidebar-text-muted)] transition-colors hover:border-[var(--ember)]/55 hover:bg-[var(--sidebar-surface)]/55 hover:text-[#FCFAF5]',
                isCompactDesktop ? 'mx-auto w-11 px-0' : 'w-full',
              )}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {!isCompactDesktop && <span>Sign out</span>}
            </button>
          </Tooltip>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] transition-[padding-left] duration-200 ease-out lg:pb-0',
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[256px]',
        )}
      >
        {/* Minimal Editorial Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--glass)] px-4 backdrop-blur-md lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="h-10 w-10 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </IconButton>
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden font-mono-tech text-[10.5px] tracking-[0.14em] text-[var(--ink-muted)] uppercase sm:inline">
                {routeInfo.section}
              </span>
              <span className="hidden text-[var(--border-strong)] sm:inline">/</span>
              <span className="truncate font-mono-tech text-[11px] font-medium tracking-[0.12em] text-[var(--ink)] uppercase">
                {routeInfo.title}
              </span>
              <ActiveStudyDot />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (location.pathname !== '/') navigate('/');
                }}
                placeholder="Search tasks…"
                aria-label="Search tasks"
                className="h-9 w-44 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] pr-3 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] transition-colors focus:border-[var(--moss)] focus:bg-[var(--elevated)] focus:outline-none md:w-56"
              />
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              title="Command palette (Ctrl+K)"
              className="hidden h-9 gap-1.5 px-2.5 font-mono-tech text-[11px] text-[var(--ink-secondary)] md:inline-flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>K</span>
            </Button>

            <Button
              type="button"
              size="sm"
              aria-label="New task"
              title="New task"
              onClick={() => {
                if (location.pathname !== '/') navigate('/');
                window.setTimeout(() => {
                  document.getElementById('task-composer-title')?.focus();
                }, 80);
              }}
              className="h-10 min-w-[40px] px-3 text-xs sm:h-9"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New task</span>
            </Button>

            <IconButton
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="h-10 w-10 sm:h-9 sm:w-9"
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] pb-[env(safe-area-inset-bottom)] text-[var(--sidebar-text)] lg:hidden"
      >
        {[
          { to: '/', label: 'Today', icon: CheckSquare },
          { to: '/calendar', label: 'Calendar', icon: Calendar },
          { to: '/study', label: 'Study', icon: Clock },
          { to: '/profile', label: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-[#FCFAF5]' : 'text-[var(--sidebar-text-muted)]',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-[2.5px] w-7 rounded-b-full bg-[var(--ember)]" />
                  )}
                  <Icon
                    className={cn('h-4.5 w-4.5', isActive && 'text-[#E3A586]')}
                    strokeWidth={1.8}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--sidebar-text-muted)]"
        >
          <Menu className="h-4.5 w-4.5" strokeWidth={1.8} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
