import type { Routine, RoutineAnalyticsResponse, RoutineLog } from '@/types';
import { apiRequest, buildRestQuery } from '@/lib/api';

export const routinesService = {
  list(): Promise<Routine[]> {
    const qs = buildRestQuery([
      ['select', '*'],
      ['order', 'order.asc'],
    ]);
    return apiRequest<Routine[]>(`/api/rest/routines${qs}`);
  },

  async create(payload: { name: string; icon: string; order: number }): Promise<Routine> {
    const rows = await apiRequest<Routine[]>('/api/rest/routines', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return rows[0];
  },

  async update(id: string | number, payload: { name: string; icon?: string }): Promise<Routine> {
    const qs = buildRestQuery([['id', `eq.${id}`]]);
    const rows = await apiRequest<Routine[]>(`/api/rest/routines${qs}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return rows[0];
  },

  remove(id: string | number): Promise<{ ok: boolean }> {
    const qs = buildRestQuery([['id', `eq.${id}`]]);
    return apiRequest<{ ok: boolean }>(`/api/rest/routines${qs}`, {
      method: 'DELETE',
    });
  },

  getLogsForRange(start: string, end: string, signal?: AbortSignal): Promise<RoutineLog[]> {
    const qs = buildRestQuery([
      ['select', 'routine_id,date,done'],
      ['date', `gte.${start}`],
      ['date', `lte.${end}`],
    ]);
    return apiRequest<RoutineLog[]>(`/api/rest/routine_logs${qs}`, { signal });
  },

  toggleLog(payload: {
    routine_id: string | number;
    date: string;
    done: boolean;
  }): Promise<RoutineLog[]> {
    const qs = buildRestQuery([['select', 'routine_id,date,done']]);
    return apiRequest<RoutineLog[]>(`/api/rest/routine_logs${qs}`, {
      method: 'POST',
      headers: { 'x-upsert': 'true' },
      body: JSON.stringify(payload),
    });
  },

  getAnalytics(
    month: number,
    year: number,
    signal?: AbortSignal,
  ): Promise<RoutineAnalyticsResponse> {
    return apiRequest<RoutineAnalyticsResponse>(
      `/api/routines/analytics?month=${month}&year=${year}`,
      { signal },
    );
  },
};
