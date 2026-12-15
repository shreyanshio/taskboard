import type { AuthSession, AuthUser } from '@/types';
import { apiRequest, getApiBase } from '@/lib/api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
}

export interface SignupResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  user?: AuthUser;
  id?: string;
}

export const authService = {
  login(payload: LoginPayload): Promise<AuthSession> {
    return apiRequest<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  signup(payload: SignupPayload): Promise<SignupResponse> {
    return apiRequest<SignupResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getCurrentUser(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/api/auth/user');
  },

  updatePassword(newPassword: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ new_password: newPassword }),
    });
  },

  recoverPassword(email: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/api/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  startGoogleOAuth(): void {
    window.location.href = `${getApiBase()}/api/auth/google/start`;
  },

  startTelegramOAuth(): void {
    window.location.href = `${getApiBase()}/api/auth/telegram/start`;
  },
};
