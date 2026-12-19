import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'ember';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props },
    ref,
  ) => {
    const base =
      'inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-ui font-medium tracking-[-0.005em] transition-[background-color,border-color,box-shadow,transform,opacity] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ember)]';

    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[var(--primary)] text-[var(--primary-fg)] border border-[var(--primary-border)] hover:bg-[var(--primary-hover)] shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-card)]',
      secondary:
        'bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--elevated-hover)] shadow-[var(--shadow-xs)]',
      ghost:
        'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--ink)]',
      danger:
        'bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/35 hover:bg-[var(--danger)]/18',
      ember:
        'bg-[var(--ember)] text-[#FCFAF5] border border-[var(--ember)] hover:brightness-95 shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-card)]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8.5 px-3 text-xs',
      md: 'h-10 px-4 text-[13.5px]',
      lg: 'h-11.5 px-5 text-sm',
      icon: 'h-9.5 w-9.5 p-0 shrink-0',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';
