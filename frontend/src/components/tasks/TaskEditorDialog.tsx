import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Select, Textarea } from '@/components/ui/Input';
import type { Task } from '@/types';

const editSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(300),
  description: z.string().max(5000).optional(),
  category: z.enum(['study', 'work', 'personal', 'health', 'other']),
  priority: z.enum(['low', 'normal', 'high']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  time: z.string().optional(),
});

type EditValues = z.infer<typeof editSchema>;

interface TaskEditorDialogProps {
  task: Task | null;
  onClose: () => void;
  onSave: (taskId: string, values: EditValues) => Promise<void>;
}

const VALID_CATEGORIES = ['study', 'work', 'personal', 'health', 'other'] as const;
const VALID_PRIORITIES = ['low', 'normal', 'high'] as const;

function toCategory(value: string | undefined): EditValues['category'] {
  return VALID_CATEGORIES.includes(value as EditValues['category'])
    ? (value as EditValues['category'])
    : 'study';
}

function toPriority(value: string | undefined): EditValues['priority'] {
  return VALID_PRIORITIES.includes(value as EditValues['priority'])
    ? (value as EditValues['priority'])
    : 'normal';
}

export function TaskEditorDialog({ task, onClose, onSave }: TaskEditorDialogProps) {
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'study',
      priority: 'normal',
      date: '',
      time: '',
    },
  });

  React.useEffect(() => {
    if (task) {
      form.reset({
        title: task.title,
        description: task.description || '',
        category: toCategory(task.category),
        priority: toPriority(task.priority),
        date: task.date,
        time: task.time || '',
      });
    }
  }, [task, form]);

  const submit = async (values: EditValues) => {
    if (!task) return;
    await onSave(task.id, values);
    onClose();
  };

  return (
    <Dialog open={Boolean(task)} onClose={onClose} title="Edit task" description="Update details, schedule, or priority.">
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <FormField
          label="Title"
          htmlFor="edit-task-title"
          error={form.formState.errors.title?.message}
        >
          <Input
            id="edit-task-title"
            hasError={Boolean(form.formState.errors.title)}
            {...form.register('title')}
          />
        </FormField>

        <FormField label="Notes" htmlFor="edit-task-notes">
          <Textarea id="edit-task-notes" {...form.register('description')} />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Category" htmlFor="edit-task-cat">
            <Select id="edit-task-cat" {...form.register('category')}>
              <option value="study">Study</option>
              <option value="work">Work</option>
              <option value="personal">Personal</option>
              <option value="health">Health</option>
              <option value="other">Other</option>
            </Select>
          </FormField>
          <FormField label="Priority" htmlFor="edit-task-pri">
            <Select id="edit-task-pri" {...form.register('priority')}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="low">Low</option>
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Date"
            htmlFor="edit-task-date"
            error={form.formState.errors.date?.message}
          >
            <Input
              id="edit-task-date"
              type="date"
              hasError={Boolean(form.formState.errors.date)}
              {...form.register('date')}
            />
          </FormField>
          <FormField label="Time (optional)" htmlFor="edit-task-time">
            <Input id="edit-task-time" type="time" {...form.register('time')} />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={form.formState.isSubmitting}>
            Save changes
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
