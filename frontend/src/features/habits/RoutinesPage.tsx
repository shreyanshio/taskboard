import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListChecks,
  Pencil,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import {
  EDITORIAL_ACTIVE_DOT,
  EDITORIAL_AREA_CURSOR,
  EDITORIAL_TOOLTIP_ITEM_STYLE,
  EDITORIAL_TOOLTIP_LABEL_STYLE,
  EDITORIAL_TOOLTIP_STYLE,
} from '@/components/shared/ChartTooltip';
import { AnimatedCheck } from '@/components/ui/AnimatedCheck';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { FormField, Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { Dialog } from '@/components/ui/Dialog';
import {
  queryKeys,
  useRoutineAnalyticsQuery,
  useRoutineLogsQuery,
  useRoutinesQuery,
} from '@/hooks/useTaskBoardData';
import { routinesService } from '@/services/routines.service';
import { cn } from '@/lib/utils';
import type { Routine, RoutineLog } from '@/types';

export function RoutinesPage() {
  const qc = useQueryClient();
  const now = new Date();
  const [month, setMonth] = React.useState(now.getMonth() + 1);
  const [year, setYear] = React.useState(now.getFullYear());

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingRoutine, setEditingRoutine] = React.useState<Routine | null>(null);
  const [habitName, setHabitName] = React.useState('');
  const [habitTag, setHabitTag] = React.useState('H');
  const [saving, setSaving] = React.useState(false);

  const {
    data: routines = [],
    isLoading: routinesLoading,
    isError: routinesError,
    refetch: refetchRoutines,
  } = useRoutinesQuery();
  const { data: logs = [] } = useRoutineLogsQuery(month, year);
  const { data: analytics } = useRoutineAnalyticsQuery(month, year);

  const daysInMonth = new Date(year, month, 0).getDate();
  const todayStr = format(now, 'yyyy-MM-dd');

  const doneMap = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const l of logs) {
      if (!l.done) continue;
      const rid = String(l.routine_id);
      const set = map.get(rid) ?? new Set<string>();
      set.add(l.date);
      map.set(rid, set);
    }
    return map;
  }, [logs]);

  const changeMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y--;
    } else if (m > 12) {
      m = 1;
      y++;
    }
    setMonth(m);
    setYear(y);
  };

  // Optimistic toggle so matrix check-ins feel instant with automatic rollback on error
  const toggleDay = async (routineId: string | number, dateStr: string, currentDone: boolean) => {
    const key = queryKeys.routineLogs(month, year);
    const previous = qc.getQueryData<RoutineLog[]>(key);
    qc.setQueryData<RoutineLog[]>(key, (old = []) => {
      const idx = old.findIndex(
        (l) => String(l.routine_id) === String(routineId) && l.date === dateStr,
      );
      if (idx >= 0) {
        return old.map((l, i) => (i === idx ? { ...l, done: !currentDone } : l));
      }
      return [...old, { routine_id: routineId, date: dateStr, done: !currentDone }];
    });

    try {
      await routinesService.toggleLog({
        routine_id: routineId,
        date: dateStr,
        done: !currentDone,
      });
      await qc.invalidateQueries({ queryKey: queryKeys.routineAnalytics(month, year) });
    } catch (err) {
      if (previous) qc.setQueryData(key, previous);
      toast.error(err instanceof Error ? err.message : 'Could not update habit log');
    }
  };

  const openModal = (routine?: Routine) => {
    setEditingRoutine(routine ?? null);
    setHabitName(routine?.name ?? '');
    setHabitTag(routine?.icon ?? 'H');
    setModalOpen(true);
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) {
      toast.error('Enter a habit name');
      return;
    }
    setSaving(true);
    try {
      if (editingRoutine) {
        await routinesService.update(editingRoutine.id, {
          name: habitName.trim(),
          icon: habitTag.trim() || 'H',
        });
        toast.success('Habit updated');
      } else {
        await routinesService.create({
          name: habitName.trim(),
          icon: habitTag.trim() || 'H',
          order: routines.length,
        });
        toast.success('Habit added');
      }
      await qc.invalidateQueries({ queryKey: queryKeys.routines });
      await qc.invalidateQueries({ queryKey: queryKeys.routineAnalytics(month, year) });
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save habit');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHabit = async () => {
    if (!editingRoutine) return;
    setSaving(true);
    try {
      await routinesService.remove(editingRoutine.id);
      await qc.invalidateQueries({ queryKey: queryKeys.routines });
      await qc.invalidateQueries({ queryKey: queryKeys.routineAnalytics(month, year) });
      toast.success('Habit deleted');
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete habit');
    } finally {
      setSaving(false);
    }
  };

  const monthLabel = format(new Date(year, month - 1, 1), 'MMMM yyyy');
  const todayCheckedCount = routines.filter((r) =>
    (doneMap.get(String(r.id)) ?? new Set<string>()).has(todayStr),
  ).length;
  const bestStreak = analytics?.routines.reduce((m, r) => Math.max(m, r.streak), 0) ?? 0;

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Daily Cadence"
          title={
            <>
              Routines <span className="text-[var(--ink-secondary)]">&amp; Habits.</span>
            </>
          }
          subtitle="Build steady daily practices and review your consistency across the month."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <IconButton type="button" onClick={() => changeMonth(-1)} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </IconButton>
              <span className="min-w-[132px] text-center font-display text-lg font-semibold">
                {monthLabel}
              </span>
              <IconButton type="button" onClick={() => changeMonth(1)} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </IconButton>
              <Button
                type="button"
                onClick={() => openModal()}
                disabled={routines.length >= 15}
              >
                <Plus className="h-4 w-4" /> Add habit
              </Button>
            </div>
          }
        />

        {routinesLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : routinesError ? (
          <ErrorState
            title="Could not load habits"
            description="Your routines could not be loaded right now. Please retry."
            onRetry={() => void refetchRoutines()}
          />
        ) : routines.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-5 w-5" />}
            title="No habits tracked yet"
            description="Create your first daily routine to measure monthly consistency."
            action={
              <Button type="button" onClick={() => openModal()}>
                <Plus className="h-4 w-4" /> Add first habit
              </Button>
            }
          />
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              <StatCard
                label="Checked Today"
                value={`${todayCheckedCount}/${routines.length}`}
                tone="voltage"
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Strongest Habit"
                value={analytics?.strongest ? `${analytics.strongest.completion_pct}%` : '—'}
                sublabel={analytics?.strongest?.name ?? 'Record daily check-ins'}
                tone="carbon"
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <StatCard
                label="Top Streak"
                value={bestStreak > 0 ? `${bestStreak}d` : '—'}
                sublabel={monthLabel}
                tone="steel"
                icon={<Flame className="h-4 w-4" />}
                className="col-span-2 lg:col-span-1"
              />
            </div>

            {/* Mobile Quick Today Checklist */}
            <Card className="p-4 md:hidden">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Today ({todayStr})</h2>
                <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                  Quick check-in
                </span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {routines.map((r) => {
                  const isDone = (doneMap.get(String(r.id)) ?? new Set<string>()).has(todayStr);
                  return (
                    <div key={`mob-${r.id}`} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="truncate text-sm font-medium">{r.name}</span>
                      <AnimatedCheck
                        checked={isDone}
                        onClick={() => void toggleDay(r.id, todayStr, isDone)}
                        aria-label={`Toggle ${r.name} today`}
                        className="h-8 w-8 rounded-[8px]"
                      />
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Full Monthly Habit Matrix */}
            <Card className="overflow-x-auto p-0">
              <table className="w-full min-w-[760px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/55">
                    <th className="sticky left-0 z-10 min-w-[216px] border-r border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                      Habit
                    </th>
                    {Array.from({ length: daysInMonth }).map((_, idx) => {
                      const d = idx + 1;
                      const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                      return (
                        <th
                          key={d}
                          className={cn(
                            'w-8 py-2.5 text-center font-mono-tech text-[11px] font-medium',
                            ds === todayStr
                              ? 'bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                              : 'text-[var(--ink-muted)]',
                          )}
                        >
                          {d}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {routines.map((r) => {
                    const doneSet = doneMap.get(String(r.id)) ?? new Set<string>();
                    const stat = analytics?.routines.find((x) => String(x.id) === String(r.id));
                    return (
                      <tr key={r.id} className="border-b border-[var(--border-subtle)] last:border-b-0">
                        <td className="sticky left-0 z-10 border-r border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface-secondary)] font-mono-tech text-[10px] font-semibold text-[var(--ink)]">
                              {(r.icon || r.name.slice(0, 1)).toUpperCase()}
                            </span>
                            <span className="flex-1 truncate font-medium text-[var(--ink)]">{r.name}</span>
                            {stat && stat.streak > 0 && (
                              <span className="inline-flex items-center gap-0.5 font-mono-tech text-[11px] font-medium text-[var(--ink)]">
                                <Flame className="h-3 w-3" />
                                {stat.streak}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => openModal(r)}
                              aria-label={`Edit ${r.name}`}
                              className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-secondary)] hover:text-[var(--ink)]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        {Array.from({ length: daysInMonth }).map((_, idx) => {
                          const d = idx + 1;
                          const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const isDone = doneSet.has(ds);
                          return (
                            <td
                              key={ds}
                              className={cn('p-1 text-center', ds === todayStr && 'bg-[var(--accent-soft)]/50')}
                            >
                              <AnimatedCheck
                                size="sm"
                                checked={isDone}
                                onClick={() => void toggleDay(r.id, ds, isDone)}
                                aria-label={`${r.name} on ${ds}`}
                                className="mx-auto h-6 w-6 rounded-[6px]"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>

            {analytics && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <Card className="p-5">
                  <h2 className="font-display text-lg font-semibold">Monthly Consistency</h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    Measured completion rate across {monthLabel}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Card variant="inset" className="p-3.5">
                      <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                        Strongest
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-[var(--ink)]">
                        {analytics.strongest
                          ? `${analytics.strongest.name} · ${analytics.strongest.completion_pct}%`
                          : '—'}
                      </div>
                    </Card>
                    <Card variant="inset" className="p-3.5">
                      <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                        Needs Focus
                      </div>
                      <div className="mt-1.5 text-sm font-medium text-[var(--ink-secondary)]">
                        {analytics.weakest
                          ? `${analytics.weakest.name} · ${analytics.weakest.completion_pct}%`
                          : '—'}
                      </div>
                    </Card>
                  </div>
                </Card>

                <Card className="p-5">
                  <h2 className="font-display text-lg font-semibold">Daily Completion Rate</h2>
                  <div className="mt-3 h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.daily_series}>
                        <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v: string) => v.slice(-2)}
                          stroke="var(--ink-muted)"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis stroke="var(--ink-muted)" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={EDITORIAL_TOOLTIP_STYLE}
                          labelStyle={EDITORIAL_TOOLTIP_LABEL_STYLE}
                          itemStyle={EDITORIAL_TOOLTIP_ITEM_STYLE}
                          cursor={EDITORIAL_AREA_CURSOR}
                        />
                        <Area
                          type="monotone"
                          dataKey="pct"
                          name="Completion %"
                          stroke="var(--chart-1)"
                          strokeWidth={2}
                          fill="var(--chart-1)"
                          fillOpacity={0.18}
                          activeDot={EDITORIAL_ACTIVE_DOT}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRoutine ? 'Edit habit' : 'Add habit'}
        description="Track a repeatable daily routine across the month."
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          <div className="grid grid-cols-[78px_1fr] gap-3">
            <FormField label="Code" htmlFor="habit-code">
              <Input
                id="habit-code"
                value={habitTag}
                onChange={(e) => setHabitTag(e.target.value)}
                maxLength={3}
                className="text-center font-mono-tech text-sm"
              />
            </FormField>
            <FormField label="Habit name" htmlFor="habit-name">
              <Input
                id="habit-name"
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder="e.g. Morning Review, Reading"
                maxLength={60}
              />
            </FormField>
          </div>
          <div className="flex items-center justify-between pt-2">
            {editingRoutine ? (
              <Button type="button" variant="danger" onClick={handleDeleteHabit} loading={saving}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save
              </Button>
            </div>
          </div>
        </form>
      </Dialog>
    </PageTransition>
  );
}
