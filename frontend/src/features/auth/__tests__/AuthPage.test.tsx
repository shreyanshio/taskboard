import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { AuthPage } from '@/features/auth/AuthPage';
import { authService } from '@/services/auth.service';

vi.mock('@/services/auth.service', () => ({
  authService: {
    signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('AuthPage (Google-only)', () => {
  it('renders Moss & Ember Google-only sign-in without Telegram or password forms', async () => {
    render(<AuthPage />);

    expect(screen.getAllByText(/Make space for the/i).length).toBeGreaterThanOrEqual(1);
    const googleBtn = screen.getByRole('button', { name: /Continue with Google/i });
    expect(googleBtn).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Continue with Telegram/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Email address/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Password/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Forgot password\?/i)).not.toBeInTheDocument();

    fireEvent.click(googleBtn);
    await waitFor(() => {
      expect(authService.signInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });
});
