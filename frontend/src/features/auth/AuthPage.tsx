import * as React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Check, Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandLogoIcon, BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { MOTION_EASE } from '@/lib/motion';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { useThemeStore } from '@/stores/theme.store';

function GoogleGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.87 2.7-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97-2.33C4.66 5.17 6.65 3.58 9 3.58z"
      />
    </svg>
  );
}

const HEATMAP_CELLS = [1, 2, 0, 3, 2, 4, 2, 2, 3, 1, 4, 3, 2, 1, 0, 2, 3, 2, 4, 3, 2];

const HEATMAP_COLORS: Record<number, string> = {
  0: 'var(--panel-heat-0)',
  1: 'var(--panel-heat-1)',
  2: 'var(--panel-heat-2)',
  3: 'var(--panel-heat-3)',
  4: 'var(--panel-heat-4)',
};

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
      {/* ═══ LEFT PANEL — CARBON / GRAPHITE PRECISION WORKSPACE (56%) ═══ */}
      <section
        aria-label="TASKBOARD workspace overview"
        className="relative hidden flex-col justify-between overflow-hidden bg-[var(--panel-deep)] px-10 py-9 text-[var(--panel-ink)] lg:flex lg:w-[56%] xl:px-14 xl:py-10"
      >
        <div aria-hidden="true" className="bg-carbon-grid pointer-events-none absolute inset-0" />

        <div className="relative z-10 max-w-xl">
          <BrandMark tone="on-dark" size={34} subtitle="Student Productivity" />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: MOTION_EASE }}
            className="mt-9"
          >
            <h1 className="font-display text-[40px] leading-[1.06] font-semibold tracking-[-0.025em] text-[var(--panel-ink)] xl:text-[48px]">
              Plan clearly.
              <br />
              Execute with <span className="text-[var(--voltage)]">precision.</span>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[var(--panel-ink-secondary)]">
              One structured workspace for daily tasks, scheduled deadlines, subject timers, focus
              sessions, and real progress analytics.
            </p>
          </motion.div>
        </div>

        {/* Clean Structured Workspace Preview (Illustrative layout, zero overlaps) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: MOTION_EASE }}
          className="relative z-10 my-auto w-full max-w-[560px] py-8"
        >
          <div className="overflow-hidden rounded-[12px] border border-[var(--panel-border)] bg-[var(--panel-surface)] shadow-[0_24px_54px_rgba(0,0,0,0.48)]">
            {/* Top window bar */}
            <div className="flex items-center justify-between border-b border-[var(--panel-border-subtle)] bg-[var(--panel-surface-alt)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-[2px] bg-[var(--voltage)]" />
                <span className="font-mono-tech text-[10px] font-medium tracking-[0.12em] text-[var(--panel-ink)] uppercase">
                  Workspace Preview
                </span>
              </div>
              <span className="font-mono-tech text-[9.5px] tracking-[0.1em] text-[var(--panel-ink-muted)] uppercase">
                Illustrative Layout
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-[1.35fr_1fr]">
              {/* Left: Tasks Specimen */}
              <div className="space-y-2.5">
                <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--panel-ink-muted)] uppercase">
                  01 / Daily Plan
                </div>
                {[
                  { label: 'Review lecture notes & summary', tag: 'Study', done: true },
                  { label: 'Complete weekly problem set', tag: 'Work', done: false },
                  { label: 'Outline lab report structure', tag: 'Study', done: false },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2.5 rounded-[8px] border border-[var(--panel-border-subtle)] bg-[var(--panel-deep)] px-3 py-2.5"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                        item.done
                          ? 'border-[var(--voltage)] bg-[var(--voltage)] text-[var(--accent-fg)]'
                          : 'border-[var(--panel-border-strong)] bg-[var(--panel-surface)]'
                      }`}
                    >
                      {item.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span
                      className={`flex-1 truncate text-xs ${
                        item.done
                          ? 'text-[var(--panel-ink-muted)] line-through'
                          : 'text-[var(--panel-ink)]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="font-mono-tech text-[9.5px] text-[var(--panel-ink-muted)]">
                      {item.tag}
                    </span>
                  </div>
                ))}
              </div>

              {/* Right: Focus Timer & Heatmap */}
              <div className="flex flex-col gap-3">
                <div className="rounded-[8px] border border-[var(--panel-border-subtle)] bg-[var(--panel-elevated)]/75 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[9.5px] tracking-[0.1em] text-[var(--panel-ink-secondary)] uppercase">
                      02 / Focus
                    </span>
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--voltage)]" />
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <svg
                      width="42"
                      height="42"
                      viewBox="0 0 44 44"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <circle
                        cx="22"
                        cy="22"
                        r="17"
                        fill="none"
                        stroke="var(--panel-deep)"
                        strokeWidth="4"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="17"
                        fill="none"
                        stroke="var(--voltage)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray="78 106.8"
                        transform="rotate(-90 22 22)"
                      />
                    </svg>
                    <div>
                      <div className="font-mono-tech text-base font-semibold tabular-nums text-[var(--panel-ink)]">
                        25:00
                      </div>
                      <div className="font-mono-tech text-[9.5px] text-[var(--panel-ink-muted)] uppercase">
                        Session
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-[8px] border border-[var(--panel-border-subtle)] bg-[var(--panel-deep)] p-3.5">
                  <div className="mb-2 font-mono-tech text-[9.5px] tracking-[0.1em] text-[var(--panel-ink-muted)] uppercase">
                    03 / Activity
                  </div>
                  <div className="grid grid-cols-7 gap-1" aria-hidden="true">
                    {HEATMAP_CELLS.map((lvl, idx) => (
                      <span
                        key={idx}
                        className="h-2.5 w-full rounded-[2px]"
                        style={{ backgroundColor: HEATMAP_COLORS[lvl] }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center justify-between border-t border-[var(--panel-border-subtle)] pt-5">
          <p className="text-xs text-[var(--panel-ink-secondary)]">
            Empty workspace on signup. Real records only.
          </p>
          <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--panel-ink-muted)] uppercase">
            PLAN · FOCUS · MEASURE
          </span>
        </div>
      </section>

      {/* ═══ RIGHT PANEL — AUTHENTICATION (44%) ═══ */}
      <section className="bg-surface-grid relative flex flex-1 flex-col justify-between px-5 py-6 sm:px-10 lg:w-[44%] lg:px-12 lg:py-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark tone="auto" size={30} />
          </div>
          <div className="hidden items-center gap-2 font-mono-tech text-[10.5px] font-medium tracking-[0.1em] text-[var(--ink-muted)] uppercase lg:flex">
            <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--voltage)]" />
            Workspace Access
          </div>
          <IconButton
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="h-10 w-10"
          >
            {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </IconButton>
        </div>

        {/* Mobile Compact Brand Banner */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: MOTION_EASE }}
          className="mt-5 rounded-[12px] border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 text-[var(--panel-ink)] lg:hidden"
        >
          <p className="font-mono-tech text-[9.5px] tracking-[0.12em] text-[var(--voltage)] uppercase">
            Student Productivity
          </p>
          <h1 className="mt-1.5 font-display text-[26px] leading-[1.1] font-semibold">
            Plan clearly. Execute with <span className="text-[var(--voltage)]">precision.</span>
          </h1>
          <div className="mt-4 flex flex-wrap gap-1.5 font-mono-tech text-[9.5px] tracking-[0.08em] text-[var(--panel-ink-secondary)] uppercase">
            <span className="rounded-[4px] border border-[var(--panel-border)] bg-[var(--panel-surface)] px-2 py-1">
              Tasks
            </span>
            <span className="rounded-[4px] border border-[var(--panel-border)] bg-[var(--panel-surface)] px-2 py-1">
              Timer
            </span>
            <span className="rounded-[4px] border border-[var(--panel-border)] bg-[var(--panel-surface)] px-2 py-1">
              Routines
            </span>
            <span className="rounded-[4px] border border-[var(--panel-border)] bg-[var(--panel-surface)] px-2 py-1">
              Analytics
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.04, ease: MOTION_EASE }}
          className="mx-auto my-auto w-full max-w-[408px] py-6 sm:py-8"
        >
          <div className="mb-6">
            <div className="mb-3 hidden lg:block">
              <BrandLogoIcon size={34} tone="auto" />
            </div>
            <h2 className="font-display text-[30px] leading-[1.1] font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-[34px]">
              Welcome to <span className="font-brand tracking-[0px]">TASKBOARD.</span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Sign in with Google to open your planner, focus timer, routines, and personal progress
              record.
            </p>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-popover)]">
            <div aria-hidden="true" className="h-1 w-full bg-[var(--voltage)]" />
            <div className="p-5 sm:p-6">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="h-12 w-full justify-between whitespace-nowrap px-3.5 text-[13.5px] sm:px-4 sm:text-sm"
                loading={submitting}
                onClick={() => void handleGoogleSignIn()}
              >
                <span className="inline-flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-xs">
                    <GoogleGlyph />
                  </span>
                  <span>Continue with Google</span>
                </span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </Button>

              <div className="mt-5 flex items-start gap-2.5 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink)]" />
                <span>
                  Passwordless sign-in via Google. Your personal records stay private to your
                  account.
                </span>
              </div>
            </div>
          </div>

          {errorText && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="mt-4 rounded-[var(--radius-control)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--ink)]"
            >
              {errorText}
            </motion.div>
          )}
        </motion.div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
          <span className="font-brand tracking-[0px] text-[var(--ink)]">TASKBOARD</span>
          <div className="flex items-center gap-3">
            <Link
              to="/leaderboard"
              className="text-[var(--ink-secondary)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
            >
              Public Leaderboard →
            </Link>
            <span>Google Sign-In</span>
          </div>
        </div>
      </section>
    </div>
  );
}
