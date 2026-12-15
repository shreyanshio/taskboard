import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

if (typeof window.ResizeObserver === 'undefined') {
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
import { DashboardPage } from '@/features/tasks/DashboardPage';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import { StudyPage } from '@/features/study/StudyPage';
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage';
import { InsightsPage } from '@/features/insights/InsightsPage';
import { RoutinesPage } from '@/features/habits/RoutinesPage';
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage';
import { ProfilePage } from '@/features/profile/ProfilePage';

const mockAuthState = {
  profile: { id: 1, name: 'Maya Lin', email: 'maya@example.com' },
  setProfile: vi.fn(),
};

vi.mock('@/stores/auth.store', () => ({
  useAuthStore: (selector?: (s: typeof mockAuthState) => unknown) =>
    selector ? selector(mockAuthState) : mockAuthState,
}));

vi.mock('@/services/tasks.service', () => ({
  tasksService: { list: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/services/notes.service', () => ({
  notesService: { get: vi.fn().mockResolvedValue(null) },
}));
vi.mock('@/services/study.service', () => ({
  studyService: { getHistory: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/services/routines.service', () => ({
  routinesService: {
    list: vi.fn().mockResolvedValue([]),
    getLogsForRange: vi.fn().mockResolvedValue([]),
    getAnalytics: vi.fn().mockResolvedValue(null),
  },
}));
vi.mock('@/services/leaderboard.service', () => ({
  leaderboardService: { get: vi.fn().mockResolvedValue([]) },
}));

function wrap(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Authenticated Moss & Ember pages', () => {
  it('renders DashboardPage editorial greeting and empty state', async () => {
    render(wrap(<DashboardPage />));
    expect(screen.getByText(/A little clarity goes a long way/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/Nothing on your plate\. Let's plan something great\./i),
    ).toBeInTheDocument();
  });

  it('renders CalendarPage monthly grid', () => {
    render(wrap(<CalendarPage />));
    expect(screen.getByText(/Schedule & Deadlines/i)).toBeInTheDocument();
  });

  it('renders StudyPage Studio and Pomodoro Focus', () => {
    render(wrap(<StudyPage />));
    expect(screen.getByText(/Focus & Duration/i)).toBeInTheDocument();
    expect(screen.getByText(/Pomodoro Focus/i)).toBeInTheDocument();
  });

  it('renders AnalyticsPage with period selector', () => {
    render(wrap(<AnalyticsPage />));
    expect(screen.getByText(/Completion Streak/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '14D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '30D' })).toBeInTheDocument();
  });

  it('renders InsightsPage, RoutinesPage, LeaderboardPage, and ProfilePage', async () => {
    const r1 = render(wrap(<InsightsPage />));
    expect(screen.getByText(/Editorial Observations/i)).toBeInTheDocument();
    r1.unmount();

    const r2 = render(wrap(<RoutinesPage />));
    expect(await screen.findByText(/No habits tracked yet/i)).toBeInTheDocument();
    r2.unmount();

    const r3 = render(wrap(<LeaderboardPage />));
    expect(await screen.findByText(/No rankings yet/i)).toBeInTheDocument();
    r3.unmount();

    const r4 = render(wrap(<ProfilePage />));
    expect(screen.getByText(/Academic Journal & Account/i)).toBeInTheDocument();
    r4.unmount();
  });
});
