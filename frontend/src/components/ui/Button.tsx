import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'mint';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props }, ref) => {
    const base =
      'inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer';

    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[image:var(--indigo-grad)] text-white shadow-sm hover:opacity-95',
      secondary:
        'bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--elevated-hover)] hover:border-[var(--indigo)]/50',
      ghost:
        'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--elevated)] hover:text-[var(--text-primary)]',
      danger:
        'bg-[var(--danger)]/12 text-[var(--danger)] border border-[var(--danger)]/35 hover:bg-[var(--danger)]/20',
      mint:
        'bg-[var(--mint-soft)] text-[var(--mint)] border border-[var(--mint)]/40 hover:bg-[var(--mint)]/20',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs',
      md: 'h-9 px-4 text-sm',
      lg: 'h-11 px-5 text-sm',
      icon: 'h-9 w-9 p-0',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';
