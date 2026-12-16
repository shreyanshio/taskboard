import * as React from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/75 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-[11px] border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--moss)] shadow-[var(--shadow-xs)]">
        {icon}
      </div>
      <h3 className="font-editorial text-[19px] font-normal text-[var(--ink)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--ink-secondary)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
