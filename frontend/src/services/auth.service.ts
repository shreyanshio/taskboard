import { getSupabaseClient } from '@/lib/supabase';

export const authService = {
  async signInWithGoogle(): Promise<void> {
    const supabase = getSupabaseClient();
    const redirectTo = `${window.location.origin}/auth`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      throw new Error(error.message || 'Unable to start Google sign-in.');
    }
  },

  async signOut(): Promise<void> {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
  },
};
