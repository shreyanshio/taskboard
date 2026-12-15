import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { AuthPage } from '@/features/auth/AuthPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { useAuthStore } from '@/stores/auth.store';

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

function RouteLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--indigo)]" />
    </div>
  );
}

export function AppRouter() {
  const { initialized, loading, session, profile, isRecoveryMode } = useAuthStore();

  if (!initialized || loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] text-[var(--text-primary)]">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[image:var(--indigo-grad)] font-display text-lg font-extrabold text-white">
          T
        </div>
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--indigo)]" />
        <p className="text-xs text-[var(--text-secondary)]">Loading TaskBoard…</p>
      </div>
    );
  }

  if (isRecoveryMode) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<ResetPasswordPage />} />
        </Routes>
      </BrowserRouter>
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
            element={isAuthed ? <AppShell /> : <Navigate to="/auth" replace />}
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/routines" element={<RoutinesPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to={isAuthed ? '/' : '/auth'} replace />} />
        </Routes>
      </React.Suspense>
    </BrowserRouter>
  );
}
