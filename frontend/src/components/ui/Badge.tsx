import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'voltage' | 'carbon' | 'steel' | 'danger' | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[var(--surface-secondary)] text-[var(--ink-secondary)] border-[var(--border)]',
    voltage: 'bg-[var(--voltage)] text-[#111418] border-[#111418]/12 font-semibold',
    carbon: 'bg-[#111418] text-[#F1F3ED] border-[#2C353E]',
    steel: 'bg-[var(--surface-secondary)] text-[var(--ink)] border-[var(--border-strong)]',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/35',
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
