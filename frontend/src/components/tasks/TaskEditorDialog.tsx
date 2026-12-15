import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import type { Task } from '@/types';

const editSchema = z.object({
  title: z.string().min(1, 'Title is required').max(300),
  description: z.string().max(5000).optional(),
  category: z.string(),
  priority: z.string(),
  date: z.string().min(1),
  time: z.string().optional(),
});

type EditValues = z.infer<typeof editSchema>;

interface TaskEditorDialogProps {
  task: Task | null;
  onClose: () => void;
  onSave: (taskId: string, values: EditValues) => Promise<void>;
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
        category: task.category || 'study',
        priority: task.priority || 'normal',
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
    <Dialog open={Boolean(task)} onClose={onClose} title="Edit Task">
      <form onSubmit={form.handleSubmit(submit)} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Title</label>
          <Input {...form.register('title')} />
          {form.formState.errors.title && (
            <p className="mt-1 text-xs text-[var(--danger)]">{form.formState.errors.title.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Notes</label>
          <Textarea {...form.register('description')} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Category</label>
            <Select {...form.register('category')}>
              <option value="study">Study</option>
              <option value="work">Work</option>
              <option value="personal">Personal</option>
              <option value="health">Health</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Priority</label>
            <Select {...form.register('priority')}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="low">Low</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Date</label>
            <Input type="date" {...form.register('date')} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Time</label>
            <Input type="time" {...form.register('time')} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={form.formState.isSubmitting}>
            Save Changes
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
