import { cn } from '@/lib/utils';

interface BrandMarkProps {
  size?: number;
  tone?: 'on-forest' | 'on-paper';
  showWordmark?: boolean;
  className?: string;
}

/**
 * TASKBOARD's signature mark: an open study folio with a copper bookmark.
 * The Syne wordmark deliberately contrasts with the Fraunces editorial
 * headings and DM Sans application UI.
 */
export function BrandMark({
  size = 30,
  tone = 'on-forest',
  showWordmark = true,
  className,
}: BrandMarkProps) {
  const isOnForest = tone === 'on-forest';
  const frontPage = isOnForest ? '#FBF9F3' : '#15251F';
  const backPage = isOnForest ? '#A8B69F' : '#718774';
  const pageLine = isOnForest ? '#253129' : '#F2EBDD';
  const mutedLine = isOnForest ? '#718774' : '#A8B69F';
  const wordmarkColor = isOnForest ? 'text-[#F2EBDD]' : 'text-[var(--ink)]';
  const wordmarkAccent = isOnForest ? '#D98B69' : 'var(--ember)';

  return (
    <span
      className={cn('inline-flex items-center gap-2.5 select-none', className)}
      role={showWordmark ? undefined : 'img'}
      aria-label={showWordmark ? undefined : 'TASKBOARD'}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* The two open pages form a quiet, recognizable folio silhouette. */}
        <path
          d="M5.5 11.2C9.7 8.9 14.8 9 19.3 11.4V30.2C14.7 27.9 9.7 27.8 5.5 30V11.2Z"
          fill={frontPage}
        />
        <path
          d="M20.7 11.4C25.2 9 30.3 8.9 34.5 11.2V30C30.3 27.8 25.3 27.9 20.7 30.2V11.4Z"
          fill={backPage}
        />
        <path
          d="M20 11.2V31.2"
          stroke={mutedLine}
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M9.2 16.2H15.5M9.2 20.3H15.5M24.5 16.2H30.8M24.5 20.3H29.2"
          stroke={pageLine}
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        {/* Copper bookmark: the one memorable detail in the mark. */}
        <path d="M27 4.4H33V14.2L30 12.1L27 14.2V4.4Z" fill="#C8795B" />
        <path
          d="M5.5 11.2C9.7 8.9 14.8 9 19.3 11.4M20.7 11.4C25.2 9 30.3 8.9 34.5 11.2"
          stroke={isOnForest ? '#DED9CD' : '#304038'}
          strokeOpacity="0.8"
          strokeWidth="0.8"
        />
      </svg>

      {showWordmark && (
        <span className={cn('brand-wordmark', wordmarkColor)} aria-label="TASKBOARD">
          <span className="brand-wordmark__task">TASK</span>
          <span className="brand-wordmark__board" style={{ color: wordmarkAccent }}>
            BOARD
          </span>
          <span className="brand-wordmark__period" style={{ color: '#C5A56B' }} aria-hidden="true">
            .
          </span>
        </span>
      )}
    </span>
  );
}
