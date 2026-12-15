import * as React from 'react';
import { Trophy } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLeaderboardQuery } from '@/hooks/useTaskBoardData';
import { todayDateKey, yesterdayDateKey } from '@/lib/date';
import { formatDuration, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

export function LeaderboardPage() {
  const profile = useAuthStore((s) => s.profile);
  const [range, setRange] = React.useState<'today' | 'yesterday' | 'all' | string>('today');

  const dateParam =
    range === 'today'
      ? todayDateKey()
      : range === 'yesterday'
        ? yesterdayDateKey()
        : range;

  const { data: rows = [], isLoading, isError } = useLeaderboardQuery(dateParam);
  const isAll = dateParam === 'all';
  const ranked = rows.filter((r) => Boolean(r.name));

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <p className="font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
              Community Standings
            </p>
            <h1 className="mt-1 font-editorial text-3xl font-normal text-[var(--ink)]">
              Study <em className="italic">Leaderboard.</em>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'all', label: 'All Time' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRange(tab.id)}
                className={`rounded-[7px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                  range === tab.id
                    ? 'border-[var(--forest)] bg-[var(--forest)] text-[#FBF9F3]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <Input
              type="date"
              aria-label="Custom leaderboard date"
              value={!['today', 'yesterday', 'all'].includes(range) ? range : ''}
              onChange={(e) => {
                if (e.target.value) setRange(e.target.value);
              }}
              className="h-8.5 w-38 text-xs"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon={<Trophy className="h-5 w-5" />}
            title="Could not load leaderboard"
            description="Please try again in a moment."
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
          <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border-subtle)] shadow-[var(--shadow-card)]">
            {ranked.map((entry, idx) => {
              const isMe = entry.id === profile?.id;
              const secs = isAll
                ? (entry.total_study_seconds ?? 0)
                : (entry.today_study_seconds ?? 0);
              const rankStr = String(idx + 1).padStart(2, '0');
              return (
                <div
                  key={entry.id}
                  className={`flex items-center gap-4 px-5 py-3.5 transition-colors ${
                    isMe ? 'bg-[var(--sage-soft)]/55' : 'hover:bg-[var(--elevated-hover)]/60'
                  }`}
                >
                  <span
                    className={`w-8 font-mono-tech text-sm font-semibold ${
                      idx === 0
                        ? 'text-[var(--ember)]'
                        : idx < 3
                          ? 'text-[var(--ochre)]'
                          : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    #{rankStr}
                  </span>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--forest)] font-mono-tech text-xs font-semibold text-[#F2EBDD]">
                    {entry.avatar_url ? (
                      <img src={entry.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      getInitials(entry.name)
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--ink)]">
                        {entry.name}
                      </span>
                      {isMe && <Badge variant="ember">You</Badge>}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono-tech text-sm font-semibold text-[var(--moss)]">
                      {formatDuration(secs)}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                      {isAll ? 'Total' : 'Today'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
