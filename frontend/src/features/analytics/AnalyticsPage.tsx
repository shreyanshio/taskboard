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
import { BarChart3, Flame } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { EDITORIAL_TOOLTIP_STYLE } from '@/components/shared/ChartTooltip';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { Card } from '@/components/ui/Card';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { computeStreak, useStudyHistoryQuery, useTasksQuery } from '@/hooks/useTaskBoardData';
import { todayDateKey, toDateKey } from '@/lib/date';
import { cn, formatDuration } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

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
  const subjects = useStudyStore((s) => s.subjects);
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);
  const getLiveSubjectSeconds = useStudyStore((s) => s.getLiveSubjectSeconds);
  const [periodDays, setPeriodDays] = React.useState<'7' | '14' | '30'>('7');
  const numericPeriod = Number(periodDays);

  const today = todayDateKey();
  const streak = React.useMemo(() => computeStreak(tasks), [tasks]);

  const periodData = React.useMemo(() => {
    const studyByDate = new Map<string, number>();
    for (const row of studyHistory) {
      const secs =
        row.total_secs ??
        Object.values(row.subjects || {}).reduce((a, s) => a + (s.secs || 0), 0);
      studyByDate.set(row.date, secs);
    }
    studyByDate.set(today, getTodayTotalSeconds());

    return Array.from({ length: numericPeriod }).map((_, idx) => {
      const d = subDays(new Date(), numericPeriod - 1 - idx);
      const dk = toDateKey(d);
      const dayTasks = tasks.filter((t) => (t.date || today) === dk);
      const done = dayTasks.filter((t) => t.done).length;
      const studyMins = Math.round((studyByDate.get(dk) ?? 0) / 60);
      return {
        label: numericPeriod <= 7 ? format(d, 'EEE') : format(d, 'MMM d'),
        added: dayTasks.length,
        done,
        studyMins,
      };
    });
  }, [tasks, studyHistory, today, getTodayTotalSeconds, numericPeriod]);

  const categories = React.useMemo(() => {
    const list = [
      { id: 'study', color: 'var(--moss)' },
      { id: 'work', color: 'var(--forest-elevated)' },
      { id: 'personal', color: 'var(--ember)' },
      { id: 'health', color: 'var(--ochre)' },
      { id: 'other', color: 'var(--sage)' },
    ];
    return list.map((c) => {
      const all = tasks.filter((t) => t.category === c.id);
      const done = all.filter((t) => t.done).length;
      const pct = all.length > 0 ? Math.round((done / all.length) * 100) : 0;
      return { ...c, total: all.length, done, pct };
    });
  }, [tasks]);

  const heatmapDays = React.useMemo(() => {
    const counts = Array.from({ length: 30 }).map((_, idx) => {
      const d = subDays(new Date(), 29 - idx);
      const dk = toDateKey(d);
      const done = tasks.filter((t) => (t.date || today) === dk && t.done).length;
      return { dk, label: format(d, 'MMM d'), done };
    });
    const maxDone = Math.max(...counts.map((c) => c.done), 1);
    return counts.map((c) => ({
      ...c,
      level: c.done === 0 ? 0 : Math.min(Math.ceil((c.done / maxDone) * 4), 4),
    }));
  }, [tasks, today]);

  const subjectTotals = subjects
    .map((s) => ({ ...s, live: getLiveSubjectSeconds(s) }))
    .filter((s) => s.live > 0);
  const totalStudySecsToday = subjectTotals.reduce((a, s) => a + s.live, 0);

  const hasTaskActivity = tasks.length > 0;
  const hasStudyActivity = periodData.some((d) => d.studyMins > 0) || totalStudySecsToday > 0;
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
              Progress <em className="italic">Analytics.</em>
            </>
          }
          subtitle="Completion streak, task distribution, and recorded study trends."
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
            {/* Top Summary: Completion Streak + Category Breakdown */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-editorial text-lg font-normal">Completion Streak</h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Consecutive days with completed tasks
                    </p>
                  </div>
                  <Flame className="h-5 w-5 text-[var(--ember)]" />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-editorial text-4xl font-normal text-[var(--ink)] tabular-nums">
                    {streak}
                  </span>
                  <span className="font-mono-tech text-xs text-[var(--ink-muted)] uppercase">days</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {heatmapDays.slice(-14).map((d) => (
                    <div
                      key={d.dk}
                      title={`${d.label}: ${d.done} completed`}
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-[6px] border font-mono-tech text-[11px]',
                        d.dk === today
                          ? 'border-[var(--ember)] bg-[var(--ember-soft)] font-semibold text-[var(--ember)]'
                          : d.done > 0
                            ? 'border-[var(--moss)]/50 bg-[var(--sage-soft)] text-[var(--ink)]'
                            : 'border-[var(--border)] bg-[var(--surface-secondary)]/45 text-[var(--ink-muted)]',
                      )}
                    >
                      {d.dk.slice(-2)}
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">Category Breakdown</h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                  Completion rate across your tasks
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
                      <ProgressIndicator
                        value={cat.pct}
                        customColor={cat.color}
                        height="sm"
                      />
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">Tasks Added vs. Completed</h2>
                <p className="mb-4 font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase">
                  Last {periodDays} days
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={periodData}>
                      <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                      <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={EDITORIAL_TOOLTIP_STYLE} />
                      <Bar dataKey="added" name="Added" fill="var(--sage)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="done" name="Completed" fill="var(--moss)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">Study Duration Trend</h2>
                <p className="mb-4 font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase">
                  Minutes per day · Last {periodDays} days
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={periodData}>
                      <defs>
                        <linearGradient id="emberStudyGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#B87554" stopOpacity={0.32} />
                          <stop offset="100%" stopColor="#B87554" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                      <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={EDITORIAL_TOOLTIP_STYLE} />
                      <Area
                        type="monotone"
                        dataKey="studyMins"
                        name="Study (min)"
                        stroke="var(--ember)"
                        strokeWidth={2}
                        fill="url(#emberStudyGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Subject Breakdown + 30-Day Heatmap */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">Subject Breakdown (Today)</h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">Measured duration per subject</p>
                {subjectTotals.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">No subject study logged today yet.</p>
                ) : (
                  <div className="space-y-3">
                    {subjectTotals.map((s) => {
                      const pct =
                        totalStudySecsToday > 0 ? Math.round((s.live / totalStudySecsToday) * 100) : 0;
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

              <Card className="p-5">
                <h2 className="font-editorial text-lg font-normal">30-Day Activity Heatmap</h2>
                <p className="mb-4 text-xs text-[var(--ink-secondary)]">Daily task completion intensity</p>
                <div className="grid grid-cols-10 gap-1.5">
                  {heatmapDays.map((d) => {
                    const bg =
                      d.level === 0
                        ? 'var(--heat-0)'
                        : d.level === 1
                          ? 'var(--heat-1)'
                          : d.level === 2
                            ? 'var(--heat-2)'
                            : d.level === 3
                              ? 'var(--heat-3)'
                              : 'var(--heat-4)';
                    return (
                      <div
                        key={d.dk}
                        title={`${d.label}: ${d.done} completed`}
                        className="aspect-square rounded-[5px]"
                        style={{ backgroundColor: bg }}
                      />
                    );
                  })}
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </PageTransition>
  );
}
