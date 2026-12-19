import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  size?: number;
  tone?: 'on-dark' | 'on-light' | 'auto';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * TASKBOARD brand mark: structured architectural T-monogram on Carbon
 * with crisp Soft Ivory bars, Steel guide lines, and a Voltage accent block.
 */
export function BrandLogoIcon({
  size = 30,
  tone = 'auto',
  className,
}: Pick<BrandMarkProps, 'size' | 'tone' | 'className'>) {
  const tileBg =
    tone === 'on-dark'
      ? '#1A2026'
      : tone === 'on-light'
        ? '#111418'
        : 'var(--carbon)';
  const tileBorder =
    tone === 'on-dark'
      ? '#303942'
      : tone === 'on-light'
        ? '#111418'
        : 'var(--border-strong)';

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
        rx="8"
        fill={tileBg}
        stroke={tileBorder}
        strokeWidth="1.25"
      />
      {/* Top structured planner bar */}
      <rect x="8" y="8.5" width="20" height="4.2" rx="1.2" fill="#F1F3ED" />
      {/* Architectural T-stem */}
      <rect x="15.8" y="12.5" width="4.4" height="15" rx="1.2" fill="#F1F3ED" />
      {/* Steel guide ticks */}
      <rect x="8" y="16.8" width="5.2" height="2.4" rx="1" fill="#69757F" />
      <rect x="8" y="21.8" width="5.2" height="2.4" rx="1" fill="#69757F" fillOpacity="0.6" />
      {/* Voltage focus block */}
      <rect x="22.8" y="16.2" width="5.2" height="11.3" rx="1.2" fill="#D6F25A" />
    </svg>
  );
}

export function BrandMark({
  size = 30,
  tone = 'auto',
  showWordmark = true,
  subtitle,
  className,
}: BrandMarkProps) {
  const wordmarkColor =
    tone === 'on-dark'
      ? 'text-[#F1F3ED]'
      : tone === 'on-light'
        ? 'text-[#111418]'
        : 'text-[var(--ink)]';
  const subColor =
    tone === 'on-dark'
      ? 'text-[#8E9AA4]'
      : tone === 'on-light'
        ? 'text-[#525D67]'
        : 'text-[var(--ink-muted)]';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <BrandLogoIcon size={size} tone={tone} />
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-brand text-[16px] font-bold tracking-[0px] uppercase',
              wordmarkColor,
            )}
          >
            TASKBOARD
          </span>
          {subtitle && (
            <span
              className={cn(
                'mt-1 font-mono-tech text-[9.5px] font-medium tracking-[0.12em] uppercase',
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
