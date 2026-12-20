import { motion } from 'motion/react';
import { CHECK_PATH_VARIANTS, SPRING_SNAPPY } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface AnimatedCheckProps {
  checked: boolean;
  size?: 'sm' | 'md';
  onClick?: () => void;
  'aria-label': string;
  className?: string;
}

export function AnimatedCheck({
  checked,
  size = 'md',
  onClick,
  'aria-label': ariaLabel,
  className,
}: AnimatedCheckProps) {
  const dim = size === 'sm' ? 'h-4 w-4 rounded-[4px]' : 'h-5 w-5 rounded-[5px]';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={checked}
      whileTap={{ scale: 0.88 }}
      transition={SPRING_SNAPPY}
      className={cn(
        'flex shrink-0 items-center justify-center border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
        dim,
        checked
          ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]'
          : 'border-[var(--border-strong)] bg-[var(--input-focus-bg)] hover:border-[var(--ink)]',
        className,
      )}
    >
      <svg
        viewBox="0 0 14 14"
        className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'}
        fill="none"
        aria-hidden="true"
      >
        <motion.path
          d="M2.5 7.3L5.6 10.3L11.5 3.7"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={checked ? 'checked' : 'unchecked'}
          variants={CHECK_PATH_VARIANTS}
        />
      </svg>
    </motion.button>
  );
}
