import * as React from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { usePwaStore } from '@/stores/pwa.store';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Single root-mounted lifecycle manager for:
 * - Service worker registration (production builds only via vite-plugin-pwa)
 * - Prompted, safe app updates (never force-reloads automatically)
 * - Offline connection banner with explicit backend reachability check
 *
 * Does NOT intercept `beforeinstallprompt` or render any custom install UI so
 * browser-native installation promotion remains fully controlled by the browser.
 */
export function PwaLifecycle() {
  const isOnline = usePwaStore((s) => s.isOnline);
  const checkingConnection = usePwaStore((s) => s.checkingConnection);
  const setOnline = usePwaStore((s) => s.setOnline);
  const retryConnectivity = usePwaStore((s) => s.retryConnectivity);

  const [updateDismissed, setUpdateDismissed] = React.useState(false);
  const [applyingUpdate, setApplyingUpdate] = React.useState(false);
  const applyingRef = React.useRef(false);
  const swCleanupRef = React.useRef<(() => void) | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swCleanupRef.current?.();
      swCleanupRef.current = null;
      if (!registration) return;
      const checkForUpdate = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          void registration.update().catch(() => {
            // Ignore transient offline/update-check errors
          });
        }
      };
      const intervalId = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
      document.addEventListener('visibilitychange', checkForUpdate);
      swCleanupRef.current = () => {
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', checkForUpdate);
      };
    },
    onRegisterError() {
      // Silent graceful degradation — app continues working normally without SW
    },
  });

  React.useEffect(() => {
    return () => {
      swCleanupRef.current?.();
      swCleanupRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);

    const onOnline = () => {
      setOnline(true);
      void retryConnectivity();
    };

    const onOffline = () => {
      setOnline(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [retryConnectivity, setOnline]);

  React.useEffect(() => {
    if (needRefresh) {
      setUpdateDismissed(false);
    }
  }, [needRefresh]);

  const handleUpdateNow = async () => {
    if (applyingRef.current) return;
    applyingRef.current = true;
    setApplyingUpdate(true);
    try {
      await updateServiceWorker(true);
    } catch {
      applyingRef.current = false;
      setApplyingUpdate(false);
      toast.error('Could not apply update. Please reload when online.');
    }
  };

  const handleUpdateLater = () => {
    setUpdateDismissed(true);
    setNeedRefresh(false);
  };

  const showOfflineBanner = !isOnline;
  const showUpdateBanner = needRefresh && !updateDismissed;

  if (!showOfflineBanner && !showUpdateBanner) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[65] flex flex-col items-center gap-2 px-4 lg:right-5 lg:bottom-5 lg:left-auto lg:items-end lg:px-0"
      aria-live="polite"
    >
      {showOfflineBanner && (
        <div
          role="status"
          className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[10px] border border-[var(--panel-border-strong)] bg-[var(--panel-bg)] px-4 py-3 text-[var(--panel-ink)] shadow-[var(--shadow-elevated)]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-[var(--panel-elevated)] text-[var(--voltage)]">
            <WifiOff className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--panel-ink)]">Offline connection</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--panel-ink-secondary)]">
              Live account data and syncing require an internet connection.
            </p>
          </div>
          <Button
            type="button"
            variant="voltage"
            size="sm"
            loading={checkingConnection}
            onClick={async () => {
              const ok = await retryConnectivity();
              if (ok) {
                toast.success('Connection restored');
              }
            }}
          >
            Retry
          </Button>
        </div>
      )}

      {showUpdateBanner && (
        <div
          role="status"
          className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[10px] border border-[var(--accent-border)] bg-[var(--modal-bg)] px-4 py-3 text-[var(--ink)] shadow-[var(--shadow-elevated)]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-[var(--accent-soft)] text-[var(--ink)]">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--ink)]">Update available</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
              A newer version of TASKBOARD is ready to install.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="voltage"
              size="sm"
              loading={applyingUpdate}
              onClick={() => void handleUpdateNow()}
            >
              Update now
            </Button>
            <button
              type="button"
              onClick={handleUpdateLater}
              aria-label="Dismiss update notice"
              className="flex h-8 w-8 items-center justify-center rounded-[7px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--elevated-hover)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
