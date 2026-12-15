import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'indigo' | 'mint' | 'warning' | 'danger' | 'info';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[var(--elevated)] text-[var(--text-secondary)] border-[var(--border)]',
    indigo: 'bg-[var(--indigo-soft)] text-[var(--indigo)] border-[var(--indigo)]/30',
    mint: 'bg-[var(--mint-soft)] text-[var(--mint)] border-[var(--mint)]/30',
    warning: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
    danger: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30',
    info: 'bg-[var(--info)]/15 text-[var(--info)] border-[var(--info)]/30',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold',
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
