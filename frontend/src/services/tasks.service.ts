import type { Subtask, Task } from '@/types';
import { apiRequest } from '@/lib/api';

export interface CreateTaskPayload {
  title: string;
  description?: string;
  category?: string;
  priority?: string;
  date: string;
  time?: string | null;
  subtasks?: Subtask[];
  pinned?: boolean;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string;
  category?: string;
  priority?: string;
  date?: string;
  time?: string | null;
  subtasks?: Subtask[];
  done?: boolean;
  pinned?: boolean;
  done_at?: string | null;
}

export const tasksService = {
  list(): Promise<Task[]> {
    return apiRequest<Task[]>('/api/tasks');
  },

  create(payload: CreateTaskPayload): Promise<Task> {
    return apiRequest<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(taskId: string, payload: UpdateTaskPayload): Promise<Task> {
    return apiRequest<Task>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  remove(taskId: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
  },

  clearAll(): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/api/rest/tasks', {
      method: 'DELETE',
    });
  },
};
