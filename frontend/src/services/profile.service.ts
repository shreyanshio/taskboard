import type { BootstrapResponse, UserProfile } from '@/types';
import { apiRequest } from '@/lib/api';

export interface ProfileUpdatePayload {
  name?: string;
  status_message?: string;
  workspace_title?: string;
  layout_sort?: string;
  avatar_url?: string;
}

export const profileService = {
  getMe(): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/me');
  },

  updateMe(payload: ProfileUpdatePayload): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  bootstrap(): Promise<BootstrapResponse> {
    return apiRequest<BootstrapResponse>('/api/bootstrap');
  },
};
