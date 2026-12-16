import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Select, Textarea } from '@/components/ui/Input';
import { todayDateKey } from '@/lib/date';
import type { CreateTaskPayload } from '@/services/tasks.service';

const composerSchema = z.object({
  title: z.string().min(1, 'Enter a task title').max(300),
  category: z.string(),
  priority: z.string(),
  description: z.string().max(5000).optional(),
  date: z.string().min(1, 'Select a date'),
  time: z.string().optional(),
});

type ComposerValues = z.infer<typeof composerSchema>;

interface TaskComposerProps {
  onCreate: (payload: CreateTaskPayload) => Promise<unknown>;
  defaultDate?: string;
}

export function TaskComposer({ onCreate, defaultDate }: TaskComposerProps) {
  const form = useForm<ComposerValues>({
    resolver: zodResolver(composerSchema),
    defaultValues: {
      title: '',
      category: 'study',
      priority: 'normal',
      description: '',
      date: defaultDate || todayDateKey(),
      time: '',
    },
  });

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
    });

    form.reset({
      title: '',
      category: values.category,
      priority: values.priority,
      description: '',
      date: values.date,
      time: '',
    });
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-tech text-[11px] font-medium tracking-[0.14em] text-[var(--ink-secondary)] uppercase">
          New Entry
        </span>
        <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
          Prefix lines with &quot;- &quot; for subtasks
        </span>
      </div>

      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_140px_130px]">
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
        </div>

        <FormField label="Notes or subtasks" htmlFor="task-composer-desc">
          <Textarea
            id="task-composer-desc"
            className="min-h-[52px] py-2.5 sm:min-h-[46px]"
            rows={1}
            placeholder="Notes or '- ' subtask lines…"
            {...form.register('description')}
          />
        </FormField>

        <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
          <FormField label="Due date" htmlFor="task-composer-date">
            <Input id="task-composer-date" type="date" {...form.register('date')} />
          </FormField>
          <FormField label="Time (optional)" htmlFor="task-composer-time">
            <Input id="task-composer-time" type="time" {...form.register('time')} />
          </FormField>
          <Button
            type="submit"
            className="h-10.5 w-full sm:w-auto"
            loading={form.formState.isSubmitting}
          >
            <Plus className="h-4 w-4" /> Add task
          </Button>
        </div>
      </form>
    </Card>
  );
}
