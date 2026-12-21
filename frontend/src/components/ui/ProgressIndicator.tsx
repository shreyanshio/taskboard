import { motion } from 'motion/react';
import { MOTION_EASE, MOTION_TIMINGS } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface ProgressIndicatorProps {
  value: number;
  tone?: 'voltage' | 'steel' | 'carbon';
  height?: 'thin' | 'sm' | 'md';
  customColor?: string;
  label?: string;
  className?: string;
}

export function ProgressIndicator({
  value,
  tone = 'voltage',
  height = 'sm',
  customColor,
  label,
  className,
}: ProgressIndicatorProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const colorVar = customColor
    ? customColor
    : tone === 'steel'
      ? 'var(--steel)'
      : tone === 'carbon'
        ? 'var(--ink)'
        : 'var(--primary)';

  const heightCls = height === 'thin' ? 'h-[3px]' : height === 'md' ? 'h-2' : 'h-1.5';

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        'w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]',
        heightCls,
        className,
      )}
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
