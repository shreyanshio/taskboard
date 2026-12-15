import { cn } from '@/lib/utils';

interface BrandMarkProps {
  size?: number;
  tone?: 'on-forest' | 'on-paper';
  showWordmark?: boolean;
  className?: string;
}

export function BrandMark({
  size = 30,
  tone = 'on-forest',
  showWordmark = true,
  className,
}: BrandMarkProps) {
  const backSheet = tone === 'on-forest' ? '#263A30' : '#DED9CD';
  const frontSheet = tone === 'on-forest' ? '#FBF9F3' : '#15251F';
  const linePrimary = tone === 'on-forest' ? '#253129' : '#FBF9F3';
  const lineMuted = tone === 'on-forest' ? '#718774' : '#A8B69F';
  const wordmarkColor = tone === 'on-forest' ? 'text-[var(--sidebar-text)]' : 'text-[var(--ink)]';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="9" y="4" width="18" height="22" rx="2.5" fill={backSheet} />
        <rect x="5" y="6" width="18" height="22" rx="2.5" fill={frontSheet} />
        <path d="M16.5 6H20.5V12.5L18.5 11L16.5 12.5V6Z" fill="#C8795B" />
        <line
          x1="8.5"
          y1="14"
          x2="14.5"
          y2="14"
          stroke={linePrimary}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="8.5"
          y1="18.2"
          x2="18.5"
          y2="18.2"
          stroke={lineMuted}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="8.5"
          y1="22.4"
          x2="14.5"
          y2="22.4"
          stroke={lineMuted}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={cn(
            'font-ui text-sm font-bold tracking-[0.14em] uppercase',
            wordmarkColor,
          )}
        >
          TASKBOARD
        </span>
      )}
    </span>
  );
}
