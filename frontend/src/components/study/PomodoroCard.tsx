import * as React from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { MOTION_EASE, SPRING_TAB } from '@/lib/motion';
import { cn, formatDuration, formatTimerClock } from '@/lib/utils';

const POMODORO_PRESETS = [
  { id: 'focus-25', label: '25m Focus', mins: 25, kind: 'focus' as const },
  { id: 'focus-45', label: '45m Focus', mins: 45, kind: 'focus' as const },
  { id: 'focus-90', label: '90m Deep', mins: 90, kind: 'focus' as const },
  { id: 'break-5', label: '5m Break', mins: 5, kind: 'break' as const },
  { id: 'break-15', label: '15m Break', mins: 15, kind: 'break' as const },
];

/**
 * Wall-clock accurate Pomodoro timer card.
 * Remaining seconds are derived from `endTimestampMs - Date.now()` rather than
 * relying on frame-rate-sensitive `prev - 1` tick counters.
 */
export function PomodoroCard() {
  const [presetId, setPresetId] = React.useState('focus-25');
  const [pomPresetMins, setPomPresetMins] = React.useState(25);
  const [pomMode, setPomMode] = React.useState<'focus' | 'break'>('focus');
  const [pomLeft, setPomLeft] = React.useState(25 * 60);
  const [pomStatus, setPomStatus] = React.useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [pomSessions, setPomSessions] = React.useState(0);
  const [pomFocusSecs, setPomFocusSecs] = React.useState(0);

  const endTimestampMsRef = React.useRef<number | null>(null);
  const lastFocusTimestampMsRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (pomStatus !== 'running') {
      endTimestampMsRef.current = null;
      lastFocusTimestampMsRef.current = null;
      return;
    }

    const now = Date.now();
    if (endTimestampMsRef.current === null) {
      endTimestampMsRef.current = now + pomLeft * 1000;
    }
    if (pomMode === 'focus' && lastFocusTimestampMsRef.current === null) {
      lastFocusTimestampMsRef.current = now;
    }

    const syncClock = () => {
      const current = Date.now();
      const targetEnd = endTimestampMsRef.current ?? current;
      const nextLeft = Math.max(0, Math.ceil((targetEnd - current) / 1000));

      if (pomMode === 'focus' && lastFocusTimestampMsRef.current !== null) {
        const deltaSecs = Math.floor((current - lastFocusTimestampMsRef.current) / 1000);
        if (deltaSecs >= 1) {
          lastFocusTimestampMsRef.current += deltaSecs * 1000;
          setPomFocusSecs((s) => s + deltaSecs);
        }
      }

      setPomLeft(nextLeft);

      if (nextLeft <= 0) {
        endTimestampMsRef.current = null;
        lastFocusTimestampMsRef.current = null;
        setPomStatus('done');
        if (pomMode === 'focus') {
          setPomSessions((c) => c + 1);
        }
        toast.success(
          pomMode === 'break' ? 'Break complete — ready to resume' : 'Focus session complete',
        );
      }
    };

    const id = window.setInterval(syncClock, 250);
    return () => window.clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pomStatus, pomMode]);

  const pomTotalSecs = pomPresetMins * 60;
  const pomFraction = pomTotalSecs > 0 ? Math.max(0, Math.min(1, pomLeft / pomTotalSecs)) : 0;
  const pomRingR = 60;
  const pomRingC = 2 * Math.PI * pomRingR;
  const dashOffset = pomRingC * (1 - pomFraction);

  return (
    <Card className="flex flex-col items-center p-6 text-center">
      <div className="flex items-center gap-2">
        <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
          Interval Timer
        </span>
        <Badge variant={pomMode === 'break' ? 'steel' : 'voltage'}>
          {pomMode === 'break' ? 'Break' : 'Focus'}
        </Badge>
      </div>
      <h2 className="mt-1.5 font-display text-xl font-semibold text-[var(--ink)]">
        Pomodoro Focus
      </h2>

      <div className="relative my-6 flex items-center justify-center">
        <svg width="148" height="148" viewBox="0 0 140 140" aria-hidden="true">
          <circle
            cx="70"
            cy="70"
            r={pomRingR}
            fill="none"
            stroke="var(--border)"
            strokeWidth="6"
          />
          <motion.circle
            cx="70"
            cy="70"
            r={pomRingR}
            fill="none"
            stroke={pomMode === 'break' ? 'var(--steel)' : 'var(--primary)'}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={pomRingC}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.3, ease: MOTION_EASE }}
            transform="rotate(-90 70 70)"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono-tech text-2xl font-medium tabular-nums text-[var(--ink)]">
            {formatTimerClock(pomLeft)}
          </span>
          <span className="mt-0.5 font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
            {pomStatus === 'running'
              ? pomMode === 'break'
                ? 'Resting'
                : 'Focusing'
              : pomStatus}
          </span>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap justify-center gap-1.5">
        {POMODORO_PRESETS.map((p) => {
          const selected = presetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              disabled={pomStatus === 'running'}
              onClick={() => {
                setPresetId(p.id);
                setPomPresetMins(p.mins);
                setPomMode(p.kind);
                setPomLeft(p.mins * 60);
                setPomStatus('idle');
              }}
              className={cn(
                'relative rounded-[7px] border px-2.5 py-1 font-mono-tech text-[11px] font-medium transition-colors disabled:opacity-50',
                selected
                  ? 'border-[var(--active-pill-border)] text-[var(--active-pill-fg)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]',
              )}
            >
              {selected && (
                <motion.span
                  layoutId="pomodoro-preset-pill"
                  transition={SPRING_TAB}
                  className="absolute inset-0 rounded-[6px] bg-[var(--active-pill-bg)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{p.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex w-full items-center justify-center gap-2">
        <Button
          type="button"
          variant={pomMode === 'break' && pomStatus === 'running' ? 'secondary' : 'primary'}
          className="flex-1"
          onClick={() => {
            if (pomStatus === 'idle' || pomStatus === 'done') {
              setPomLeft(pomPresetMins * 60);
              endTimestampMsRef.current = Date.now() + pomPresetMins * 60 * 1000;
              lastFocusTimestampMsRef.current = pomMode === 'focus' ? Date.now() : null;
              setPomStatus('running');
            } else if (pomStatus === 'running') {
              endTimestampMsRef.current = null;
              lastFocusTimestampMsRef.current = null;
              setPomStatus('paused');
            } else {
              endTimestampMsRef.current = Date.now() + pomLeft * 1000;
              lastFocusTimestampMsRef.current = pomMode === 'focus' ? Date.now() : null;
              setPomStatus('running');
            }
          }}
        >
          {pomStatus === 'running' ? (
            <>
              <Pause className="h-4 w-4" /> Pause
            </>
          ) : pomStatus === 'paused' ? (
            <>
              <Play className="h-4 w-4" /> Resume
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> Start {pomMode === 'break' ? 'break' : 'focus'}
            </>
          )}
        </Button>
        <IconButton
          type="button"
          variant="secondary"
          aria-label="Reset Pomodoro"
          onClick={() => {
            endTimestampMsRef.current = null;
            lastFocusTimestampMsRef.current = null;
            setPomStatus('idle');
            setPomLeft(pomPresetMins * 60);
          }}
        >
          <RotateCcw className="h-4 w-4" />
        </IconButton>
      </div>

      {(pomSessions > 0 || pomFocusSecs > 0) && (
        <div className="mt-4 flex gap-3 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
          <span>Sessions: {pomSessions}</span>
          <span>·</span>
          <span>Focus: {formatDuration(pomFocusSecs)}</span>
        </div>
      )}
    </Card>
  );
}
