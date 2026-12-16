import { cn } from '@/lib/utils';

interface BrandMarkProps {
  size?: number;
  tone?: 'on-forest' | 'on-paper';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export function BrandMark({
  size = 30,
  tone = 'on-forest',
  showWordmark = true,
  subtitle,
  className,
}: BrandMarkProps) {
  const backSheet = tone === 'on-forest' ? '#29493A' : '#DED9CD';
  const frontSheet = tone === 'on-forest' ? '#FCFAF5' : '#192F25';
  const linePrimary = tone === 'on-forest' ? '#243028' : '#FCFAF5';
  const lineMuted = tone === 'on-forest' ? '#6D786E' : '#A5B29F';
  const wordmarkColor = tone === 'on-forest' ? 'text-[var(--sidebar-text)]' : 'text-[var(--ink)]';
  const subColor = tone === 'on-forest' ? 'text-[var(--sidebar-text-muted)]' : 'text-[var(--ink-muted)]';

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
        <rect x="9.5" y="3.5" width="18" height="22" rx="3" fill={backSheet} />
        <rect x="4.5" y="6.5" width="18" height="22" rx="3" fill={frontSheet} />
        <path d="M16 6.5H20V13.2L18 11.7L16 13.2V6.5Z" fill="#B87554" />
        <line
          x1="8.2"
          y1="14.5"
          x2="13.8"
          y2="14.5"
          stroke={linePrimary}
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <line
          x1="8.2"
          y1="18.6"
          x2="18.2"
          y2="18.6"
          stroke={lineMuted}
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <line
          x1="8.2"
          y1="22.7"
          x2="14.2"
          y2="22.7"
          stroke={lineMuted}
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-brand text-[14.5px] font-bold tracking-[0.14em] uppercase',
              wordmarkColor,
            )}
          >
            TASKBOARD
          </span>
          {subtitle && (
            <span className={cn('mt-0.5 font-mono-tech text-[9.5px] tracking-[0.14em] uppercase', subColor)}>
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
