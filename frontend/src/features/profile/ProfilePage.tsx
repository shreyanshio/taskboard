import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  BookOpen,
  CheckCircle2,
  Dumbbell,
  Flame,
  GraduationCap,
  KeyRound,
  Pin,
  Sprout,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import {
  computeLevel,
  computeStreak,
  queryKeys,
  useStudyHistoryQuery,
  useTasksQuery,
} from '@/hooks/useTaskBoardData';
import { authService } from '@/services/auth.service';
import { profileService } from '@/services/profile.service';
import { tasksService } from '@/services/tasks.service';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useThemeStore, type ThemePreference } from '@/stores/theme.store';
import { getInitials } from '@/lib/utils';
import { todayDateKey } from '@/lib/date';

export function ProfilePage() {
  const qc = useQueryClient();
  const { profile, setProfile } = useAuthStore();
  const { preference, setTheme } = useThemeStore();
  const { getTodayTotalSeconds } = useStudyStore();
  const { data: tasks = [] } = useTasksQuery();
  const { data: history = [] } = useStudyHistoryQuery();

  const [name, setName] = React.useState(profile?.name ?? '');
  const [statusMessage, setStatusMessage] = React.useState(profile?.status_message ?? '');
  const [avatarUrl, setAvatarUrl] = React.useState(profile?.avatar_url ?? '');
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [savingPw, setSavingPw] = React.useState(false);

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
    setSavingProfile(true);
    try {
      const updated = await profileService.updateMe({
        name: name.trim() || profile?.name,
        status_message: statusMessage.trim(),
        avatar_url: avatarUrl.trim() || undefined,
      });
      setProfile(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!profile?.email) {
      toast.error('Account email unavailable');
      return;
    }
    setSavingPw(true);
    try {
      await authService.login({ email: profile.email, password: currentPassword });
      await authService.updatePassword(newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update password');
    } finally {
      setSavingPw(false);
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
    : '—';

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="border-b border-[var(--border)] pb-5">
          <p className="font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
            Academic Journal &amp; Account
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-[var(--ink)]">
            Profile <em className="italic">&amp; Settings.</em>
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[370px_1fr]">
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--forest)] font-editorial text-xl text-[#FBF9F3]">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    getInitials(profile?.name)
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-editorial text-xl font-medium">{profile?.name}</h2>
                  <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    Member since {memberSince}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="ochre">Lv.{levelInfo.level}</Badge>
                    <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                      {levelInfo.into}/{levelInfo.need} to next
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-4 divide-x divide-[var(--border-subtle)] rounded-[9px] border border-[var(--border)] bg-[var(--surface-secondary)]/45 py-2.5 text-center">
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

              <form onSubmit={handleSaveProfile} className="mt-6 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                    Display name
                  </label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={36} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                    Focus note / Status
                  </label>
                  <Input
                    value={statusMessage}
                    onChange={(e) => setStatusMessage(e.target.value)}
                    placeholder="e.g. Preparing for finals"
                    maxLength={80}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
                    Avatar URL
                  </label>
                  <Input
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://…"
                  />
                </div>
                <Button type="submit" className="w-full" loading={savingProfile}>
                  Save profile
                </Button>
              </form>
            </Card>

            <Card className="p-5">
              <h3 className="font-editorial text-lg font-medium">Appearance</h3>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Warm paper light mode, deep forest dark mode, or system default
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(['light', 'dark', 'system'] as ThemePreference[]).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setTheme(pref)}
                    className={`rounded-[8px] border py-2 font-mono-tech text-xs font-medium capitalize transition-colors ${
                      preference === pref
                        ? 'border-[var(--forest)] bg-[var(--forest)] text-[#FBF9F3]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {pref}
                  </button>
                ))}
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <h3 className="font-editorial text-lg font-medium">Milestones</h3>
              <p className="mb-4 text-xs text-[var(--ink-secondary)]">
                Derived from your completed tasks, streaks, and recorded study hours
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {milestones.map((ach) => {
                  const Icon = ach.Icon;
                  return (
                    <div
                      key={ach.name}
                      className={`flex items-center gap-3.5 rounded-[10px] border p-3.5 ${
                        ach.earned
                          ? 'border-[var(--ochre)]/50 bg-[var(--ochre-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface-secondary)]/35 opacity-55'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border ${
                          ach.earned
                            ? 'border-[var(--ochre)]/45 bg-[var(--surface)] text-[var(--ochre)]'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]'
                        }`}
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
              <div className="mb-4 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--moss)]" />
                <h3 className="font-editorial text-lg font-medium">Security</h3>
              </div>
              <form onSubmit={handlePasswordChange} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  type="password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="New password (min 6)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <div className="sm:col-span-3">
                  <Button type="submit" variant="secondary" loading={savingPw}>
                    Update password
                  </Button>
                </div>
              </form>

              <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                <h4 className="font-mono-tech text-xs font-medium tracking-[0.12em] text-[var(--danger)] uppercase">
                  Danger Zone
                </h4>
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
