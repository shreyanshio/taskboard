import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  size?: number;
  tone?: 'on-forest' | 'on-paper' | 'auto';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * TASKBOARD brand mark: a structured architectural T-folio monogram
 * combining a planner board frame, ordered progress lines, and a
 * copper-ember completion bookmark notch.
 */
export function BrandLogoIcon({
  size = 30,
  tone = 'on-forest',
  className,
}: Pick<BrandMarkProps, 'size' | 'tone' | 'className'>) {
  const tileBg =
    tone === 'on-forest'
      ? '#213D30'
      : tone === 'on-paper'
        ? '#172D23'
        : 'var(--primary)';
  const tileBorder =
    tone === 'on-forest'
      ? 'rgba(163, 178, 158, 0.28)'
      : tone === 'on-paper'
        ? 'rgba(23, 45, 35, 0.14)'
        : 'var(--primary-border)';
  const barPrimary = '#FCFAF5';
  const barMuted = '#A3B29E';
  const emberAccent = '#CE845F';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9.5"
        fill={tileBg}
        stroke={tileBorder}
        strokeWidth="1.2"
      />
      {/* Top structured planner bar */}
      <rect x="8" y="9" width="20" height="4.2" rx="1.6" fill={barPrimary} />
      {/* Architectural T-stem representing the focus column */}
      <rect x="15.8" y="13" width="4.4" height="14" rx="1.6" fill={barPrimary} />
      {/* Left progress rule */}
      <rect x="8" y="17.2" width="5.2" height="2.4" rx="1.2" fill={barMuted} />
      <rect x="8" y="22.1" width="5.2" height="2.4" rx="1.2" fill={barMuted} fillOpacity="0.6" />
      {/* Right copper-ember completion notch */}
      <path
        d="M22.8 17.2C22.8 16.5373 23.3373 16 24 16H27C27.5523 16 28 16.4477 28 17V24.95C28 25.391 27.4926 25.6383 27.1459 25.3666L25.4 24L23.6541 25.3666C23.3074 25.6383 22.8 25.391 22.8 24.95V17.2Z"
        fill={emberAccent}
      />
    </svg>
  );
}

export function BrandMark({
  size = 30,
  tone = 'on-forest',
  showWordmark = true,
  subtitle,
  className,
}: BrandMarkProps) {
  const wordmarkColor =
    tone === 'on-forest'
      ? 'text-[#FCFAF5]'
      : tone === 'on-paper'
        ? 'text-[var(--ink)]'
        : 'text-[var(--ink)]';
  const subColor =
    tone === 'on-forest'
      ? 'text-[#A3B29E]'
      : tone === 'on-paper'
        ? 'text-[var(--ink-muted)]'
        : 'text-[var(--ink-muted)]';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <BrandLogoIcon size={size} tone={tone} />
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
            <span
              className={cn(
                'mt-1 font-mono-tech text-[9.5px] font-medium tracking-[0.16em] uppercase',
                subColor,
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
