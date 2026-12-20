import * as React from 'react';
import { Megaphone } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { normalizeUpdates, type AppUpdateEntry, type UpdateCategory } from '@/lib/about';

const CATEGORY_BADGE_VARIANT: Record<UpdateCategory, BadgeProps['variant']> = {
  Features: 'voltage',
  Improvements: 'info',
  Fixes: 'success',
};

interface UpdatesListProps {
  entries: readonly AppUpdateEntry[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const UpdatesList = React.memo(function UpdatesList({
  entries,
  isLoading = false,
  error = null,
  onRetry,
}: UpdatesListProps) {
  const normalizedEntries = React.useMemo(() => normalizeUpdates(entries), [entries]);

  return (
    <section aria-labelledby="whats-new-heading" className="min-w-0 space-y-4">
      <div className="border-b border-[var(--border)] pb-3">
        <h2
          id="whats-new-heading"
          className="font-display text-[19px] font-semibold tracking-[-0.01em] text-[var(--ink)] uppercase"
        >
          What&apos;s New
        </h2>
        <p className="mt-1 font-ui text-xs text-[var(--ink-secondary)]">
          Recent improvements and updates to TASKBOARD.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading updates">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load updates"
          description={error}
          onRetry={onRetry}
          className="py-8"
        />
      ) : normalizedEntries.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
          title="No new updates right now."
          description="Curated feature releases, improvements, and fixes will appear here when published."
          className="px-5 py-9 sm:px-6 sm:py-10"
        />
      ) : (
        <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden p-0">
          {normalizedEntries.map((entry) => (
            <article key={entry.id} className="min-w-0 space-y-2 px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                <h3 className="min-w-0 flex-1 font-display text-[15.5px] font-semibold leading-snug text-[var(--ink)] break-words sm:text-[16px]">
                  {entry.title}
                </h3>
                <div className="flex shrink-0 items-center gap-2">
                  {entry.category && (
                    <Badge variant={CATEGORY_BADGE_VARIANT[entry.category]}>
                      {entry.category}
                    </Badge>
                  )}
                  <time
                    dateTime={entry.date}
                    className="font-mono-tech text-[10.5px] font-medium whitespace-nowrap text-[var(--ink-muted)]"
                  >
                    {entry.date}
                  </time>
                </div>
              </div>
              <p className="font-ui text-xs leading-relaxed text-[var(--ink-secondary)] break-words">
                {entry.description}
              </p>
            </article>
          ))}
        </Card>
      )}
    </section>
  );
});
