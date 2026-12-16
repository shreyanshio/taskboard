import { motion } from 'motion/react';
import { MOTION_EASE, MOTION_TIMINGS } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface ProgressIndicatorProps {
  value: number;
  tone?: 'moss' | 'ember' | 'ochre' | 'forest';
  height?: 'thin' | 'sm' | 'md';
  customColor?: string;
  label?: string;
  className?: string;
}

export function ProgressIndicator({
  value,
  tone = 'moss',
  height = 'sm',
  customColor,
  label,
  className,
}: ProgressIndicatorProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const colorVar = customColor
    ? customColor
    : tone === 'ember'
      ? 'var(--ember)'
      : tone === 'ochre'
        ? 'var(--ochre)'
        : tone === 'forest'
          ? 'var(--forest)'
          : 'var(--moss)';

  const heightCls = height === 'thin' ? 'h-[3px]' : height === 'md' ? 'h-2' : 'h-1.5';

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]', heightCls, className)}
    >
      <motion.div
        initial={false}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: MOTION_TIMINGS.progress, ease: MOTION_EASE }}
        className="h-full w-full origin-left rounded-full"
        style={{ backgroundColor: colorVar }}
      />
    </div>
  );
}
