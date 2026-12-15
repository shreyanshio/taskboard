import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from '@/components/shared/BrandMark';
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
      toast.success('Password updated');
      clearRecoveryMode();
      await initialize();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update password');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] p-6 text-[var(--ink)]">
      <div className="w-full max-w-[400px]">
        <div className="mb-8">
          <BrandMark tone="on-paper" size={28} />
        </div>
        <h1 className="font-editorial text-3xl font-normal">Set a new password.</h1>
        <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
          Choose a strong password (minimum 6 characters) for your TaskBoard workspace.
        </p>

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="rp-pw" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
              New password
            </label>
            <Input id="rp-pw" type="password" placeholder="Min 6 characters" {...form.register('password')} />
            {form.formState.errors.password && (
              <p className="mt-1 text-xs text-[var(--ember)]">{form.formState.errors.password.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="rp-cpw" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
              Confirm password
            </label>
            <Input id="rp-cpw" type="password" placeholder="Repeat password" {...form.register('confirmPassword')} />
            {form.formState.errors.confirmPassword && (
              <p className="mt-1 text-xs text-[var(--ember)]">{form.formState.errors.confirmPassword.message}</p>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-[9px] border border-[var(--ember)]/40 bg-[var(--ember-soft)] p-3 text-xs text-[var(--ink)]">
              {errorMsg}
            </div>
          )}

          <Button type="submit" className="h-11 w-full" loading={form.formState.isSubmitting}>
            <KeyRound className="h-4 w-4" /> Update password
          </Button>
        </form>
      </div>
    </div>
  );
}
