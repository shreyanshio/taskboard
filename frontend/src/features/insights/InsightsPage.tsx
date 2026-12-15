import * as React from 'react';
import { format, subDays } from 'date-fns';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Lightbulb } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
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
  const { data: tasks = [] } = useTasksQuery();
  const { data: history = [] } = useStudyHistoryQuery();
  const { subjects, getTodayTotalSeconds, getLiveSubjectSeconds } = useStudyStore();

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

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="border-b border-[var(--border)] pb-5">
          <p className="font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
            Editorial Observations
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-[var(--ink)]">
            Study <em className="italic">Insights.</em>
          </h1>
        </div>

        <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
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
        </div>

        <Card className="p-5">
          <h3 className="font-editorial text-lg font-medium">Activity Observations</h3>
          <p className="mb-4 text-xs text-[var(--ink-secondary)]">
            Measured records separated from calculated trends
          </p>
          {observations.length === 0 ? (
            <EmptyState
              icon={<Lightbulb className="h-5 w-5" />}
              title="Insufficient activity yet"
              description="Log study sessions or complete tasks to generate insights from your real history."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {observations.map((obs) => (
                <div
                  key={obs.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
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
            <h3 className="font-editorial text-lg font-medium">Daily Study (Last 7 Days)</h3>
            <p className="mb-4 font-mono-tech text-[11px] text-[var(--ink-muted)] uppercase">
              Minutes logged per day
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekChart}>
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
                  <Bar dataKey="minutes" name="Minutes" fill="#718774" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-editorial text-lg font-medium">Today&apos;s Subject Distribution</h3>
            <p className="mb-4 text-xs text-[var(--ink-secondary)]">Time allocated across active subjects</p>
            {activeSubjectsToday.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No subject study time logged today.</p>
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
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: s.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}
