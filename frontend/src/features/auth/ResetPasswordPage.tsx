import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';

const resetSchema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const { clearRecoveryMode, initialize } = useAuthStore();

  const form = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });

  const onSubmit = async (values: ResetValues) => {
    setErrorMsg(null);
    try {
      await authService.updatePassword(values.password);
      toast.success('Password updated! Loading your workspace…');
      clearRecoveryMode();
      await initialize();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update password');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-2xl">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--indigo-soft)] text-[var(--indigo)]">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-extrabold">Set a new password</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Choose a strong password (minimum 6 characters) for your TaskBoard account.
        </p>

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="rp-pw" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              New Password
            </label>
            <Input id="rp-pw" type="password" placeholder="Min 6 characters" {...form.register('password')} />
            {form.formState.errors.password && (
              <p className="mt-1 text-xs text-[var(--danger)]">{form.formState.errors.password.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="rp-cpw" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Confirm Password
            </label>
            <Input id="rp-cpw" type="password" placeholder="Repeat password" {...form.register('confirmPassword')} />
            {form.formState.errors.confirmPassword && (
              <p className="mt-1 text-xs text-[var(--danger)]">{form.formState.errors.confirmPassword.message}</p>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
              {errorMsg}
            </div>
          )}

          <Button type="submit" className="h-11 w-full" loading={form.formState.isSubmitting}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}
