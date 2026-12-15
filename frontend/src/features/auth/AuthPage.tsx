import * as React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { authService } from '@/services/auth.service';
import { profileService } from '@/services/profile.service';
import { useAuthStore } from '@/stores/auth.store';
import { useThemeStore } from '@/stores/theme.store';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const signupSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const recoverSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

type LoginValues = z.infer<typeof loginSchema>;
type SignupValues = z.infer<typeof signupSchema>;
type RecoverValues = z.infer<typeof recoverSchema>;

type AuthMode = 'login' | 'signup' | 'recover';

export function AuthPage() {
  const [mode, setMode] = React.useState<AuthMode>('login');
  const [showPw, setShowPw] = React.useState(false);
  const [showConfirmPw, setShowConfirmPw] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [serverSuccess, setServerSuccess] = React.useState<string | null>(null);
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);
  const { resolved, toggleTheme } = useThemeStore();

  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const signupForm = useForm<SignupValues>({ resolver: zodResolver(signupSchema) });
  const recoverForm = useForm<RecoverValues>({ resolver: zodResolver(recoverSchema) });

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setServerError(null);
    setServerSuccess(null);
  };

  const handleLogin = async (values: LoginValues) => {
    setServerError(null);
    try {
      const session = await authService.login(values);
      localStorage.setItem('tb_api_session_v1', JSON.stringify(session));
      const profile = await profileService.getMe();
      setAuthenticated(session, profile);
      toast.success(`Welcome back, ${profile.name}!`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  const handleSignup = async (values: SignupValues) => {
    setServerError(null);
    setServerSuccess(null);
    try {
      const res = await authService.signup({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      if (res.access_token) {
        const session = {
          access_token: res.access_token,
          refresh_token: res.refresh_token,
          expires_in: res.expires_in,
          token_type: res.token_type,
          user: res.user ?? null,
        };
        localStorage.setItem('tb_api_session_v1', JSON.stringify(session));
        const profile = await profileService.getMe();
        setAuthenticated(session, profile);
        toast.success('Account created! Welcome to TaskBoard.');
      } else {
        setServerSuccess('Check your email to confirm your account, then sign in.');
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to create account');
    }
  };

  const handleRecover = async (values: RecoverValues) => {
    setServerError(null);
    setServerSuccess(null);
    try {
      await authService.recoverPassword(values.email);
      setServerSuccess('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not send reset email');
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)] lg:flex-row">
      {/* Theme switcher */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle color theme"
        className="fixed top-4 right-4 z-30 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text-secondary)] backdrop-blur-sm transition-colors hover:border-[var(--indigo)] hover:text-[var(--text-primary)]"
      >
        {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {/* Left Visual Composition */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-[var(--border)] bg-[var(--sidebar-bg)] p-12 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--indigo), transparent 70%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--mint), transparent 70%)' }}
        />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative z-10 flex items-center gap-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[image:var(--indigo-grad)] font-display text-lg font-extrabold text-white shadow-md">
            T
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight">TaskBoard</span>
          <span className="rounded-full border border-[var(--mint)]/30 bg-[var(--mint-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--mint)]">
            2.0
          </span>
        </motion.div>

        <div className="relative z-10 my-auto max-w-lg py-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
          >
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--indigo)]" />
              Built for focused students &amp; daily learners
            </div>
            <h1 className="font-display text-4xl leading-[1.12] font-extrabold tracking-tight xl:text-[42px]">
              Your goals deserve more than{' '}
              <span className="text-[var(--mint)]">good intentions.</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
              Plan smarter, focus deeper, and turn every productive day into meaningful progress.
            </p>
          </motion.div>

          {/* Illustrative preview cards */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.12 }}
            className="mt-9 space-y-3.5"
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-4 shadow-[var(--shadow-elevated)]">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--mint)]" /> Study Timer
                  </span>
                  <span className="rounded-full bg-[var(--mint-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--mint)]">
                    Preview
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <svg width="44" height="44" viewBox="0 0 48 48" className="shrink-0">
                    <circle cx="24" cy="24" r="19" fill="none" stroke="var(--border)" strokeWidth="4" />
                    <circle
                      cx="24"
                      cy="24"
                      r="19"
                      fill="none"
                      stroke="var(--indigo)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="84 120"
                      transform="rotate(-90 24 24)"
                    />
                  </svg>
                  <div className="font-display text-xl font-extrabold tabular-nums">
                    01:42:18
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-4 shadow-[var(--shadow-elevated)]">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--indigo)]" /> Daily Progress
                  </span>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-[var(--mint)] text-[9px] font-bold text-[#0B1020]">
                      ✓
                    </span>
                    <span className="line-through opacity-75">Problem Set 4</span>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--text-primary)]">
                    <span className="h-3.5 w-3.5 rounded border border-[var(--indigo)]" />
                    <span>Algorithms Notes</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div className="h-full w-2/3 rounded-full bg-[var(--mint)]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['Physics', 'Calculus', 'Deep Work', 'Habits'].map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="relative z-10 text-xs text-[var(--text-muted)]">
          TaskBoard Workspace · Real-time Supabase &amp; Telegram sync
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex flex-1 items-center justify-center p-5 sm:p-8 lg:p-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-[420px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl sm:p-8"
        >
          {/* Mobile brand header */}
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[image:var(--indigo-grad)] font-display text-base font-extrabold text-white">
              T
            </div>
            <span className="font-display text-lg font-extrabold">TaskBoard</span>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              {mode === 'login' && 'Welcome back'}
              {mode === 'signup' && 'Create your account'}
              {mode === 'recover' && 'Reset your password'}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {mode === 'login' && 'Sign in to access your tasks, timers, and habits.'}
              {mode === 'signup' && 'Start tracking your study hours and daily goals.'}
              {mode === 'recover' && 'We will send a real recovery link to your email.'}
            </p>
          </div>

          {mode !== 'recover' && (
            <>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 w-full text-xs sm:text-sm"
                  onClick={() => authService.startGoogleOAuth()}
                >
                  <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.87 2.7-6.62z" />
                    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18z" />
                    <path fill="#FBBC05" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33z" />
                    <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58z" />
                  </svg>
                  Google
                </Button>
                <Button
                  type="button"
                  className="h-10 w-full border-0 bg-[#1D93D2] bg-none text-xs text-white hover:bg-[#1882BA] sm:text-sm"
                  onClick={() => authService.startTelegramOAuth()}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                  </svg>
                  Telegram
                </Button>
              </div>

              <div className="my-5 flex items-center gap-3 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                <span className="h-px flex-1 bg-[var(--border)]" />
                or continue with email
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>

              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`h-8 rounded-lg text-xs font-semibold transition-all ${
                    mode === 'login'
                      ? 'bg-[var(--elevated)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`h-8 rounded-lg text-xs font-semibold transition-all ${
                    mode === 'signup'
                      ? 'bg-[var(--elevated)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Register
                </button>
              </div>
            </>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 6 }}
                transition={{ duration: 0.15 }}
                onSubmit={loginForm.handleSubmit(handleLogin)}
                className="space-y-4"
              >
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Email
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="you@university.edu"
                    autoComplete="email"
                    {...loginForm.register('email')}
                  />
                  {loginForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{loginForm.formState.errors.email.message}</p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="login-pw" className="text-xs font-semibold text-[var(--text-secondary)]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('recover')}
                      className="text-xs font-semibold text-[var(--indigo)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="login-pw"
                      type={showPw ? 'text' : 'password'}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="pr-10"
                      {...loginForm.register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {loginForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{loginForm.formState.errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" className="h-11 w-full" loading={loginForm.formState.isSubmitting}>
                  Sign In <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.form>
            )}

            {mode === 'signup' && (
              <motion.form
                key="signup"
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.15 }}
                onSubmit={signupForm.handleSubmit(handleSignup)}
                className="space-y-3.5"
              >
                <div>
                  <label htmlFor="su-name" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Full Name
                  </label>
                  <Input id="su-name" placeholder="Alex Rivera" autoComplete="name" {...signupForm.register('name')} />
                  {signupForm.formState.errors.name && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{signupForm.formState.errors.name.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="su-email" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Email
                  </label>
                  <Input
                    id="su-email"
                    type="email"
                    placeholder="you@university.edu"
                    autoComplete="email"
                    {...signupForm.register('email')}
                  />
                  {signupForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{signupForm.formState.errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="su-pw" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="su-pw"
                      type={showPw ? 'text' : 'password'}
                      placeholder="Min 6 characters"
                      autoComplete="new-password"
                      className="pr-10"
                      {...signupForm.register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {signupForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{signupForm.formState.errors.password.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="su-cpw" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Input
                      id="su-cpw"
                      type={showConfirmPw ? 'text' : 'password'}
                      placeholder="Repeat password"
                      autoComplete="new-password"
                      className="pr-10"
                      {...signupForm.register('confirmPassword')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {signupForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-xs text-[var(--danger)]">
                      {signupForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="h-11 w-full" loading={signupForm.formState.isSubmitting}>
                  Create Account <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.form>
            )}

            {mode === 'recover' && (
              <motion.form
                key="recover"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
                onSubmit={recoverForm.handleSubmit(handleRecover)}
                className="space-y-4"
              >
                <div>
                  <label htmlFor="rec-email" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Account Email
                  </label>
                  <Input
                    id="rec-email"
                    type="email"
                    placeholder="you@university.edu"
                    autoComplete="email"
                    {...recoverForm.register('email')}
                  />
                  {recoverForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-[var(--danger)]">{recoverForm.formState.errors.email.message}</p>
                  )}
                </div>

                <Button type="submit" className="h-11 w-full" loading={recoverForm.formState.isSubmitting}>
                  <KeyRound className="h-4 w-4" /> Send Recovery Link
                </Button>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full text-center text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  ← Back to Sign In
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]"
            >
              {serverError}
            </div>
          )}

          {serverSuccess && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-[var(--mint)]/35 bg-[var(--mint-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--mint)]"
            >
              {serverSuccess}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
