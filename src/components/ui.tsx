import type { ReactNode } from 'react';

export interface StatItem {
  label: string;
  value: string;
  unit?: string;
}

/** Compact strip of headline numbers under a view's header. */
export function StatStrip({ items, label }: { items: StatItem[]; label?: string }) {
  return (
    <dl className="stat-strip" aria-label={label}>
      {items.map((item) => (
        <div key={item.label} className="stat">
          <dt>{item.label}</dt>
          <dd>
            {item.value}
            {item.unit && <small>{item.unit}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ViewHead({ label, meta }: { label: ReactNode; meta?: ReactNode }) {
  return (
    <header className="view-head">
      <span className="overline">{label}</span>
      {meta !== undefined && <span className="view-meta">{meta}</span>}
    </header>
  );
}

export function Sigil({ char, size = 'md' }: { char: string; size?: 'sm' | 'md' }) {
  return (
    <span className={`sigil sigil-${size}`} aria-hidden="true">
      {char}
    </span>
  );
}

export function Bar({ pct, dim = false, label }: { pct: number; dim?: boolean; label?: string }) {
  const clamped = Math.min(1, Math.max(0, pct));
  return (
    <span
      className={`bar ${dim ? 'is-dim' : ''}`}
      role={label ? 'progressbar' : 'presentation'}
      aria-label={label}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuenow={label ? Math.round(clamped * 100) : undefined}
    >
      <i style={{ width: `${clamped * 100}%` }} />
    </span>
  );
}
