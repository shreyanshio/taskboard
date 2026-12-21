import type {
  StudyHistoryRow,
  StudySession,
  StudySubject,
  UpdateStudySessionDurationResponse,
  UserProfile,
} from '@/types';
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

  startSession(payload: { subject_id: string | number }): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/study/sessions/start', {
      method: 'POST',
      body: JSON.stringify({ subject_id: payload.subject_id }),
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
      body: JSON.stringify(
        subjectId !== undefined && subjectId !== null ? { subject_id: subjectId } : {},
      ),
    });
  },

  getHistory(): Promise<StudyHistoryRow[]> {
    const qs = buildRestQuery([
      ['select', 'date,subjects,total_secs,source,updated_at'],
      ['order', 'date.desc'],
    ]);
    return apiRequest<StudyHistoryRow[]>(`/api/rest/study_history${qs}`);
  },

  listSessions(limit = 50, signal?: AbortSignal): Promise<StudySession[]> {
    const qs = buildRestQuery([['limit', limit]]);
    return apiRequest<StudySession[]>(`/api/study/sessions${qs}`, { signal });
  },

  updateSessionDuration(
    sessionId: string,
    durationSeconds: number,
  ): Promise<UpdateStudySessionDurationResponse> {
    return apiRequest<UpdateStudySessionDurationResponse>(
      `/api/study/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ duration_seconds: durationSeconds }),
      },
    );
  },
};
