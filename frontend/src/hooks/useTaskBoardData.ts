import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import { tasksService, type CreateTaskPayload, type UpdateTaskPayload } from '@/services/tasks.service';
import { notesService } from '@/services/notes.service';
import { studyService } from '@/services/study.service';
import { routinesService } from '@/services/routines.service';
import { leaderboardService } from '@/services/leaderboard.service';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import type { StudySession, Task } from '@/types';
import { todayDateKey, toDateKey } from '@/lib/date';
import { getMonthRange } from '@/lib/habits';

export const queryKeys = {
  tasks: ['tasks'] as const,
  quickNote: ['quick_note'] as const,
  studyHistory: ['study_history'] as const,
  studySessions: ['study_sessions'] as const,
  routines: ['routines'] as const,
  routineLogs: (month: number, year: number) => ['routine_logs', year, month] as const,
  routineAnalytics: (month: number, year: number) => ['routine_analytics', year, month] as const,
  leaderboard: (dateParam: string) => ['leaderboard', dateParam] as const,
};

export function useTasksQuery() {
  const userId = useAuthStore((s) => s.profile?.id);
  return useQuery({
    queryKey: queryKeys.tasks,
    queryFn: () => tasksService.list(),
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTaskPayload) => tasksService.create(payload),
    onSuccess: (created) => {
      qc.setQueryData<Task[]>(queryKeys.tasks, (old) => (old ? [created, ...old] : [created]));
      toast.success('Task added');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to create task');
    },
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTaskPayload }) =>
      tasksService.update(id, payload),
    onMutate: async ({ id, payload }) => {
      await qc.cancelQueries({ queryKey: queryKeys.tasks });
      const previous = qc.getQueryData<Task[]>(queryKeys.tasks);
      if (previous) {
        qc.setQueryData<Task[]>(
          queryKeys.tasks,
          previous.map((t) => (t.id === id ? { ...t, ...payload } : t)),
        );
      }
      return { previous };
    },
    onSuccess: (updated) => {
      qc.setQueryData<Task[]>(queryKeys.tasks, (old) =>
        old ? old.map((t) => (t.id === updated.id ? updated : t)) : [updated],
      );
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(queryKeys.tasks, context.previous);
      }
      toast.error(err instanceof Error ? err.message : 'Failed to update task');
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskOrId: string | Task) => {
      const id = typeof taskOrId === 'string' ? taskOrId : taskOrId.id;
      const snapshot =
        typeof taskOrId === 'string'
          ? qc.getQueryData<Task[]>(queryKeys.tasks)?.find((t) => t.id === id)
          : taskOrId;
      await tasksService.remove(id);
      return { id, snapshot };
    },
    onSuccess: ({ id, snapshot }) => {
      qc.setQueryData<Task[]>(queryKeys.tasks, (old) => (old ? old.filter((t) => t.id !== id) : []));
      toast.success('Task deleted', {
        action: snapshot
          ? {
              label: 'Undo',
              onClick: () => {
                void tasksService
                  .create({
                    title: snapshot.title,
                    description: snapshot.description ?? '',
                    category: snapshot.category ?? 'study',
                    priority: snapshot.priority ?? 'normal',
                    date: snapshot.date,
                    time: snapshot.time ?? null,
                    subtasks: snapshot.subtasks ?? [],
                    pinned: snapshot.pinned,
                  })
                  .then((restored) => {
                    qc.setQueryData<Task[]>(queryKeys.tasks, (old) =>
                      old ? [restored, ...old] : [restored],
                    );
                    toast.success('Task restored');
                  })
                  .catch(() => {
                    toast.error('Could not undo task deletion');
                  });
              },
            }
          : undefined,
      });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete task');
    },
  });
}

export function useQuickNoteQuery() {
  const userId = useAuthStore((s) => s.profile?.id);
  return useQuery({
    queryKey: queryKeys.quickNote,
    queryFn: () => notesService.get(),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
}

export function useSaveQuickNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ content, existingId }: { content: string; existingId?: string | number }) =>
      notesService.save(content, existingId),
    onSuccess: (saved) => {
      qc.setQueryData(queryKeys.quickNote, saved);
      toast.success('Note saved to cloud');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not save note');
    },
  });
}

