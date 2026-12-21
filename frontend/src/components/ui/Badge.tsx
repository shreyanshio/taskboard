import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'voltage'
    | 'carbon'
    | 'steel'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[var(--surface-secondary)] text-[var(--ink-secondary)] border-[var(--border)]',
    voltage:
      'bg-[var(--voltage)] text-[var(--accent-fg)] border-[var(--accent-fg)]/12 font-semibold',
    carbon:
      'bg-[var(--badge-carbon-bg)] text-[var(--panel-ink)] border-[var(--badge-carbon-border)]',
    steel: 'bg-[var(--surface-secondary)] text-[var(--ink)] border-[var(--border-strong)]',
    success: 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success-border)]',
    warning: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning-border)]',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger-border)]',
    info: 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info-border)]',
    outline: 'bg-transparent text-[var(--ink-secondary)] border-[var(--border-strong)]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[5px] border px-2 py-0.5 font-mono-tech text-[10.5px] font-medium leading-tight',
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
