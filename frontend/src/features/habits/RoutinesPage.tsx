import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListChecks,
  MoreHorizontal,
  Plus,
  Trash2,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  EDITORIAL_ACTIVE_DOT,
  EDITORIAL_AREA_CURSOR,
  EDITORIAL_TOOLTIP_ITEM_STYLE,
  EDITORIAL_TOOLTIP_LABEL_STYLE,
  EDITORIAL_TOOLTIP_STYLE,
} from '@/components/shared/ChartTooltip';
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
import { todayDateKey } from '@/lib/date';
import {
  buildMonthDays,
  deriveHabitInitial,
  formatMonthLabel,
  formatReadableDayLabel,
  normalizeHabitName,
  parseYearMonthFromDateKey,
  shiftYearMonth,
  type HabitDayColumn,
} from '@/lib/habits';
import { routinesService } from '@/services/routines.service';
import { cn } from '@/lib/utils';
import type { Routine, RoutineLog } from '@/types';

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;
const EMPTY_DATE_SET = new Set<string>();

function updateSingleCellInLogs(
  existing: RoutineLog[] | undefined,
  routineId: string | number,
  dateStr: string,
  nextDone: boolean,
): RoutineLog[] {
  const list = existing ?? [];
  const targetId = String(routineId);
  const idx = list.findIndex((l) => String(l.routine_id) === targetId && l.date === dateStr);
  if (idx >= 0) {
    return list.map((l, i) => (i === idx ? { ...l, done: nextDone } : l));
  }
  return [...list, { routine_id: routineId, date: dateStr, done: nextDone }];
}

function makeCellKey(year: number, month: number, routineId: string | number, dateStr: string): string {
  return `${year}-${month}::${String(routineId)}::${dateStr}`;
}

interface HabitRowProps {
  routine: Routine;
  monthDays: HabitDayColumn[];
  doneSet: Set<string>;
  todayStr: string;
  streak: number;
  year: number;
  month: number;
  pendingKeys: Set<string>;
  onToggleCell: (routineId: string | number, dateStr: string, currentDone: boolean) => void;
  onManage: (routine: Routine) => void;
}

