import type { StudyHistoryRow, StudySubject, StudyTimer, UserProfile } from '@/types';
import { apiRequest, buildRestQuery } from '@/lib/api';

export interface StudySyncPayload {
  study_subjects: StudySubject[];
  study_timer: StudyTimer | null;
}

export const studyService = {
  sync(payload: StudySyncPayload): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getHistory(): Promise<StudyHistoryRow[]> {
    const qs = buildRestQuery([['select', 'date,subjects,total_secs,updated_at'], ['order', 'date.desc']]);
    return apiRequest<StudyHistoryRow[]>(`/api/rest/study_history${qs}`);
  },

  upsertHistory(row: StudyHistoryRow): Promise<StudyHistoryRow[]> {
    return apiRequest<StudyHistoryRow[]>('/api/rest/study_history', {
      method: 'POST',
      headers: { 'x-upsert': 'true' },
      body: JSON.stringify({
        date: row.date,
        subjects: row.subjects,
        total_secs: row.total_secs ?? 0,
        updated_at: row.updated_at ?? new Date().toISOString(),
      }),
    });
  },
};
