import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={hasError ? 'true' : props['aria-invalid']}
      className={cn(
        'h-10.5 w-full rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] transition-colors duration-150 focus:border-[var(--primary)] focus:bg-[var(--input-focus-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/25 disabled:cursor-not-allowed disabled:opacity-50',
        hasError &&
          'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={hasError ? 'true' : props['aria-invalid']}
      className={cn(
        'min-h-[96px] w-full rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] transition-colors duration-150 focus:border-[var(--primary)] focus:bg-[var(--input-focus-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/25 disabled:cursor-not-allowed disabled:opacity-50',
        hasError &&
          'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, hasError, children, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={hasError ? 'true' : props['aria-invalid']}
      className={cn(
        'h-10.5 w-full rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] transition-colors duration-150 focus:border-[var(--primary)] focus:bg-[var(--input-focus-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/25 disabled:cursor-not-allowed disabled:opacity-50',
        hasError &&
          'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  rightSlot,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="block text-xs font-medium text-[var(--ink-secondary)]">
          {label}
        </label>
        {rightSlot}
      </div>
      {children}
      {error ? (
        <p className="text-xs text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-[var(--ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}
