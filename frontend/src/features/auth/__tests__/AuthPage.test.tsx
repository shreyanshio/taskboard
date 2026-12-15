import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { AuthPage } from '@/features/auth/AuthPage';

describe('AuthPage', () => {
  it('renders login form, OAuth buttons, and switches to register & recover', async () => {
    render(<AuthPage />);

    expect(screen.getByText(/Your goals deserve more than/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Google/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Telegram/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Sign In/i }).length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /Register/i }));
    expect(await screen.findByRole('button', { name: /Create Account/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Sign In/i })[0]);
    fireEvent.click(await screen.findByText(/Forgot password\?/i));
    expect(await screen.findByRole('button', { name: /Send Recovery Link/i })).toBeInTheDocument();
  });
});
