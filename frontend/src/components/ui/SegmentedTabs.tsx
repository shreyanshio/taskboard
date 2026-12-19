import { motion } from 'motion/react';
import { SPRING_TAB } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface TabOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  options: Array<TabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  size?: 'sm' | 'md';
  scrollable?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  scrollable = false,
  ariaLabel,
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-xs)]',
        scrollable ? 'flex-nowrap overflow-x-auto no-scrollbar' : 'flex-wrap',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative shrink-0 whitespace-nowrap rounded-[7px] font-medium transition-colors duration-150 select-none',
              size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-xs',
              active
                ? 'text-[var(--active-pill-fg)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TAB}
                className="absolute inset-0 rounded-[7px] border border-[var(--active-pill-border)] bg-[var(--active-pill-bg)] shadow-[var(--shadow-xs)]"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
