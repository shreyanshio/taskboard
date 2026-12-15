import * as React from 'react';
import { motion } from 'motion/react';
import { Check, Clock, Pencil, Pin, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { cn } from '@/lib/utils';
import { formatTime12h, todayDateKey } from '@/lib/date';
import type { Task } from '@/types';

interface TaskCardProps {
  task: Task;
  onToggleDone: (task: Task) => void;
  onTogglePin: (task: Task) => void;
  onToggleSubtask: (task: Task, index: number) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export const TaskCard = React.memo(function TaskCard({
  task,
  onToggleDone,
  onTogglePin,
  onToggleSubtask,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const today = todayDateKey();
  const isOverdue = !task.done && Boolean(task.date) && task.date < today;
  const subtasks = task.subtasks || [];
  const doneCount = subtasks.filter((s) => s.done).length;
  const progressPct = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;

  const priBarColor =
    task.priority === 'high'
      ? 'bg-[var(--danger)]'
      : task.priority === 'low'
        ? 'bg-[var(--mint)]'
        : 'bg-[var(--warning)]';

  const priBadgeVariant =
    task.priority === 'high' ? 'danger' : task.priority === 'low' ? 'mint' : 'warning';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.16 }}
      className={cn(
        'group relative flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 pl-5 transition-all hover:border-[var(--indigo)]/45',
        task.pinned && 'border-[var(--indigo)]/55',
        task.done && 'opacity-70',
      )}
    >
      <div className={cn('absolute top-3.5 bottom-3.5 left-0 w-1 rounded-r-full', priBarColor)} />

      {/* Top metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge>
            <CategoryBadgeContent category={task.category} />
          </Badge>
          <Badge variant={priBadgeVariant} className="uppercase">
            {task.priority}
          </Badge>
          {task.pinned && <Badge variant="indigo">Pinned</Badge>}
          {isOverdue && <Badge variant="danger">Overdue</Badge>}
        </div>
        {task.time && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Clock className="h-3 w-3" />
            {formatTime12h(task.time)}
          </span>
        )}
      </div>

      {/* Title & Description */}
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          aria-label={task.done ? 'Mark task pending' : 'Mark task complete'}
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all cursor-pointer',
            task.done
              ? 'border-[var(--mint)] bg-[var(--mint)] text-[#0B1020]'
              : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--indigo)]',
          )}
        >
          {task.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          <h4
            className={cn(
              'font-display text-[15px] font-bold leading-snug break-words',
              task.done && 'text-[var(--text-muted)] line-through',
            )}
          >
            {task.title}
          </h4>
          {task.description && (
            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--text-secondary)]">
              {task.description}
            </p>
          )}
        </div>
      </div>

      {/* Subtasks */}
      {subtasks.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="space-y-1.5">
            {subtasks.map((st, idx) => (
              <button
                key={`${task.id}-sub-${idx}`}
                type="button"
                onClick={() => onToggleSubtask(task, idx)}
                className="flex w-full items-center gap-2 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold',
                    st.done
                      ? 'border-[var(--mint)] bg-[var(--mint)] text-[#0B1020]'
                      : 'border-[var(--border)]',
                  )}
                >
                  {st.done ? '✓' : ''}
                </span>
                <span className={cn(st.done && 'text-[var(--text-muted)] line-through')}>
                  {st.text}
                </span>
              </button>
            ))}
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg)]">
            <div
              className="h-full rounded-full bg-[var(--mint)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer actions */}
      <div className="mt-auto flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
        <span className="text-[11px] text-[var(--text-muted)]">
          {task.date}
          {subtasks.length > 0 && ` · ${doneCount}/${subtasks.length} subtasks`}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onTogglePin(task)}
            aria-label={task.pinned ? 'Unpin task' : 'Pin task'}
            className={cn(
              'rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--elevated)] hover:text-[var(--indigo)]',
              task.pinned && 'text-[var(--indigo)]',
            )}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label="Edit task"
            className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--elevated)] hover:text-[var(--text-primary)]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label="Delete task"
            className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--danger)]/12 hover:text-[var(--danger)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.article>
  );
});
