import * as React from 'react';
import { Github, Star } from 'lucide-react';
import { UpdatesList } from '@/components/about/UpdatesList';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageTransition } from '@/components/shared/PageTransition';
import { Card } from '@/components/ui/Card';
import {
  APP_UPDATES,
  DEVELOPER_AVATAR_ALT,
  DEVELOPER_AVATAR_URL,
  DEVELOPER_DESCRIPTION,
  DEVELOPER_NAME,
  DEVELOPER_REPO_URL,
  DEVELOPER_ROLE,
} from '@/lib/about';
import { sanitizeImageUrl } from '@/lib/url';
import { getInitials } from '@/lib/utils';

export function AboutUpdatesPage() {
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  const safeAvatarUrl = React.useMemo(
    () => sanitizeImageUrl(DEVELOPER_AVATAR_URL),
    [],
  );
  const showAvatarImage = Boolean(safeAvatarUrl && !avatarFailed);
  const initials = getInitials(DEVELOPER_NAME);

  return (
    <PageTransition>
      <div className="min-w-0 space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow="Developer & Releases"
          title="ABOUT & UPDATES"
          subtitle="Meet the developer behind TASKBOARD and stay connected with the latest improvements."
        />

        <div className="mx-auto w-full min-w-0 max-w-[640px] space-y-8 sm:space-y-10">
          {/* Centered Developer Profile Card + GitHub Actions */}
          <div className="min-w-0">
            <Card className="min-w-0 p-6 text-center sm:p-10">
              <div className="mx-auto flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--surface-secondary)] sm:h-24 sm:w-24">
                {showAvatarImage ? (
                  <img
                    src={safeAvatarUrl!}
                    alt={DEVELOPER_AVATAR_ALT}
                    width={96}
                    height={96}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <span
                    role="img"
                    aria-label={DEVELOPER_AVATAR_ALT}
                    className="font-display text-2xl font-semibold tracking-[-0.01em] text-[var(--ink)] select-none sm:text-[26px]"
                  >
                    {initials}
                  </span>
                )}
              </div>

              <h2 className="mt-5 font-display text-[23px] leading-[1.15] font-semibold tracking-[-0.015em] text-[var(--ink)] break-words sm:text-[28px]">
                {DEVELOPER_NAME}
              </h2>

              <p className="mt-2 font-mono-tech text-[11px] font-medium tracking-[0.12em] text-[var(--ink-secondary)] uppercase">
                {DEVELOPER_ROLE}
              </p>

              <p className="mx-auto mt-3.5 max-w-md font-ui text-sm leading-relaxed text-[var(--ink-secondary)] break-words sm:mt-4">
                {DEVELOPER_DESCRIPTION}
              </p>
            </Card>

            <div
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
              aria-label="TASKBOARD GitHub actions"
            >
              <a
                href={DEVELOPER_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View Source Code on GitHub (opens in a new tab)"
                className="inline-flex min-h-[46px] w-full touch-manipulation items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 font-ui text-[13.5px] font-medium text-[var(--ink)] shadow-[var(--shadow-xs)] transition-[background-color,border-color,box-shadow,transform,color] duration-150 ease-out hover:border-[var(--border-strong)] hover:bg-[var(--elevated-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] sm:h-11 sm:min-h-[44px]"
              >
                <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>View Source Code</span>
              </a>

              <a
                href={DEVELOPER_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Star on GitHub (opens in a new tab)"
                className="inline-flex min-h-[46px] w-full touch-manipulation items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--primary-border)] bg-[var(--primary)] px-4 font-ui text-[13.5px] font-semibold text-[var(--primary-fg)] shadow-[var(--shadow-xs)] transition-[background-color,border-color,box-shadow,transform,opacity] duration-150 ease-out hover:bg-[var(--primary-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] sm:h-11 sm:min-h-[44px]"
              >
                <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Star on GitHub</span>
                <Star className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Dedicated What's New / Updates Section */}
          <UpdatesList entries={APP_UPDATES} />
        </div>
      </div>
    </PageTransition>
  );
}
