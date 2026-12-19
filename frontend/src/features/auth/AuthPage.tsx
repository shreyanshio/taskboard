import * as React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Flame, Moon, ShieldCheck, Sun } from 'lucide-react';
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
        d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58z"
      />
    </svg>
  );
}

const HEATMAP_CELLS = [
  1, 2, 0, 3, 2, 4, 2,
  2, 3, 1, 4, 3, 2, 1,
  0, 2, 3, 2, 4, 3, 2,
];

const HEATMAP_COLORS: Record<number, string> = {
  0: 'rgba(163, 178, 158, 0.14)',
  1: 'rgba(163, 178, 158, 0.34)',
  2: 'rgba(84, 111, 92, 0.72)',
  3: 'rgba(181, 139, 63, 0.78)',
  4: '#CE845F',
};

export function AuthPage() {
  const [submitting, setSubmitting] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const { authError, clearAuthError } = useAuthStore();
  const { resolved, toggleTheme } = useThemeStore();

  const stageRef = React.useRef<HTMLDivElement>(null);
  const rafRef = React.useRef<number | null>(null);
  const targetTiltRef = React.useRef({ x: 5, y: -7 });

  const errorText = localError ?? authError;

  // Lightweight pointer-responsive 3D tilt using CSS variables + rAF (zero React re-renders)
  const handlePointerMove = React.useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    targetTiltRef.current = {
      x: 4 - ny * 7.5,
      y: -6 + nx * 9,
    };
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const el = stageRef.current;
        if (!el) return;
        el.style.setProperty('--tilt-x', `${targetTiltRef.current.x.toFixed(2)}deg`);
        el.style.setProperty('--tilt-y', `${targetTiltRef.current.y.toFixed(2)}deg`);
      });
    }
  }, []);

  const handlePointerLeave = React.useCallback(() => {
    targetTiltRef.current = { x: 4.5, y: -6.5 };
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const el = stageRef.current;
        if (!el) return;
        el.style.setProperty('--tilt-x', '4.5deg');
        el.style.setProperty('--tilt-y', '-6.5deg');
      });
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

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
      {/* ═══ LEFT PANEL — IMMERSIVE DEEP FOREST 3D WORKSPACE (58%) ═══ */}
      <section
        aria-label="TASKBOARD workspace preview"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative hidden flex-col justify-between overflow-hidden bg-[#172D23] px-10 py-9 text-[#F6F2EA] lg:flex lg:w-[58%] xl:px-14 xl:py-10"
      >
        {/* Subtle architectural grid & restrained ambient radial glow */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-forest-grid opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 60% 50% at 16% 18%, rgba(46, 86, 67, 0.72) 0%, transparent 70%), radial-gradient(ellipse 52% 45% at 82% 84%, rgba(188, 115, 79, 0.16) 0%, transparent 70%)',
          }}
        />

        {/* Brand & Hero Message */}
        <div className="relative z-10 max-w-xl">
          <BrandMark tone="on-forest" size={34} subtitle="Academic Studio" />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: MOTION_EASE }}
            className="mt-8"
          >
            <h1 className="font-editorial text-[42px] leading-[1.06] font-normal tracking-[-0.028em] text-[#FCFAF5] xl:text-[50px]">
              Make space for the
              <br />
              work that{' '}
              <em className="font-editorial italic text-[#E3A586]">matters.</em>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#C2CCC0]">
              A calmer workspace to plan your day, build better study habits, stay focused and see your progress.
            </p>
          </motion.div>
        </div>

        {/* 3D Layered Academic Workspace Composition */}
        <div className="perspective-stage relative z-10 my-auto flex items-center justify-center pt-6 pb-20">
          <motion.div
            ref={stageRef}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: MOTION_EASE }}
            className="preserve-3d relative w-full max-w-[540px] transition-transform duration-300 ease-out"
            style={
              {
                '--tilt-x': '4.5deg',
                '--tilt-y': '-6.5deg',
                transform: 'rotateX(var(--tilt-x)) rotateY(var(--tilt-y))',
              } as React.CSSProperties
            }
          >
            {/* Back Planner Sheet (Depth Plane -28px) */}
            <div
              aria-hidden="true"
              className="absolute inset-x-4 -top-5 bottom-4 rounded-[18px] border border-[#A3B29E]/20 bg-[#1F3B2E]/90 shadow-[0_28px_60px_rgba(6,14,10,0.45)]"
              style={{ transform: 'translateZ(-28px) rotate(-1.5deg)' }}
            />

            {/* Primary Warm Paper Folio Card (Depth Plane 0px) */}
            <div
              className="relative rounded-[18px] border border-[#DFDDD1] bg-[#FCFAF5] p-6 text-[#1F2A23] shadow-[0_32px_68px_rgba(5,12,9,0.48)]"
              style={{ transform: 'translateZ(0px)' }}
            >
              {/* Ember Bookmark Ribbon */}
              <div
                aria-hidden="true"
                className="absolute -top-1 right-8 h-9 w-5 bg-[#BC734F] shadow-sm"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
              />

              <div className="flex items-center justify-between border-b border-[#E5E2D7] pr-9 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#546F5C]" />
                  <span className="font-mono-tech text-[10px] font-medium tracking-[0.16em] text-[#535F56] uppercase">
                    Workspace Specimen
                  </span>
                </div>
                <span className="font-mono-tech text-[9.5px] tracking-[0.14em] text-[#68746A] uppercase">
                  Illustrative Preview
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {[
                  { label: 'Review Organic Chemistry chapter notes', tag: 'Study', done: true, dot: '#546F5C' },
                  { label: 'Finalize weekly project outline', tag: 'Work', done: false, dot: '#BC734F' },
                  { label: 'Draft problem set solutions', tag: 'Study', done: false, dot: '#B58B3F' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center gap-3 rounded-[10px] border border-[#EAE6DA] bg-[#F6F2EA]/75 px-3.5 py-2.5"
                  >
                    <span
                      className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[5px] border ${
                        row.done
                          ? 'border-[#224333] bg-[#224333] text-[#FCFAF5]'
                          : 'border-[#C9CBB9] bg-white'
                      }`}
                    >
                      {row.done && <Check className="h-3 w-3" strokeWidth={2.5} />}
                    </span>
                    <span
                      className={`flex-1 truncate text-xs font-medium ${
                        row.done ? 'text-[#68746A] line-through' : 'text-[#1F2A23]'
                      }`}
                    >
                      {row.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#DFDDD1] bg-[#FCFAF5] px-1.5 py-0.5 font-mono-tech text-[9.5px] text-[#535F56]">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: row.dot }} />
                      {row.tag}
                    </span>
                  </div>
                ))}
              </div>

              {/* Subject Distribution Bars */}
              <div className="mt-4 border-t border-[#E5E2D7] pt-3.5">
                <div className="mb-2 flex items-center justify-between font-mono-tech text-[9.5px] tracking-[0.12em] text-[#68746A] uppercase">
                  <span>Subject Focus</span>
                  <span>Daily Progress</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#EAE5D9]">
                  <div className="h-full w-[44%] bg-[#224333]" />
                  <div className="h-full w-[31%] bg-[#BC734F]" />
                  <div className="h-full w-[25%] bg-[#B58B3F]" />
                </div>
              </div>
            </div>

            {/* Foreground Floating Pomodoro Dial Card (Depth Plane +44px) */}
            <div
              className="animate-float-slow absolute -right-5 -bottom-[88px] w-[192px] rounded-[14px] border border-[#2F5342] bg-[#1D372B] p-3.5 text-[#FCFAF5] shadow-[0_24px_48px_rgba(4,10,7,0.52)]"
              style={{ transform: 'translateZ(44px)' }}
              aria-hidden="true"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[9px] tracking-[0.14em] text-[#A3B29E] uppercase">
                  Focus Timer
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#DA8E6A]" />
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <svg width="42" height="42" viewBox="0 0 44 44" className="shrink-0">
                  <circle cx="22" cy="22" r="17" fill="none" stroke="#2D4E3E" strokeWidth="3.5" />
                  <motion.circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke="#A3B29E"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray="106.8"
                    initial={{ strokeDashoffset: 106.8 }}
                    animate={{ strokeDashoffset: 30 }}
                    transition={{ duration: 0.9, delay: 0.3, ease: MOTION_EASE }}
                    transform="rotate(-90 22 22)"
                  />
                  <circle cx="22" cy="5" r="2.2" fill="#CE845F" />
                </svg>
                <div>
                  <div className="font-mono-tech text-base font-medium tabular-nums text-[#FCFAF5]">
                    25:00
                  </div>
                  <div className="font-mono-tech text-[9.5px] text-[#A3B29E]">Pomodoro</div>
                </div>
              </div>
            </div>

            {/* Foreground Floating Heatmap Card (Depth Plane +28px) */}
            <div
              className="animate-float-slow-delayed absolute -bottom-[84px] -left-5 w-[176px] rounded-[14px] border border-[#2F5342] bg-[#162C22] p-3.5 text-[#FCFAF5] shadow-[0_22px_44px_rgba(4,10,7,0.48)]"
              style={{ transform: 'translateZ(28px)' }}
              aria-hidden="true"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono-tech text-[9px] tracking-[0.14em] text-[#A3B29E] uppercase">
                  Consistency
                </span>
                <Flame className="h-3 w-3 text-[#DA8E6A]" />
              </div>
              <div className="grid grid-cols-7 gap-1">
                {HEATMAP_CELLS.map((lvl, idx) => (
                  <span
                    key={idx}
                    className="h-2.5 w-2.5 rounded-[2px]"
                    style={{ backgroundColor: HEATMAP_COLORS[lvl] }}
                  />
                ))}
              </div>
            </div>

            {/* Floating Completion Badge (Depth Plane +52px) */}
            <div
              className="absolute -top-7 -left-2 inline-flex items-center gap-2 rounded-full border border-[#DFDDD1] bg-[#FCFAF5] px-3 py-1.5 text-[#1F2A23] shadow-[0_14px_30px_rgba(5,12,9,0.34)]"
              style={{ transform: 'translateZ(52px)' }}
              aria-hidden="true"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#224333] text-[#FCFAF5]">
                <Check className="h-2.5 w-2.5" strokeWidth={2.75} />
              </span>
              <span className="font-mono-tech text-[10px] font-medium tracking-[0.04em]">
                Clean start on signup
              </span>
            </div>
          </motion.div>
        </div>

        {/* Lower Editorial Bar */}
        <div className="relative z-10 flex items-center justify-between border-t border-[#A3B29E]/18 pt-5">
          <p className="font-editorial text-sm text-[#E5E0D5]">
            One studio for everything you&apos;re working toward.
          </p>
          <span className="font-mono-tech text-[10.5px] tracking-[0.2em] text-[#A3B29E] uppercase">
            PLAN · FOCUS · REFLECT
          </span>
        </div>
      </section>

      {/* ═══ RIGHT PANEL — WARM PAPER GOOGLE AUTHENTICATION (42%) ═══ */}
      <section className="bg-paper-dots relative flex flex-1 flex-col justify-between px-5 py-6 sm:px-10 lg:w-[42%] lg:px-12 lg:py-10">
        {/* Top Control Row */}
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark tone="on-paper" size={30} />
          </div>
          <div className="hidden items-center gap-2 font-mono-tech text-[10.5px] font-medium tracking-[0.16em] text-[var(--ink-muted)] uppercase lg:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--moss)]" />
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

        {/* Mobile Compact Brand Hero (Purposefully designed for 360px+) */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: MOTION_EASE }}
          className="mt-5 overflow-hidden rounded-[16px] border border-[#294839] bg-[#172D23] p-5 text-[#FCFAF5] shadow-[var(--shadow-card)] lg:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-mono-tech text-[9.5px] tracking-[0.16em] text-[#A3B29E] uppercase">
                Academic Studio
              </p>
              <h1 className="mt-1.5 font-editorial text-[26px] leading-[1.12] font-normal">
                Make space for the work that{' '}
                <em className="italic text-[#E3A586]">matters.</em>
              </h1>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5 font-mono-tech text-[9.5px] tracking-[0.1em] text-[#C2CCC0] uppercase">
            <span className="rounded-[5px] border border-[#A3B29E]/25 bg-[#1F3B2E] px-2 py-1">
              Tasks
            </span>
            <span className="rounded-[5px] border border-[#A3B29E]/25 bg-[#1F3B2E] px-2 py-1">
              Study Timer
            </span>
            <span className="rounded-[5px] border border-[#A3B29E]/25 bg-[#1F3B2E] px-2 py-1">
              Routines
            </span>
            <span className="rounded-[5px] border border-[#A3B29E]/25 bg-[#1F3B2E] px-2 py-1">
              Analytics
            </span>
          </div>
        </motion.div>

        {/* Authentication Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.04, ease: MOTION_EASE }}
          className="mx-auto my-auto w-full max-w-[420px] py-6 sm:py-8"
        >
          <div className="mb-6 sm:mb-7">
            <div className="mb-3 hidden lg:block">
              <BrandLogoIcon size={34} tone="on-paper" />
            </div>
            <h2 className="font-editorial text-[32px] leading-[1.12] font-normal tracking-[-0.02em] text-[var(--ink)] sm:text-[36px]">
              Welcome to <em className="italic">TASKBOARD.</em>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Sign in with Google to open your daily planner, focus timers, routines, and personal learning portfolio.
            </p>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-popover)]">
            <div
              aria-hidden="true"
              className="h-[3px] w-full bg-gradient-to-r from-[var(--forest)] via-[var(--moss)] to-[var(--ember)]"
            />
            <div className="p-6">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="h-12.5 w-full justify-between px-4.5 text-sm font-medium"
                loading={submitting}
                onClick={() => void handleGoogleSignIn()}
              >
                <span className="inline-flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-xs">
                    <GoogleGlyph />
                  </span>
                  <span>Continue with Google</span>
                </span>
                {!submitting && <ArrowRight className="h-4 w-4 opacity-85" />}
              </Button>

              <div className="mt-5 flex items-start gap-2.5 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--moss)]" />
                <span>
                  Secured by Google OAuth and Supabase PKCE sessions. Your workspace starts clean and stores no separate password.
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
          <span>TASKBOARD · MOSS &amp; EMBER</span>
          <span>Google OAuth Only</span>
        </div>
      </section>
    </div>
  );
}
