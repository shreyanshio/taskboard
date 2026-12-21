import type { QuickNote } from '@/types';
import { apiRequest, buildRestQuery } from '@/lib/api';

export const notesService = {
  async get(): Promise<QuickNote | null> {
    const qs = buildRestQuery([
      ['select', 'id,content,updated_at'],
      ['limit', 1],
    ]);
    const rows = await apiRequest<QuickNote[]>(`/api/rest/quick_notes${qs}`);
    return rows[0] ?? null;
  },

  async save(content: string, existingId?: string | number): Promise<QuickNote> {
    if (existingId !== undefined && existingId !== null) {
      const qs = buildRestQuery([['id', `eq.${existingId}`]]);
      const rows = await apiRequest<QuickNote[]>(`/api/rest/quick_notes${qs}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      });
      return rows[0] ?? { id: existingId, content };
    }
    const rows = await apiRequest<QuickNote[]>('/api/rest/quick_notes', {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
    return rows[0] ?? { content };
  },
};
