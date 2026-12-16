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
        <p className="font-mono-tech text-[11px] font-medium tracking-[0.16em] text-[var(--ink-muted)] uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 font-editorial text-[30px] leading-[1.14] font-normal tracking-[-0.02em] text-[var(--ink)] sm:text-[36px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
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
        <h2 className="font-editorial text-[20px] leading-snug font-normal text-[var(--ink)]">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
