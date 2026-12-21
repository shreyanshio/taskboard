import * as React from 'react';
import { Check, Flame, MoreHorizontal } from 'lucide-react';
import {
  deriveHabitInitial,
  formatReadableDayLabel,
  makeHabitCellKey,
  type HabitDayColumn,
} from '@/lib/habits';
import { cn } from '@/lib/utils';
import type { Routine } from '@/types';

export interface HabitRowProps {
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

export const HabitRow = React.memo(function HabitRow({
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
          <span
            className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ink)]"
            title={routine.name}
          >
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
        const isPending = pendingKeys.has(makeHabitCellKey(year, month, routine.id, col.date));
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
