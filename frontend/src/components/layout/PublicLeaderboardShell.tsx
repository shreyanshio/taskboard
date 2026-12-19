import { Link, Outlet } from 'react-router-dom';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { InstallPwaCard } from '@/components/pwa/InstallPwaCard';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { useThemeStore } from '@/stores/theme.store';

export function PublicLeaderboardShell() {
  const resolved = useThemeStore((s) => s.resolved);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/92 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/leaderboard" className="min-w-0">
            <BrandMark tone="auto" size={28} subtitle="Public Standings" />
          </Link>
          <div className="flex items-center gap-2">
            <InstallPwaCard variant="inline-link" className="mr-1 hidden text-xs sm:inline-flex" />
            <IconButton
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
            <Link to="/auth">
              <Button type="button" size="sm">
                Sign in <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
