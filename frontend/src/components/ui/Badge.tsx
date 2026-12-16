import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'moss' | 'ember' | 'ochre' | 'danger' | 'forest';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[var(--surface-secondary)] text-[var(--ink-secondary)] border-[var(--border)]',
    moss: 'bg-[var(--sage-soft)] text-[var(--moss)] border-[var(--moss)]/30',
    ember: 'bg-[var(--ember-soft)] text-[var(--ember)] border-[var(--ember)]/30',
    ochre: 'bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre)]/35',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/30',
    forest: 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary-border)]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[7px] border px-2 py-0.5 font-mono-tech text-[11px] font-medium leading-tight',
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
