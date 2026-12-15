import * as React from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  ListTodo,
  Target,
  Play,
  Pause,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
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
import { formatDuration, formatTimerClock } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useUiStore } from '@/stores/ui.store';
import type { Task } from '@/types';

type TaskFilter = 'all' | 'pending' | 'done' | 'high' | 'pinned' | 'work' | 'personal' | 'health' | 'study';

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

export function DashboardPage() {
  const profile = useAuthStore((s) => s.profile);
  const searchQuery = useUiStore((s) => s.searchQuery);

  const [viewDateKey, setViewDateKey] = React.useState(todayDateKey());
  const [filter, setFilter] = React.useState<TaskFilter>('all');
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = React.useState<Task | null>(null);

  const { data: tasks = [], isLoading: tasksLoading } = useTasksQuery();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const { data: quickNote } = useQuickNoteQuery();
  const saveQuickNote = useSaveQuickNote();
  const [noteText, setNoteText] = React.useState('');

  React.useEffect(() => {
    if (quickNote?.content !== undefined) {
      setNoteText(quickNote.content);
    }
  }, [quickNote?.content]);

  const {
    subjects,
    activeTimer,
    getTodayTotalSeconds,
    getLiveSubjectSeconds,
    toggleSubject,
  } = useStudyStore();

  const today = todayDateKey();
  const todayTasks = React.useMemo(
    () => tasks.filter((t) => (t.date || today) === today),
    [tasks, today],
  );
  const completedToday = todayTasks.filter((t) => t.done).length;
  const pendingToday = todayTasks.length - completedToday;
  const completionPct =
    todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : 0;
  const studySecondsToday = getTodayTotalSeconds();
  const streak = React.useMemo(() => computeStreak(tasks), [tasks]);
  const focusScore = computeFocusScore(todayTasks, studySecondsToday);

  const visibleTasks = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = q
      ? tasks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q),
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

  const firstName = (profile?.name || 'Student').split(' ')[0];
  const ringCircumference = 2 * Math.PI * 22;

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <Card className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[var(--mint)] uppercase">
              {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
              {getGreeting()}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Here&apos;s your overview for today.
              {todayTasks.length > 0 && ` ${completedToday} of ${todayTasks.length} tasks completed.`}
            </p>
          </div>

          <div className="flex items-center gap-4 self-start sm:self-auto">
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5">
              <svg width="52" height="52" viewBox="0 0 56 56" className="shrink-0">
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="5"
                />
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  stroke="var(--mint)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={`${(focusScore / 100) * ringCircumference} ${ringCircumference}`}
                  transform="rotate(-90 28 28)"
                />
                <text
                  x="28"
                  y="32"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="var(--text-primary)"
                >
                  {focusScore}%
                </text>
              </svg>
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Focus Score
                </div>
                <div className="font-display text-lg font-extrabold tabular-nums">
                  {focusScore}%
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Real-Data KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Total Tasks', value: todayTasks.length, sub: `${completionPct}% complete`, icon: ListTodo, accent: 'text-[var(--text-primary)]' },
            { label: 'Completed', value: completedToday, sub: 'Today', icon: CheckCircle2, accent: 'text-[var(--mint)]' },
            { label: 'Pending', value: pendingToday, sub: 'Remaining', icon: Clock, accent: 'text-[var(--text-primary)]' },
            { label: 'Study Time', value: formatDuration(studySecondsToday), sub: 'Tracked today', icon: Target, accent: 'text-[var(--mint)]' },
            { label: 'Current Streak', value: `${streak}d`, sub: 'Consecutive days', icon: Flame, accent: 'text-[var(--indigo)]' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label} className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span>{kpi.label}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--elevated)] text-[var(--text-secondary)]">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className={`mt-2.5 font-display text-2xl font-extrabold tabular-nums ${kpi.accent}`}>
                  {kpi.value}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{kpi.sub}</div>
              </Card>
            );
          })}
        </div>

        {/* Study Snapshot + Quick Note */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="flex flex-col justify-between p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Active Study Timer</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Total today: <span className="font-semibold text-[var(--mint)] tabular-nums">{formatDuration(studySecondsToday)}</span>
                </p>
              </div>
              <Link
                to="/study"
                className="text-xs font-semibold text-[var(--indigo)] hover:underline"
              >
                Open Study Studio →
              </Link>
            </div>

            {subjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)]/60 p-4 text-center text-xs text-[var(--text-secondary)]">
                No study subjects added yet.{' '}
                <Link to="/study" className="font-semibold text-[var(--indigo)] hover:underline">
                  Add a subject
                </Link>{' '}
                to track study time.
              </div>
            ) : (
              <div className="space-y-2">
                {subjects.slice(0, 3).map((subj) => {
                  const running = Boolean(activeTimer && String(activeTimer.subject_id) === String(subj.id));
                  const liveSecs = getLiveSubjectSeconds(subj);
                  return (
                    <div
                      key={subj.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subj.color }}
                        />
                        <span className="truncate text-sm font-semibold">{subj.name}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-display text-sm font-bold tabular-nums ${
                            running ? 'text-[var(--mint)]' : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {formatTimerClock(liveSecs)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void toggleSubject(subj.id)}
                          aria-label={running ? `Pause ${subj.name}` : `Start ${subj.name}`}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                            running
                              ? 'border-[var(--mint)] bg-[var(--mint-soft)] text-[var(--mint)]'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--indigo)]'
                          }`}
                        >
                          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Quick Note</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {saveQuickNote.isPending ? 'Saving to cloud…' : 'Cloud-synced scratchpad'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={saveQuickNote.isPending}
                onClick={() =>
                  saveQuickNote.mutate({ content: noteText, existingId: quickNote?.id })
                }
              >
                Save Note
              </Button>
            </div>
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Jot down a formula, reminder, or study note…"
              className="min-h-[108px]"
            />
          </Card>
        </div>

        {/* Task Composer */}
        <TaskComposer
          defaultDate={viewDateKey}
          onCreate={(payload) => createTask.mutateAsync(payload)}
        />

        {/* Date Nav + Filters */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Previous day"
              onClick={() => setViewDateKey(toDateKey(addDays(parseISO(viewDateKey), -1)))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="px-2">
              <div className="font-display text-sm font-bold">
                {format(parseISO(viewDateKey), 'EEEE, MMM d, yyyy')}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {viewDateKey === today ? 'Today' : viewDateKey < today ? 'Past' : 'Upcoming'}
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Next day"
              onClick={() => setViewDateKey(toDateKey(addDays(parseISO(viewDateKey), 1)))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            {viewDateKey !== today && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setViewDateKey(today)}>
                Today
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Filter tasks">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === f.id
                    ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Task Grid */}
        {tasksLoading ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-2xl" />
            ))}
          </div>
        ) : visibleTasks.length === 0 ? (
          <EmptyState
            icon={<ListTodo className="h-6 w-6" />}
            title="Nothing on your plate. Let's plan something great."
            description="Add a task above or switch your selected date or filter."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {visibleTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggleDone={(t) =>
                    updateTask.mutate({
                      id: t.id,
                      payload: {
                        done: !t.done,
                        done_at: !t.done ? new Date().toISOString() : null,
                      },
                    })
                  }
                  onTogglePin={(t) =>
                    updateTask.mutate({ id: t.id, payload: { pinned: !t.pinned } })
                  }
                  onToggleSubtask={(t, idx) => {
                    const nextSubs = (t.subtasks || []).map((s, i) =>
                      i === idx ? { ...s, done: !s.done } : s,
                    );
                    updateTask.mutate({ id: t.id, payload: { subtasks: nextSubs } });
                  }}
                  onEdit={(t) => setEditingTask(t)}
                  onDelete={(t) => setDeletingTask(t)}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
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
        title="Delete Task"
        description="This action cannot be undone."
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Delete <strong className="text-[var(--text-primary)]">{deletingTask?.title}</strong>?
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
              await deleteTask.mutateAsync(deletingTask.id);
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
