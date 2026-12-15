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

  const achievements = [
    { Icon: Sprout, name: 'First Task', desc: 'Create your first task', earned: tasks.length >= 1 },
    { Icon: CheckCircle2, name: 'Getting Going', desc: 'Complete 5 tasks', earned: doneCount >= 5 },
    { Icon: Flame, name: 'On Fire', desc: '3-day completion streak', earned: streak >= 3 },
    { Icon: Dumbbell, name: 'Consistent', desc: '7-day completion streak', earned: streak >= 7 },
    { Icon: BookOpen, name: 'Scholar', desc: 'Log 1 hour of study', earned: lifetimeStudySeconds >= 3600 },
    { Icon: Pin, name: 'Organiser', desc: 'Pin an important task', earned: tasks.some((t) => t.pinned) },
    { Icon: Trophy, name: 'Power User', desc: 'Complete 50 tasks', earned: doneCount >= 50 },
    { Icon: GraduationCap, name: 'Dedicated', desc: 'Log 10 hours of study', earned: lifetimeStudySeconds >= 36000 },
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
      toast.success('Password updated securely');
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
        <div>
          <h1 className="font-display text-2xl font-extrabold">Profile &amp; Settings</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Customize your profile, theme, security, and view earned milestones.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
          <div className="space-y-6">
            <Card className="p-6 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-[image:var(--indigo-grad)] font-display text-2xl font-extrabold text-white">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  getInitials(profile?.name)
                )}
              </div>
              <h2 className="mt-3 font-display text-lg font-extrabold">{profile?.name}</h2>
              <p className="text-xs text-[var(--text-secondary)]">Member since {memberSince}</p>

              <div className="mt-4 flex items-center justify-center gap-2">
                <span className="rounded-full bg-[var(--mint-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--mint)]">
                  Level {levelInfo.level}
                </span>
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="h-full rounded-full bg-[var(--mint)]"
                    style={{ width: `${Math.round((levelInfo.into / levelInfo.need) * 100)}%` }}
                  />
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  {levelInfo.into}/{levelInfo.need}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Tasks', value: tasks.length },
                  { label: 'Done', value: doneCount },
                  { label: 'Streak', value: `${streak}d` },
                  { label: 'Study', value: `${Math.floor(lifetimeStudySeconds / 3600)}h` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 py-2.5"
                  >
                    <div className="font-display text-sm font-extrabold tabular-nums">{stat.value}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{stat.label}</div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSaveProfile} className="mt-6 space-y-3 text-left">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Display Name
                  </label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={36} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Status / Goal
                  </label>
                  <Input
                    value={statusMessage}
                    onChange={(e) => setStatusMessage(e.target.value)}
                    placeholder="e.g. Preparing for finals"
                    maxLength={80}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Avatar URL
                  </label>
                  <Input
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://…"
                  />
                </div>
                <Button type="submit" className="w-full" loading={savingProfile}>
                  Save Profile
                </Button>
              </form>
            </Card>

            <Card className="p-5">
              <h3 className="font-display text-sm font-bold">Theme Preference</h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(['dark', 'light', 'system'] as ThemePreference[]).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setTheme(pref)}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize transition-colors ${
                      preference === pref
                        ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo)]'
                        : 'border-[var(--border)] bg-[var(--elevated)] text-[var(--text-secondary)]'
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
              <h3 className="font-display text-base font-bold">Achievements</h3>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Unlocked automatically from your real tasks, streaks, and study hours
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {achievements.map((ach) => {
                  const Icon = ach.Icon;
                  return (
                    <div
                      key={ach.name}
                      className={`rounded-2xl border p-4 text-center ${
                        ach.earned
                          ? 'border-[var(--mint)]/50 bg-[var(--mint-soft)]/50'
                          : 'border-[var(--border)] bg-[var(--elevated)]/40 opacity-50'
                      }`}
                    >
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--mint)]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="mt-2.5 font-display text-sm font-bold">{ach.name}</div>
                      <div className="mt-1 text-xs text-[var(--text-secondary)]">{ach.desc}</div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--indigo)]" />
                <h3 className="font-display text-base font-bold">Security &amp; Password</h3>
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
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <div className="sm:col-span-3">
                  <Button type="submit" variant="secondary" loading={savingPw}>
                    Update Password
                  </Button>
                </div>
              </form>

              <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                <h4 className="font-display text-sm font-bold text-[var(--danger)]">Danger Zone</h4>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Permanently delete all of your tasks from the database.
                </p>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  className="mt-3"
                  onClick={() => setConfirmClearTasks(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear All Tasks
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Dialog
        open={confirmClearTasks}
        onClose={() => setConfirmClearTasks(false)}
        title="Clear All Tasks"
        description="This permanently deletes all of your tasks and cannot be undone."
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmClearTasks(false)}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={handleClearTasks}>
            Delete Everything
          </Button>
        </div>
      </Dialog>
    </PageTransition>
  );
}
