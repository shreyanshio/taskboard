import { Megaphone } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { AppUpdateEntry, UpdateCategory } from '@/lib/about';

const CATEGORY_BADGE_VARIANT: Record<UpdateCategory, BadgeProps['variant']> = {
  Features: 'voltage',
  Improvements: 'info',
  Fixes: 'success',
};

interface UpdatesListProps {
  entries: readonly AppUpdateEntry[];
}

export function UpdatesList({ entries }: UpdatesListProps) {
  return (
    <section aria-labelledby="whats-new-heading" className="space-y-4">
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

      {entries.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
          title="No new updates right now."
          description="Curated feature releases, improvements, and fixes will appear here when published."
          className="py-10"
        />
      ) : (
        <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden p-0">
          {entries.map((entry) => (
            <article key={entry.id} className="space-y-2 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-display text-[16px] font-semibold leading-snug text-[var(--ink)]">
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
                    className="font-mono-tech text-[10.5px] font-medium text-[var(--ink-muted)]"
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
}
