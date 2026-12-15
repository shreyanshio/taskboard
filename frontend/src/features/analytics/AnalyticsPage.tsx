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
import { EmptyState } from '@/components/shared/EmptyState';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { Card } from '@/components/ui/Card';
import { computeStreak, useStudyHistoryQuery, useTasksQuery } from '@/hooks/useTaskBoardData';
import { todayDateKey, toDateKey } from '@/lib/date';
import { useStudyStore } from '@/stores/study.store';

export function AnalyticsPage() {
  const { data: tasks = [] } = useTasksQuery();
  const { data: studyHistory = [] } = useStudyHistoryQuery();
  const { getTodayTotalSeconds } = useStudyStore();
  const [periodDays, setPeriodDays] = React.useState<7 | 14 | 30>(7);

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

    return Array.from({ length: periodDays }).map((_, idx) => {
      const d = subDays(new Date(), periodDays - 1 - idx);
      const dk = toDateKey(d);
      const dayTasks = tasks.filter((t) => (t.date || today) === dk);
      const done = dayTasks.filter((t) => t.done).length;
      const rate = dayTasks.length > 0 ? Math.round((done / dayTasks.length) * 100) : 0;
      const studyMins = Math.round((studyByDate.get(dk) ?? 0) / 60);
      return {
        label: periodDays <= 7 ? format(d, 'EEE') : format(d, 'MMM d'),
        added: dayTasks.length,
        done,
        rate,
        studyMins,
      };
    });
  }, [tasks, studyHistory, today, getTodayTotalSeconds, periodDays]);

  const categories = React.useMemo(() => {
    const list = [
      { id: 'study', color: 'var(--indigo)' },
      { id: 'work', color: 'var(--mint)' },
      { id: 'personal', color: 'var(--info)' },
      { id: 'health', color: 'var(--warning)' },
      { id: 'other', color: 'var(--text-muted)' },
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

  const hasTaskActivity = tasks.length > 0;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold">Analytics &amp; Progress</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Real task completion trends, study duration, category breakdown, and 30-day activity.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setPeriodDays(days)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  periodDays === days
                    ? 'bg-[var(--indigo-soft)] text-[var(--indigo)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {days} Days
              </button>
            ))}
          </div>
        </div>

        {/* Streak + Category Breakdown */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">Completion Streak</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Consecutive days with at least one completed task
                </p>
              </div>
              <Flame className="h-5 w-5 text-[var(--warning)]" />
            </div>
            <div className="mt-4 font-display text-4xl font-extrabold text-[var(--mint)] tabular-nums">
              {streak} <span className="text-base font-semibold text-[var(--text-secondary)]">days</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {heatmapDays.slice(-14).map((d) => (
                <div
                  key={d.dk}
                  title={`${d.label}: ${d.done} completed`}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[11px] font-bold ${
                    d.dk === today
                      ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo)]'
                      : d.done > 0
                        ? 'border-[var(--mint)] bg-[var(--mint-soft)] text-[var(--mint)]'
                        : 'border-[var(--border)] bg-[var(--elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  {d.dk.slice(-2)}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-base font-bold">Category Breakdown</h3>
            <p className="mb-4 text-xs text-[var(--text-secondary)]">
              Task completion rate across categories
            </p>
            <div className="space-y-3">
              {categories.map((cat) => (
                <div key={cat.id}>
                  <div className="mb-1 flex justify-between text-xs font-semibold">
                    <CategoryBadgeContent category={cat.id} />
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {cat.done}/{cat.total} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Charts */}
        {!hasTaskActivity && periodData.every((d) => d.studyMins === 0) ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No analytics data yet"
            description="Add and complete tasks or log study sessions to populate your charts."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h3 className="font-display text-base font-bold">Tasks Added vs. Completed</h3>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">Last {periodDays} days</p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={periodData}>
                    <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                    <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--elevated)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="added" name="Added" fill="#8B7CFF" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="done" name="Completed" fill="#55D6B0" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-display text-base font-bold">Study Duration Trend</h3>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">Minutes studied over the last {periodDays} days</p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={periodData}>
                    <defs>
                      <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#55D6B0" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#55D6B0" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                    <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--elevated)',
                        borderColor: 'var(--border)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="studyMins"
                      name="Study (min)"
                      stroke="#55D6B0"
                      strokeWidth={2.5}
                      fill="url(#studyGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        )}

        {/* 30-day Heatmap */}
        <Card className="p-5">
          <h3 className="font-display text-base font-bold">30-Day Completion Heatmap</h3>
          <p className="mb-4 text-xs text-[var(--text-secondary)]">
            Daily task completion intensity
          </p>
          <div className="grid grid-cols-10 gap-2 sm:grid-cols-15">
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
                  className="aspect-square rounded-md"
                  style={{ backgroundColor: bg }}
                />
              );
            })}
          </div>
        </Card>
      </div>
    </PageTransition>
  );
}
