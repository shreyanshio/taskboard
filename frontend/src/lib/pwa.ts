export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export type InstallPlatformHint = 'installed' | 'native-prompt' | 'ios-safari' | 'unsupported';

const INSTALL_DISMISS_STORAGE_KEY = 'tb_pwa_install_dismissed_at';
const INSTALL_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Checks whether the app is already running as an installed standalone PWA
 * using display-mode media queries and Safari's legacy navigator.standalone flag.
 */
export function isStandaloneDisplayMode(win?: Window): boolean {
  const target = win ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) return false;
  try {
    if (
      typeof target.matchMedia === 'function' &&
      (target.matchMedia('(display-mode: standalone)').matches ||
        target.matchMedia('(display-mode: window-controls-overlay)').matches)
    ) {
      return true;
    }
    const nav = target.navigator as (Navigator & { standalone?: boolean }) | undefined;
    if (nav?.standalone === true) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Detects iOS / iPadOS Safari where beforeinstallprompt is not supported,
 * avoiding false native-install buttons and excluding non-Safari iOS browsers.
 */
export function isIosSafari(nav?: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  const target = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  if (!target) return false;
  const ua = target.userAgent || '';
  const platform = target.platform || '';
  const maxTouchPoints = Number(target.maxTouchPoints || 0);

  const isIosDevice =
    /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
  if (!isIosDevice) return false;

  const isNonSafariIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  const hasSafariToken = /Safari/i.test(ua) && /AppleWebKit/i.test(ua);
  return hasSafariToken && !isNonSafariIosBrowser;
}

export function getInstallPlatformHint(options: {
  isInstalled: boolean;
  hasNativePrompt: boolean;
  iosSafari: boolean;
}): InstallPlatformHint {
  if (options.isInstalled) return 'installed';
  if (options.hasNativePrompt) return 'native-prompt';
  if (options.iosSafari) return 'ios-safari';
  return 'unsupported';
}

export function isInstallDismissedRecently(nowMs = Date.now()): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(INSTALL_DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0) return false;
    return nowMs - ts < INSTALL_DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function markInstallDismissed(nowMs = Date.now()): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(INSTALL_DISMISS_STORAGE_KEY, String(nowMs));
  } catch {
    // ignore storage errors (e.g. private browsing restrictions)
  }
}

export function clearInstallDismissed(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(INSTALL_DISMISS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
