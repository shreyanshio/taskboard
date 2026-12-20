import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { useAuthStore } from '@/stores/auth.store';

const AppShell = React.lazy(() =>
  import('@/components/layout/AppShell').then((m) => ({ default: m.AppShell })),
);
const PublicLeaderboardShell = React.lazy(() =>
  import('@/components/layout/PublicLeaderboardShell').then((m) => ({
    default: m.PublicLeaderboardShell,
  })),
);
const AuthPage = React.lazy(() =>
  import('@/features/auth/AuthPage').then((m) => ({ default: m.AuthPage })),
);
const DashboardPage = React.lazy(() =>
  import('@/features/tasks/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const CalendarPage = React.lazy(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);
const StudyPage = React.lazy(() =>
  import('@/features/study/StudyPage').then((m) => ({ default: m.StudyPage })),
);
const RoutinesPage = React.lazy(() =>
  import('@/features/habits/RoutinesPage').then((m) => ({ default: m.RoutinesPage })),
);
const AnalyticsPage = React.lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const InsightsPage = React.lazy(() =>
  import('@/features/insights/InsightsPage').then((m) => ({ default: m.InsightsPage })),
);
const LeaderboardPage = React.lazy(() =>
  import('@/features/leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })),
);
const ProfilePage = React.lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AboutUpdatesPage = React.lazy(() =>
  import('@/features/about/AboutUpdatesPage').then((m) => ({ default: m.AboutUpdatesPage })),
);

function RouteLoader() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]" />
    </div>
  );
}

export function AppRouter() {
  const { initialized, loading, session, profile } = useAuthStore();

  if (!initialized || loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] text-[var(--ink)]">
        <BrandMark tone="auto" size={32} />
        <div className="mt-2 h-5 w-5 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]" />
      </div>
    );
  }

  const isAuthed = Boolean(session?.access_token && profile);

  return (
    <BrowserRouter>
      <React.Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route
            path="/auth"
            element={isAuthed ? <Navigate to="/" replace /> : <AuthPage />}
          />
          <Route
            path="/leaderboard"
            element={isAuthed ? <AppShell /> : <PublicLeaderboardShell />}
          >
            <Route index element={<LeaderboardPage />} />
          </Route>
          <Route
            path="/about"
            element={isAuthed ? <AppShell /> : <PublicLeaderboardShell subtitle="About & Updates" />}
          >
            <Route index element={<AboutUpdatesPage />} />
          </Route>
          <Route
            element={isAuthed ? <AppShell /> : <Navigate to="/auth" replace />}
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/routines" element={<RoutinesPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to={isAuthed ? '/' : '/auth'} replace />} />
        </Routes>
      </React.Suspense>
    </BrowserRouter>
  );
}
