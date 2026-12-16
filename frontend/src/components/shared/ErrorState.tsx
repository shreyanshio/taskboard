import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Unable to load this section',
  description = 'Please check your connection and try again.',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-6 py-10 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--danger)]/30 bg-[var(--surface)] text-[var(--danger)]">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="font-editorial text-lg font-normal text-[var(--ink)]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--ink-secondary)]">
        {description}
      </p>
      {onRetry && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      )}
    </div>
  );
}
