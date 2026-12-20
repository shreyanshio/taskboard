import * as React from 'react';
import { cn } from '@/lib/utils';

interface TooltipProps {
  label: string;
  children: React.ReactElement;
  side?: 'top' | 'bottom' | 'right' | 'left';
  disabled?: boolean;
  className?: string;
}

export function Tooltip({
  label,
  children,
  side = 'top',
  disabled = false,
  className,
}: TooltipProps) {
  const [visible, setVisible] = React.useState(false);

  const posClasses: Record<NonNullable<TooltipProps['side']>, string> = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2.5',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2.5',
  };

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => !disabled && setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => !disabled && setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {!disabled && visible && (
        <span
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-[60] whitespace-nowrap rounded-[6px] border border-[var(--tooltip-border)] bg-[var(--tooltip-bg)] px-2.5 py-1.5 font-ui text-[11.5px] font-medium text-[var(--tooltip-ink)] shadow-[var(--shadow-popover)]',
            posClasses[side],
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
}
