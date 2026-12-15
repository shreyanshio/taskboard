import * as React from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ListTodo,
  Pause,
  Play,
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

type TaskFilter = 'all' | 'pending' | 'done' | 'high' | 'pinned' | 'study' | 'work' | 'personal' | 'health';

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

  return (
    <PageTransition>
      <div className="space-y-7">
        {/* Editorial Greeting Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono-tech text-[11px] font-medium tracking-[0.16em] text-[var(--ink-muted)] uppercase">
              {format(new Date(), 'EEEE · MMMM d, yyyy')}
            </p>
            <h1 className="mt-1.5 font-editorial text-3xl font-normal tracking-tight text-[var(--ink)] sm:text-[34px]">
              {getGreeting()}, <em className="italic">{firstName}.</em>
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              A little clarity goes a long way.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Daily Focus
              </div>
              <div className="font-mono-tech text-lg font-semibold text-[var(--moss)]">
                {focusScore}%
              </div>
            </div>
            <div className="h-8 w-px bg-[var(--border)]" />
            <div className="text-right">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Streak
              </div>
              <div className="font-mono-tech text-lg font-semibold text-[var(--ember)]">
                {streak}d
              </div>
            </div>
          </div>
        </header>

        {/* Minimal Ledger Summary Strip */}
        <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
          <div className="grid grid-cols-2 divide-y divide-[var(--border-subtle)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-4">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Total Today
              </div>
              <div className="mt-1 font-editorial text-2xl font-medium tabular-nums text-[var(--ink)]">
                {todayTasks.length}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Completed
              </div>
              <div className="mt-1 font-editorial text-2xl font-medium tabular-nums text-[var(--moss)]">
                {completedToday}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Remaining
              </div>
              <div className="mt-1 font-editorial text-2xl font-medium tabular-nums text-[var(--ink)]">
                {pendingToday}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Study Logged
              </div>
              <div className="mt-1 font-mono-tech text-xl font-medium tabular-nums text-[var(--ember)]">
                {formatDuration(studySecondsToday)}
              </div>
            </div>
          </div>
          {/* Thin completion progress hairline */}
          <div className="h-[3px] w-full bg-[var(--surface-secondary)]">
            <div
              className="h-full bg-[var(--moss)] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Main 2-Column Editorial Workspace */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
          {/* Primary Column: Composer + Ledger Task List */}
          <div className="space-y-5">
            <TaskComposer
              defaultDate={viewDateKey}
              onCreate={(payload) => createTask.mutateAsync(payload)}
            />

            {/* Date Selector & Filter Bar */}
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
                <div className="px-1.5">
                  <div className="text-sm font-semibold text-[var(--ink)]">
                    {format(parseISO(viewDateKey), 'EEE, MMM d, yyyy')}
                  </div>
                  <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                    {viewDateKey === today ? 'Today' : viewDateKey < today ? 'Past' : 'Upcoming'} · {visibleTasks.length} shown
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
            </div>

            <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Filter tasks">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-[7px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                    filter === f.id
                      ? 'border-[var(--forest)] bg-[var(--forest)] text-[#FBF9F3]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Refined List-Row Task Ledger */}
            {tasksLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : visibleTasks.length === 0 ? (
              <EmptyState
                icon={<ListTodo className="h-5 w-5" />}
                title="Nothing on your plate. Let's plan something great."
                description="Add a task above or switch your selected date or filter."
                action={
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => document.getElementById('task-composer-title')?.focus()}
                  >
                    Add task
                  </Button>
                }
              />
            ) : (
              <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border-subtle)] shadow-[var(--shadow-card)]">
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

          {/* Secondary Column: Study Studio Widget + Quick Note */}
          <aside className="space-y-5">
            {/* Deep Forest Study Widget */}
            <div className="rounded-[14px] border border-[#263A30] bg-[#15251F] p-5 text-[#F2EBDD] shadow-[var(--shadow-card)]">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className="font-mono-tech text-[10px] tracking-[0.16em] text-[#A8B69F] uppercase">
                    Study Timer
                  </div>
                  <div className="mt-0.5 font-mono-tech text-xl font-medium text-[#FBF9F3]">
                    {formatDuration(studySecondsToday)}
                  </div>
                </div>
                <Link
                  to="/study"
                  className="font-mono-tech text-[11px] text-[#D98B69] underline-offset-4 hover:underline"
                >
                  Open studio →
                </Link>
              </div>

              {subjects.length === 0 ? (
                <div className="rounded-[9px] border border-[#A8B69F]/20 bg-[#1D3027] p-4 text-xs text-[#B3BCAE]">
                  No study subjects configured yet.{' '}
                  <Link to="/study" className="font-medium text-[#D98B69] hover:underline">
                    Add your first subject
                  </Link>{' '}
                  to track focus hours.
                </div>
              ) : (
                <div className="divide-y divide-[#263A30] rounded-[9px] border border-[#263A30] bg-[#1D3027]">
                  {subjects.slice(0, 4).map((subj) => {
                    const running = Boolean(
                      activeTimer && String(activeTimer.subject_id) === String(subj.id),
                    );
                    const liveSecs = getLiveSubjectSeconds(subj);
                    return (
                      <div
                        key={subj.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: subj.color }}
                          />
                          <span className="truncate text-xs font-medium text-[#FBF9F3]">
                            {subj.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`font-mono-tech text-xs ${
                              running ? 'text-[#D98B69]' : 'text-[#A8B69F]'
                            }`}
                          >
                            {formatTimerClock(liveSecs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleSubject(subj.id)}
                            aria-label={running ? `Pause ${subj.name}` : `Start ${subj.name}`}
                            className={`flex h-7 w-7 items-center justify-center rounded-[6px] border transition-colors ${
                              running
                                ? 'border-[#D98B69] bg-[#D98B69]/20 text-[#D98B69]'
                                : 'border-[#304038] bg-[#263A30] text-[#F2EBDD] hover:border-[#A8B69F]'
                            }`}
                          >
                            {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Note Scratchpad */}
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-editorial text-lg font-medium text-[var(--ink)]">Quick Note</h3>
                  <p className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                    {saveQuickNote.isPending ? 'Saving…' : 'Cloud scratchpad'}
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
                  Save
                </Button>
              </div>
              <Textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Notes, formulas, or reading reminders…"
                className="min-h-[140px]"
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
        description="This entry will be removed permanently."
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
