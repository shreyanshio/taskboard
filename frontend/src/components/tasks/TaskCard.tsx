import * as React from 'react';
import { motion } from 'motion/react';
import { Clock, Pencil, Pin, Trash2 } from 'lucide-react';
import { AnimatedCheck } from '@/components/ui/AnimatedCheck';
import { Badge } from '@/components/ui/Badge';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { TASK_ROW_VARIANTS } from '@/lib/motion';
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
  const isInProgress = !task.done && doneCount > 0 && doneCount < subtasks.length;

  const priDotColor =
    task.priority === 'high'
      ? 'bg-[var(--voltage)] ring-1 ring-[var(--accent-fg)]/25'
      : task.priority === 'low'
        ? 'bg-[var(--steel)] opacity-60'
        : 'bg-[var(--steel)]';

  return (
    <motion.article
      layout="position"
      variants={TASK_ROW_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className={cn(
        'group flex flex-col gap-2.5 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--elevated-hover)]/70 sm:px-5',
        task.pinned && 'border-l-[3px] border-l-[var(--voltage)] bg-[var(--accent-soft)]/50',
        task.done && 'opacity-72',
      )}
    >
      <div className="flex items-start gap-3.5">
        <div className="pt-0.5">
          <AnimatedCheck
            checked={task.done}
            onClick={() => onToggleDone(task)}
            aria-label={
              task.done ? `Mark "${task.title}" pending` : `Mark "${task.title}" complete`
            }
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4
              className={cn(
                'text-[14.5px] font-medium leading-snug text-[var(--ink)] transition-[color,opacity] duration-200 break-words',
                task.done && 'text-[var(--ink-muted)] line-through',
              )}
            >
              {task.title}
            </h4>

            <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity duration-150 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              <button
                type="button"
                onClick={() => onTogglePin(task)}
                aria-label={task.pinned ? 'Unpin task' : 'Pin task'}
                title={task.pinned ? 'Unpin task' : 'Pin task'}
                className={cn(
                  'flex h-7.5 w-7.5 items-center justify-center rounded-[6px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--ink)] active:scale-95',
                  task.pinned &&
                    'bg-[var(--voltage)] text-[var(--accent-fg)] hover:bg-[var(--voltage)] hover:text-[var(--accent-fg)]',
                )}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label="Edit task"
                title="Edit task"
                className="flex h-7.5 w-7.5 items-center justify-center rounded-[6px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--ink)] active:scale-95"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task)}
                aria-label="Delete task"
                title="Delete task"
                className="flex h-7.5 w-7.5 items-center justify-center rounded-[6px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] active:scale-95"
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

          {/* Metadata & Non-Color-Only Status Row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--border)] bg-[var(--surface-secondary)]/65 px-2 py-0.5 font-mono-tech text-[10.5px] text-[var(--ink-secondary)]">
              <span className={cn('h-1.5 w-1.5 rounded-full', priDotColor)} />
              <span className="capitalize">{task.priority}</span>
            </span>
            <Badge>
              <CategoryBadgeContent category={task.category} />
            </Badge>
            <span className="font-mono-tech text-[10.5px] text-[var(--ink-muted)]">
              {task.date}
            </span>
            {task.time && (
              <span className="inline-flex items-center gap-1 font-mono-tech text-[10.5px] text-[var(--ink-secondary)]">
                <Clock className="h-3 w-3" />
                {formatTime12h(task.time)}
              </span>
            )}
            {task.done && <Badge variant="carbon">Completed</Badge>}
            {isInProgress && (
              <Badge variant="steel">
                In progress · {doneCount}/{subtasks.length}
              </Badge>
            )}
            {task.pinned && <Badge variant="voltage">Pinned</Badge>}
            {isOverdue && <Badge variant="danger">Overdue</Badge>}
          </div>

          {/* Subtasks */}
          {subtasks.length > 0 && (
            <div className="mt-3 space-y-1.5 border-l-2 border-[var(--border-strong)] pl-3">
              {subtasks.map((st, idx) => (
                <div
                  key={`${task.id}-sub-${idx}`}
                  className="flex items-center gap-2 py-0.5 text-left text-xs text-[var(--ink-secondary)]"
                >
                  <AnimatedCheck
                    size="sm"
                    checked={st.done}
                    onClick={() => onToggleSubtask(task, idx)}
                    aria-label={`${st.text} subtask`}
                  />
                  <button
                    type="button"
                    onClick={() => onToggleSubtask(task, idx)}
                    className={cn(
                      'flex-1 text-left transition-colors hover:text-[var(--ink)]',
                      st.done && 'text-[var(--ink-muted)] line-through',
                    )}
                  >
                    {st.text}
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2.5 pt-1">
                <ProgressIndicator
                  value={progressPct}
                  tone="voltage"
                  height="thin"
                  label="Subtask progress"
                />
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
