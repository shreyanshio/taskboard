import * as React from 'react';
import { CheckCircle2, Download, Share, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Tooltip } from '@/components/ui/Tooltip';
import { getInstallPlatformHint } from '@/lib/pwa';
import { cn } from '@/lib/utils';
import { usePwaStore } from '@/stores/pwa.store';

interface InstallPwaCardProps {
  variant?: 'compact' | 'settings' | 'inline-link';
  collapsed?: boolean;
  className?: string;
}

export function InstallPwaCard({
  variant = 'compact',
  collapsed = false,
  className,
}: InstallPwaCardProps) {
  const deferredPrompt = usePwaStore((s) => s.deferredPrompt);
  const isInstalled = usePwaStore((s) => s.isInstalled);
  const iosSafari = usePwaStore((s) => s.iosSafari);
  const installDismissed = usePwaStore((s) => s.installDismissed);
  const promptInstall = usePwaStore((s) => s.promptInstall);
  const dismissInstallPrompt = usePwaStore((s) => s.dismissInstallPrompt);

  const [iosGuideOpen, setIosGuideOpen] = React.useState(false);
  const [installing, setInstalling] = React.useState(false);

  const hint = getInstallPlatformHint({
    isInstalled,
    hasNativePrompt: Boolean(deferredPrompt),
    iosSafari,
  });

  const handleInstallClick = async () => {
    if (hint === 'ios-safari') {
      setIosGuideOpen(true);
      return;
    }
    if (hint !== 'native-prompt') return;
    setInstalling(true);
    try {
      const outcome = await promptInstall();
      if (outcome === 'dismissed') {
        dismissInstallPrompt();
      } else if (outcome === 'unavailable') {
        toast.info('Use your browser menu to install TASKBOARD.');
      }
    } finally {
      setInstalling(false);
    }
  };

  const iosDialog = (
    <Dialog
      open={iosGuideOpen}
      onClose={() => setIosGuideOpen(false)}
      title="Install TASKBOARD on iPhone or iPad"
      description="Safari installs web apps through the Share menu rather than a native prompt."
    >
      <ol className="space-y-3 text-sm text-[var(--ink-secondary)]">
        <li className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent-soft)] font-mono-tech text-xs font-semibold text-[var(--ink)]">
            1
          </span>
          <span>
            Tap the <strong className="text-[var(--ink)]">Share</strong> button{' '}
            <Share className="inline h-3.5 w-3.5 align-text-bottom text-[var(--ink)]" aria-hidden="true" />{' '}
            in Safari&apos;s toolbar.
          </span>
        </li>
        <li className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent-soft)] font-mono-tech text-xs font-semibold text-[var(--ink)]">
            2
          </span>
          <span>
            Scroll down and choose <strong className="text-[var(--ink)]">Add to Home Screen</strong>.
          </span>
        </li>
        <li className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent-soft)] font-mono-tech text-xs font-semibold text-[var(--ink)]">
            3
          </span>
          <span>
            Confirm <strong className="text-[var(--ink)]">Add</strong> to launch TASKBOARD in standalone mode.
          </span>
        </li>
      </ol>
      <div className="mt-5 flex justify-end">
        <Button type="button" onClick={() => setIosGuideOpen(false)}>
          Got it
        </Button>
      </div>
    </Dialog>
  );

  // Settings tab always displays accurate status (installed, native install, iOS guide, or unsupported)
  if (variant === 'settings') {
    return (
      <>
        <Card className={cn('p-6', className)}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[var(--ink)]" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold">Install App</h3>
            </div>
            {hint === 'installed' && (
              <Badge variant="voltage">
                <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                Installed
              </Badge>
            )}
          </div>

          {hint === 'installed' && (
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              TASKBOARD is already running as an installed app on this device.
            </p>
          )}

          {hint === 'native-prompt' && (
            <>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                Install TASKBOARD to launch it directly from your desktop or home screen in a standalone window.
              </p>
              <Button
                type="button"
                variant="voltage"
                size="sm"
                loading={installing}
                onClick={() => void handleInstallClick()}
                className="mt-4"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Install TASKBOARD
              </Button>
            </>
          )}

          {hint === 'ios-safari' && (
            <>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                On iOS Safari, open the <strong className="text-[var(--ink)]">Share</strong> menu and select{' '}
                <strong className="text-[var(--ink)]">Add to Home Screen</strong> to install TASKBOARD.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIosGuideOpen(true)}
                className="mt-4"
              >
                <Share className="h-3.5 w-3.5" aria-hidden="true" />
                How to add to Home Screen
              </Button>
            </>
          )}

          {hint === 'unsupported' && (
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              To install TASKBOARD as a standalone app, open it in Chrome, Microsoft Edge, or Safari on iOS and
              choose the browser&apos;s <strong className="text-[var(--ink)]">Install app</strong> or{' '}
              <strong className="text-[var(--ink)]">Add to Home Screen</strong> option.
            </p>
          )}
        </Card>
        {iosDialog}
      </>
    );
  }

  // Subtle compact / inline triggers hide cleanly when installed, unsupported, or dismissed recently
  if (hint === 'installed' || hint === 'unsupported' || installDismissed) {
    return null;
  }

  if (variant === 'inline-link') {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          aria-label={hint === 'ios-safari' ? 'How to install TASKBOARD on iOS' : 'Install TASKBOARD app'}
          className={cn(
            'inline-flex items-center gap-1.5 text-[var(--ink-secondary)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline',
            className,
          )}
        >
          {hint === 'ios-safari' ? (
            <Share className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : (
            <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
          )}
          <span>{hint === 'ios-safari' ? 'Add to Home Screen' : 'Install TASKBOARD'}</span>
        </button>
        {iosDialog}
      </>
    );
  }

  const label = hint === 'ios-safari' ? 'Add to Home Screen' : 'Install TASKBOARD';

  return (
    <>
      <Tooltip label={label} side="right" disabled={!collapsed} className="w-full justify-center">
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          aria-label={label}
          className={cn(
            'flex h-9 items-center justify-center gap-2 rounded-[8px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-medium text-[var(--ink)] transition-colors hover:brightness-95',
            collapsed ? 'mx-auto w-11 px-0' : 'w-full px-2.5',
            className,
          )}
        >
          {hint === 'ios-safari' ? (
            <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          {!collapsed && <span className="truncate">{label}</span>}
        </button>
      </Tooltip>
      {iosDialog}
    </>
  );
}
