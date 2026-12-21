import { create } from 'zustand';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api';
import { todayDateKey } from '@/lib/date';
import { studyService } from '@/services/study.service';
import type { StudySubject, StudyTimer, UserProfile } from '@/types';

export const SUBJECT_COLORS = [
  '#D6F25A',
  '#A8C4B4',
  '#E7B96A',
  '#B8A8DB',
  '#82A9B2',
  '#8FD6A0',
  '#C9DE67',
  '#9FB1C0',
  '#D49C89',
  '#94A89F',
];

interface StudyState {
  userId: string | number | null;
  subjects: StudySubject[];
  activeTimer: StudyTimer | null;
  baseSecsOnStart: number;
  liveAnchorEpoch: number;
  nowEpoch: number;
  syncing: boolean;
  rateLimitUntilMs: number;
  hydrateFromProfile: (profile: UserProfile, anchorAtNow?: boolean) => void;
  addSubject: (name: string) => Promise<void>;
  renameSubject: (id: string | number, name: string) => Promise<void>;
  deleteSubject: (id: string | number) => Promise<void>;
  resetSubject: (id: string | number) => Promise<void>;
  resetAll: () => Promise<void>;
  toggleSubject: (id: string | number) => Promise<void>;
  tick: () => void;
  syncToCloud: () => Promise<void>;
  getLiveSubjectSeconds: (subject: StudySubject) => number;
  getTodayTotalSeconds: () => number;
  clearOnLogout: () => void;
}

let _tickHandle: number | null = null;
let _syncHandle: number | null = null;
let _syncInFlight = false;

function ensureTimersRunning(start: () => void, sync: () => void, active: boolean) {
  if (_tickHandle !== null) {
    window.clearInterval(_tickHandle);
    _tickHandle = null;
  }
  if (_syncHandle !== null) {
    window.clearInterval(_syncHandle);
    _syncHandle = null;
  }
  if (active) {
    _tickHandle = window.setInterval(start, 1000);
    _syncHandle = window.setInterval(sync, 30_000);
  }
}

function saveLocal(userId: string | number | null, subjects: StudySubject[]) {
  if (!userId) return;
  try {
    localStorage.setItem(`tb_study_v3_${userId}`, JSON.stringify(subjects));
    localStorage.setItem(`tb_sdate_v3_${userId}`, todayDateKey());
  } catch {
    // ignore storage quota errors
  }
}

function handleStudyError(
  err: unknown,
  set: (partial: Partial<StudyState>) => void,
  fallbackMessage: string,
  silentIfBackground = false,
): void {
  if (err instanceof ApiError && err.status === 429) {
    const waitSecs = Math.max(1, err.retryAfterSeconds ?? 10);
    set({ rateLimitUntilMs: Date.now() + waitSecs * 1000 });
    toast.error(`Too many study requests. Pausing sync for ${waitSecs}s.`, {
      id: 'study-rate-limit',
    });
    return;
  }
  if (!silentIfBackground) {
    toast.error(err instanceof Error ? err.message : fallbackMessage);
  }
}

