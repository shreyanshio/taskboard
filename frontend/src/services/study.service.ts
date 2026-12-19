import type { StudyHistoryRow, StudySubject, UserProfile } from '@/types';
import { apiRequest, buildRestQuery } from '@/lib/api';

export interface StudySyncPayload {
  study_subjects: Array<Pick<StudySubject, 'id' | 'name' | 'color'>>;
}

export const studyService = {
  syncMetadata(payload: StudySyncPayload): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  startSession(payload: {
    subject_id: string | number;
    subject_name?: string;
    subject_color?: string;
  }): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  heartbeatSession(sessionId?: string): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/sessions/heartbeat', {
      method: 'POST',
      body: JSON.stringify(sessionId ? { session_id: sessionId } : {}),
    });
  },

  stopSession(sessionId?: string): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/sessions/stop', {
      method: 'POST',
      body: JSON.stringify(sessionId ? { session_id: sessionId } : {}),
    });
  },

  resetDay(subjectId?: string | number | null): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/reset', {
      method: 'POST',
      body: JSON.stringify(subjectId !== undefined && subjectId !== null ? { subject_id: subjectId } : {}),
    });
  },

  getHistory(): Promise<StudyHistoryRow[]> {
    const qs = buildRestQuery([
      ['select', 'date,subjects,total_secs,updated_at'],
      ['order', 'date.desc'],
    ]);
    return apiRequest<StudyHistoryRow[]>(`/api/rest/study_history${qs}`);
  },
};