export function useStudyHistoryQuery() {
  const userId = useAuthStore((s) => s.profile?.id);
  return useQuery({
    queryKey: queryKeys.studyHistory,
    queryFn: () => studyService.getHistory(),
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}

export function useStudySessionsQuery(limit = 50) {
  const userId = useAuthStore((s) => s.profile?.id);
  return useQuery({
    queryKey: queryKeys.studySessions,
    queryFn: ({ signal }) => studyService.listSessions(limit, signal),
    enabled: Boolean(userId),
    staleTime: 15_000,
  });
}

export function useUpdateStudySessionDuration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, durationSeconds }: { sessionId: string; durationSeconds: number }) =>
      studyService.updateSessionDuration(sessionId, durationSeconds),
    onSuccess: (result) => {
      // Update exact edited session in cache immediately after DB confirmation
      qc.setQueryData<StudySession[]>(queryKeys.studySessions, (old) =>
        old
          ? old.map((s) => (s.id === result.session.id ? result.session : s))
          : [result.session],
      );
      // Hydrate updated profile totals & subject counters without resetting unrelated state
      useStudyStore.getState().hydrateFromProfile(result.profile, true);
      useAuthStore.getState().setProfile(result.profile);
      // Refresh all derived views (Analytics, Insights, Profile, Leaderboard, Daily History)
      void qc.invalidateQueries({ queryKey: queryKeys.studyHistory });
      void qc.invalidateQueries({ queryKey: ['leaderboard'] });
    },
  });
}

export function useRoutinesQuery() {
  const userId = useAuthStore((s) => s.profile?.id);
  return useQuery({
    queryKey: queryKeys.routines,
    queryFn: () => routinesService.list(),
    enabled: Boolean(userId),
  });
}

export function useRoutineLogsQuery(month: number, year: number) {
  const userId = useAuthStore((s) => s.profile?.id);
  const { start, end } = getMonthRange(year, month);
  return useQuery({
    queryKey: queryKeys.routineLogs(month, year),
    queryFn: ({ signal }) => routinesService.getLogsForRange(start, end, signal),
    enabled: Boolean(userId),
    staleTime: 15_000,
  });
}

export function useRoutineAnalyticsQuery(month: number, year: number) {
  const userId = useAuthStore((s) => s.profile?.id);
  return useQuery({
    queryKey: queryKeys.routineAnalytics(month, year),
    queryFn: ({ signal }) => routinesService.getAnalytics(month, year, signal),
    enabled: Boolean(userId),
    staleTime: 15_000,
  });
}

export function useLeaderboardQuery(dateParam: string) {
  return useQuery({
    queryKey: queryKeys.leaderboard(dateParam),
    queryFn: () => leaderboardService.get(dateParam),
    enabled: true,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function computeStreak(tasks: Task[]): number {
  const byDate = new Map<string, Task[]>();
  for (const t of tasks) {
    const dk = t.date || todayDateKey();
    const arr = byDate.get(dk);
    if (arr) arr.push(t);
    else byDate.set(dk, [t]);
  }
  let streak = 0;
  const now = new Date();
  for (let i = 0; i < 365; i++) {
    const dk = toDateKey(subDays(now, i));
    const dayTasks = byDate.get(dk) ?? [];
    if (i > 0 && dayTasks.length === 0) break;
    if (dayTasks.some((t) => t.done)) streak++;
    else if (i > 0) break;
  }
  return streak;
}

export function computeLevel(tasks: Task[]): {
  level: number;
  into: number;
  need: number;
  totalDone: number;
} {
  const totalDone = tasks.filter((t) => t.done).length;
  return {
    level: Math.floor(totalDone / 5) + 1,
    into: totalDone % 5,
    need: 5,
    totalDone,
  };
}

export function computeFocusScore(tasksToday: Task[], studySecondsToday: number): number {
  const taskPart =
    tasksToday.length > 0
      ? (tasksToday.filter((t) => t.done).length / tasksToday.length) * 60
      : 0;
  const studyPart = Math.min(studySecondsToday / 14400, 1) * 40;
  return Math.min(Math.round(taskPart + studyPart), 100);
}

export function formatShortDayLabel(date: Date): string {
  return format(date, 'EEE');
}
