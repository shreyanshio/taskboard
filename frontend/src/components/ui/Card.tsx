import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'carbon' | 'inset';
  interactive?: boolean;
}

export function Card({ className, variant = 'default', interactive = false, ...props }: CardProps) {
  const styles: Record<NonNullable<CardProps['variant']>, string> = {
    default:
      'rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]',
    elevated:
      'rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--elevated)] shadow-[var(--shadow-popover)]',
    carbon:
      'rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-bg)] text-[var(--panel-ink)] shadow-[var(--shadow-card)]',
    inset:
      'rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/65',
  };

  return (
    <div
      className={cn(
        'p-5 transition-[border-color,box-shadow,background-color] duration-150',
        styles[variant],
        interactive &&
          'cursor-pointer hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-popover)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mb-4 flex items-center justify-between gap-3', className)} {...props} />
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'font-display text-[17px] font-semibold tracking-[-0.01em] text-[var(--ink)]',
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-xs leading-relaxed text-[var(--ink-secondary)]', className)}
      {...props}
    />
  );
}
