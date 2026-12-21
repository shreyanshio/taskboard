import * as React from 'react';
import { Layers, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormField, Input } from '@/components/ui/Input';
import { SegmentedTabs, type TabOption } from '@/components/ui/SegmentedTabs';
import type { ThemePreference } from '@/stores/theme.store';

const THEME_OPTIONS: Array<TabOption<ThemePreference>> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

export interface ProfileSettingsTabProps {
  name: string;
  statusMessage: string;
  avatarUrl: string;
  savingProfile: boolean;
  email: string | null | undefined;
  themePreference: ThemePreference;
  onNameChange: (next: string) => void;
  onStatusChange: (next: string) => void;
  onAvatarChange: (next: string) => void;
  onThemeChange: (next: ThemePreference) => void;
  onSaveProfile: (e: React.FormEvent) => void;
  onRequestClearTasks: () => void;
}

export function ProfileSettingsTab({
  name,
  statusMessage,
  avatarUrl,
  savingProfile,
  email,
  themePreference,
  onNameChange,
  onStatusChange,
  onAvatarChange,
  onThemeChange,
  onSaveProfile,
  onRequestClearTasks,
}: ProfileSettingsTabProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--ink-secondary)]" />
          <h3 className="font-display text-xl font-semibold">Profile Details</h3>
        </div>
        <form onSubmit={onSaveProfile} className="space-y-4">
          <FormField label="Display name" htmlFor="prof-name">
            <Input
              id="prof-name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              maxLength={36}
            />
          </FormField>
          <FormField label="Focus note / Status" htmlFor="prof-status">
            <Input
              id="prof-status"
              value={statusMessage}
              onChange={(e) => onStatusChange(e.target.value)}
              placeholder="e.g. Preparing for finals"
              maxLength={80}
            />
          </FormField>
          <FormField label="Avatar URL (https://)" htmlFor="prof-avatar">
            <Input
              id="prof-avatar"
              value={avatarUrl}
              onChange={(e) => onAvatarChange(e.target.value)}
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
          <SegmentedTabs<ThemePreference>
            options={THEME_OPTIONS}
            value={themePreference}
            onChange={onThemeChange}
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
            <strong className="text-[var(--ink)]">{email || 'your Google account'}</strong>. Your
            account uses passwordless Google sign-in.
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
              onClick={onRequestClearTasks}
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear all tasks
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
