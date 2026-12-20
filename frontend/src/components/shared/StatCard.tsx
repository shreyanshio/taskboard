import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'voltage' | 'steel' | 'carbon';
  badge?: React.ReactNode;
  className?: string;
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
  badge,
  className,
}: StatCardProps) {
  const valueColor =
    tone === 'carbon'
      ? 'text-[var(--panel-ink)]'
      : tone === 'voltage'
        ? 'text-[var(--accent-text)]'
        : tone === 'steel'
          ? 'text-[var(--ink-secondary)]'
          : 'text-[var(--ink)]';

  const iconTone =
    tone === 'voltage'
      ? 'bg-[var(--voltage)] text-[var(--accent-fg)] border-[var(--accent-fg)]/10'
      : tone === 'carbon'
        ? 'bg-[var(--panel-elevated)] text-[var(--voltage)] border-[var(--panel-border-strong)]'
        : 'bg-[var(--surface-secondary)] text-[var(--ink-secondary)] border-[var(--border)]';

  return (
    <Card
      variant={tone === 'carbon' ? 'carbon' : 'default'}
      className={cn('flex flex-col justify-between p-4 sm:p-5', className)}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'font-mono-tech text-[10px] font-medium tracking-[0.1em] uppercase',
            tone === 'carbon' ? 'text-[var(--panel-ink-muted)]' : 'text-[var(--ink-muted)]',
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              'flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-[7px] border',
              iconTone,
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <div
          className={cn(
            'font-display text-[26px] leading-none font-semibold tabular-nums sm:text-[28px]',
            valueColor,
          )}
        >
          {value}
        </div>
        {badge}
      </div>

      {sublabel && (
        <div
          className={cn(
            'mt-2 text-xs leading-snug',
            tone === 'carbon' ? 'text-[var(--panel-ink-secondary)]' : 'text-[var(--ink-secondary)]',
          )}
        >
          {sublabel}
        </div>
      )}
    </Card>
  );
}
