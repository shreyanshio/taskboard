import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'moss' | 'ember' | 'ochre' | 'forest';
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
    tone === 'moss'
      ? 'text-[var(--moss)]'
      : tone === 'ember'
        ? 'text-[var(--ember)]'
        : tone === 'ochre'
          ? 'text-[var(--ochre)]'
          : tone === 'forest'
            ? 'text-[#FCFAF5]'
            : 'text-[var(--ink)]';

  const iconTone =
    tone === 'moss'
      ? 'bg-[var(--sage-soft)] text-[var(--moss)] border-[var(--moss)]/25'
      : tone === 'ember'
        ? 'bg-[var(--ember-soft)] text-[var(--ember)] border-[var(--ember)]/25'
        : tone === 'ochre'
          ? 'bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre)]/25'
          : tone === 'forest'
            ? 'bg-[#213D30] text-[#A3B29E] border-[#2E5241]'
            : 'bg-[var(--surface-secondary)] text-[var(--ink-secondary)] border-[var(--border)]';

  return (
    <Card
      variant={tone === 'forest' ? 'forest' : 'default'}
      className={cn('flex flex-col justify-between p-4 sm:p-5', className)}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'font-mono-tech text-[10px] font-medium tracking-[0.14em] uppercase',
            tone === 'forest' ? 'text-[#A3B29E]' : 'text-[var(--ink-muted)]',
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              'flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-[8px] border',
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
            'font-editorial text-[26px] leading-none font-normal tabular-nums sm:text-[28px]',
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
            tone === 'forest' ? 'text-[#B9C4B8]' : 'text-[var(--ink-secondary)]',
          )}
        >
          {sublabel}
        </div>
      )}
    </Card>
  );
}