export const useStudyStore = create<StudyState>((set, get) => ({
  userId: null,
  subjects: [],
  activeTimer: null,
  baseSecsOnStart: 0,
  liveAnchorEpoch: Math.floor(Date.now() / 1000),
  nowEpoch: Math.floor(Date.now() / 1000),
  syncing: false,
  rateLimitUntilMs: 0,

  hydrateFromProfile: (profile, anchorAtNow = false) => {
    const today = todayDateKey();
    const nowSec = Math.floor(Date.now() / 1000);
    const uid = profile.id;
    let subjects: StudySubject[] = [];

    if (profile.study_date === today && Array.isArray(profile.study_subjects)) {
      subjects = profile.study_subjects.map((s) => ({
        id: s.id,
        name: s.name || 'Subject',
        secs: Math.max(0, Number(s.secs || 0)),
        color: s.color || '#D6F25A',
      }));
    } else if (Array.isArray(profile.study_subjects)) {
      subjects = profile.study_subjects.map((s) => ({
        id: s.id,
        name: s.name || 'Subject',
        secs: 0,
        color: s.color || '#D6F25A',
      }));
    }

    let activeTimer: StudyTimer | null = null;
    let baseSecsOnStart = 0;
    let liveAnchorEpoch = nowSec;
    const rawTimer = profile.study_timer;
    if (rawTimer && rawTimer.subject_id) {
      const match = subjects.find((s) => String(s.id) === String(rawTimer.subject_id));
      const rawHeartbeat = Number(rawTimer.last_heartbeat_at);
      const rawStarted = Number(rawTimer.started_at);
      const hasValidHeartbeat = Number.isFinite(rawHeartbeat) && rawHeartbeat > 0;
      const hasValidStarted = Number.isFinite(rawStarted) && rawStarted > 0;

      // Never invent an authoritative timestamp for malformed legacy timer metadata
      if (match && (hasValidHeartbeat || hasValidStarted)) {
        activeTimer = {
          ...rawTimer,
          subject_name: match.name,
          subject_color: rawTimer.subject_color || match.color,
          started_at: hasValidStarted ? rawStarted : rawHeartbeat,
          last_heartbeat_at: hasValidHeartbeat ? rawHeartbeat : undefined,
        };
        baseSecsOnStart = match.secs;

        // Use the server heartbeat anchor only when this profile snapshot belongs
        // to the current application day. A session crossing midnight may still
        // carry yesterday's last heartbeat; showing that entire gap as today's
        // elapsed time would temporarily double-count yesterday until the next
        // server heartbeat refreshes the split daily ledger.
        if (hasValidHeartbeat && profile.study_date === today) {
          liveAnchorEpoch = Math.trunc(rawHeartbeat);
        } else if (anchorAtNow || profile.study_date !== today) {
          liveAnchorEpoch = nowSec;
        } else {
          const prev = get();
          const sameSession =
            prev.activeTimer &&
            rawTimer.session_id &&
            prev.activeTimer.session_id === rawTimer.session_id;
          liveAnchorEpoch = sameSession ? prev.liveAnchorEpoch : Math.trunc(rawStarted);
        }
      }
    }

    saveLocal(uid, subjects);
    set({
      userId: uid,
      subjects,
      activeTimer,
      baseSecsOnStart,
      liveAnchorEpoch,
      nowEpoch: nowSec,
    });

    ensureTimersRunning(
      () => get().tick(),
      () => void get().syncToCloud(),
      Boolean(activeTimer),
    );
  },

  tick: () => {
    set({ nowEpoch: Math.floor(Date.now() / 1000) });
  },

  getLiveSubjectSeconds: (subject) => {
    const { activeTimer, baseSecsOnStart, liveAnchorEpoch, nowEpoch } = get();
    if (activeTimer && String(activeTimer.subject_id) === String(subject.id)) {
      const elapsed = Math.max(0, nowEpoch - liveAnchorEpoch);
      return baseSecsOnStart + elapsed;
    }
    return subject.secs;
  },

  getTodayTotalSeconds: () => {
    const { subjects, getLiveSubjectSeconds } = get();
    return subjects.reduce((acc, s) => acc + getLiveSubjectSeconds(s), 0);
  },

  /**
   * Periodic server-verified heartbeat when a timer is active.
   * Honors HTTP 429 Retry-After cooldowns and never overlaps in-flight requests.
   */
  syncToCloud: async () => {
    const { userId, activeTimer, rateLimitUntilMs } = get();
    if (!userId || !activeTimer || _syncInFlight) return;
    if (Date.now() < rateLimitUntilMs) return;

    _syncInFlight = true;
    set({ syncing: true });
    try {
      const updatedProfile = await studyService.heartbeatSession(activeTimer.session_id);
      get().hydrateFromProfile(updatedProfile, true);
    } catch (err) {
      handleStudyError(err, set, 'Could not sync study session', true);
    } finally {
      _syncInFlight = false;
      set({ syncing: false });
    }
  },

  addSubject: async (rawName) => {
    const name = rawName.trim();
    if (!name) return;
    const { subjects, userId, rateLimitUntilMs } = get();
    if (!userId || Date.now() < rateLimitUntilMs) {
      if (Date.now() < rateLimitUntilMs) {
        toast.error('Please wait a moment before updating subjects.');
      }
      return;
    }
    if (subjects.length >= 10) {
      toast.error('Maximum 10 subjects allowed');
      return;
    }
    const next: StudySubject = {
      id: Date.now(),
      name,
      secs: 0,
      color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length],
    };
    const previous = subjects;
    const updated = [...subjects, next];
    saveLocal(userId, updated);
    set({ subjects: updated, syncing: true });
    try {
      const profile = await studyService.syncMetadata({
        study_subjects: updated.map(({ id, name: sName, color }) => ({ id, name: sName, color })),
      });
      get().hydrateFromProfile(profile, true);
      toast.success(`Added ${name}`);
    } catch (err) {
      saveLocal(userId, previous);
      set({ subjects: previous });
      handleStudyError(err, set, 'Could not add subject');
    } finally {
      set({ syncing: false });
    }
  },

  renameSubject: async (id, rawName) => {
    const name = rawName.trim();
    if (!name) return;
    const { subjects, activeTimer, userId, rateLimitUntilMs } = get();
    if (!userId || Date.now() < rateLimitUntilMs) return;
    const previousSubjects = subjects;
    const previousTimer = activeTimer;
    const updated = subjects.map((s) => (String(s.id) === String(id) ? { ...s, name } : s));
    const nextTimer =
      activeTimer && String(activeTimer.subject_id) === String(id)
        ? { ...activeTimer, subject_name: name }
        : activeTimer;
    saveLocal(userId, updated);
    set({ subjects: updated, activeTimer: nextTimer, syncing: true });
    try {
      const profile = await studyService.syncMetadata({
        study_subjects: updated.map(({ id: sId, name: sName, color }) => ({
          id: sId,
          name: sName,
          color,
        })),
      });
      get().hydrateFromProfile(profile, true);
    } catch (err) {
      saveLocal(userId, previousSubjects);
      set({ subjects: previousSubjects, activeTimer: previousTimer });
      handleStudyError(err, set, 'Could not rename subject');
    } finally {
      set({ syncing: false });
    }
  },

  deleteSubject: async (id) => {
    const { subjects, activeTimer, userId, rateLimitUntilMs } = get();
    if (!userId || Date.now() < rateLimitUntilMs) return;
    const previousSubjects = subjects;
    const previousTimer = activeTimer;
    const isActive = activeTimer && String(activeTimer.subject_id) === String(id);
    const updated = subjects.filter((s) => String(s.id) !== String(id));
    const nextTimer = isActive ? null : activeTimer;
    saveLocal(userId, updated);
    set({ subjects: updated, activeTimer: nextTimer, syncing: true });
    if (isActive)
      ensureTimersRunning(
        () => get().tick(),
        () => void get().syncToCloud(),
        false,
      );
    try {
      const profile = await studyService.syncMetadata({
        study_subjects: updated.map(({ id: sId, name: sName, color }) => ({
          id: sId,
          name: sName,
          color,
        })),
      });
      get().hydrateFromProfile(profile, true);
      toast.success('Subject removed');
    } catch (err) {
      saveLocal(userId, previousSubjects);
      set({ subjects: previousSubjects, activeTimer: previousTimer });
      ensureTimersRunning(
        () => get().tick(),
        () => void get().syncToCloud(),
        Boolean(previousTimer),
      );
      handleStudyError(err, set, 'Could not remove subject');
    } finally {
      set({ syncing: false });
    }
  },

  resetSubject: async (id) => {
    const { userId, rateLimitUntilMs } = get();
    if (!userId || Date.now() < rateLimitUntilMs) return;
    set({ syncing: true });
    try {
      const profile = await studyService.resetDay(id);
      get().hydrateFromProfile(profile);
    } catch (err) {
      handleStudyError(err, set, 'Could not reset subject timer');
    } finally {
      set({ syncing: false });
    }
  },

  resetAll: async () => {
    const { userId, rateLimitUntilMs } = get();
    if (!userId || Date.now() < rateLimitUntilMs) return;
    set({ syncing: true });
    try {
      const profile = await studyService.resetDay(null);
      get().hydrateFromProfile(profile);
      toast.info('All study timers reset');
    } catch (err) {
      handleStudyError(err, set, 'Could not reset study timers');
    } finally {
      set({ syncing: false });
    }
  },

  toggleSubject: async (id) => {
    const { subjects, activeTimer, userId, rateLimitUntilMs } = get();
    if (!userId || Date.now() < rateLimitUntilMs) {
      if (Date.now() < rateLimitUntilMs) {
        toast.error('Please wait a moment before toggling the timer.');
      }
      return;
    }
    const target = subjects.find((s) => String(s.id) === String(id));
    if (!target) return;

    const isStoppingSame = activeTimer && String(activeTimer.subject_id) === String(id);
    set({ syncing: true });
    try {
      const profile = isStoppingSame
        ? await studyService.stopSession(activeTimer.session_id)
        : await studyService.startSession({
            subject_id: target.id,
          });
      get().hydrateFromProfile(profile);
    } catch (err) {
      handleStudyError(err, set, 'Could not update study timer');
    } finally {
      set({ syncing: false });
    }
  },

  clearOnLogout: () => {
    const prevUserId = get().userId;
    ensureTimersRunning(
      () => {},
      () => {},
      false,
    );
    _syncInFlight = false;
    if (prevUserId) {
      try {
        localStorage.removeItem(`tb_study_v3_${prevUserId}`);
        localStorage.removeItem(`tb_sdate_v3_${prevUserId}`);
      } catch {
        // ignore storage access errors on logout
      }
    }
    set({
      userId: null,
      subjects: [],
      activeTimer: null,
      baseSecsOnStart: 0,
      syncing: false,
      rateLimitUntilMs: 0,
    });
  },
}));
