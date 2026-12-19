import type { LeaderboardEntry } from '@/types';
import { apiRequest } from '@/lib/api';

export const leaderboardService = {
  get(dateParam: string): Promise<LeaderboardEntry[]> {
    return apiRequest<LeaderboardEntry[]>(
      `/api/leaderboard?date=${encodeURIComponent(dateParam)}`,
      { skipAuth: true },
    );
  },
};
