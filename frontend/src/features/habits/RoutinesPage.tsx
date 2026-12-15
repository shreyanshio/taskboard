import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Check, ChevronLeft, ChevronRight, ListChecks, Pencil, Plus } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import {
  queryKeys,
  useRoutineAnalyticsQuery,
  useRoutineLogsQuery,
  useRoutinesQuery,
} from '@/hooks/useTaskBoardData';
import { routinesService } from '@/services/routines.service';
import type { Routine } from '@/types';

export function RoutinesPage() {
  const qc = useQueryClient();
  const now = new Date();
  const [month, setMonth] = React.useState(now.getMonth() + 1);
  const [year, setYear] = React.useState(now.getFullYear());

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingRoutine, setEditingRoutine] = React.useState<Routine | null>(null);
  const [habitName, setHabitName] = React.useState('');
  const [habitIcon, setHabitIcon] = React.useState('✅');
  const [saving, setSaving] = React.useState(false);

  const { data: routines = [] } = useRoutinesQuery();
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

  const toggleDay = async (routineId: string | number, dateStr: string, currentDone: boolean) => {
    try {
      await routinesService.toggleLog({
        routine_id: routineId,
        date: dateStr,
        done: !currentDone,
      });
      await qc.invalidateQueries({ queryKey: queryKeys.routineLogs(month, year) });
      await qc.invalidateQueries({ queryKey: queryKeys.routineAnalytics(month, year) });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update habit log');
    }
  };

  const openModal = (routine?: Routine) => {
    setEditingRoutine(routine ?? null);
    setHabitName(routine?.name ?? '');
    setHabitIcon(routine?.icon ?? '✅');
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
          icon: habitIcon.trim() || '✅',
        });
        toast.success('Habit updated');
      } else {
        await routinesService.create({
          name: habitName.trim(),
          icon: habitIcon.trim() || '✅',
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

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold">Routines &amp; Habits</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Build daily consistency with monthly habit tracking and completion analytics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="icon" onClick={() => changeMonth(-1)} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[130px] text-center font-display text-sm font-bold">{monthLabel}</span>
            <Button type="button" variant="secondary" size="icon" onClick={() => changeMonth(1)} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button type="button" onClick={() => openModal()} disabled={routines.length >= 15}>
              <Plus className="h-4 w-4" /> Add Habit
            </Button>
          </div>
        </div>

        {routines.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-6 w-6" />}
            title="No habits yet"
            description="Create your first daily routine to start tracking your monthly consistency."
            action={
              <Button type="button" onClick={() => openModal()}>
                <Plus className="h-4 w-4" /> Add First Habit
              </Button>
            }
          />
        ) : (
          <>
            <Card className="overflow-x-auto p-0">
              <table className="w-full min-w-[760px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--elevated)]/60">
                    <th className="sticky left-0 z-10 min-w-[190px] border-r border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left font-bold">
                      Habit
                    </th>
                    {Array.from({ length: daysInMonth }).map((_, idx) => {
                      const d = idx + 1;
                      const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                      return (
                        <th
                          key={d}
                          className={`w-8 py-2 text-center font-semibold ${
                            ds === todayStr ? 'bg-[var(--indigo-soft)] text-[var(--indigo)]' : 'text-[var(--text-muted)]'
                          }`}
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
                      <tr key={r.id} className="border-b border-[var(--border-subtle)]">
                        <td className="sticky left-0 z-10 border-r border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span>{r.icon || '✅'}</span>
                            <span className="flex-1 truncate font-semibold">{r.name}</span>
                            {stat && stat.streak > 0 && (
                              <span className="text-[11px] font-bold text-[var(--mint)]">🔥{stat.streak}</span>
                            )}
                            <button
                              type="button"
                              onClick={() => openModal(r)}
                              aria-label={`Edit ${r.name}`}
                              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--indigo)]"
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
                              className={`p-1 text-center ${ds === todayStr ? 'bg-[var(--indigo-soft)]/40' : ''}`}
                            >
                              <button
                                type="button"
                                onClick={() => void toggleDay(r.id, ds, isDone)}
                                aria-label={`${r.name} on ${ds}`}
                                className={`mx-auto flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                                  isDone
                                    ? 'border-[var(--mint)] bg-[var(--mint)] text-[#0B1020]'
                                    : 'border-[var(--border)]/60 hover:border-[var(--indigo)]'
                                }`}
                              >
                                {isDone && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                              </button>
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
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="font-display text-base font-bold">Monthly Highlights</h3>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 p-3.5">
                      <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">
                        Strongest
                      </div>
                      <div className="mt-1 text-sm font-bold text-[var(--mint)]">
                        {analytics.strongest
                          ? `${analytics.strongest.icon} ${analytics.strongest.name} · ${analytics.strongest.completion_pct}%`
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 p-3.5">
                      <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">
                        Needs Focus
                      </div>
                      <div className="mt-1 text-sm font-bold text-[var(--danger)]">
                        {analytics.weakest
                          ? `${analytics.weakest.icon} ${analytics.weakest.name} · ${analytics.weakest.completion_pct}%`
                          : '—'}
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-display text-base font-bold">Daily Habit Completion %</h3>
                  <div className="mt-3 h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.daily_series}>
                        <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(v: string) => v.slice(-2)}
                          stroke="var(--text-muted)"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis stroke="var(--text-muted)" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                        />
                        <Area type="monotone" dataKey="pct" name="Completion %" stroke="#8B7CFF" fill="#8B7CFF" fillOpacity={0.2} />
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
        title={editingRoutine ? 'Edit Habit' : 'Add Habit'}
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          <div className="grid grid-cols-[72px_1fr] gap-2.5">
            <Input
              value={habitIcon}
              onChange={(e) => setHabitIcon(e.target.value)}
              maxLength={4}
              className="text-center text-lg"
              aria-label="Habit icon"
            />
            <Input
              value={habitName}
              onChange={(e) => setHabitName(e.target.value)}
              placeholder="e.g. Morning Review, Exercise"
              maxLength={60}
              aria-label="Habit name"
            />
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
