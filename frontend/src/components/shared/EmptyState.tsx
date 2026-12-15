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
        'flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface)]/65 px-6 py-11 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--moss)]">
        {icon}
      </div>
      <h4 className="font-editorial text-lg font-medium text-[var(--ink)]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--ink-secondary)]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
