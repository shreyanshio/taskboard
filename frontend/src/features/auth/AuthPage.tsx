import * as React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, KeyRound, Mail, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MOTION_EASE } from '@/lib/motion';
import { authService } from '@/services/auth.service';
import { profileService } from '@/services/profile.service';
import { useAuthStore } from '@/stores/auth.store';
import { useThemeStore } from '@/stores/theme.store';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Please enter your password'),
});

const signupSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const recoverSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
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
      toast.success(`Welcome back, ${profile.name}`);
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
        toast.success('Your workspace is ready');
      } else {
        setServerSuccess('Check your email to confirm your account, then return to sign in.');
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
    <div className="relative flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)] lg:flex-row">
      {/* ═══ LEFT PANEL — DEEP FOREST & ACADEMIC STUDY FOLIO (58%) ═══ */}
      <section
        aria-label="Product overview"
        className="relative hidden flex-col justify-between overflow-hidden bg-[#15251F] px-11 py-10 text-[#F2EBDD] lg:flex lg:w-[58%] xl:px-14"
      >
        {/* Subtle paper-grain & soft radial depth — no loud gradients */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background:
              'radial-gradient(circle at 22% 18%, rgba(38, 58, 48, 0.75) 0%, transparent 55%), radial-gradient(circle at 82% 85%, rgba(200, 121, 91, 0.08) 0%, transparent 45%)',
          }}
        />

        {/* Top Brand + Headline */}
        <div className="relative z-10 max-w-xl">
          <BrandMark tone="on-forest" size={32} />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: MOTION_EASE }}
            className="mt-9"
          >
            <h1 className="font-editorial text-[42px] leading-[1.09] font-normal tracking-[-0.025em] text-[#FBF9F3] xl:text-[48px]">
              Make space for the
              <br />
              work that{' '}
              <em className="font-editorial italic text-[#D98B69]">matters.</em>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#B3BCAE]">
              A quieter space for clearer plans, deeper focus and better days.
            </p>
          </motion.div>
        </div>

        {/* Signature Academic Study Folio Composition */}
        <div className="relative z-10 my-auto py-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: MOTION_EASE }}
            className="relative mx-auto max-w-[560px]"
          >
            {/* Layered back folio sheet */}
            <div
              aria-hidden="true"
              className="absolute -inset-x-2 top-3 -bottom-2 -rotate-1 rounded-[14px] border border-[#A8B69F]/20 bg-[#1D3027]"
            />

            {/* Main Academic Folio Sheet */}
            <div className="relative rounded-[14px] border border-[#DED9CD] bg-[#FBF9F3] p-6 text-[#253129] shadow-[0_24px_48px_rgba(9,16,13,0.42)]">
              {/* Copper Bookmark Ribbon */}
              <motion.div
                initial={{ y: -6, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.45, delay: 0.25, ease: MOTION_EASE }}
                aria-hidden="true"
                className="absolute -top-1 right-8 h-9 w-5 bg-[#C8795B] shadow-sm"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }}
              />

              {/* Folio Header */}
              <div className="flex items-center justify-between border-b border-[#DED9CD] pr-9 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-tech text-[10px] font-medium tracking-[0.18em] text-[#697369] uppercase">
                    Study Folio · No. 04
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#718774] uppercase">
                  Illustrative Edition
                </span>
              </div>

              {/* Three Editorial Sections: PLAN / FOCUS / REFLECT */}
              <div className="mt-4 grid grid-cols-3 gap-4">
                {/* PLAN */}
                <div className="border-r border-[#DED9CD]/80 pr-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#C8795B]">
                      01 · PLAN
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2 text-[11px] text-[#253129]">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] border border-[#718774] bg-[#718774]/20" />
                      <span className="truncate font-medium">Thermodynamics</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] border border-[#DED9CD]" />
                      <span className="truncate text-[#697369]">Seminar reading</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] border border-[#DED9CD]" />
                      <span className="truncate text-[#697369]">Problem set IV</span>
                    </div>
                  </div>
                </div>

                {/* FOCUS */}
                <div className="border-r border-[#DED9CD]/80 pr-3">
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#718774]">
                    02 · FOCUS
                  </span>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <svg width="40" height="40" viewBox="0 0 44 44" className="shrink-0">
                      <circle cx="22" cy="22" r="17" fill="none" stroke="#DED9CD" strokeWidth="3.5" />
                      <motion.circle
                        cx="22"
                        cy="22"
                        r="17"
                        fill="none"
                        stroke="#718774"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray="106.8"
                        initial={{ strokeDashoffset: 106.8 }}
                        animate={{ strokeDashoffset: 32 }}
                        transition={{ duration: 0.9, delay: 0.25, ease: MOTION_EASE }}
                        transform="rotate(-90 22 22)"
                      />
                      <circle cx="22" cy="5" r="2.2" fill="#C8795B" />
                    </svg>
                    <div>
                      <div className="font-mono-tech text-xs font-semibold text-[#253129]">
                        45:00
                      </div>
                      <div className="text-[10px] text-[#697369]">Deep block</div>
                    </div>
                  </div>
                </div>

                {/* REFLECT */}
                <div>
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#C5A56B]">
                    03 · REFLECT
                  </span>
                  {/* Minimal 7-column calendar grid */}
                  <div className="mt-2.5 grid grid-cols-7 gap-1" aria-hidden="true">
                    {Array.from({ length: 14 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-2.5 w-2.5 rounded-[2px] ${
                          idx === 4 || idx === 11
                            ? 'bg-[#C8795B]'
                            : idx % 3 === 0
                              ? 'bg-[#718774]'
                              : 'bg-[#DED9CD]/80'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="mt-2 h-[1px] w-full bg-[#DED9CD]" />
                  <div className="mt-1.5 font-mono-tech text-[9px] text-[#697369]">
                    Steady cadence
                  </div>
                </div>
              </div>

              {/* Subject Index Strip */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DED9CD] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-[4px] border border-[#DED9CD] bg-[#F3EFE5] px-2 py-0.5 font-mono-tech text-[10px] text-[#253129]">
                    Mathematics
                  </span>
                  <span className="rounded-[4px] border border-[#718774]/35 bg-[#718774]/12 px-2 py-0.5 font-mono-tech text-[10px] text-[#253129]">
                    Biology
                  </span>
                  <span className="rounded-[4px] border border-[#C8795B]/35 bg-[#C8795B]/12 px-2 py-0.5 font-mono-tech text-[10px] text-[#253129]">
                    Literature
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] italic text-[#697369]">
                  margin note — review Ch. 4
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Lower Editorial Statement */}
        <div className="relative z-10 flex items-center justify-between border-t border-[#A8B69F]/20 pt-5">
          <p className="font-editorial text-sm text-[#DED9CD]">
            One place for everything you&apos;re working toward.
          </p>
          <span className="font-mono-tech text-[11px] tracking-[0.2em] text-[#A8B69F] uppercase">
            PLAN / STUDY / GROW
          </span>
        </div>
      </section>

      {/* ═══ RIGHT PANEL — WARM PAPER AUTHENTICATION (42%) ═══ */}
      <section className="relative flex flex-1 flex-col justify-between px-6 py-7 sm:px-10 lg:w-[42%] lg:px-12 lg:py-10">
        {/* Top utility row */}
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark tone="on-paper" size={28} />
          </div>
          <div className="hidden font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase lg:block">
            Workspace Access
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--moss)] hover:text-[var(--ink)]"
          >
            {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile Compact Brand Strip */}
        <div className="mt-6 mb-2 rounded-[12px] border border-[var(--border)] bg-[#15251F] px-4 py-3.5 text-[#FBF9F3] lg:hidden">
          <p className="font-editorial text-lg leading-snug">
            Make space for the work that{' '}
            <em className="italic text-[#D98B69]">matters.</em>
          </p>
          <p className="mt-1 font-mono-tech text-[10px] tracking-[0.16em] text-[#A8B69F] uppercase">
            PLAN / STUDY / GROW
          </p>
        </div>

        {/* Unboxed Editorial Form Canvas */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: MOTION_EASE }}
          className="mx-auto my-auto w-full max-w-[410px] py-6"
        >
          <div className="mb-7">
            <h2 className="font-editorial text-[30px] leading-tight font-normal text-[var(--ink)]">
              {mode === 'login' && 'Welcome back.'}
              {mode === 'signup' && 'Create your space.'}
              {mode === 'recover' && 'Recover access.'}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              {mode === 'login' && 'Your space is ready when you are.'}
              {mode === 'signup' && 'Set up your personal planner and study journal.'}
              {mode === 'recover' && 'Enter your email and we will send a recovery link.'}
            </p>
          </div>

          {mode !== 'recover' && (
            <>
              {/* Authentic Google Sign-In */}
              <Button
                type="button"
                variant="secondary"
                className="h-11 w-full justify-center text-sm font-medium"
                onClick={() => authService.startGoogleOAuth()}
              >
                <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                  <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.87 2.7-6.62z" />
                  <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18z" />
                  <path fill="#FBBC05" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33z" />
                  <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58z" />
                </svg>
                Continue with Google
              </Button>

              <div className="my-5 flex items-center gap-3 font-mono-tech text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                <span className="h-px flex-1 bg-[var(--border)]" />
                or continue with email
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
            </>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                onSubmit={loginForm.handleSubmit(handleLogin)}
                className="space-y-4"
              >
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@university.edu"
                      autoComplete="email"
                      className="pl-10"
                      {...loginForm.register('email')}
                    />
                  </div>
                  {loginForm.formState.errors.email && (
                    <p className="mt-1.5 text-xs text-[var(--ember)]">{loginForm.formState.errors.email.message}</p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="login-pw" className="text-xs font-medium text-[var(--ink-secondary)]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('recover')}
                      className="text-xs font-medium text-[var(--ember)] hover:underline"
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
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {loginForm.formState.errors.password && (
                    <p className="mt-1.5 text-xs text-[var(--ember)]">{loginForm.formState.errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" className="h-11 w-full" loading={loginForm.formState.isSubmitting}>
                  Open my workspace <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.form>
            )}

            {mode === 'signup' && (
              <motion.form
                key="signup"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                onSubmit={signupForm.handleSubmit(handleSignup)}
                className="space-y-3.5"
              >
                <div>
                  <label htmlFor="su-name" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                    Full name
                  </label>
                  <Input id="su-name" placeholder="Maya Lin" autoComplete="name" {...signupForm.register('name')} />
                  {signupForm.formState.errors.name && (
                    <p className="mt-1 text-xs text-[var(--ember)]">{signupForm.formState.errors.name.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="su-email" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                    Email address
                  </label>
                  <Input
                    id="su-email"
                    type="email"
                    placeholder="you@university.edu"
                    autoComplete="email"
                    {...signupForm.register('email')}
                  />
                  {signupForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-[var(--ember)]">{signupForm.formState.errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="su-pw" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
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
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {signupForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-[var(--ember)]">{signupForm.formState.errors.password.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="su-cpw" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                    Confirm password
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
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {signupForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-xs text-[var(--ember)]">
                      {signupForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="h-11 w-full" loading={signupForm.formState.isSubmitting}>
                  Create my space <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.form>
            )}

            {mode === 'recover' && (
              <motion.form
                key="recover"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                onSubmit={recoverForm.handleSubmit(handleRecover)}
                className="space-y-4"
              >
                <div>
                  <label htmlFor="rec-email" className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                    Account email
                  </label>
                  <Input
                    id="rec-email"
                    type="email"
                    placeholder="you@university.edu"
                    autoComplete="email"
                    {...recoverForm.register('email')}
                  />
                  {recoverForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-[var(--ember)]">{recoverForm.formState.errors.email.message}</p>
                  )}
                </div>

                <Button type="submit" className="h-11 w-full" loading={recoverForm.formState.isSubmitting}>
                  <KeyRound className="h-4 w-4" /> Send recovery link
                </Button>

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full text-center text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                >
                  ← Back to sign in
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-[9px] border border-[var(--ember)]/40 bg-[var(--ember-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]"
            >
              {serverError}
            </div>
          )}

          {serverSuccess && (
            <div
              role="status"
              className="mt-4 rounded-[9px] border border-[var(--moss)]/40 bg-[var(--sage-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]"
            >
              {serverSuccess}
            </div>
          )}

          {mode !== 'recover' && (
            <>
              {/* Secondary Telegram Auth */}
              <div className="mt-5 border-t border-[var(--border)] pt-5">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 w-full border border-[var(--border)] bg-[var(--surface)]/65 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  onClick={() => authService.startTelegramOAuth()}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="text-[#229ED9]">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                  </svg>
                  Continue with Telegram
                </Button>
              </div>

              <div className="mt-5 text-center text-xs text-[var(--ink-secondary)]">
                {mode === 'login' ? (
                  <>
                    New to TASKBOARD?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-[var(--ink)] underline decoration-[var(--ember)] underline-offset-4 hover:text-[var(--ember)]"
                    >
                      Create your space
                    </button>
                  </>
                ) : (
                  <>
                    Already have a workspace?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[var(--ink)] underline decoration-[var(--ember)] underline-offset-4 hover:text-[var(--ember)]"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </motion.div>

        <div className="text-center font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase lg:text-left">
          TASKBOARD · MOSS &amp; EMBER EDITION
        </div>
      </section>
    </div>
  );
}
