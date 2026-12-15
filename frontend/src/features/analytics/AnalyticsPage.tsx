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
import { formatDuration } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

export function AnalyticsPage() {
  const { data: tasks = [] } = useTasksQuery();
  const { data: studyHistory = [] } = useStudyHistoryQuery();
  const { subjects, getTodayTotalSeconds, getLiveSubjectSeconds } = useStudyStore();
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
      const studyMins = Math.round((studyByDate.get(dk) ?? 0) / 60);
      return {
        label: periodDays <= 7 ? format(d, 'EEE') : format(d, 'MMM d'),
        added: dayTasks.length,
        done,
        studyMins,
      };
    });
  }, [tasks, studyHistory, today, getTodayTotalSeconds, periodDays]);

  const categories = React.useMemo(() => {
    const list = [
      { id: 'study', color: 'var(--moss)' },
      { id: 'work', color: 'var(--forest)' },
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

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <p className="font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
              Performance Ledger
            </p>
            <h1 className="mt-1 font-editorial text-3xl font-normal text-[var(--ink)]">
              Progress <em className="italic">Analytics.</em>
            </h1>
          </div>
          <div className="flex items-center gap-1 rounded-[9px] border border-[var(--border)] bg-[var(--surface)] p-1">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setPeriodDays(days)}
                className={`rounded-[6px] px-3 py-1 font-mono-tech text-xs font-medium transition-colors ${
                  periodDays === days
                    ? 'bg-[var(--forest)] text-[#FBF9F3]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                {days}D
              </button>
            ))}
          </div>
        </div>

        {/* Top Summary: Streak + Categories */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-lg font-medium">Completion Streak</h3>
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
                  className={`flex h-7 w-7 items-center justify-center rounded-[5px] border font-mono-tech text-[11px] ${
                    d.dk === today
                      ? 'border-[var(--ember)] bg-[var(--ember-soft)] text-[var(--ember)] font-semibold'
                      : d.done > 0
                        ? 'border-[var(--moss)]/50 bg-[var(--sage-soft)] text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--surface-secondary)]/45 text-[var(--ink-muted)]'
                  }`}
                >
                  {d.dk.slice(-2)}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-editorial text-lg font-medium">Category Breakdown</h3>
            <p className="mb-4 text-xs text-[var(--ink-secondary)]">Completion rate across categories</p>
            <div className="space-y-3">
              {categories.map((cat) => (
                <div key={cat.id}>
                  <div className="mb-1 flex justify-between text-xs font-medium">
                    <CategoryBadgeContent category={cat.id} />
                    <span className="font-mono-tech text-[var(--ink-secondary)]">
                      {cat.done}/{cat.total} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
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
            icon={<BarChart3 className="h-5 w-5" />}
            title="No recorded activity yet"
            description="Complete tasks or log study sessions to populate your analytics charts."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h3 className="font-editorial text-lg font-medium">Tasks Added vs. Completed</h3>
              <p className="mb-4 font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase">
                Last {periodDays} days
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={periodData}>
                    <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                    <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        borderRadius: '9px',
                        fontSize: '12px',
                        color: 'var(--ink)',
                      }}
                    />
                    <Bar dataKey="added" name="Added" fill="#A8B69F" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="done" name="Completed" fill="#1D3027" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-editorial text-lg font-medium">Study Duration Trend</h3>
              <p className="mb-4 font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase">
                Minutes per day · Last {periodDays} days
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={periodData}>
                    <defs>
                      <linearGradient id="emberStudyGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#C8795B" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#C8795B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                    <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        borderRadius: '9px',
                        fontSize: '12px',
                        color: 'var(--ink)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="studyMins"
                      name="Study (min)"
                      stroke="#C8795B"
                      strokeWidth={2}
                      fill="url(#emberStudyGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        )}

        {/* Subject Breakdown + 30-day Heatmap */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="font-editorial text-lg font-medium">Subject Breakdown (Today)</h3>
            <p className="mb-4 text-xs text-[var(--ink-secondary)]">Measured duration per subject</p>
            {subjectTotals.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No subject study logged today yet.</p>
            ) : (
              <div className="space-y-3">
                {subjectTotals.map((s) => {
                  const pct = totalStudySecsToday > 0 ? Math.round((s.live / totalStudySecsToday) * 100) : 0;
                  return (
                    <div key={s.id}>
                      <div className="mb-1 flex justify-between text-xs font-medium">
                        <span>{s.name}</span>
                        <span className="font-mono-tech text-[var(--ink-secondary)]">
                          {formatDuration(s.live)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: s.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="font-editorial text-lg font-medium">30-Day Activity Heatmap</h3>
            <p className="mb-4 text-xs text-[var(--ink-secondary)]">Daily completion intensity</p>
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
                    className="aspect-square rounded-[4px]"
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}
