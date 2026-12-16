import * as React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { MOTION_EASE } from '@/lib/motion';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { useThemeStore } from '@/stores/theme.store';

export function AuthPage() {
  const [submitting, setSubmitting] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const { authError, clearAuthError } = useAuthStore();
  const { resolved, toggleTheme } = useThemeStore();

  const errorText = localError ?? authError;

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await authService.signInWithGoogle();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)] lg:flex-row">
      {/* ═══ LEFT PANEL — DEEP FOREST & ACADEMIC STUDY FOLIO (58%) ═══ */}
      <section
        aria-label="Product overview"
        className="relative hidden flex-col justify-between overflow-hidden bg-[#192F25] px-11 py-10 text-[#F5F2E9] lg:flex lg:w-[58%] xl:px-14"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background:
              'radial-gradient(circle at 20% 18%, rgba(41, 73, 58, 0.72) 0%, transparent 56%), radial-gradient(circle at 84% 86%, rgba(184, 117, 84, 0.11) 0%, transparent 45%)',
          }}
        />

        {/* Top Brand + Editorial Headline */}
        <div className="relative z-10 max-w-xl">
          <BrandMark tone="on-forest" size={32} subtitle="Academic Workspace" />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: MOTION_EASE }}
            className="mt-9"
          >
            <h1 className="font-editorial text-[42px] leading-[1.09] font-normal tracking-[-0.025em] text-[#FCFAF5] xl:text-[48px]">
              Make space for the
              <br />
              work that{' '}
              <em className="font-editorial italic text-[#CE8D6C]">matters.</em>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#C2CCC0]">
              A quieter space for clearer plans, deeper focus and better days.
            </p>
          </motion.div>
        </div>

        {/* Signature Academic Study Folio Composition (Illustrative Specimen) */}
        <div className="relative z-10 my-auto py-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: MOTION_EASE }}
            className="relative mx-auto max-w-[560px]"
          >
            <div
              aria-hidden="true"
              className="absolute -inset-x-2 top-3 -bottom-2 -rotate-1 rounded-[16px] border border-[#A5B29F]/22 bg-[#213C30]"
            />

            <div className="relative rounded-[16px] border border-[#E1E3D9] bg-[#FCFAF5] p-6 text-[#243028] shadow-[0_24px_48px_rgba(9,16,13,0.42)]">
              <motion.div
                initial={{ y: -5, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.4, delay: 0.22, ease: MOTION_EASE }}
                aria-hidden="true"
                className="absolute -top-1 right-8 h-9 w-5 bg-[#B87554] shadow-sm"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)' }}
              />

              <div className="flex items-center justify-between border-b border-[#E1E3D9] pr-9 pb-3">
                <span className="font-mono-tech text-[10px] font-medium tracking-[0.18em] text-[#5B665D] uppercase">
                  Study Folio · Specimen
                </span>
                <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#5B7562] uppercase">
                  Illustrative Layout
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-4">
                <div className="border-r border-[#E1E3D9] pr-3">
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#B87554]">
                    01 · PLAN
                  </span>
                  <div className="mt-2.5 space-y-2 text-[11px] text-[#243028]">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] border border-[#5B7562] bg-[#5B7562]/20" />
                      <span className="truncate font-medium">Tasks &amp; Subtasks</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] border border-[#CFD3C5]" />
                      <span className="truncate text-[#5B665D]">Calendar Dates</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] border border-[#CFD3C5]" />
                      <span className="truncate text-[#5B665D]">Priority Queue</span>
                    </div>
                  </div>
                </div>

                <div className="border-r border-[#E1E3D9] pr-3">
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#5B7562]">
                    02 · FOCUS
                  </span>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <svg width="40" height="40" viewBox="0 0 44 44" className="shrink-0" aria-hidden="true">
                      <circle cx="22" cy="22" r="17" fill="none" stroke="#E1E3D9" strokeWidth="3.5" />
                      <motion.circle
                        cx="22"
                        cy="22"
                        r="17"
                        fill="none"
                        stroke="#5B7562"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray="106.8"
                        initial={{ strokeDashoffset: 106.8 }}
                        animate={{ strokeDashoffset: 34 }}
                        transition={{ duration: 0.85, delay: 0.22, ease: MOTION_EASE }}
                        transform="rotate(-90 22 22)"
                      />
                      <circle cx="22" cy="5" r="2.2" fill="#B87554" />
                    </svg>
                    <div>
                      <div className="font-mono-tech text-xs font-semibold text-[#243028]">
                        25:00
                      </div>
                      <div className="text-[10px] text-[#5B665D]">Pomodoro</div>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[#B68C41]">
                    03 · REFLECT
                  </span>
                  <div className="mt-2.5 grid grid-cols-7 gap-1" aria-hidden="true">
                    {Array.from({ length: 14 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-2.5 w-2.5 rounded-[2px] ${
                          idx === 4 || idx === 11
                            ? 'bg-[#B87554]'
                            : idx % 3 === 0
                              ? 'bg-[#5B7562]'
                              : 'bg-[#E1E3D9]'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="mt-2 h-[1px] w-full bg-[#E1E3D9]" />
                  <div className="mt-1.5 font-mono-tech text-[9px] text-[#5B665D]">
                    Habits &amp; History
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E3D9] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-[5px] border border-[#E1E3D9] bg-[#F5F2E9] px-2 py-0.5 font-mono-tech text-[10px] text-[#243028]">
                    Tasks
                  </span>
                  <span className="rounded-[5px] border border-[#5B7562]/30 bg-[#5B7562]/10 px-2 py-0.5 font-mono-tech text-[10px] text-[#243028]">
                    Study Timer
                  </span>
                  <span className="rounded-[5px] border border-[#B87554]/30 bg-[#B87554]/10 px-2 py-0.5 font-mono-tech text-[10px] text-[#243028]">
                    Analytics
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] text-[#5B665D]">
                  Clean start on signup
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Lower Editorial Statement */}
        <div className="relative z-10 flex items-center justify-between border-t border-[#A5B29F]/22 pt-5">
          <p className="font-editorial text-sm text-[#E1E3D9]">
            One place for everything you&apos;re working toward.
          </p>
          <span className="font-mono-tech text-[11px] tracking-[0.2em] text-[#A5B29F] uppercase">
            PLAN / STUDY / GROW
          </span>
        </div>
      </section>

      {/* ═══ RIGHT PANEL — WARM PAPER GOOGLE AUTHENTICATION (42%) ═══ */}
      <section className="relative flex flex-1 flex-col justify-between px-6 py-7 sm:px-10 lg:w-[42%] lg:px-12 lg:py-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark tone="on-paper" size={28} />
          </div>
          <div className="hidden font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase lg:block">
            Workspace Access
          </div>
          <IconButton
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </IconButton>
        </div>

        {/* Mobile Compact Brand Strip */}
        <div className="mt-5 mb-1 rounded-[14px] border border-[#2B4B3B] bg-[#192F25] px-4 py-3.5 text-[#FCFAF5] lg:hidden">
          <p className="font-editorial text-lg leading-snug">
            Make space for the work that{' '}
            <em className="italic text-[#CE8D6C]">matters.</em>
          </p>
          <p className="mt-1 font-mono-tech text-[10px] tracking-[0.16em] text-[#A5B29F] uppercase">
            PLAN / STUDY / GROW
          </p>
        </div>

        {/* Google-Only Authentication Canvas */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: MOTION_EASE }}
          className="mx-auto my-auto w-full max-w-[420px] py-8"
        >
          <div className="mb-7">
            <div className="mb-2 hidden lg:block">
              <BrandMark tone="on-paper" size={24} showWordmark={false} />
            </div>
            <h2 className="font-editorial text-[32px] leading-tight font-normal text-[var(--ink)] sm:text-[34px]">
              Welcome to <em className="italic">TASKBOARD.</em>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Sign in with Google to open your planner, focus timers, routines, and personal analytics.
            </p>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)]">
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="h-12 w-full justify-between px-5 text-sm font-medium"
              loading={submitting}
              onClick={() => void handleGoogleSignIn()}
            >
              <span className="inline-flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-xs">
                  <svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true">
                    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.87 2.7-6.62z" />
                    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18z" />
                    <path fill="#FBBC05" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33z" />
                    <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58z" />
                  </svg>
                </span>
                <span>Continue with Google</span>
              </span>
              {!submitting && <ArrowRight className="h-4 w-4 opacity-80" />}
            </Button>

            <div className="mt-4 flex items-start gap-2.5 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--moss)]" />
              <span>
                Authentication is handled securely through Google OAuth and Supabase PKCE sessions. No separate password is stored.
              </span>
            </div>
          </div>

          {errorText && (
            <div
              role="alert"
              className="mt-4 rounded-[var(--radius-control)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]"
            >
              {errorText}
            </div>
          )}
        </motion.div>

        <div className="text-center font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase lg:text-left">
          TASKBOARD · MOSS &amp; EMBER EDITION
        </div>
      </section>
    </div>
  );
}
