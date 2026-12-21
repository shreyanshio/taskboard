import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronDown, Pin, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Select, Textarea } from '@/components/ui/Input';
import { todayDateKey } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { CreateTaskPayload } from '@/services/tasks.service';

const composerSchema = z.object({
  title: z.string().trim().min(1, 'Enter a task title').max(300),
  category: z.enum(['study', 'work', 'personal', 'health', 'other']),
  priority: z.enum(['low', 'normal', 'high']),
  description: z.string().max(5000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  time: z.string().optional(),
  pinned: z.boolean().optional(),
});

type ComposerValues = z.infer<typeof composerSchema>;

interface TaskComposerProps {
  onCreate: (payload: CreateTaskPayload) => Promise<unknown>;
  defaultDate?: string;
}

export function TaskComposer({ onCreate, defaultDate }: TaskComposerProps) {
  const [expanded, setExpanded] = React.useState(false);

  const form = useForm<ComposerValues>({
    resolver: zodResolver(composerSchema),
    defaultValues: {
      title: '',
      category: 'study',
      priority: 'normal',
      description: '',
      date: defaultDate || todayDateKey(),
      time: '',
      pinned: false,
    },
  });

  // Keep default date aligned when user shifts calendar day
  React.useEffect(() => {
    if (defaultDate && !form.formState.isDirty) {
      form.setValue('date', defaultDate);
    }
  }, [defaultDate, form]);

  const isPinned = form.watch('pinned');

  const handleSubmit = async (values: ComposerValues) => {
    const lines = (values.description || '').split('\n');
    const subtasks = lines
      .filter((l) => l.trim().startsWith('-'))
      .map((l) => ({ text: l.trim().slice(1).trim(), done: false }))
      .filter((s) => s.text.length > 0);
    const plainDesc = lines
      .filter((l) => !l.trim().startsWith('-'))
      .join('\n')
      .trim();

    await onCreate({
      title: values.title.trim(),
      description: plainDesc,
      category: values.category,
      priority: values.priority,
      date: values.date,
      time: values.time || null,
      subtasks,
      pinned: Boolean(values.pinned),
    });

    form.reset({
      title: '',
      category: values.category,
      priority: values.priority,
      description: '',
      date: values.date,
      time: '',
      pinned: false,
    });
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-tech text-[10.5px] font-medium tracking-[0.14em] text-[var(--ink-secondary)] uppercase">
          New Entry
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 font-mono-tech text-[10.5px] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
        >
          <span>{expanded ? 'Fewer options' : 'Notes & schedule'}</span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 transition-transform duration-150',
              expanded && 'rotate-180',
            )}
          />
        </button>
      </div>

      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto]">
          <FormField
            label="Task title"
            htmlFor="task-composer-title"
            error={form.formState.errors.title?.message}
          >
            <Input
              id="task-composer-title"
              placeholder="What needs your attention?"
              hasError={Boolean(form.formState.errors.title)}
              {...form.register('title')}
            />
          </FormField>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => form.setValue('pinned', !isPinned)}
              aria-pressed={Boolean(isPinned)}
              aria-label={isPinned ? 'Unpin new task' : 'Pin new task'}
              title={isPinned ? 'Will be pinned' : 'Pin task'}
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] border transition-colors',
                isPinned
                  ? 'border-[var(--accent-border)] bg-[var(--voltage)] text-[var(--accent-fg)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]',
              )}
            >
              <Pin className="h-4 w-4" />
            </button>
            <Button
              type="submit"
              className="h-10 flex-1 sm:w-auto sm:flex-none"
              loading={form.formState.isSubmitting}
            >
              <Plus className="h-4 w-4" /> Add task
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <FormField label="Category" htmlFor="task-composer-cat">
            <Select id="task-composer-cat" {...form.register('category')}>
              <option value="study">Study</option>
              <option value="work">Work</option>
              <option value="personal">Personal</option>
              <option value="health">Health</option>
              <option value="other">Other</option>
            </Select>
          </FormField>
          <FormField label="Priority" htmlFor="task-composer-pri">
            <Select id="task-composer-pri" {...form.register('priority')}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="low">Low</option>
            </Select>
          </FormField>
          <FormField label="Due date" htmlFor="task-composer-date">
            <Input id="task-composer-date" type="date" {...form.register('date')} />
          </FormField>
          <FormField label="Time (opt.)" htmlFor="task-composer-time">
            <Input id="task-composer-time" type="time" {...form.register('time')} />
          </FormField>
        </div>

        {expanded && (
          <FormField
            label="Notes or subtasks (prefix lines with '- ')"
            htmlFor="task-composer-desc"
          >
            <Textarea
              id="task-composer-desc"
              className="min-h-[68px] py-2.5"
              rows={2}
              placeholder={
                'Context or checklist:\n- Read chapter summary\n- Complete practice problems'
              }
              {...form.register('description')}
            />
          </FormField>
        )}
      </form>
    </Card>
  );
}
