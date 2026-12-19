import * as React from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({ eyebrow, title, subtitle, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end',
        className,
      )}
    >
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 font-mono-tech text-[11px] font-medium tracking-[0.1em] text-[var(--ink-muted)] uppercase">
          <span className="h-1.5 w-1.5 rounded-[1px] bg-[var(--voltage)]" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="mt-1.5 font-display text-[28px] leading-[1.12] font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-[34px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeader({ title, subtitle, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div>
        <h2 className="font-display text-[19px] leading-snug font-semibold text-[var(--ink)]">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
