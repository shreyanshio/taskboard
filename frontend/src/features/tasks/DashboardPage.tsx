import * as React from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  ListTodo,
  Save,
} from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import { StudyTimerWidget, LiveStudyTotalText } from '@/components/study/StudyTimerWidget';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Dialog } from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Input';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { TaskEditorDialog } from '@/components/tasks/TaskEditorDialog';
import {
  computeFocusScore,
  computeStreak,
  useCreateTask,
  useDeleteTask,
  useQuickNoteQuery,
  useSaveQuickNote,
  useTasksQuery,
  useUpdateTask,
} from '@/hooks/useTaskBoardData';
import { getGreeting, todayDateKey, toDateKey } from '@/lib/date';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useUiStore } from '@/stores/ui.store';
import type { Task } from '@/types';

type TaskFilter =
  'all' | 'pending' | 'done' | 'high' | 'pinned' | 'study' | 'work' | 'personal' | 'health';

const FILTERS: Array<{ id: TaskFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'done', label: 'Completed' },
  { id: 'high', label: 'High Priority' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'study', label: 'Study' },
  { id: 'work', label: 'Work' },
  { id: 'personal', label: 'Personal' },
  { id: 'health', label: 'Health' },
];

function LiveFocusPill({ todayTasks, streak }: { todayTasks: Task[]; streak: number }) {
  const nowEpoch = useStudyStore((s) => (s.activeTimer ? s.nowEpoch : 0));
  const subjects = useStudyStore((s) => s.subjects);
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);
  void nowEpoch;
  void subjects;
  const studySecondsToday = getTodayTotalSeconds();
  const focusScore = computeFocusScore(todayTasks, studySecondsToday);
  const hasRealActivity = todayTasks.length > 0 || studySecondsToday > 0 || streak > 0;

  if (!hasRealActivity) return null;

  return (
    <div className="flex items-center gap-4 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-[var(--shadow-xs)]">
      <div className="text-right">
        <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
          Daily Focus
        </div>
        <div className="font-mono-tech text-base font-semibold tabular-nums text-[var(--ink)]">
          {focusScore}%
        </div>
      </div>
      {streak > 0 && (
        <>
          <div className="h-7 w-px bg-[var(--border)]" />
          <div className="text-right">
            <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
              Streak
            </div>
            <div className="font-mono-tech text-base font-semibold tabular-nums text-[var(--ink)]">
              {streak}d
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function DashboardPage() {
  const profile = useAuthStore((s) => s.profile);
  const searchQuery = useUiStore((s) => s.searchQuery);

  const [viewDateKey, setViewDateKey] = React.useState(todayDateKey());
  const [filter, setFilter] = React.useState<TaskFilter>('all');
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = React.useState<Task | null>(null);

  const {
    data: tasks = [],
    isLoading: tasksLoading,
    isError: tasksError,
    refetch: refetchTasks,
  } = useTasksQuery();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const { data: quickNote, isError: noteError } = useQuickNoteQuery();
  const saveQuickNote = useSaveQuickNote();
  const [noteDraft, setNoteDraft] = React.useState<string | null>(null);
  const noteText = noteDraft ?? quickNote?.content ?? '';
  const noteDirty = noteDraft !== null && noteDraft !== (quickNote?.content ?? '');

  // Subscribe only to static active-study signal so 1s timer ticks do NOT re-render DashboardPage
  const hasAnyStudy = useStudyStore(
    (s) => s.subjects.some((subj) => subj.secs > 0) || Boolean(s.activeTimer),
  );

  const today = todayDateKey();
  const todayTasks = React.useMemo(
    () => tasks.filter((t) => (t.date || today) === today),
    [tasks, today],
  );
  const completedToday = React.useMemo(() => todayTasks.filter((t) => t.done).length, [todayTasks]);
  const pendingToday = todayTasks.length - completedToday;
  const completionPct =
    todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : 0;
  const streak = React.useMemo(() => computeStreak(tasks), [tasks]);

  const visibleTasks = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = q
      ? tasks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q),
        )
      : tasks.filter((t) => (t.date || today) === viewDateKey);

    if (filter === 'pending') list = list.filter((t) => !t.done);
    else if (filter === 'done') list = list.filter((t) => t.done);
    else if (filter === 'high') list = list.filter((t) => t.priority === 'high');
    else if (filter === 'pinned') list = list.filter((t) => t.pinned);
    else if (filter !== 'all') list = list.filter((t) => t.category === filter);

    const pOrder: Record<string, number> = { high: 0, normal: 1, low: 2 };
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (pOrder[a.priority] ?? 1) - (pOrder[b.priority] ?? 1);
    });
  }, [tasks, searchQuery, viewDateKey, today, filter]);

  const handleToggleDone = React.useCallback(
    (t: Task) =>
      updateTask.mutate({
        id: t.id,
        payload: {
          done: !t.done,
          done_at: !t.done ? new Date().toISOString() : null,
        },
      }),
    [updateTask],
  );

  const handleTogglePin = React.useCallback(
    (t: Task) => updateTask.mutate({ id: t.id, payload: { pinned: !t.pinned } }),
    [updateTask],
  );

  const handleToggleSubtask = React.useCallback(
    (t: Task, idx: number) => {
      const nextSubs = (t.subtasks || []).map((s, i) => (i === idx ? { ...s, done: !s.done } : s));
      updateTask.mutate({ id: t.id, payload: { subtasks: nextSubs } });
    },
    [updateTask],
  );

  const firstName = (profile?.name || 'there').split(' ')[0];

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow={format(new Date(), 'EEEE · MMMM d, yyyy')}
          title={
            <>
              {getGreeting()}, <span className="text-[var(--ink-secondary)]">{firstName}.</span>
            </>
          }
          subtitle="Plan with clarity, protect deep focus, and track honest daily progress."
          actions={<LiveFocusPill todayTasks={todayTasks} streak={streak} />}
        />

        {/* Overview Summary Cards — Shown once real tasks or study time exist */}
        {(todayTasks.length > 0 || hasAnyStudy) && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard
                label="Today's Tasks"
                value={todayTasks.length}
                sublabel={
                  pendingToday === 0 && todayTasks.length > 0
                    ? 'Everything scheduled is done'
                    : `${pendingToday} remaining today`
                }
                icon={<Layers className="h-4 w-4" />}
              />
              <StatCard
                label="Completed"
                value={completedToday}
                tone="voltage"
                sublabel={
                  todayTasks.length > 0
                    ? `${completionPct}% completion rate`
                    : 'No tasks scheduled today'
                }
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Remaining"
                value={pendingToday}
                sublabel={
                  todayTasks.filter((t) => !t.done && t.priority === 'high').length > 0
                    ? `${todayTasks.filter((t) => !t.done && t.priority === 'high').length} high priority`
                    : 'Clear priority queue'
                }
                icon={<ListTodo className="h-4 w-4" />}
              />
              <StatCard
                label="Study Logged"
                value={<LiveStudyTotalText className="font-mono-tech text-[22px] sm:text-[24px]" />}
                tone="carbon"
                sublabel="Live synced session total"
                icon={<Clock className="h-4 w-4" />}
              />
            </div>
            {todayTasks.length > 0 && (
              <ProgressIndicator
                value={completionPct}
                tone="voltage"
                height="thin"
                label="Today task completion"
              />
            )}
          </div>
        )}

        {/* Main 2-Column Editorial Workspace */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.58fr_1fr]">
          {/* Primary Column: Composer + Ledger Task List */}
          <div className="space-y-5 min-w-0">
            <TaskComposer
              defaultDate={viewDateKey}
              onCreate={(payload) => createTask.mutateAsync(payload)}
            />

            {/* Date Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <IconButton
                  type="button"
                  size="sm"
                  aria-label="Previous day"
                  onClick={() => setViewDateKey(toDateKey(addDays(parseISO(viewDateKey), -1)))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </IconButton>
                <div className="px-1">
                  <div className="text-sm font-semibold text-[var(--ink)]">
                    {format(parseISO(viewDateKey), 'EEE, MMM d, yyyy')}
                  </div>
                  <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                    {viewDateKey === today ? 'Today' : viewDateKey < today ? 'Past' : 'Upcoming'} ·{' '}
                    {visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}
                  </div>
                </div>
                <IconButton
                  type="button"
                  size="sm"
                  aria-label="Next day"
                  onClick={() => setViewDateKey(toDateKey(addDays(parseISO(viewDateKey), 1)))}
                >
                  <ChevronRight className="h-4 w-4" />
                </IconButton>
                {viewDateKey !== today && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setViewDateKey(today)}
                  >
                    Jump to today
                  </Button>
                )}
              </div>
            </div>

            {/* Animated Scrollable Filter Bar (Clean single-row on mobile) */}
            <SegmentedTabs
              options={FILTERS}
              value={filter}
              onChange={setFilter}
              layoutId="dashboard-filter-pill"
              size="sm"
              scrollable
              ariaLabel="Filter tasks"
              className="w-full"
            />

            {/* Task Ledger States */}
            {tasksLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : tasksError ? (
              <ErrorState
                title="Unable to load your tasks"
                description="Your tasks could not be retrieved right now. Please try again."
                onRetry={() => void refetchTasks()}
              />
            ) : visibleTasks.length === 0 ? (
              <EmptyState
                icon={<ListTodo className="h-5 w-5" />}
                title="Nothing on your plate. Let's plan something great."
                description={
                  filter !== 'all' || searchQuery.trim()
                    ? 'No tasks match your current filter or search.'
                    : 'Use the composer above to add your first task for this date.'
                }
                action={
                  filter !== 'all' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setFilter('all')}
                    >
                      Show all tasks
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => document.getElementById('task-composer-title')?.focus()}
                    >
                      Add task
                    </Button>
                  )
                }
              />
            ) : (
              <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden p-0">
                <AnimatePresence initial={false}>
                  {visibleTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggleDone={handleToggleDone}
                      onTogglePin={handleTogglePin}
                      onToggleSubtask={handleToggleSubtask}
                      onEdit={setEditingTask}
                      onDelete={setDeletingTask}
                    />
                  ))}
                </AnimatePresence>
              </Card>
            )}
          </div>

          {/* Secondary Column: Isolated Study Studio Widget + Quick Note */}
          <aside className="space-y-5 min-w-0">
            <StudyTimerWidget />

            <Card>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                      Quick Note
                    </h3>
                    <Badge
                      variant={
                        noteError
                          ? 'danger'
                          : saveQuickNote.isPending
                            ? 'steel'
                            : noteDirty
                              ? 'voltage'
                              : 'carbon'
                      }
                    >
                      {noteError
                        ? 'Error'
                        : saveQuickNote.isPending
                          ? 'Saving'
                          : noteDirty
                            ? 'Unsaved'
                            : 'Saved'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Cloud-synced plain-text scratchpad
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={!noteDirty && !noteError}
                  loading={saveQuickNote.isPending}
                  onClick={() =>
                    saveQuickNote.mutate(
                      { content: noteText, existingId: quickNote?.id },
                      { onSuccess: () => setNoteDraft(null) },
                    )
                  }
                >
                  <Save className="h-3.5 w-3.5" /> Save
                </Button>
              </div>
              <Textarea
                value={noteText}
                onChange={(e) => setNoteDraft(e.target.value)}
                aria-label="Quick note scratchpad"
                placeholder="Notes, formulas, or reading reminders…"
                className="min-h-[156px]"
              />
            </Card>
          </aside>
        </div>
      </div>

      <TaskEditorDialog
        task={editingTask}
        onClose={() => setEditingTask(null)}
        onSave={async (id, values) => {
          await updateTask.mutateAsync({
            id,
            payload: {
              title: values.title,
              description: values.description || '',
              category: values.category,
              priority: values.priority,
              date: values.date,
              time: values.time || null,
            },
          });
        }}
      />

      <Dialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        title="Delete task"
        description="This entry will be removed from your board. You can undo from the confirmation toast."
      >
        <p className="text-sm text-[var(--ink-secondary)]">
          Remove <strong className="text-[var(--ink)]">{deletingTask?.title}</strong>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setDeletingTask(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={deleteTask.isPending}
            onClick={async () => {
              if (!deletingTask) return;
              await deleteTask.mutateAsync(deletingTask);
              setDeletingTask(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </PageTransition>
  );
}
