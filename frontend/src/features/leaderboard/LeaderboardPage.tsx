import * as React from 'react';
import { Trophy } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLeaderboardQuery } from '@/hooks/useTaskBoardData';
import { todayDateKey, yesterdayDateKey } from '@/lib/date';
import { sanitizeImageUrl } from '@/lib/url';
import { cn, formatDuration, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

export function LeaderboardPage() {
  const profile = useAuthStore((s) => s.profile);
  const [range, setRange] = React.useState<'today' | 'yesterday' | 'all' | string>('today');
  const activeTab: 'today' | 'yesterday' | 'all' =
    range === 'today' || range === 'yesterday' || range === 'all' ? range : 'today';

  const dateParam =
    range === 'today'
      ? todayDateKey()
      : range === 'yesterday'
        ? yesterdayDateKey()
        : range;

  const { data: rows = [], isLoading, isError, refetch } = useLeaderboardQuery(dateParam);
  const isAll = dateParam === 'all';
  const ranked = rows.filter((r) => Boolean(r.name));

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Community Standings"
          title={
            <>
              Study <span className="text-[var(--ink-secondary)]">Leaderboard.</span>
            </>
          }
          subtitle="Public standings calculated exclusively from server-verified study sessions."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs
                options={[
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'all', label: 'All Time' },
                ]}
                value={activeTab}
                onChange={(next) => setRange(next)}
                layoutId="leaderboard-range-pill"
                size="sm"
                ariaLabel="Leaderboard timeframe"
              />
              <Input
                type="date"
                aria-label="Custom leaderboard date"
                value={!['today', 'yesterday', 'all'].includes(range) ? range : ''}
                onChange={(e) => {
                  if (e.target.value) setRange(e.target.value);
                }}
                className="h-9 w-38 text-xs"
              />
            </div>
          }
        />

        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Could not load leaderboard"
            description="Unable to load community standings right now."
            onRetry={() => void refetch()}
          />
        ) : ranked.length === 0 ? (
          <EmptyState
            icon={<Trophy className="h-5 w-5" />}
            title="No rankings yet"
            description={
              isAll
                ? 'Start a study session to appear on the all-time leaderboard.'
                : 'No study sessions have been logged for this date yet.'
            }
          />
        ) : (
          <Card className="divide-y divide-[var(--border-subtle)] overflow-hidden p-0">
            {ranked.map((entry, idx) => {
              const isMe = entry.id === profile?.id;
              const secs = isAll
                ? (entry.total_study_seconds ?? 0)
                : (entry.today_study_seconds ?? 0);
              const rankStr = String(idx + 1).padStart(2, '0');
              const safeAvatar = sanitizeImageUrl(entry.avatar_url);
              return (
                <div
                  key={entry.id}
                  className={cn(
                    'flex items-center gap-4 px-5 py-4 transition-colors',
                    isMe ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--elevated-hover)]/65',
                  )}
                >
                  <span
                    className={cn(
                      'w-8 shrink-0 font-mono-tech text-sm font-semibold',
                      idx === 0
                        ? 'text-[var(--ink)] font-bold'
                        : idx < 3
                          ? 'text-[var(--ink-secondary)]'
                          : 'text-[var(--ink-muted)]',
                    )}
                  >
                    #{rankStr}
                  </span>

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--panel-elevated)] font-mono-tech text-xs font-semibold text-[var(--voltage)]">
                    {safeAvatar ? (
                      <img src={safeAvatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      getInitials(entry.name)
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--ink)]">
                        {entry.name}
                      </span>
                      {isMe && <Badge variant="voltage">You</Badge>}
                      {entry.current_level && entry.current_level > 1 && (
                        <Badge variant="steel">Lv.{entry.current_level}</Badge>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono-tech text-sm font-semibold text-[var(--ink)]">
                      {formatDuration(secs)}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                      {isAll ? 'All time' : 'Session'}
                    </div>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </div>
    </PageTransition>
  );
}
