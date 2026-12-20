import * as React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, Clock, Lightbulb, TrendingUp } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import {
  EDITORIAL_BAR_CURSOR,
  EDITORIAL_TOOLTIP_ITEM_STYLE,
  EDITORIAL_TOOLTIP_LABEL_STYLE,
  EDITORIAL_TOOLTIP_STYLE,
} from '@/components/shared/ChartTooltip';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { Skeleton } from '@/components/ui/Skeleton';
import { useStudyHistoryQuery, useTasksQuery } from '@/hooks/useTaskBoardData';
import {
  aggregateSubjects,
  buildDailyStudyMap,
  buildStudySeries,
  computePercentDelta,
  findBestStudyDay,
  sumStudyWindow,
} from '@/lib/analytics';
import { formatReadableDate, todayDateKey } from '@/lib/date';
import { formatDuration } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

interface InsightObservation {
  id: string;
  kind: 'measured' | 'observed';
  title: string;
  detail: string;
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

  // Static selectors keep 1s timer ticks out of InsightsPage
  const subjects = useStudyStore((s) => s.subjects);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const baseSecsOnStart = useStudyStore((s) => s.baseSecsOnStart);

  const today = todayDateKey();

  const liveSubjects = React.useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    return subjects.map((s) => ({
      ...s,
      liveSecs:
        activeTimer && String(activeTimer.subject_id) === String(s.id)
          ? baseSecsOnStart + Math.max(0, nowSec - activeTimer.started_at)
          : s.secs,
    }));
  }, [subjects, activeTimer, baseSecsOnStart]);

  const todaySecs = React.useMemo(
    () => liveSubjects.reduce((acc, s) => acc + s.liveSecs, 0),
    [liveSubjects],
  );

  const historyMap = React.useMemo(
    () => buildDailyStudyMap(history, todaySecs, today),
    [history, todaySecs, today],
  );

  const weekSecs = React.useMemo(() => sumStudyWindow(historyMap, 0, 7), [historyMap]);
  const prevWeekSecs = React.useMemo(() => sumStudyWindow(historyMap, 7, 7), [historyMap]);
  const weekDeltaPct = computePercentDelta(weekSecs, prevWeekSecs);
  const monthPrefix = today.slice(0, 7);
  const monthSecs = React.useMemo(() => {
    let sum = 0;
    for (const [dk, secs] of historyMap.entries()) {
      if (dk.startsWith(monthPrefix)) sum += secs;
    }
    return sum;
  }, [historyMap, monthPrefix]);

  const weekChart = React.useMemo(() => buildStudySeries(historyMap, 7), [historyMap]);
  const bestDay = React.useMemo(() => findBestStudyDay(historyMap), [historyMap]);
  const allSubjects = React.useMemo(
    () => aggregateSubjects(history, liveSubjects, 'all', today),
    [history, liveSubjects, today],
  );
  const todaySubjects = React.useMemo(
    () =>
      liveSubjects
        .filter((s) => s.liveSecs > 0)
        .sort((a, b) => b.liveSecs - a.liveSecs),
    [liveSubjects],
  );

  const observations = React.useMemo<InsightObservation[]>(() => {
    const list: InsightObservation[] = [];

    const topSubj = allSubjects[0];
    if (topSubj && topSubj.allTimeSecs > 0) {
      list.push({
        id: 'top-subj',
        kind: 'measured',
        title: 'Most studied subject',
        detail: `${topSubj.name} leads recorded history with ${formatDuration(topSubj.allTimeSecs)} (${topSubj.sharePct}% of total study time).`,
      });
    }

    if (bestDay) {
      list.push({
        id: 'best-day',
        kind: 'measured',
        title: 'Best recorded study day',
        detail: `${formatDuration(bestDay.seconds)} logged on ${formatReadableDate(bestDay.date)}.`,
      });
    }

    if (weekDeltaPct !== null) {
      list.push({
        id: 'week-delta',
        kind: 'observed',
        title: 'Weekly study momentum',
        detail: `7-day study volume is ${weekDeltaPct >= 0 ? `+${weekDeltaPct}%` : `${weekDeltaPct}%`} compared to the prior 7-day window.`,
      });
    }

    const activeDays = weekChart.filter((d) => d.seconds > 0).length;
    if (weekSecs > 0) {
      list.push({
        id: 'active-days',
        kind: 'measured',
        title: 'Weekly consistency',
        detail: `Active study recorded on ${activeDays} of the last 7 days.`,
      });
    }

    if (tasks.length >= 3) {
      const done = tasks.filter((t) => t.done).length;
      list.push({
        id: 'task-rate',
        kind: 'measured',
        title: 'Task completion rate',
        detail: `${Math.round((done / tasks.length) * 100)}% completed (${done} of ${tasks.length} recorded tasks).`,
      });
    }

    return list;
  }, [allSubjects, bestDay, weekDeltaPct, weekChart, weekSecs, tasks]);

  const isLoading = tasksLoading || historyLoading;
  const isError = tasksError || historyError;

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Editorial Observations"
          title={
            <>
              Study <span className="text-[var(--ink-secondary)]">Insights.</span>
            </>
          }
          subtitle="Clear interpretations grounded strictly in your saved study logs and task records."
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              <StatCard
                label="Today's Study"
                value={formatDuration(todaySecs)}
                tone="voltage"
                icon={<Clock className="h-4 w-4" />}
              />
              <StatCard
                label="Last 7 Days"
                value={formatDuration(weekSecs)}
                sublabel={
                  weekDeltaPct !== null
                    ? `${weekDeltaPct >= 0 ? '+' : ''}${weekDeltaPct}% vs. prior 7d`
                    : 'Not enough prior-week data'
                }
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <StatCard
                label="This Month"
                value={formatDuration(monthSecs)}
                tone="carbon"
                icon={<CalendarDays className="h-4 w-4" />}
              />
            </div>

            <Card className="p-5">
              <h2 className="font-display text-lg font-semibold">Measured Observations</h2>
              <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                No speculative scores — direct summaries calculated from your workspace history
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
                      className="flex flex-wrap items-start justify-between gap-3 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--ink)]">{obs.title}</div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {obs.detail}
                        </p>
                      </div>
                      <Badge variant={obs.kind === 'measured' ? 'carbon' : 'voltage'}>
                        {obs.kind === 'measured' ? 'Measured' : 'Observed'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold">Daily Study (Last 7 Days)</h2>
                <p className="mb-4 font-mono-tech text-[10.5px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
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
                        <Tooltip
                          contentStyle={EDITORIAL_TOOLTIP_STYLE}
                          labelStyle={EDITORIAL_TOOLTIP_LABEL_STYLE}
                          itemStyle={EDITORIAL_TOOLTIP_ITEM_STYLE}
                          cursor={EDITORIAL_BAR_CURSOR}
                        />
                        <Bar dataKey="minutes" name="Minutes" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold">Today&apos;s Subject Split</h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                  Time allocated across subjects studied today
                </p>
                {todaySubjects.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    No subject study time logged today.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {todaySubjects.map((s) => {
                      const pct = todaySecs > 0 ? Math.round((s.liveSecs / todaySecs) * 100) : 0;
                      return (
                        <div key={s.id}>
                          <div className="mb-1 flex justify-between text-xs font-medium">
                            <span className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: s.color }}
                              />
                              {s.name}
                            </span>
                            <span className="font-mono-tech text-[var(--ink-secondary)]">
                              {formatDuration(s.liveSecs)} ({pct}%)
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
