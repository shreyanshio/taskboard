import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { AnimatedCheck } from '@/components/ui/AnimatedCheck';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTasksQuery, useUpdateTask } from '@/hooks/useTaskBoardData';
import { formatTime12h, todayDateKey, toDateKey } from '@/lib/date';
import { CALENDAR_SLIDE_VARIANTS } from '@/lib/motion';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const [monthCursor, setMonthCursor] = React.useState(() => startOfMonth(new Date()));
  const [navDir, setNavDir] = React.useState(1);
  const [selectedDate, setSelectedDate] = React.useState(() => todayDateKey());
  const { data: tasks = [], isLoading, isError, refetch } = useTasksQuery();
  const updateTask = useUpdateTask();

  const today = todayDateKey();
  const tasksByDate = React.useMemo(() => {
    const map = new Map<string, typeof tasks>();
    for (const t of tasks) {
      const dk = t.date || today;
      const arr = map.get(dk);
      if (arr) arr.push(t);
      else map.set(dk, [t]);
    }
    return map;
  }, [tasks, today]);

  const monthStart = startOfMonth(monthCursor);
  const monthEnd = endOfMonth(monthCursor);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const leadingEmpty = getDay(monthStart);
  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const monthKey = format(monthCursor, 'yyyy-MM');

  const shiftMonth = (delta: number) => {
    setNavDir(delta);
    setMonthCursor((d) => addMonths(d, delta));
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Schedule & Deadlines"
          title={
            <>
              Monthly <em className="italic">Calendar.</em>
            </>
          }
          actions={
            <div className="flex items-center gap-2">
              <IconButton
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </IconButton>
              <div className="min-w-[144px] text-center font-editorial text-lg font-normal">
                {format(monthCursor, 'MMMM yyyy')}
              </div>
              <IconButton
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight className="h-4 w-4" />
              </IconButton>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const current = startOfMonth(new Date());
                  setNavDir(current >= monthCursor ? 1 : -1);
                  setMonthCursor(current);
                  setSelectedDate(today);
                }}
              >
                Today
              </Button>
            </div>
          }
        />

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
            <Skeleton className="h-[420px]" />
            <Skeleton className="h-[420px]" />
          </div>
        ) : isError ? (
          <ErrorState
            title="Could not load calendar tasks"
            description="Unable to load scheduled tasks right now. Please try again."
            onRetry={() => void refetch()}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
            <Card className="overflow-hidden p-4 sm:p-5">
              <div className="mb-2 grid grid-cols-7 gap-1">
                {WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className="py-1.5 text-center font-mono-tech text-[10px] font-medium tracking-[0.14em] text-[var(--ink-muted)] uppercase"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <AnimatePresence mode="wait" custom={navDir}>
                <motion.div
                  key={monthKey}
                  custom={navDir}
                  variants={CALENDAR_SLIDE_VARIANTS}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="grid grid-cols-7 gap-1.5"
                >
                  {Array.from({ length: leadingEmpty }).map((_, idx) => (
                    <div
                      key={`empty-${idx}`}
                      aria-hidden="true"
                      className="min-h-[54px] rounded-[9px] bg-[var(--surface-secondary)]/35 sm:min-h-[78px]"
                    />
                  ))}
                  {days.map((day) => {
                    const dk = toDateKey(day);
                    const dayTasks = tasksByDate.get(dk) ?? [];
                    const isToday = dk === today;
                    const isSelected = dk === selectedDate;
                    return (
                      <button
                        key={dk}
                        type="button"
                        onClick={() => setSelectedDate(dk)}
                        aria-label={`${format(day, 'EEEE MMMM d, yyyy')}${dayTasks.length ? `, ${dayTasks.length} tasks` : ''}`}
                        aria-pressed={isSelected}
                        className={cn(
                          'flex min-h-[54px] flex-col justify-between rounded-[9px] border p-1.5 text-left transition-colors duration-150 sm:min-h-[78px] sm:p-2',
                          isToday
                            ? 'border-[var(--moss)] bg-[var(--sage-soft)]'
                            : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--elevated-hover)]',
                          isSelected && 'ring-2 ring-[var(--ember)]',
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              'font-mono-tech text-xs font-medium',
                              isToday ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-secondary)]',
                            )}
                          >
                            {format(day, 'd')}
                          </span>
                          {isToday && (
                            <span className="hidden h-1.5 w-1.5 rounded-full bg-[var(--forest)] sm:inline-block" />
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {dayTasks.slice(0, 6).map((t) => (
                            <span
                              key={t.id}
                              title={t.title}
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                t.done ? 'bg-[var(--moss)]' : 'bg-[var(--ember)]',
                              )}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </motion.div>
              </AnimatePresence>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--border-subtle)] pt-3 font-mono-tech text-[10px] tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--ember)]" /> Pending
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--moss)]" /> Completed
                </span>
              </div>
            </Card>

            <Card className="flex flex-col p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
                <div>
                  <h2 className="font-editorial text-xl font-normal text-[var(--ink)]">
                    {format(parseISO(selectedDate), 'EEEE, MMM d')}
                  </h2>
                  <p className="mt-0.5 font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'} scheduled
                  </p>
                </div>
                {selectedDate === today && <Badge variant="moss">Today</Badge>}
              </div>

              {selectedTasks.length === 0 ? (
                <EmptyState
                  icon={<CalendarIcon className="h-5 w-5" />}
                  title="No tasks scheduled"
                  description="Tasks assigned to this date will appear here."
                  className="flex-1 py-8"
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {selectedTasks.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 py-3">
                      <AnimatedCheck
                        checked={t.done}
                        onClick={() =>
                          updateTask.mutate({
                            id: t.id,
                            payload: {
                              done: !t.done,
                              done_at: !t.done ? new Date().toISOString() : null,
                            },
                          })
                        }
                        aria-label={t.done ? `Mark "${t.title}" pending` : `Mark "${t.title}" complete`}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            'truncate text-sm font-medium text-[var(--ink)] transition-colors duration-200',
                            t.done && 'text-[var(--ink-muted)] line-through',
                          )}
                        >
                          {t.title}
                        </p>
                        {t.time && (
                          <p className="font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                            {formatTime12h(t.time)}
                          </p>
                        )}
                      </div>
                      <Badge variant={t.done ? 'moss' : t.priority === 'high' ? 'ember' : 'default'}>
                        {t.done ? 'Done' : t.priority}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
