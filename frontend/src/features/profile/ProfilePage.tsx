import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  BookOpen,
  CheckCircle2,
  Dumbbell,
  Flame,
  GraduationCap,
  Pin,
  ShieldCheck,
  Sprout,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { sanitizeImageUrl } from '@/lib/url';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/Input';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Dialog } from '@/components/ui/Dialog';
import {
  computeLevel,
  computeStreak,
  queryKeys,
  useStudyHistoryQuery,
  useTasksQuery,
} from '@/hooks/useTaskBoardData';
import { profileService } from '@/services/profile.service';
import { tasksService } from '@/services/tasks.service';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useThemeStore, type ThemePreference } from '@/stores/theme.store';
import { cn, getInitials } from '@/lib/utils';
import { todayDateKey } from '@/lib/date';

export function ProfilePage() {
  const qc = useQueryClient();
  const { profile, setProfile } = useAuthStore();
  const { preference, setTheme } = useThemeStore();
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);
  const { data: tasks = [], isError: tasksError, refetch: refetchTasks } = useTasksQuery();
  const { data: history = [], isError: historyError, refetch: refetchHistory } = useStudyHistoryQuery();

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

  const levelInfo = React.useMemo(() => computeLevel(tasks), [tasks]);
  const streak = React.useMemo(() => computeStreak(tasks), [tasks]);
  const doneCount = tasks.filter((t) => t.done).length;

  const today = todayDateKey();
  const lifetimeStudySeconds = React.useMemo(() => {
    let total = 0;
    for (const row of history) {
      if (row.date === today) continue;
      total +=
        row.total_secs ??
        Object.values(row.subjects || {}).reduce((a, s) => a + (s.secs || 0), 0);
    }
    return total + getTodayTotalSeconds();
  }, [history, today, getTodayTotalSeconds]);

  const milestones = [
    { Icon: Sprout, name: 'First Entry', desc: 'Create your first task', earned: tasks.length >= 1 },
    { Icon: CheckCircle2, name: 'Steady Pace', desc: 'Complete 5 tasks', earned: doneCount >= 5 },
    { Icon: Flame, name: 'Three-Day Cadence', desc: '3-day completion streak', earned: streak >= 3 },
    { Icon: Dumbbell, name: 'Weeklong Habit', desc: '7-day completion streak', earned: streak >= 7 },
    { Icon: BookOpen, name: 'First Hour', desc: 'Log 1 hour of study', earned: lifetimeStudySeconds >= 3600 },
    { Icon: Pin, name: 'Curator', desc: 'Pin an important task', earned: tasks.some((t) => t.pinned) },
    { Icon: Trophy, name: 'Fifty Completed', desc: 'Complete 50 tasks', earned: doneCount >= 50 },
    { Icon: GraduationCap, name: 'Ten Hours Logged', desc: 'Log 10 hours of study', earned: lifetimeStudySeconds >= 36000 },
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar && !sanitizeImageUrl(trimmedAvatar)) {
      toast.error('Avatar URL must start with https:// or http://');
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

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Academic Journal & Account"
          title={
            <>
              Profile <em className="italic">&amp; Settings.</em>
            </>
          }
        />

        {(tasksError || historyError) && (
          <ErrorState
            title="Could not sync activity stats"
            description="Your task or study metrics failed to load. You can still manage your preferences below."
            onRetry={() => {
              void refetchTasks();
              void refetchHistory();
            }}
          />
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-[var(--forest-deep)] font-editorial text-xl text-[#FCFAF5]">
                  {sanitizeImageUrl(profile?.avatar_url) ? (
                    <img src={sanitizeImageUrl(profile?.avatar_url)!} alt="" className="h-full w-full object-cover" />
                  ) : (
                    getInitials(profile?.name)
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-editorial text-xl font-normal">{profile?.name || 'Workspace'}</h2>
                  {memberSince && (
                    <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                      Member since {memberSince}
                    </p>
                  )}

                  {levelInfo.totalDone > 0 && (
                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant="ochre">Lv.{levelInfo.level}</Badge>
                      <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                        {levelInfo.into}/{levelInfo.need} to next
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {(tasks.length > 0 || lifetimeStudySeconds > 0) && (
                <div className="mt-5 grid grid-cols-4 divide-x divide-[var(--border-subtle)] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-secondary)]/55 py-2.5 text-center">
                  {[
                    { label: 'Tasks', value: tasks.length },
                    { label: 'Done', value: doneCount },
                    { label: 'Streak', value: `${streak}d` },
                    { label: 'Study', value: `${Math.floor(lifetimeStudySeconds / 3600)}h` },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <div className="font-mono-tech text-sm font-semibold">{stat.value}</div>
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="mt-6 space-y-3.5">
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
                <FormField label="Avatar URL" htmlFor="prof-avatar">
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

            <Card className="p-5">
              <h2 className="font-editorial text-lg font-normal">Appearance</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Warm paper light mode, deep forest dark mode, or system default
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
                className="mt-3 grid w-full grid-cols-3 [&>button]:text-center"
              />
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="font-editorial text-lg font-normal">Milestones</h2>
              <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                Unlocked automatically from completed tasks, streaks, and recorded study hours
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {milestones.map((ach) => {
                  const Icon = ach.Icon;
                  return (
                    <div
                      key={ach.name}
                      className={cn(
                        'flex items-center gap-3.5 rounded-[11px] border p-3.5 transition-colors',
                        ach.earned
                          ? 'border-[var(--ochre)]/50 bg-[var(--ochre-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface-secondary)]/35 opacity-60',
                      )}
                    >
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border',
                          ach.earned
                            ? 'border-[var(--ochre)]/45 bg-[var(--surface)] text-[var(--ochre)]'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--ink)]">{ach.name}</div>
                        <div className="text-xs text-[var(--ink-secondary)]">{ach.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--moss)]" />
                  <h2 className="font-editorial text-lg font-normal">Account &amp; Security</h2>
                </div>
                <Badge variant="moss">Google OAuth</Badge>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                Signed in as <strong className="text-[var(--ink)]">{profile?.email || 'your Google account'}</strong>.
                Authentication is managed through Google OAuth and Supabase PKCE sessions.
              </p>

              <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                <h3 className="font-mono-tech text-xs font-medium tracking-[0.12em] text-[var(--danger)] uppercase">
                  Danger Zone
                </h3>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  Permanently delete all tasks in your account.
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
