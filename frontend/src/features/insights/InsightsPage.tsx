import * as React from 'react';
import { format, subDays } from 'date-fns';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Clock, Lightbulb } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { EDITORIAL_TOOLTIP_STYLE } from '@/components/shared/ChartTooltip';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { Skeleton } from '@/components/ui/Skeleton';
import { useStudyHistoryQuery, useTasksQuery } from '@/hooks/useTaskBoardData';
import { todayDateKey, toDateKey } from '@/lib/date';
import { formatDuration } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

interface InsightObservation {
  id: string;
  kind: 'measured' | 'observed';
  text: string;
}

export function InsightsPage() {
  const {
    data: tasks = [],
    isLoading: tasksLoading,
    isError: tasksError,
    refetch: refetchTasks,
  } = useTasksQuery();
  const {
    data: history = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useStudyHistoryQuery();
  const subjects = useStudyStore((s) => s.subjects);
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);
  const getLiveSubjectSeconds = useStudyStore((s) => s.getLiveSubjectSeconds);

  const today = todayDateKey();
  const todaySecs = getTodayTotalSeconds();

  const historyMap = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const row of history) {
      const secs =
        row.total_secs ??
        Object.values(row.subjects || {}).reduce((a, s) => a + (s.secs || 0), 0);
      map.set(row.date, secs);
    }
    map.set(today, todaySecs);
    return map;
  }, [history, today, todaySecs]);

  const weekSecs = React.useMemo(() => {
    let sum = 0;
    for (let i = 0; i < 7; i++) {
      sum += historyMap.get(toDateKey(subDays(new Date(), i))) ?? 0;
    }
    return sum;
  }, [historyMap]);

  const prevWeekSecs = React.useMemo(() => {
    let sum = 0;
    for (let i = 7; i < 14; i++) {
      sum += historyMap.get(toDateKey(subDays(new Date(), i))) ?? 0;
    }
    return sum;
  }, [historyMap]);

  const monthPrefix = today.slice(0, 7);
  const monthSecs = React.useMemo(() => {
    let sum = 0;
    for (const [dk, secs] of historyMap.entries()) {
      if (dk.startsWith(monthPrefix)) sum += secs;
    }
    return sum;
  }, [historyMap, monthPrefix]);

  const weekChart = React.useMemo(() => {
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = subDays(new Date(), 6 - idx);
      const dk = toDateKey(d);
      return {
        label: format(d, 'EEE'),
        minutes: Math.round((historyMap.get(dk) ?? 0) / 60),
      };
    });
  }, [historyMap]);

  const observations = React.useMemo<InsightObservation[]>(() => {
    const list: InsightObservation[] = [];

    const subjTotals = new Map<string, number>();
    for (const row of history) {
      for (const s of Object.values(row.subjects || {})) {
        subjTotals.set(s.name, (subjTotals.get(s.name) ?? 0) + (s.secs || 0));
      }
    }
    for (const s of subjects) {
      const live = getLiveSubjectSeconds(s);
      if (live > 0 && !history.some((h) => h.date === today)) {
        subjTotals.set(s.name, (subjTotals.get(s.name) ?? 0) + live);
      }
    }
    const topSubj = [...subjTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    if (topSubj) {
      list.push({
        id: 'top-subj',
        kind: 'measured',
        text: `Most-studied subject in recorded history: ${topSubj[0]} (${formatDuration(topSubj[1])}).`,
      });
    }

    if (prevWeekSecs > 0 || weekSecs > 0) {
      if (prevWeekSecs === 0 && weekSecs > 0) {
        list.push({
          id: 'week-delta',
          kind: 'observed',
          text: `You logged ${formatDuration(weekSecs)} in the last 7 days after 0m in the prior 7-day window.`,
        });
      } else if (prevWeekSecs > 0) {
        const pct = Math.round(((weekSecs - prevWeekSecs) / prevWeekSecs) * 100);
        list.push({
          id: 'week-delta',
          kind: 'observed',
          text: `7-day study volume is ${pct >= 0 ? `+${pct}%` : `${pct}%`} compared to the previous 7 days.`,
        });
      }
    }

    const activeDays = weekChart.filter((d) => d.minutes > 0).length;
    if (weekSecs > 0) {
      list.push({
        id: 'active-days',
        kind: 'measured',
        text: `Active study days in the last 7 days: ${activeDays}/7.`,
      });
    }

    if (tasks.length >= 3) {
      const done = tasks.filter((t) => t.done).length;
      list.push({
        id: 'task-rate',
        kind: 'measured',
        text: `Overall task completion rate: ${Math.round((done / tasks.length) * 100)}% (${done} of ${tasks.length} tasks).`,
      });
    }

    return list;
  }, [history, subjects, getLiveSubjectSeconds, today, prevWeekSecs, weekSecs, weekChart, tasks]);

  const activeSubjectsToday = subjects
    .map((s) => ({ ...s, live: getLiveSubjectSeconds(s) }))
    .filter((s) => s.live > 0)
    .sort((a, b) => b.live - a.live);

  const isLoading = tasksLoading || historyLoading;
  const isError = tasksError || historyError;

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Editorial Observations"
          title={
            <>
              Study <em className="italic">Insights.</em>
            </>
          }
          subtitle="Observations derived strictly from your measured study logs and tasks."
        />

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-56" />
          </div>
        ) : isError ? (
          <ErrorState
            title="Could not load study insights"
            description="Your study logs or tasks could not be loaded right now."
            onRetry={() => {
              void refetchTasks();
              void refetchHistory();
            }}
          />
        ) : (
          <>
            <Card className="overflow-hidden p-0">
              <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                    Today&apos;s Study
                  </div>
                  <div className="mt-1.5 font-mono-tech text-2xl font-medium text-[var(--moss)]">
                    {formatDuration(todaySecs)}
                  </div>
                </div>
                <div className="p-5">
                  <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                    Last 7 Days
                  </div>
                  <div className="mt-1.5 font-mono-tech text-2xl font-medium text-[var(--ink)]">
                    {formatDuration(weekSecs)}
                  </div>
                </div>
                <div className="p-5">
                  <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                    This Month
                  </div>
                  <div className="mt-1.5 font-mono-tech text-2xl font-medium text-[var(--ember)]">
                    {formatDuration(monthSecs)}
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="font-editorial text-lg font-normal">Activity Observations</h2>
              <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                Measured records separated from calculated trends
              </p>
              {observations.length === 0 ? (
                <EmptyState
                  icon={<Lightbulb className="h-5 w-5" />}
                  title="Insufficient activity yet"
                  description="Log study sessions or complete at least three tasks to generate real observations."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {observations.map((obs) => (
                    <div
                      key={obs.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <span className="text-[var(--ink)]">{obs.text}</span>
                      <Badge variant={obs.kind === 'measured' ? 'moss' : 'ember'}>
                        {obs.kind === 'measured' ? 'Measured' : 'Observed'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">Daily Study (Last 7 Days)</h2>
                <p className="mb-4 font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase">
                  Minutes logged per day
                </p>
                {weekSecs === 0 ? (
                  <EmptyState
                    icon={<Clock className="h-5 w-5" />}
                    title="No 7-day study data yet"
                    description="Start a timer in Study Studio to chart your daily study rhythm."
                    className="py-8"
                  />
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weekChart}>
                        <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                        <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={EDITORIAL_TOOLTIP_STYLE} />
                        <Bar dataKey="minutes" name="Minutes" fill="var(--moss)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">Today&apos;s Subject Distribution</h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                  Time allocated across active subjects
                </p>
                {activeSubjectsToday.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    No subject study time logged today.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeSubjectsToday.map((s) => {
                      const pct = todaySecs > 0 ? Math.round((s.live / todaySecs) * 100) : 0;
                      return (
                        <div key={s.id}>
                          <div className="mb-1 flex justify-between text-xs font-medium">
                            <span>{s.name}</span>
                            <span className="font-mono-tech text-[var(--ink-secondary)]">
                              {formatDuration(s.live)} ({pct}%)
                            </span>
                          </div>
                          <ProgressIndicator value={pct} customColor={s.color} height="sm" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </PageTransition>
  );
}
