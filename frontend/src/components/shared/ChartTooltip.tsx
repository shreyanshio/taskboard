import type { CSSProperties } from 'react';

export const EDITORIAL_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: 'var(--elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: '10px',
  boxShadow: 'var(--shadow-popover)',
  fontSize: '12px',
  fontFamily: 'IBM Plex Mono, monospace',
  color: 'var(--ink)',
  padding: '8px 11px',
};

export const EDITORIAL_TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: 'var(--ink)',
  fontWeight: 600,
  marginBottom: '4px',
};

export const EDITORIAL_TOOLTIP_ITEM_STYLE: CSSProperties = {
  color: 'var(--ink-secondary)',
  padding: '1px 0',
};

export const EDITORIAL_BAR_CURSOR = {
  fill: 'var(--chart-cursor)',
};

export const EDITORIAL_AREA_CURSOR = {
  stroke: 'var(--border-strong)',
  strokeWidth: 1,
};

export const EDITORIAL_ACTIVE_DOT = {
  r: 4,
  fill: 'var(--chart-1)',
  stroke: 'var(--surface)',
  strokeWidth: 2,
};
