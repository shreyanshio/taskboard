import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { AuthPage } from '@/features/auth/AuthPage';

describe('AuthPage', () => {
  it('renders Moss & Ember login form, OAuth buttons, and switches to register & recover', async () => {
    render(<AuthPage />);

    expect(screen.getAllByText(/Make space for the/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Telegram/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open my workspace/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Create your space/i }));
    expect(await screen.findByRole('button', { name: /Create my space/i })).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /^Sign in$/i }));
    fireEvent.click(await screen.findByText(/Forgot password\?/i));
    expect(await screen.findByRole('button', { name: /Send recovery link/i })).toBeInTheDocument();
  });
});
