import * as React from 'react';
import { motion } from 'motion/react';
import { Check, Clock, Pencil, Pin, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { cn } from '@/lib/utils';
import { formatTime12h, todayDateKey } from '@/lib/date';
import type { Task } from '@/types';

interface TaskRowProps {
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
}: TaskRowProps) {
  const today = todayDateKey();
  const isOverdue = !task.done && Boolean(task.date) && task.date < today;
  const subtasks = task.subtasks || [];
  const doneCount = subtasks.filter((s) => s.done).length;
  const progressPct = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;

  const priDotColor =
    task.priority === 'high'
      ? 'bg-[var(--ember)]'
      : task.priority === 'low'
        ? 'bg-[var(--sage)]'
        : 'bg-[var(--moss)]';

  return (
    <motion.article
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className={cn(
        'group flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-[var(--elevated-hover)]/75',
        task.pinned && 'bg-[var(--ember-soft)]/35',
        task.done && 'opacity-65',
      )}
    >
      <div className="flex items-start gap-3">
        {/* Animated Checkbox */}
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          aria-label={task.done ? 'Mark task pending' : 'Mark task complete'}
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-all duration-150 active:scale-90 cursor-pointer',
            task.done
              ? 'border-[var(--moss)] bg-[var(--moss)] text-[#FBF9F3]'
              : 'border-[var(--border)] bg-[var(--elevated)] hover:border-[var(--ember)]',
          )}
        >
          {task.done && <Check className="h-3.5 w-3.5 stroke-[2.6]" />}
        </button>

        {/* Main Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4
              className={cn(
                'text-[14.5px] font-medium leading-snug text-[var(--ink)] transition-colors break-words',
                task.done && 'text-[var(--ink-muted)] line-through',
              )}
            >
              {task.title}
            </h4>

            <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              <button
                type="button"
                onClick={() => onTogglePin(task)}
                aria-label={task.pinned ? 'Unpin task' : 'Pin task'}
                className={cn(
                  'rounded-[6px] p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--ember)]',
                  task.pinned && 'text-[var(--ember)]',
                )}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label="Edit task"
                className="rounded-[6px] p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--ink)]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task)}
                aria-label="Delete task"
                className="rounded-[6px] p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {task.description && (
            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--ink-secondary)]">
              {task.description}
            </p>
          )}

          {/* Metadata Row */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
              <span className={cn('h-1.5 w-1.5 rounded-full', priDotColor)} />
              {task.priority}
            </span>
            <Badge>
              <CategoryBadgeContent category={task.category} />
            </Badge>
            <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">{task.date}</span>
            {task.time && (
              <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                <Clock className="h-3 w-3" />
                {formatTime12h(task.time)}
              </span>
            )}
            {task.pinned && <Badge variant="ember">Pinned</Badge>}
            {isOverdue && <Badge variant="danger">Overdue</Badge>}
          </div>

          {/* Subtasks */}
          {subtasks.length > 0 && (
            <div className="mt-2.5 space-y-1.5 border-l-2 border-[var(--border)] pl-3">
              {subtasks.map((st, idx) => (
                <button
                  key={`${task.id}-sub-${idx}`}
                  type="button"
                  onClick={() => onToggleSubtask(task, idx)}
                  className="flex w-full items-center gap-2 text-left text-xs text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                >
                  <span
                    className={cn(
                      'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border text-[9px] font-bold',
                      st.done
                        ? 'border-[var(--moss)] bg-[var(--moss)] text-[#FBF9F3]'
                        : 'border-[var(--border)]',
                    )}
                  >
                    {st.done ? '✓' : ''}
                  </span>
                  <span className={cn(st.done && 'text-[var(--ink-muted)] line-through')}>
                    {st.text}
                  </span>
                </button>
              ))}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                  <div
                    className="h-full rounded-full bg-[var(--moss)] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                  {doneCount}/{subtasks.length}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
});
