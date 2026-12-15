import { create } from 'zustand';
import { toast } from 'sonner';
import { todayDateKey } from '@/lib/date';
import { studyService } from '@/services/study.service';
import type { StudySubject, StudyTimer, UserProfile } from '@/types';

export const SUBJECT_COLORS = [
  '#55D6B0',
  '#8B7CFF',
  '#F5BD63',
  '#76B7FF',
  '#FF727A',
  '#38BDF8',
  '#A78BFA',
  '#34D399',
  '#FBBF24',
  '#F472B6',
];

interface StudyState {
  userId: string | number | null;
  subjects: StudySubject[];
  activeTimer: StudyTimer | null;
  baseSecsOnStart: number;
  nowEpoch: number;
  syncing: boolean;
  hydrateFromProfile: (profile: UserProfile) => void;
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

export const useStudyStore = create<StudyState>((set, get) => ({
  userId: null,
  subjects: [],
  activeTimer: null,
  baseSecsOnStart: 0,
  nowEpoch: Math.floor(Date.now() / 1000),
  syncing: false,

  hydrateFromProfile: (profile) => {
    const today = todayDateKey();
    const uid = profile.id;
    let subjects: StudySubject[] = [];

    if (profile.study_date === today && Array.isArray(profile.study_subjects)) {
      subjects = profile.study_subjects.map((s) => ({
        id: s.id,
        name: s.name || 'Subject',
        secs: Number(s.secs || 0),
        color: s.color || '#55D6B0',
      }));
    } else if (Array.isArray(profile.study_subjects)) {
      // New day: preserve configured subjects with 0 seconds
      subjects = profile.study_subjects.map((s) => ({
        id: s.id,
        name: s.name || 'Subject',
        secs: 0,
        color: s.color || '#55D6B0',
      }));
    }

    let activeTimer: StudyTimer | null = null;
    let baseSecsOnStart = 0;
    if (profile.study_timer && profile.study_timer.subject_id) {
      const match = subjects.find((s) => String(s.id) === String(profile.study_timer?.subject_id));
      if (match) {
        activeTimer = profile.study_timer;
        baseSecsOnStart = match.secs;
      }
    }

    saveLocal(uid, subjects);
    set({
      userId: uid,
      subjects,
      activeTimer,
      baseSecsOnStart,
      nowEpoch: Math.floor(Date.now() / 1000),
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
    const { activeTimer, baseSecsOnStart, nowEpoch } = get();
    if (activeTimer && String(activeTimer.subject_id) === String(subject.id)) {
      const elapsed = Math.max(0, nowEpoch - activeTimer.started_at);
      return baseSecsOnStart + elapsed;
    }
    return subject.secs;
  },

  getTodayTotalSeconds: () => {
    const { subjects, getLiveSubjectSeconds } = get();
    return subjects.reduce((acc, s) => acc + getLiveSubjectSeconds(s), 0);
  },

  syncToCloud: async () => {
    const { userId, subjects, activeTimer, getLiveSubjectSeconds } = get();
    if (!userId) return;
    const payloadSubjects = subjects.map((s) => ({
      ...s,
      secs: getLiveSubjectSeconds(s),
    }));
    const today = todayDateKey();
    const totalSecs = payloadSubjects.reduce((acc, s) => acc + s.secs, 0);
    set({ syncing: true });
    try {
      await studyService.sync({
        study_subjects: payloadSubjects,
        study_timer: activeTimer,
      });
      if (totalSecs > 0) {
        const snap: Record<string, { name: string; secs: number; color: string }> = {};
        for (const s of payloadSubjects) {
          if (s.secs > 0) snap[String(s.id)] = { name: s.name, secs: s.secs, color: s.color };
        }
        await studyService.upsertHistory({
          date: today,
          subjects: snap,
          total_secs: totalSecs,
          updated_at: new Date().toISOString(),
        });
      }
    } catch {
      // non-fatal background sync
    } finally {
      set({ syncing: false });
    }
  },

  addSubject: async (rawName) => {
    const name = rawName.trim();
    if (!name) return;
    const { subjects, userId } = get();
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
    const updated = [...subjects, next];
    saveLocal(userId, updated);
    set({ subjects: updated });
    await get().syncToCloud();
    toast.success(`Added ${name}`);
  },

  renameSubject: async (id, rawName) => {
    const name = rawName.trim();
    if (!name) return;
    const { subjects, activeTimer, userId } = get();
    const updated = subjects.map((s) => (String(s.id) === String(id) ? { ...s, name } : s));
    const nextTimer =
      activeTimer && String(activeTimer.subject_id) === String(id)
        ? { ...activeTimer, subject_name: name }
        : activeTimer;
    saveLocal(userId, updated);
    set({ subjects: updated, activeTimer: nextTimer });
    await get().syncToCloud();
  },

  deleteSubject: async (id) => {
    const { subjects, activeTimer, userId } = get();
    const isActive = activeTimer && String(activeTimer.subject_id) === String(id);
    const updated = subjects.filter((s) => String(s.id) !== String(id));
    const nextTimer = isActive ? null : activeTimer;
    saveLocal(userId, updated);
    set({ subjects: updated, activeTimer: nextTimer });
    if (isActive) ensureTimersRunning(() => get().tick(), () => void get().syncToCloud(), false);
    await get().syncToCloud();
    toast.success('Subject removed');
  },

  resetSubject: async (id) => {
    const { subjects, activeTimer, userId } = get();
    const isActive = activeTimer && String(activeTimer.subject_id) === String(id);
    const updated = subjects.map((s) => (String(s.id) === String(id) ? { ...s, secs: 0 } : s));
    const nextTimer = isActive ? null : activeTimer;
    saveLocal(userId, updated);
    set({ subjects: updated, activeTimer: nextTimer, baseSecsOnStart: 0 });
    if (isActive) ensureTimersRunning(() => get().tick(), () => void get().syncToCloud(), false);
    await get().syncToCloud();
  },

  resetAll: async () => {
    const { subjects, userId } = get();
    const updated = subjects.map((s) => ({ ...s, secs: 0 }));
    saveLocal(userId, updated);
    set({ subjects: updated, activeTimer: null, baseSecsOnStart: 0 });
    ensureTimersRunning(() => get().tick(), () => void get().syncToCloud(), false);
    await get().syncToCloud();
    toast.info('All study timers reset');
  },

  toggleSubject: async (id) => {
    const { subjects, activeTimer, userId, getLiveSubjectSeconds } = get();
    const now = Math.floor(Date.now() / 1000);
    const target = subjects.find((s) => String(s.id) === String(id));
    if (!target) return;

    // Commit any currently active subject's elapsed seconds first
    const committed = subjects.map((s) => ({
      ...s,
      secs: activeTimer && String(activeTimer.subject_id) === String(s.id) ? getLiveSubjectSeconds(s) : s.secs,
    }));

    const isStoppingSame = activeTimer && String(activeTimer.subject_id) === String(id);
    if (isStoppingSame) {
      saveLocal(userId, committed);
      set({ subjects: committed, activeTimer: null, baseSecsOnStart: 0, nowEpoch: now });
      ensureTimersRunning(() => get().tick(), () => void get().syncToCloud(), false);
      await get().syncToCloud();
      return;
    }

    const updatedTarget = committed.find((s) => String(s.id) === String(id))!;
    const nextTimer: StudyTimer = {
      subject_id: updatedTarget.id,
      started_at: now,
      subject_name: updatedTarget.name,
    };
    saveLocal(userId, committed);
    set({
      subjects: committed,
      activeTimer: nextTimer,
      baseSecsOnStart: updatedTarget.secs,
      nowEpoch: now,
    });
    ensureTimersRunning(() => get().tick(), () => void get().syncToCloud(), true);
    await get().syncToCloud();
  },

  clearOnLogout: () => {
    ensureTimersRunning(() => {}, () => {}, false);
    set({ userId: null, subjects: [], activeTimer: null, baseSecsOnStart: 0 });
  },
}));