const HabitRow = React.memo(function HabitRow({
  routine,
  monthDays,
  doneSet,
  todayStr,
  streak,
  year,
  month,
  pendingKeys,
  onToggleCell,
  onManage,
}: HabitRowProps) {
  return (
    <tr className="group border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--elevated-hover)]/25">
      <th
        scope="row"
        className="sticky left-0 z-20 w-[168px] max-w-[176px] min-w-[152px] border-r border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left font-normal transition-colors group-hover:bg-[var(--surface-secondary)] sm:w-[244px] sm:max-w-[260px] sm:min-w-[220px] sm:px-3.5"
      >
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface-secondary)] font-mono-tech text-[10px] font-semibold text-[var(--ink-secondary)]"
            aria-hidden="true"
          >
            {deriveHabitInitial(routine.name)}
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ink)]" title={routine.name}>
            {routine.name}
          </span>
          {streak > 0 && (
            <span
              className="hidden shrink-0 items-center gap-0.5 font-mono-tech text-[10.5px] font-medium text-[var(--ink-secondary)] sm:inline-flex"
              title={`${streak}-day streak`}
            >
              <Flame className="h-3 w-3 text-[var(--accent-text)]" aria-hidden="true" />
              {streak}
            </span>
          )}
          <button
            type="button"
            onClick={() => onManage(routine)}
            aria-label={`Manage ${routine.name}`}
            title={`Rename or delete ${routine.name}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </th>

      {monthDays.map((col) => {
        const isDone = doneSet.has(col.date);
        const isToday = col.date === todayStr;
        const isPending = pendingKeys.has(makeCellKey(year, month, routine.id, col.date));
        const readableDate = formatReadableDayLabel(col.date);
        return (
          <td
            key={col.date}
            className={cn(
              'border-r border-[var(--border-subtle)]/50 p-1 text-center last:border-r-0',
              isToday && 'bg-[var(--accent-soft)]/55',
            )}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={isDone}
              aria-label={`${routine.name} on ${readableDate}`}
              title={`${routine.name} · ${readableDate}`}
              disabled={isPending}
              onClick={() => onToggleCell(routine.id, col.date, isDone)}
              className={cn(
                'mx-auto flex h-8 w-8 items-center justify-center rounded-[6px] border transition-[background-color,border-color,color,transform,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)] active:scale-95 sm:h-7 sm:w-7',
                isDone
                  ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]'
                  : isToday
                    ? 'border-[var(--accent-border)] bg-[var(--input-focus-bg)] hover:border-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--input-focus-bg)] hover:border-[var(--border-strong)] hover:bg-[var(--elevated-hover)]',
                isPending && 'cursor-wait opacity-55',
              )}
            >
              {isDone && <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />}
            </button>
          </td>
        );
      })}
    </tr>
  );
});

export function RoutinesPage() {
  const qc = useQueryClient();
  const todayStr = todayDateKey();
  const todayYm = React.useMemo(() => parseYearMonthFromDateKey(todayStr), [todayStr]);

  const [month, setMonth] = React.useState(todayYm.month);
  const [year, setYear] = React.useState(todayYm.year);

  // Completely isolated state for adding a new habit
  const [newHabitName, setNewHabitName] = React.useState('');
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const creatingRef = React.useRef(false);
  const addInputRef = React.useRef<HTMLInputElement>(null);

  // Isolated state for renaming / deleting an existing habit
  const [managingHabit, setManagingHabit] = React.useState<Routine | null>(null);
  const [renameValue, setRenameValue] = React.useState('');
  const [renameError, setRenameError] = React.useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  const [mutatingHabit, setMutatingHabit] = React.useState(false);
  const mutatingRef = React.useRef(false);
  const renameInputRef = React.useRef<HTMLInputElement>(null);

  // Per-cell in-flight tracker to avoid duplicate concurrent toggles on the same cell
  const pendingCellsRef = React.useRef<Set<string>>(new Set());
  const [pendingCellCount, setPendingCellCount] = React.useState<number>(0);
  const [pendingCellSnapshot, setPendingCellSnapshot] = React.useState<Set<string>>(
    () => new Set(),
  );
  const isMountedRef = React.useRef(true);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const {
    data: routines = [],
    isLoading: routinesLoading,
    isError: routinesError,
    refetch: refetchRoutines,
  } = useRoutinesQuery();

  const {
    data: logs = [],
    isLoading: logsLoading,
    isError: logsError,
    refetch: refetchLogs,
  } = useRoutineLogsQuery(month, year);

  // Always read current month's logs for accurate "Completed Today" (deduplicated by TanStack Query when on current month)
  const { data: currentMonthLogs = [] } = useRoutineLogsQuery(todayYm.month, todayYm.year);
  const { data: analytics } = useRoutineAnalyticsQuery(month, year);

  const monthDays = React.useMemo(() => buildMonthDays(year, month), [year, month]);
  const monthLabel = React.useMemo(() => formatMonthLabel(year, month), [year, month]);
  const isCurrentMonth = year === todayYm.year && month === todayYm.month;
  const canGoPrev = year > MIN_YEAR || month > 1;
  const canGoNext = year < MAX_YEAR || month < 12;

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

  const routineIdSet = React.useMemo(
    () => new Set(routines.map((r) => String(r.id))),
    [routines],
  );

  const streakByRoutine = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const stat of analytics?.routines ?? []) {
      map.set(String(stat.id), stat.streak);
    }
    return map;
  }, [analytics]);

  const todayCompletedCount = React.useMemo(() => {
    const activeDoneToday = new Set<string>();
    for (const l of currentMonthLogs) {
      if (!l.done || l.date !== todayStr) continue;
      const rid = String(l.routine_id);
      if (routineIdSet.has(rid)) activeDoneToday.add(rid);
    }
    return activeDoneToday.size;
  }, [currentMonthLogs, todayStr, routineIdSet]);

  const todayCompletionRate =
    routines.length > 0 ? Math.round((todayCompletedCount / routines.length) * 100) : 0;

  const monthlyCompletedCount = React.useMemo(() => {
    let count = 0;
    const validDates = new Set(monthDays.map((d) => d.date));
    for (const rid of routineIdSet) {
      const doneSet = doneMap.get(rid);
      if (!doneSet) continue;
      for (const date of doneSet) {
        if (validDates.has(date)) count++;
      }
    }
    return count;
  }, [doneMap, routineIdSet, monthDays]);

  const goMonthDelta = React.useCallback((delta: number) => {
    const next = shiftYearMonth(year, month, delta);
    if (next.year < MIN_YEAR || next.year > MAX_YEAR) return;
    setYear(next.year);
    setMonth(next.month);
  }, [year, month]);

  const returnToCurrentMonth = React.useCallback(() => {
    setYear(todayYm.year);
    setMonth(todayYm.month);
  }, [todayYm.year, todayYm.month]);

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingRef.current) return;

    const parsed = normalizeHabitName(newHabitName);
    if (!parsed.ok) {
      setCreateError(parsed.error);
      addInputRef.current?.focus();
      return;
    }

    setCreateError(null);
    creatingRef.current = true;
    setCreating(true);
    try {
      const nextOrder = routines.reduce((max, r) => Math.max(max, (r.order ?? 0) + 1), routines.length);
      await routinesService.create({
        name: parsed.value,
        icon: deriveHabitInitial(parsed.value),
        order: nextOrder,
      });
      if (isMountedRef.current) {
        setNewHabitName('');
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.routines }),
        qc.invalidateQueries({ queryKey: ['routine_analytics'] }),
      ]);
      toast.success('Habit added');
    } catch (err) {
      // Preserve newHabitName so user does not lose typed input
      if (isMountedRef.current) {
        setCreateError(err instanceof Error ? err.message : 'Could not add habit.');
      }
      toast.error(err instanceof Error ? err.message : 'Could not add habit');
    } finally {
      creatingRef.current = false;
      if (isMountedRef.current) {
        setCreating(false);
      }
    }
  };

  const handleToggleCell = React.useCallback(
    async (routineId: string | number, dateStr: string, currentDone: boolean) => {
      const targetYear = year;
      const targetMonth = month;
      const cellKey = makeCellKey(targetYear, targetMonth, routineId, dateStr);
      if (pendingCellsRef.current.has(cellKey)) return;

      const nextDone = !currentDone;
      const logsKey = queryKeys.routineLogs(targetMonth, targetYear);

      pendingCellsRef.current.add(cellKey);
      setPendingCellCount(pendingCellsRef.current.size);
      setPendingCellSnapshot(new Set(pendingCellsRef.current));

      await qc.cancelQueries({ queryKey: logsKey });
      qc.setQueryData<RoutineLog[]>(logsKey, (old) =>
        updateSingleCellInLogs(old, routineId, dateStr, nextDone),
      );

      try {
        const savedRows = await routinesService.toggleLog({
          routine_id: routineId,
          date: dateStr,
          done: nextDone,
        });
        const saved = Array.isArray(savedRows) ? savedRows[0] : undefined;
        if (saved && typeof saved.done === 'boolean') {
          qc.setQueryData<RoutineLog[]>(logsKey, (old) =>
            updateSingleCellInLogs(old, routineId, dateStr, saved.done),
          );
        }
        await qc.invalidateQueries({
          queryKey: queryKeys.routineAnalytics(targetMonth, targetYear),
        });
      } catch (err) {
        // Roll back only this specific cell so concurrent toggles on other cells remain intact
        qc.setQueryData<RoutineLog[]>(logsKey, (old) =>
          updateSingleCellInLogs(old, routineId, dateStr, currentDone),
        );
        toast.error(err instanceof Error ? err.message : 'Could not update habit completion');
      } finally {
        pendingCellsRef.current.delete(cellKey);
        if (isMountedRef.current) {
          setPendingCellCount(pendingCellsRef.current.size);
          setPendingCellSnapshot(new Set(pendingCellsRef.current));
        }
      }
    },
    [month, qc, year],
  );

  const openManageDialog = React.useCallback((routine: Routine) => {
    setManagingHabit(routine);
    setRenameValue(routine.name);
    setRenameError(null);
    setConfirmingDelete(false);
  }, []);

  const closeManageDialog = React.useCallback(() => {
    if (mutatingRef.current) return;
    setManagingHabit(null);
    setRenameValue('');
    setRenameError(null);
    setConfirmingDelete(false);
  }, []);

  const handleRenameHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingHabit || mutatingRef.current) return;

    const parsed = normalizeHabitName(renameValue);
    if (!parsed.ok) {
      setRenameError(parsed.error);
      renameInputRef.current?.focus();
      return;
    }

    setRenameError(null);
    mutatingRef.current = true;
    setMutatingHabit(true);
    try {
      await routinesService.update(managingHabit.id, {
        name: parsed.value,
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.routines }),
        qc.invalidateQueries({ queryKey: ['routine_analytics'] }),
      ]);
      toast.success('Habit renamed');
      setManagingHabit(null);
      setRenameValue('');
      setConfirmingDelete(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not rename habit.';
      if (isMountedRef.current) setRenameError(msg);
      toast.error(msg);
    } finally {
      mutatingRef.current = false;
      if (isMountedRef.current) setMutatingHabit(false);
    }
  };

  const handleConfirmDeleteHabit = async () => {
    if (!managingHabit || mutatingRef.current) return;

    mutatingRef.current = true;
    setMutatingHabit(true);
    try {
      await routinesService.remove(managingHabit.id);
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.routines }),
        qc.invalidateQueries({ queryKey: ['routine_logs'] }),
        qc.invalidateQueries({ queryKey: ['routine_analytics'] }),
      ]);
      toast.success('Habit deleted');
      setManagingHabit(null);
      setRenameValue('');
      setConfirmingDelete(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete habit');
    } finally {
      mutatingRef.current = false;
      if (isMountedRef.current) setMutatingHabit(false);
    }
  };

  const isLoading = routinesLoading || (routines.length > 0 && logsLoading);
  const hasLoadError = routinesError || logsError;

  return (
    <PageTransition>
      <div className="min-w-0 space-y-5">
        <PageHeader
          eyebrow="Monthly Tracker"
          title="Habits"
          subtitle="Build consistency, one day at a time."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-0.5 shadow-[var(--shadow-xs)]">
                <IconButton
                  type="button"
                  onClick={() => goMonthDelta(-1)}
                  disabled={!canGoPrev}
                  aria-label="Previous month"
                  className="h-8 w-8 border-0 bg-transparent shadow-none"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </IconButton>
                <span
                  aria-live="polite"
                  className="min-w-[138px] px-2 text-center font-display text-[15px] font-semibold tabular-nums text-[var(--ink)] sm:min-w-[152px] sm:text-base"
                >
                  {monthLabel}
                </span>
                <IconButton
                  type="button"
                  onClick={() => goMonthDelta(1)}
                  disabled={!canGoNext}
                  aria-label="Next month"
                  className="h-8 w-8 border-0 bg-transparent shadow-none"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </div>
              {!isCurrentMonth && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={returnToCurrentMonth}
                  aria-label="Return to current month"
                  className="h-9"
                >
                  Current month
                </Button>
              )}
            </div>
          }
        />

        {/* Dedicated Independent Add Habit Form */}
        <Card className="p-3.5 sm:p-4">
          <form onSubmit={handleCreateHabit} noValidate className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <label htmlFor="new-habit-input" className="sr-only">
                New habit name
              </label>
              <Input
                ref={addInputRef}
                id="new-habit-input"
                name="new-habit-name"
                type="text"
                autoComplete="off"
                value={newHabitName}
                onChange={(e) => {
                  setNewHabitName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder="Enter a new habit..."
                maxLength={80}
                hasError={Boolean(createError)}
                disabled={creating}
                className="h-10"
              />
              {createError && (
                <p className="mt-1.5 text-xs text-[var(--danger)]" role="alert">
                  {createError}
                </p>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              loading={creating}
              disabled={creating}
              className="h-10 shrink-0 px-4"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Habit</span>
            </Button>
          </form>
        </Card>

        {/* Secondary Real-Data Stats Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {[
            { label: 'Total habits', value: String(routines.length) },
            {
              label: 'Completed today',
              value: routines.length > 0 ? `${todayCompletedCount}/${routines.length}` : '0',
            },
            { label: "Today's rate", value: `${todayCompletionRate}%` },
            { label: `${monthLabel.split(' ')[0]} check-ins`, value: String(monthlyCompletedCount) },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5"
            >
              <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                {item.label}
              </div>
              <div className="mt-1 font-mono-tech text-lg font-semibold tabular-nums text-[var(--ink)]">
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* Main Tracker Surface */}
        {isLoading ? (
          <Card className="space-y-3 p-4">
            <Skeleton className="h-9 w-full" />
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </Card>
        ) : hasLoadError ? (
          <ErrorState
            title="Could not load habits"
            description="Your habits or completion records could not be loaded right now. Please try again."
            onRetry={() => {
              void refetchRoutines();
              void refetchLogs();
            }}
          />
        ) : routines.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-5 w-5" />}
            title="No habits added yet"
            description="Add your first habit above to start tracking daily completions across the month."
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => addInputRef.current?.focus()}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Enter a habit
              </Button>
            }
          />
        ) : (
          <>
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-secondary)]/40 px-4 py-2">
                <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                  <span>{monthDays.length} days</span>
                  <span aria-hidden="true">·</span>
                  <span>{routines.length} {routines.length === 1 ? 'habit' : 'habits'}</span>
                </div>
                {pendingCellCount > 0 ? (
                  <span className="font-mono-tech text-[10px] text-[var(--ink-secondary)]" role="status">
                    Saving…
                  </span>
                ) : (
                  <span className="font-mono-tech text-[10px] text-[var(--ink-muted)] sm:hidden">
                    Swipe to scroll dates →
                  </span>
                )}
              </div>

              <div className="max-h-[calc(100dvh-280px)] min-h-[180px] overflow-auto">
                <table className="w-max min-w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-secondary)]">
                      <th
                        scope="col"
                        className="sticky top-0 left-0 z-30 w-[168px] max-w-[176px] min-w-[152px] border-r border-b border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5 text-left font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase sm:w-[244px] sm:max-w-[260px] sm:min-w-[220px] sm:px-3.5"
                      >
                        Habit
                      </th>
                      {monthDays.map((col) => {
                        const isToday = col.date === todayStr;
                        return (
                          <th
                            key={col.date}
                            scope="col"
                            className={cn(
                              'sticky top-0 z-10 w-10 min-w-[40px] border-r border-b border-[var(--border-subtle)]/60 px-0.5 py-2 text-center font-mono-tech last:border-r-0 sm:w-9 sm:min-w-[36px]',
                              isToday
                                ? 'bg-[var(--accent-soft)] text-[var(--ink)]'
                                : 'bg-[var(--surface-secondary)] text-[var(--ink-muted)]',
                            )}
                          >
                            <div
                              className={cn(
                                'text-[9px] leading-none font-medium tracking-[0.04em] uppercase',
                                isToday
                                  ? 'text-[var(--accent-text)]'
                                  : col.isWeekend
                                    ? 'text-[var(--ink-muted)]/75'
                                    : 'text-[var(--ink-muted)]',
                              )}
                            >
                              {col.weekday}
                            </div>
                            <div
                              className={cn(
                                'mt-1 text-[11px] leading-none tabular-nums',
                                isToday
                                  ? 'font-semibold text-[var(--ink)]'
                                  : 'font-medium text-[var(--ink-secondary)]',
                              )}
                            >
                              {col.day}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {routines.map((routine) => (
                      <HabitRow
                        key={routine.id}
                        routine={routine}
                        monthDays={monthDays}
                        doneSet={doneMap.get(String(routine.id)) ?? EMPTY_DATE_SET}
                        todayStr={todayStr}
                        streak={streakByRoutine.get(String(routine.id)) ?? 0}
                        year={year}
                        month={month}
                        pendingKeys={pendingCellSnapshot}
                        onToggleCell={handleToggleCell}
                        onManage={openManageDialog}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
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
                      <div className="mt-1.5 truncate text-sm font-semibold text-[var(--ink)]">
                        {analytics.strongest && analytics.strongest.days_done > 0
                          ? `${analytics.strongest.name} · ${analytics.strongest.completion_pct}%`
                          : '—'}
                      </div>
                    </Card>
                    <Card variant="inset" className="p-3.5">
                      <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                        Needs Focus
                      </div>
                      <div className="mt-1.5 truncate text-sm font-medium text-[var(--ink-secondary)]">
                        {analytics.weakest && monthlyCompletedCount > 0
                          ? `${analytics.weakest.name} · ${analytics.weakest.completion_pct}%`
                          : '—'}
                      </div>
                    </Card>
                  </div>
                </Card>

                <Card className="p-5">
                  <h2 className="font-display text-lg font-semibold">Daily Completion Rate</h2>
                  {monthlyCompletedCount === 0 ? (
                    <p className="mt-6 text-xs text-[var(--ink-muted)]">
                      No completions recorded in {monthLabel} yet. Check off dates above to chart daily progress.
                    </p>
                  ) : (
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
                          <YAxis
                            stroke="var(--ink-muted)"
                            fontSize={11}
                            domain={[0, 100]}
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
                  )}
                </Card>
              </div>
            )}
          </>
        )}
      </div>

      {/* Manage Habit Dialog (Rename + Confirmed Delete; NO Code input) */}
      <Dialog
        open={Boolean(managingHabit)}
        onClose={closeManageDialog}
        title="Manage habit"
        description={
          confirmingDelete
            ? 'This permanently removes the habit and its saved completion history.'
            : 'Rename this habit without affecting its saved completion dates.'
        }
        initialFocusRef={renameInputRef}
      >
        {managingHabit &&
          (!confirmingDelete ? (
            <form onSubmit={handleRenameHabit} noValidate className="space-y-4">
              <FormField label="Habit name" htmlFor="rename-habit-input" error={renameError ?? undefined}>
                <Input
                  ref={renameInputRef}
                  id="rename-habit-input"
                  name="rename-habit-name"
                  type="text"
                  autoComplete="off"
                  value={renameValue}
                  onChange={(e) => {
                    setRenameValue(e.target.value);
                    if (renameError) setRenameError(null);
                  }}
                  maxLength={80}
                  hasError={Boolean(renameError)}
                  disabled={mutatingHabit}
                />
              </FormField>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={mutatingHabit}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={closeManageDialog}
                    disabled={mutatingHabit}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" loading={mutatingHabit} disabled={mutatingHabit}>
                    Save
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[var(--radius-control)] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--ink)]">
                Permanently delete <strong className="font-semibold">{managingHabit.name}</strong>? This cannot be undone.
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={mutatingHabit}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  loading={mutatingHabit}
                  disabled={mutatingHabit}
                  onClick={() => void handleConfirmDeleteHabit()}
                >
                  Delete permanently
                </Button>
              </div>
            </div>
          ))}
      </Dialog>
    </PageTransition>
  );
}
