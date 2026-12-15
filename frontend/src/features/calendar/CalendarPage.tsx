import * as React from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { Calendar as CalendarIcon, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useTasksQuery, useUpdateTask } from '@/hooks/useTaskBoardData';
import { formatTime12h, todayDateKey, toDateKey } from '@/lib/date';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const [monthCursor, setMonthCursor] = React.useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = React.useState(() => todayDateKey());
  const { data: tasks = [] } = useTasksQuery();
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

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold">Monthly Calendar</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Click any date to inspect and toggle scheduled tasks.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Previous month"
              onClick={() => setMonthCursor((d) => addMonths(d, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-[140px] text-center font-display text-sm font-bold">
              {format(monthCursor, 'MMMM yyyy')}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Next month"
              onClick={() => setMonthCursor((d) => addMonths(d, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMonthCursor(startOfMonth(new Date()));
                setSelectedDate(today);
              }}
            >
              Today
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
          <Card className="p-4 sm:p-5">
            <div className="mb-2 grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="py-1 text-center text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingEmpty }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-[60px] rounded-xl bg-[var(--bg)]/30 sm:min-h-[78px]" />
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
                    className={cn(
                      'flex min-h-[60px] flex-col justify-between rounded-xl border p-2 text-left transition-all sm:min-h-[78px]',
                      isToday
                        ? 'border-[var(--mint)] bg-[var(--mint-soft)]'
                        : 'border-[var(--border)] bg-[var(--elevated)]/40 hover:border-[var(--indigo)]/50',
                      isSelected && 'ring-2 ring-[var(--indigo)]',
                    )}
                  >
                    <span className="text-xs font-bold tabular-nums">{format(day, 'd')}</span>
                    <div className="flex flex-wrap gap-1">
                      {dayTasks.slice(0, 6).map((t) => (
                        <span
                          key={t.id}
                          title={t.title}
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            t.done ? 'bg-[var(--mint)]' : 'bg-[var(--indigo)]',
                          )}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="flex flex-col p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h3 className="font-display text-base font-bold">
                  {format(parseISO(selectedDate), 'EEEE, MMM d')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'} scheduled
                </p>
              </div>
              {selectedDate === today && <Badge variant="mint">Today</Badge>}
            </div>

            {selectedTasks.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon className="h-5 w-5" />}
                title="No tasks on this day"
                description="Tasks scheduled for this date will appear here."
                className="flex-1 py-8"
              />
            ) : (
              <div className="space-y-2.5">
                {selectedTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 p-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateTask.mutate({
                          id: t.id,
                          payload: {
                            done: !t.done,
                            done_at: !t.done ? new Date().toISOString() : null,
                          },
                        })
                      }
                      aria-label={t.done ? 'Mark pending' : 'Mark complete'}
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                        t.done
                          ? 'border-[var(--mint)] bg-[var(--mint)] text-[#0B1020]'
                          : 'border-[var(--border)] bg-[var(--bg)]',
                      )}
                    >
                      {t.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'truncate text-sm font-semibold',
                          t.done && 'text-[var(--text-muted)] line-through',
                        )}
                      >
                        {t.title}
                      </p>
                      {t.time && (
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {formatTime12h(t.time)}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={
                        t.priority === 'high' ? 'danger' : t.priority === 'low' ? 'mint' : 'warning'
                      }
                    >
                      {t.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}
