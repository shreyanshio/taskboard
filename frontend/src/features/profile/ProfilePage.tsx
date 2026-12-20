import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  GraduationCap,
  Layers,
  Pin,
  ShieldCheck,
  Sprout,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatCard } from '@/components/shared/StatCard';
import {
  EDITORIAL_BAR_CURSOR,
  EDITORIAL_TOOLTIP_ITEM_STYLE,
  EDITORIAL_TOOLTIP_LABEL_STYLE,
  EDITORIAL_TOOLTIP_STYLE,
} from '@/components/shared/ChartTooltip';
import { CategoryBadgeContent } from '@/components/shared/CategoryIcon';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/Input';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Dialog } from '@/components/ui/Dialog';
import {
  computeLevel,
  computeStreak,
  queryKeys,
  useStudyHistoryQuery,
  useTasksQuery,
} from '@/hooks/useTaskBoardData';
import {
  aggregateSubjects,
  buildActivityHeatmap,
  buildDailyStudyMap,
  buildStudySeries,
  computeLongestStreak,
  computePercentDelta,
  findBestStudyDay,
  sumStudyWindow,
  taskCompletedDateKey,
  type AnalyticsPeriod,
} from '@/lib/analytics';
import { formatReadableDate, todayDateKey, toDateKey, yesterdayDateKey } from '@/lib/date';
import { sanitizeImageUrl } from '@/lib/url';
import { cn, formatDuration, getInitials } from '@/lib/utils';
import { profileService } from '@/services/profile.service';
import { tasksService } from '@/services/tasks.service';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useThemeStore, type ThemePreference } from '@/stores/theme.store';

