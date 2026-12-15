import * as React from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card } from '@/components/ui/Card';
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
        <div>
          <h1 className="font-display text-2xl font-extrabold">Global Leaderboard</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Real study durations synced across TaskBoard learners.
          </p>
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
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                range === tab.id
                  ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
            className="h-8 w-40 rounded-full text-xs"
          />
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 rounded-2xl" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon={<Trophy className="h-6 w-6" />}
            title="Could not load leaderboard"
            description="Please try again in a moment."
          />
        ) : ranked.length === 0 ? (
          <EmptyState
            icon={<Trophy className="h-6 w-6" />}
            title="No rankings yet"
            description={
              isAll
                ? 'Start a study session to appear on the all-time leaderboard.'
                : 'No study sessions have been logged for this date yet.'
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[1, 0, 2]
                .filter((idx) => ranked[idx])
                .map((idx) => {
                  const entry = ranked[idx];
                  const secs = isAll
                    ? (entry.total_study_seconds ?? 0)
                    : (entry.today_study_seconds ?? 0);
                  const RankIcon = idx === 0 ? Trophy : idx === 1 ? Medal : Award;
                  const rankColor =
                    idx === 0
                      ? 'text-[var(--warning)]'
                      : idx === 1
                        ? 'text-[var(--text-secondary)]'
                        : 'text-[var(--indigo)]';
                  return (
                    <Card
                      key={entry.id}
                      className={`p-5 text-center ${
                        idx === 0 ? 'border-[var(--warning)]/60' : ''
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                        <RankIcon className={`h-4 w-4 ${rankColor}`} />
                        <span>#{idx + 1}</span>
                      </div>
                      <div className="mx-auto my-2.5 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[image:var(--indigo-grad)] font-bold text-white">
                        {entry.avatar_url ? (
                          <img src={entry.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          getInitials(entry.name)
                        )}
                      </div>
                      <div className="truncate font-display text-sm font-bold">
                        {entry.name}
                        {entry.id === profile?.id && ' (You)'}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[var(--mint)] tabular-nums">
                        {formatDuration(secs)} {isAll ? 'total' : 'today'}
                      </div>
                    </Card>
                  );
                })}
            </div>

            <div className="space-y-2">
              {ranked.map((entry, idx) => {
                const isMe = entry.id === profile?.id;
                const secs = isAll
                  ? (entry.total_study_seconds ?? 0)
                  : (entry.today_study_seconds ?? 0);
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
                      isMe
                        ? 'border-[var(--indigo)] bg-[var(--indigo-soft)]/50'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    <span className="w-8 text-center font-display text-sm font-extrabold tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[image:var(--indigo-grad)] text-xs font-bold text-white">
                      {entry.avatar_url ? (
                        <img src={entry.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        getInitials(entry.name)
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">
                        {entry.name}
                        {isMe && <span className="ml-1.5 text-xs text-[var(--indigo)]">· You</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-sm font-extrabold text-[var(--mint)] tabular-nums">
                        {formatDuration(secs)}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {isAll ? 'Total' : 'Today'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
