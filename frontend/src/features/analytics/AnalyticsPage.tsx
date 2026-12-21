import * as React from 'react';
import { format, subDays } from 'date-fns';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, CheckCircle2, Clock, Flame, Layers } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import {
  EDITORIAL_ACTIVE_DOT,
  EDITORIAL_AREA_CURSOR,
  EDITORIAL_BAR_CURSOR,
  EDITORIAL_TOOLTIP_ITEM_STYLE,
  EDITORIAL_TOOLTIP_LABEL_STYLE,
  EDITORIAL_TOOLTIP_STYLE,
} from '@/components/shared/ChartTooltip';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { Card } from '@/components/ui/Card';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLiveSubjects } from '@/hooks/useLiveSubjects';
import { computeStreak, useStudyHistoryQuery, useTasksQuery } from '@/hooks/useTaskBoardData';
import {
  aggregateSubjects,
  buildActivityHeatmap,
  buildDailyStudyMap,
  taskCompletedDateKey,
} from '@/lib/analytics';
import { todayDateKey, toDateKey } from '@/lib/date';
import { cn, formatDuration } from '@/lib/utils';

export function AnalyticsPage() {
  const {
    data: tasks = [],
    isLoading: tasksLoading,
    isError: tasksError,
    refetch: refetchTasks,
  } = useTasksQuery();
  const {
    data: studyHistory = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useStudyHistoryQuery();

  const [periodDays, setPeriodDays] = React.useState<'7' | '14' | '30'>('7');
  const numericPeriod = Number(periodDays);
  const today = todayDateKey();

  const liveSubjects = useLiveSubjects();

  const liveTodaySecs = React.useMemo(
    () => liveSubjects.reduce((acc, s) => acc + s.liveSecs, 0),
    [liveSubjects],
  );

  const dailyStudyMap = React.useMemo(
    () => buildDailyStudyMap(studyHistory, liveTodaySecs, today),
    [studyHistory, liveTodaySecs, today],
  );

  const streak = React.useMemo(() => computeStreak(tasks), [tasks]);

  const periodData = React.useMemo(() => {
    const addedByDate = new Map<string, number>();
    const doneByDate = new Map<string, number>();
    for (const t of tasks) {
      const sched = t.date || today;
      addedByDate.set(sched, (addedByDate.get(sched) ?? 0) + 1);
      const completedKey = taskCompletedDateKey(t);
      if (completedKey) {
        doneByDate.set(completedKey, (doneByDate.get(completedKey) ?? 0) + 1);
      }
    }

    return Array.from({ length: numericPeriod }).map((_, idx) => {
      const d = subDays(new Date(), numericPeriod - 1 - idx);
      const dk = toDateKey(d);
      return {
        label: numericPeriod <= 7 ? format(d, 'EEE') : format(d, 'MMM d'),
        added: addedByDate.get(dk) ?? 0,
        done: doneByDate.get(dk) ?? 0,
        studyMins: Math.round((dailyStudyMap.get(dk) ?? 0) / 60),
      };
    });
  }, [tasks, dailyStudyMap, today, numericPeriod]);

  const totalPeriodStudySecs = React.useMemo(
    () =>
      Array.from({ length: numericPeriod }).reduce<number>((sum, _, idx) => {
        return sum + (dailyStudyMap.get(toDateKey(subDays(new Date(), idx))) ?? 0);
      }, 0),
    [dailyStudyMap, numericPeriod],
  );

  const totalDone = tasks.filter((t) => t.done).length;
  const completionRate = tasks.length > 0 ? Math.round((totalDone / tasks.length) * 100) : 0;

  const categories = React.useMemo(() => {
    const list = [
      { id: 'study', color: 'var(--chart-1)' },
      { id: 'work', color: 'var(--chart-4)' },
      { id: 'personal', color: 'var(--chart-2)' },
      { id: 'health', color: 'var(--chart-3)' },
      { id: 'other', color: 'var(--chart-5)' },
    ];
    return list.map((c) => {
      const all = tasks.filter((t) => t.category === c.id);
      const done = all.filter((t) => t.done).length;
      const pct = all.length > 0 ? Math.round((done / all.length) * 100) : 0;
      return { ...c, total: all.length, done, pct };
    });
  }, [tasks]);

  const subjectDistribution = React.useMemo(
    () =>
      aggregateSubjects(
        studyHistory,
        liveSubjects,
        numericPeriod === 7 ? '7d' : '30d',
        today,
      ).filter((s) => s.periodSecs > 0),
    [studyHistory, liveSubjects, numericPeriod, today],
  );

  const heatmapDays = React.useMemo(
    () => buildActivityHeatmap(tasks, dailyStudyMap, 30),
    [tasks, dailyStudyMap],
  );

  const hasTaskActivity = tasks.length > 0;
  const hasStudyActivity = periodData.some((d) => d.studyMins > 0) || liveTodaySecs > 0;
  const hasAnyActivity = hasTaskActivity || hasStudyActivity;

  const isLoading = tasksLoading || historyLoading;
  const isError = tasksError || historyError;

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Performance Ledger"
          title={
            <>
              Progress <span className="text-[var(--ink-secondary)]">Analytics.</span>
            </>
          }
          subtitle="Study trends, subject distribution, task completion (by completion timestamp), and activity intensity."
          actions={
            <SegmentedTabs
              options={[
                { id: '7', label: '7D' },
                { id: '14', label: '14D' },
                { id: '30', label: '30D' },
              ]}
              value={periodDays}
              onChange={setPeriodDays}
              layoutId="analytics-period-pill"
              size="sm"
              ariaLabel="Analytics time window"
            />
          }
        />

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-60" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Could not load analytics"
            description="Unable to load your task or study records right now."
            onRetry={() => {
              void refetchTasks();
              void refetchHistory();
            }}
          />
        ) : !hasAnyActivity ? (
          <EmptyState
            icon={<BarChart3 className="h-5 w-5" />}
            title="No recorded activity yet"
            description="Your completion streak, category breakdown, study trends, and 30-day heatmap will populate once you create tasks or log study time."
          />
        ) : (
          <>
            {/* Top Overview Cards */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard
                label={`Study (${periodDays}D)`}
                value={formatDuration(totalPeriodStudySecs)}
                sublabel="Merged live & history"
                tone="carbon"
                icon={<Clock className="h-4 w-4" />}
              />
              <StatCard
                label="Completion Rate"
                value={`${completionRate}%`}
                sublabel={`${totalDone} of ${tasks.length} tasks`}
                tone="voltage"
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Current Streak"
                value={`${streak}d`}
                sublabel="Consecutive active days"
                tone="steel"
                icon={<Flame className="h-4 w-4" />}
              />
              <StatCard
                label="Active Subjects"
                value={subjectDistribution.length}
                sublabel={`Logged in ${periodDays}D`}
                icon={<Layers className="h-4 w-4" />}
              />
            </div>

            {/* Study Trend + Tasks Chart */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold">Study Duration Trend</h2>
                <p className="mb-4 font-mono-tech text-[10.5px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                  Minutes logged per day · Last {periodDays} days
                </p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={periodData}>
                      <defs>
                        <linearGradient id="voltageStudyGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="var(--ink-muted)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="var(--ink-muted)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={EDITORIAL_TOOLTIP_STYLE}
                        labelStyle={EDITORIAL_TOOLTIP_LABEL_STYLE}
                        itemStyle={EDITORIAL_TOOLTIP_ITEM_STYLE}
                        cursor={EDITORIAL_AREA_CURSOR}
                      />
                      <Area
                        type="monotone"
                        dataKey="studyMins"
                        name="Study (min)"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        fill="url(#voltageStudyGrad)"
                        activeDot={EDITORIAL_ACTIVE_DOT}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold">Scheduled vs. Completed</h2>
                <p className="mb-4 font-mono-tech text-[10.5px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                  Completed counts use actual completion dates
                </p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={periodData}>
                      <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="var(--ink-muted)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="var(--ink-muted)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip
                        contentStyle={EDITORIAL_TOOLTIP_STYLE}
                        labelStyle={EDITORIAL_TOOLTIP_LABEL_STYLE}
                        itemStyle={EDITORIAL_TOOLTIP_ITEM_STYLE}
                        cursor={EDITORIAL_BAR_CURSOR}
                      />
                      <Bar
                        dataKey="added"
                        name="Scheduled"
                        fill="var(--chart-5)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="done"
                        name="Completed"
                        fill="var(--chart-1)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Subject Distribution + Category Breakdown */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold">
                  Subject Distribution ({numericPeriod === 7 ? '7D' : '30D'})
                </h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                  Combined study history without double-counting today
                </p>
                {subjectDistribution.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    No subject study logged in this period yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {subjectDistribution.map((s) => (
                      <div key={s.key}>
                        <div className="mb-1 flex justify-between text-xs font-medium">
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: s.color }}
                            />
                            {s.name}
                          </span>
                          <span className="font-mono-tech text-[var(--ink-secondary)]">
                            {formatDuration(s.periodSecs)} ({s.sharePct}%)
                          </span>
                        </div>
                        <ProgressIndicator value={s.sharePct} customColor={s.color} height="sm" />
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="font-display text-lg font-semibold">Category Breakdown</h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                  Completion rate across all task categories
                </p>
                <div className="space-y-3">
                  {categories.map((cat) => (
                    <div key={cat.id}>
                      <div className="mb-1 flex justify-between text-xs font-medium">
                        <CategoryBadgeContent category={cat.id} />
                        <span className="font-mono-tech text-[var(--ink-secondary)]">
                          {cat.done}/{cat.total} ({cat.pct}%)
                        </span>
                      </div>
                      <ProgressIndicator value={cat.pct} customColor={cat.color} height="sm" />
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* 30-Day Activity Heatmap */}
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold">30-Day Activity Heatmap</h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Combined intensity from completed tasks and recorded study duration
                  </p>
                </div>
                <div className="flex items-center gap-1.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((lvl) => (
                    <span
                      key={lvl}
                      className="h-3 w-3 rounded-[3px]"
                      style={{ backgroundColor: `var(--heat-${lvl})` }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>
              <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-15">
                {heatmapDays.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.label}: ${d.tasksCompleted} completed, ${formatDuration(d.studySeconds)} studied`}
                    className={cn(
                      'aspect-square rounded-[5px] border border-transparent transition-transform hover:scale-105',
                      d.date === today && 'border-[var(--primary)]',
                    )}
                    style={{ backgroundColor: `var(--heat-${d.level})` }}
                  />
                ))}
              </div>
            </Card>
          </>
        )}
      </div>
    </PageTransition>
  );
}