export function ProfilePage() {
  const qc = useQueryClient();
  const { profile, setProfile } = useAuthStore();
  const { preference, setTheme } = useThemeStore();

  // Static selectors keep 1s timer ticks out of the heavy portfolio page
  const subjects = useStudyStore((s) => s.subjects);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const baseSecsOnStart = useStudyStore((s) => s.baseSecsOnStart);
  const liveAnchorEpoch = useStudyStore((s) => s.liveAnchorEpoch);

  const {
    data: tasks = [],
    isLoading: tasksLoading,
    isError: tasksError,
    refetch: refetchTasks,
  } = useTasksQuery();
  const {
    data: history = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useStudyHistoryQuery();

  const [sectionTab, setSectionTab] = React.useState<'portfolio' | 'settings'>('portfolio');
  const [period, setPeriod] = React.useState<AnalyticsPeriod>('7d');

  const [name, setName] = React.useState(profile?.name ?? '');
  const [statusMessage, setStatusMessage] = React.useState(profile?.status_message ?? '');
  const [avatarUrl, setAvatarUrl] = React.useState(profile?.avatar_url ?? '');
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [confirmClearTasks, setConfirmClearTasks] = React.useState(false);

  React.useEffect(() => {
    if (profile) {
      setName(profile.name ?? '');
      setStatusMessage(profile.status_message ?? '');
      setAvatarUrl(profile.avatar_url ?? '');
    }
  }, [profile]);

  const today = todayDateKey();
  const yesterday = yesterdayDateKey();

  const liveSubjects = React.useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000);
    return subjects.map((s) => ({
      ...s,
      liveSecs:
        activeTimer && String(activeTimer.subject_id) === String(s.id)
          ? baseSecsOnStart + Math.max(0, nowSec - liveAnchorEpoch)
          : s.secs,
    }));
  }, [subjects, activeTimer, baseSecsOnStart, liveAnchorEpoch]);

  const todayStudySecs = React.useMemo(
    () => liveSubjects.reduce((acc, s) => acc + s.liveSecs, 0),
    [liveSubjects],
  );

  const dailyStudyMap = React.useMemo(
    () => buildDailyStudyMap(history, todayStudySecs, today),
    [history, todayStudySecs, today],
  );

  const lifetimeStudySeconds = React.useMemo(() => {
    let total = 0;
    for (const secs of dailyStudyMap.values()) total += secs;
    return total;
  }, [dailyStudyMap]);

  const activeStudyDays = React.useMemo(() => {
    let count = 0;
    for (const secs of dailyStudyMap.values()) {
      if (secs > 0) count++;
    }
    return count;
  }, [dailyStudyMap]);

  const yesterdayStudySecs = dailyStudyMap.get(yesterday) ?? 0;
  const dayDeltaPct = computePercentDelta(todayStudySecs, yesterdayStudySecs);
  const weekStudySecs = React.useMemo(() => sumStudyWindow(dailyStudyMap, 0, 7), [dailyStudyMap]);
  const prevWeekStudySecs = React.useMemo(() => sumStudyWindow(dailyStudyMap, 7, 7), [dailyStudyMap]);
  const weekDeltaPct = computePercentDelta(weekStudySecs, prevWeekStudySecs);
  const monthStudySecs = React.useMemo(() => sumStudyWindow(dailyStudyMap, 0, 30), [dailyStudyMap]);
  const bestDay = React.useMemo(() => findBestStudyDay(dailyStudyMap), [dailyStudyMap]);

  const weeklySeries = React.useMemo(() => buildStudySeries(dailyStudyMap, 7), [dailyStudyMap]);
  const weeklyBestDay = React.useMemo(() => {
    let best: { label: string; seconds: number } | null = null;
    for (const p of weeklySeries) {
      if (p.seconds > 0 && (!best || p.seconds > best.seconds)) {
        best = { label: p.label, seconds: p.seconds };
      }
    }
    return best;
  }, [weeklySeries]);

  const subjectShowcase = React.useMemo(
    () => aggregateSubjects(history, liveSubjects, period, today),
    [history, liveSubjects, period, today],
  );

  const todaySubjectsStudied = React.useMemo(
    () =>
      liveSubjects
        .filter((s) => s.liveSecs > 0)
        .sort((a, b) => b.liveSecs - a.liveSecs),
    [liveSubjects],
  );

  const levelInfo = React.useMemo(() => computeLevel(tasks), [tasks]);
  const streak = React.useMemo(() => computeStreak(tasks), [tasks]);
  const longestStreak = React.useMemo(() => computeLongestStreak(tasks, today), [tasks, today]);
  const xpPct = Math.round((levelInfo.into / levelInfo.need) * 100);

  // Task completion analytics strictly using `done_at` timestamp
  const taskStats = React.useMemo(() => {
    const doneTasks = tasks.filter((t) => t.done);
    const pendingTasks = tasks.length - doneTasks.length;
    const rate = tasks.length > 0 ? Math.round((doneTasks.length / tasks.length) * 100) : 0;

    const weekStart = toDateKey(subDays(new Date(), 6));
    const monthStart = toDateKey(subDays(new Date(), 29));

    let doneToday = 0;
    let doneThisWeek = 0;
    let doneThisMonth = 0;
    let doneWithTimestamp = 0;

    const doneByDate = new Map<string, number>();
    for (const t of doneTasks) {
      const dk = taskCompletedDateKey(t);
      if (!dk) continue;
      doneWithTimestamp++;
      doneByDate.set(dk, (doneByDate.get(dk) ?? 0) + 1);
      if (dk === today) doneToday++;
      if (dk >= weekStart && dk <= today) doneThisWeek++;
      if (dk >= monthStart && dk <= today) doneThisMonth++;
    }

    const completionTrend = Array.from({ length: 7 }).map((_, idx) => {
      const d = subDays(new Date(), 6 - idx);
      const dk = toDateKey(d);
      return { label: format(d, 'EEE'), completed: doneByDate.get(dk) ?? 0 };
    });

    const categories = [
      { id: 'study', color: 'var(--chart-1)' },
      { id: 'work', color: 'var(--chart-4)' },
      { id: 'personal', color: 'var(--chart-2)' },
      { id: 'health', color: 'var(--chart-3)' },
      { id: 'other', color: 'var(--chart-5)' },
    ].map((c) => {
      const subset = tasks.filter((t) => t.category === c.id);
      const done = subset.filter((t) => t.done).length;
      return {
        ...c,
        total: subset.length,
        done,
        pct: subset.length > 0 ? Math.round((done / subset.length) * 100) : 0,
      };
    });

    const priorities = [
      { id: 'high', label: 'High', color: 'var(--voltage)' },
      { id: 'normal', label: 'Normal', color: 'var(--steel)' },
      { id: 'low', label: 'Low', color: 'var(--border-strong)' },
    ].map((p) => {
      const subset = tasks.filter((t) => t.priority === p.id);
      return {
        ...p,
        total: subset.length,
        pct: tasks.length > 0 ? Math.round((subset.length / tasks.length) * 100) : 0,
      };
    });

    return {
      total: tasks.length,
      done: doneTasks.length,
      pending: pendingTasks,
      rate,
      doneToday,
      doneThisWeek,
      doneThisMonth,
      doneWithTimestamp,
      completionTrend,
      categories,
      priorities,
    };
  }, [tasks, today]);

  const heatmap56 = React.useMemo(
    () => buildActivityHeatmap(tasks, dailyStudyMap, 56),
    [tasks, dailyStudyMap],
  );

  const periodStudySecs =
    period === 'today'
      ? todayStudySecs
      : period === '7d'
        ? weekStudySecs
        : period === '30d'
          ? monthStudySecs
          : lifetimeStudySeconds;

  const periodDoneTasks =
    period === 'today'
      ? taskStats.doneToday
      : period === '7d'
        ? taskStats.doneThisWeek
        : period === '30d'
          ? taskStats.doneThisMonth
          : taskStats.done;

  const periodLabel =
    period === 'today'
      ? 'Today'
      : period === '7d'
        ? 'Last 7 Days'
        : period === '30d'
          ? 'Last 30 Days'
          : 'All Time';

  const milestones = [
    { Icon: Sprout, name: 'First Entry', desc: 'Create your first task', earned: tasks.length >= 1 },
    { Icon: CheckCircle2, name: 'Steady Pace', desc: 'Complete 5 tasks', earned: taskStats.done >= 5 },
    { Icon: Flame, name: 'Three-Day Cadence', desc: '3-day completion streak', earned: streak >= 3 },
    { Icon: Dumbbell, name: 'Weeklong Habit', desc: '7-day completion streak', earned: streak >= 7 },
    { Icon: BookOpen, name: 'First Hour', desc: 'Log 1 hour of study', earned: lifetimeStudySeconds >= 3600 },
    { Icon: Pin, name: 'Curator', desc: 'Pin an important task', earned: tasks.some((t) => t.pinned) },
    { Icon: Trophy, name: 'Fifty Completed', desc: 'Complete 50 tasks', earned: taskStats.done >= 50 },
    { Icon: GraduationCap, name: 'Ten Hours Logged', desc: 'Log 10 hours of study', earned: lifetimeStudySeconds >= 36000 },
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar && !sanitizeImageUrl(trimmedAvatar)) {
      toast.error('Avatar URL must start with https://');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await profileService.updateMe({
        name: name.trim() || profile?.name,
        status_message: statusMessage.trim(),
        avatar_url: trimmedAvatar || undefined,
      });
      setProfile(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClearTasks = async () => {
    try {
      await tasksService.clearAll();
      qc.setQueryData(queryKeys.tasks, []);
      setConfirmClearTasks(false);
      toast.success('All tasks cleared');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not clear tasks');
    }
  };

  const memberSince = profile?.created_at
    ? format(new Date(profile.created_at), 'MMMM yyyy')
    : null;
  const safeAvatar = sanitizeImageUrl(profile?.avatar_url);
  const isLoading = tasksLoading || historyLoading;
  const hasAnyData = tasks.length > 0 || lifetimeStudySeconds > 0 || subjects.length > 0;

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Personal Learning Portfolio"
          title={
            <>
              Profile <span className="text-[var(--ink-secondary)]">&amp; Record.</span>
            </>
          }
          subtitle="Your daily, weekly, subject-wise, and lifetime study record grounded in real activity."
          actions={
            <SegmentedTabs
              options={[
                { id: 'portfolio', label: 'Portfolio' },
                { id: 'settings', label: 'Settings' },
              ]}
              value={sectionTab}
              onChange={setSectionTab}
              layoutId="profile-section-tab"
              size="sm"
              ariaLabel="Profile view"
            />
          }
        />

        {(tasksError || historyError) && (
          <ErrorState
            title="Could not sync activity stats"
            description="Your task or study metrics failed to load. You can still manage your preferences."
            onRetry={() => {
              void refetchTasks();
              void refetchHistory();
            }}
          />
        )}

        {/* ═══ PROFILE HERO CARD ═══ */}
        <Card
          variant="carbon"
          className="relative overflow-hidden p-6 sm:p-7"
        >
          <div aria-hidden="true" className="bg-carbon-grid pointer-events-none absolute inset-0 opacity-70" />

          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[var(--panel-border-strong)] bg-[var(--panel-elevated)] font-display text-2xl font-semibold text-[var(--voltage)] shadow-[var(--shadow-card)] sm:h-20 sm:w-20">
                {safeAvatar ? (
                  <img src={safeAvatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  getInitials(profile?.name)
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-2xl font-semibold text-[var(--panel-ink)] sm:text-[28px]">
                    {profile?.name || 'Workspace'}
                  </h2>
                  {levelInfo.totalDone > 0 && (
                    <span className="inline-flex items-center rounded-[5px] bg-[var(--voltage)] px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-[var(--accent-fg)]">
                      Lv.{levelInfo.level}
                    </span>
                  )}
                </div>

                {profile?.status_message && (
                  <p className="mt-1 truncate text-sm text-[var(--panel-ink-secondary)]">
                    {profile.status_message}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tech text-[10.5px] tracking-[0.08em] text-[var(--panel-ink-muted)] uppercase">
                  {memberSince && <span>Member since {memberSince}</span>}
                  {levelInfo.totalDone > 0 && (
                    <span className="text-[var(--voltage)]">
                      {levelInfo.into}/{levelInfo.need} tasks to Lv.{levelInfo.level + 1}
                    </span>
                  )}
                </div>

                {levelInfo.totalDone > 0 && (
                  <div className="mt-2.5 max-w-[220px]">
                    <ProgressIndicator
                      value={xpPct}
                      customColor="var(--voltage)"
                      height="thin"
                      className="bg-[var(--panel-elevated)]"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:shrink-0">
              {[
                { label: 'Study Hours', value: formatDuration(lifetimeStudySeconds), accent: 'text-[var(--voltage)]' },
                { label: 'Completed', value: String(taskStats.done), accent: 'text-[var(--panel-ink)]' },
                { label: 'Streak', value: `${streak}d`, accent: 'text-[var(--panel-ink)]' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[9px] border border-[var(--panel-border)] bg-[var(--panel-surface)] px-3.5 py-3 text-center sm:min-w-[116px]"
                >
                  <div className={cn('font-mono-tech text-lg font-semibold tabular-nums sm:text-xl', stat.accent)}>
                    {stat.value}
                  </div>
                  <div className="mt-0.5 font-mono-tech text-[9.5px] tracking-[0.1em] text-[var(--panel-ink-muted)] uppercase">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {sectionTab === 'portfolio' ? (
          <div className="space-y-6">
            {/* Period Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[var(--ink)]">
                  Academic &amp; Study Record
                </h3>
                <p className="text-xs text-[var(--ink-secondary)]">
                  All figures reflect real recorded data across your account
                </p>
              </div>
              <SegmentedTabs
                options={[
                  { id: 'today', label: 'Today' },
                  { id: '7d', label: '7 Days' },
                  { id: '30d', label: '30 Days' },
                  { id: 'all', label: 'All Time' },
                ]}
                value={period}
                onChange={setPeriod}
                layoutId="profile-period-pill"
                size="sm"
                ariaLabel="Portfolio time period"
              />
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-28" />
                ))}
              </div>
            ) : !hasAnyData ? (
              <EmptyState
                icon={<GraduationCap className="h-5 w-5" />}
                title="Your learning portfolio is ready"
                description="Start tracking subjects in Study Studio or completing tasks on your board to populate daily, weekly, subject-wise, and lifetime records here."
              />
            ) : (
              <>
                {/* 8.2 Overview Statistics Grid */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <StatCard
                    label={`Study (${periodLabel})`}
                    value={formatDuration(periodStudySecs)}
                    sublabel={
                      period === '7d' && weekDeltaPct !== null
                        ? `${weekDeltaPct >= 0 ? '+' : ''}${weekDeltaPct}% vs. prior 7d`
                        : period === 'today' && dayDeltaPct !== null
                          ? `${dayDeltaPct >= 0 ? '+' : ''}${dayDeltaPct}% vs. yesterday`
                          : `${activeStudyDays} active study ${activeStudyDays === 1 ? 'day' : 'days'} total`
                    }
                    tone="carbon"
                    icon={<Clock className="h-4 w-4" />}
                  />
                  <StatCard
                    label={`Completed (${periodLabel})`}
                    value={periodDoneTasks}
                    sublabel={`${taskStats.total} created · ${taskStats.rate}% overall`}
                    tone="voltage"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                  />
                  <StatCard
                    label="Streak Record"
                    value={`${streak}d`}
                    sublabel={longestStreak > 0 ? `Longest recorded: ${longestStreak}d` : 'Complete a task today'}
                    tone="steel"
                    icon={<Flame className="h-4 w-4" />}
                  />
                  <StatCard
                    label="Best Study Day"
                    value={bestDay ? formatDuration(bestDay.seconds) : '—'}
                    sublabel={bestDay ? formatReadableDate(bestDay.date) : 'No study days yet'}
                    icon={<Target className="h-4 w-4" />}
                  />
                </div>

                {/* 8.3 Daily + 8.4 Weekly Study Overviews */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Daily Study Card */}
                  <Card className="p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                          Daily Study Overview
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
                          <span className="font-display text-3xl font-semibold tabular-nums text-[var(--ink)]">
                            {formatDuration(todayStudySecs)}
                          </span>
                          {dayDeltaPct !== null && (
                            <Badge variant={dayDeltaPct >= 0 ? 'voltage' : 'steel'}>
                              {dayDeltaPct >= 0 ? '+' : ''}{dayDeltaPct}% vs. yesterday
                            </Badge>
                          )}
                        </div>
                      </div>
                      <span className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1 font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                        {todaySubjectsStudied.length} {todaySubjectsStudied.length === 1 ? 'subject' : 'subjects'}
                      </span>
                    </div>

                    {todaySubjectsStudied.length === 0 ? (
                      <p className="mt-5 text-xs leading-relaxed text-[var(--ink-muted)]">
                        No study time logged today yet. Start a subject timer in Study Studio to track today&apos;s distribution.
                      </p>
                    ) : (
                      <div className="mt-5 space-y-3">
                        {todaySubjectsStudied.map((s) => {
                          const share =
                            todayStudySecs > 0 ? Math.round((s.liveSecs / todayStudySecs) * 100) : 0;
                          return (
                            <div key={s.id}>
                              <div className="mb-1 flex justify-between text-xs">
                                <span className="flex items-center gap-2 font-medium text-[var(--ink)]">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: s.color }}
                                  />
                                  {s.name}
                                </span>
                                <span className="font-mono-tech text-[var(--ink-secondary)]">
                                  {formatDuration(s.liveSecs)} · {share}%
                                </span>
                              </div>
                              <ProgressIndicator value={share} customColor={s.color} height="sm" />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>

                  {/* Weekly Study Card */}
                  <Card className="p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                          Weekly Study Overview (7 Days)
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
                          <span className="font-display text-3xl font-semibold tabular-nums text-[var(--ink)]">
                            {formatDuration(weekStudySecs)}
                          </span>
                          {weekDeltaPct !== null && (
                            <Badge variant={weekDeltaPct >= 0 ? 'voltage' : 'steel'}>
                              {weekDeltaPct >= 0 ? '+' : ''}{weekDeltaPct}% WoW
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right font-mono-tech text-[10.5px] text-[var(--ink-secondary)]">
                        <div>Avg {formatDuration(Math.round(weekStudySecs / 7))}/day</div>
                        {weeklyBestDay && (
                          <div className="text-[var(--ink)] font-medium">
                            Best {weeklyBestDay.label} ({formatDuration(weeklyBestDay.seconds)})
                          </div>
                        )}
                      </div>
                    </div>

                    {weekStudySecs === 0 ? (
                      <p className="mt-5 text-xs leading-relaxed text-[var(--ink-muted)]">
                        No study sessions logged across the past 7 days yet.
                      </p>
                    ) : (
                      <div className="mt-4 h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={weeklySeries}>
                            <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                            <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                            <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                            <Tooltip
                              contentStyle={EDITORIAL_TOOLTIP_STYLE}
                              labelStyle={EDITORIAL_TOOLTIP_LABEL_STYLE}
                              itemStyle={EDITORIAL_TOOLTIP_ITEM_STYLE}
                              cursor={EDITORIAL_BAR_CURSOR}
                            />
                            <Bar dataKey="minutes" name="Minutes" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </Card>
                </div>

                {/* 8.5 Subject-Wise Academic Showcase */}
                <Card className="p-5 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[var(--ink)]">
                        Subject Showcase
                      </h3>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Share and recorded durations ranked for {periodLabel.toLowerCase()}
                      </p>
                    </div>
                    <Badge variant="default">{subjectShowcase.length} tracked</Badge>
                  </div>

                  {subjectShowcase.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">
                      No subjects added or recorded yet. Add subjects in Study Studio to build your academic showcase.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                      {subjectShowcase.map((subj) => (
                        <div
                          key={subj.key}
                          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-secondary)]/35 p-4 transition-colors hover:border-[var(--border-strong)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-[var(--ink)]">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: subj.color }}
                              />
                              <span className="truncate">{subj.name}</span>
                            </span>
                            <span className="font-mono-tech text-xs font-semibold text-[var(--ink-secondary)]">
                              {subj.sharePct}%
                            </span>
                          </div>

                          <div className="mt-2.5 font-mono-tech text-xl font-medium tabular-nums text-[var(--ink)]">
                            {formatDuration(subj.periodSecs)}
                          </div>

                          <ProgressIndicator
                            value={subj.sharePct}
                            customColor={subj.color}
                            height="thin"
                            className="mt-2.5"
                          />

                          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-2.5 font-mono-tech text-[10px]">
                            <div>
                              <div className="text-[var(--ink-muted)] uppercase">Today</div>
                              <div className="text-[var(--ink-secondary)]">{formatDuration(subj.todaySecs)}</div>
                            </div>
                            <div>
                              <div className="text-[var(--ink-muted)] uppercase">7 Days</div>
                              <div className="text-[var(--ink-secondary)]">{formatDuration(subj.weekSecs)}</div>
                            </div>
                            <div>
                              <div className="text-[var(--ink-muted)] uppercase">Total</div>
                              <div className="text-[var(--ink-secondary)]">{formatDuration(subj.allTimeSecs)}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* 8.6 Lifetime Record Heatmap + 8.7 Task Productivity */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Task Productivity */}
                  <Card className="p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl font-semibold text-[var(--ink)]">
                          Task Productivity
                        </h3>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          Completion counts strictly use actual completion timestamps
                        </p>
                      </div>
                      <TrendingUp className="h-4 w-4 text-[var(--ink-secondary)]" />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                      <Card variant="inset" className="p-3">
                        <div className="font-mono-tech text-lg font-semibold tabular-nums text-[var(--ink)]">
                          {taskStats.doneToday}
                        </div>
                        <div className="font-mono-tech text-[9.5px] text-[var(--ink-muted)] uppercase">
                          Done Today
                        </div>
                      </Card>
                      <Card variant="inset" className="p-3">
                        <div className="font-mono-tech text-lg font-semibold tabular-nums text-[var(--ink)]">
                          {taskStats.doneThisWeek}
                        </div>
                        <div className="font-mono-tech text-[9.5px] text-[var(--ink-muted)] uppercase">
                          Done 7D
                        </div>
                      </Card>
                      <Card variant="inset" className="p-3">
                        <div className="font-mono-tech text-lg font-semibold tabular-nums text-[var(--ink-secondary)]">
                          {taskStats.pending}
                        </div>
                        <div className="font-mono-tech text-[9.5px] text-[var(--ink-muted)] uppercase">
                          Pending
                        </div>
                      </Card>
                    </div>

                    {taskStats.doneWithTimestamp > 0 && (
                      <div className="mt-4 h-36 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={taskStats.completionTrend}>
                            <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                            <XAxis dataKey="label" stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} />
                            <YAxis stroke="var(--ink-muted)" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                            <Tooltip
                              contentStyle={EDITORIAL_TOOLTIP_STYLE}
                              labelStyle={EDITORIAL_TOOLTIP_LABEL_STYLE}
                              itemStyle={EDITORIAL_TOOLTIP_ITEM_STYLE}
                              cursor={EDITORIAL_BAR_CURSOR}
                            />
                            <Bar dataKey="completed" name="Completed" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                      {taskStats.categories
                        .filter((c) => c.total > 0)
                        .map((cat) => (
                          <div key={cat.id}>
                            <div className="mb-1 flex justify-between text-xs font-medium">
                              <CategoryBadgeContent category={cat.id} />
                              <span className="font-mono-tech text-[var(--ink-secondary)]">
                                {cat.done}/{cat.total} ({cat.pct}%)
                              </span>
                            </div>
                            <ProgressIndicator value={cat.pct} customColor={cat.color} height="thin" />
                          </div>
                        ))}
                    </div>

                    {taskStats.total > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                        {taskStats.priorities.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface-secondary)]/55 px-2.5 py-1 font-mono-tech text-[10.5px] text-[var(--ink-secondary)]"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: p.color }}
                            />
                            {p.label}: {p.total}
                          </span>
                        ))}
                      </div>
                    )}
                  </Card>

                  {/* 56-Day Lifetime Activity Heatmap */}
                  <Card className="flex flex-col p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl font-semibold text-[var(--ink)]">
                          8-Week Activity Record
                        </h3>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          Daily intensity from recorded completions and study time
                        </p>
                      </div>
                      <CalendarDays className="h-4 w-4 text-[var(--ink-secondary)]" />
                    </div>

                    <div className="mt-5 grid grid-cols-14 gap-1.5">
                      {heatmap56.map((cell) => (
                        <div
                          key={cell.date}
                          title={`${cell.label}: ${cell.tasksCompleted} completed, ${formatDuration(cell.studySeconds)} studied`}
                          className={cn(
                            'aspect-square rounded-[4px] border border-transparent transition-transform hover:scale-110',
                            cell.date === today && 'border-[var(--primary)]',
                          )}
                          style={{ backgroundColor: `var(--heat-${cell.level})` }}
                        />
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-1.5 font-mono-tech text-[10px] text-[var(--ink-muted)]">
                      <span>Less</span>
                      {[0, 1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          className="h-2.5 w-2.5 rounded-[2px]"
                          style={{ backgroundColor: `var(--heat-${lvl})` }}
                        />
                      ))}
                      <span>More</span>
                    </div>

                    <div className="mt-auto grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4">
                      <div>
                        <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                          Active Study Days
                        </div>
                        <div className="mt-0.5 font-mono-tech text-lg font-semibold text-[var(--ink)]">
                          {activeStudyDays}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                          Lifetime Tasks
                        </div>
                        <div className="mt-0.5 font-mono-tech text-lg font-semibold text-[var(--ink)]">
                          {taskStats.done}/{taskStats.total}
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Milestones */}
                <Card className="p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[var(--ink)]">
                        Milestones
                      </h3>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Unlocked automatically from verified tasks, streaks, and recorded study hours
                      </p>
                    </div>
                    <Badge variant="voltage">
                      {milestones.filter((m) => m.earned).length}/{milestones.length} earned
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {milestones.map((ach) => {
                      const Icon = ach.Icon;
                      return (
                        <div
                          key={ach.name}
                          className={cn(
                            'flex items-center gap-3 rounded-[9px] border p-3.5 transition-colors',
                            ach.earned
                              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-secondary)]/35 opacity-60',
                          )}
                        >
                          <div
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border',
                              ach.earned
                                ? 'border-[var(--accent-fg)]/15 bg-[var(--voltage)] text-[var(--accent-fg)]'
                                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]',
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[var(--ink)]">{ach.name}</div>
                            <div className="truncate text-[11px] text-[var(--ink-secondary)]">{ach.desc}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </>
            )}
          </div>
        ) : (
          /* ═══ SETTINGS TAB ═══ */
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--ink-secondary)]" />
                <h3 className="font-display text-xl font-semibold">Profile Details</h3>
              </div>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <FormField label="Display name" htmlFor="prof-name">
                  <Input
                    id="prof-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={36}
                  />
                </FormField>
                <FormField label="Focus note / Status" htmlFor="prof-status">
                  <Input
                    id="prof-status"
                    value={statusMessage}
                    onChange={(e) => setStatusMessage(e.target.value)}
                    placeholder="e.g. Preparing for finals"
                    maxLength={80}
                  />
                </FormField>
                <FormField label="Avatar URL (https:// or http://)" htmlFor="prof-avatar">
                  <Input
                    id="prof-avatar"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://…"
                  />
                </FormField>
                <Button type="submit" className="w-full" loading={savingProfile}>
                  Save profile
                </Button>
              </form>
            </Card>

            <div className="space-y-6">
              <Card className="p-6">
                <h3 className="font-display text-xl font-semibold">Appearance</h3>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  Carbon dark mode, Soft Ivory light mode, or follow your system preference
                </p>
                <SegmentedTabs
                  options={[
                    { id: 'light', label: 'Light' },
                    { id: 'dark', label: 'Dark' },
                    { id: 'system', label: 'System' },
                  ]}
                  value={preference}
                  onChange={(pref) => setTheme(pref as ThemePreference)}
                  layoutId="profile-theme-pill"
                  ariaLabel="Theme preference"
                  className="mt-4 grid w-full grid-cols-3 [&>button]:text-center"
                />
              </Card>

              <Card className="p-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[var(--ink)]" />
                    <h3 className="font-display text-xl font-semibold">Account &amp; Security</h3>
                  </div>
                  <Badge variant="voltage">Google Sign-In</Badge>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Signed in as{' '}
                  <strong className="text-[var(--ink)]">{profile?.email || 'your Google account'}</strong>.
                  Your account uses passwordless Google sign-in.
                </p>

                <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                  <h4 className="font-mono-tech text-xs font-medium tracking-[0.12em] text-[var(--danger)] uppercase">
                    Danger Zone
                  </h4>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Permanently delete all tasks in your account. This cannot be undone.
                  </p>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    className="mt-3"
                    onClick={() => setConfirmClearTasks(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Clear all tasks
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={confirmClearTasks}
        onClose={() => setConfirmClearTasks(false)}
        title="Clear all tasks"
        description="This permanently deletes all of your tasks and cannot be undone."
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmClearTasks(false)}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={handleClearTasks}>
            Delete everything
          </Button>
        </div>
      </Dialog>
    </PageTransition>
  );
}
