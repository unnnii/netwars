import type { CSSProperties, ReactNode } from 'react';

export function ViewHead({
  eyebrow,
  title,
  sub,
  children,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  children?: ReactNode;
}) {
  return (
    <header className="view-head">
      <div className="view-head-main">
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="view-title">{title}</h1>
        {sub && <p className="view-sub">{sub}</p>}
      </div>
      {children && <div className="view-head-side">{children}</div>}
    </header>
  );
}

/**
 * Terminal panel: hairline frame, tiny label row, optional bracket ticks.
 * Used everywhere a bordered module is needed (map dock, upgrades, defence…).
 */
export function Panel({
  label,
  title,
  right,
  className = '',
  bodyClassName = '',
  children,
}: {
  label: string;
  title: string;
  right?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={`panel ${className}`}>
      <header className="panel-head">
        <div className="panel-heading">
          <span className="panel-label">{label}</span>
          <h3 className="panel-title">{title}</h3>
        </div>
        {right && <div className="panel-right">{right}</div>}
      </header>
      <div className={`panel-body ${bodyClassName}`}>{children}</div>
    </section>
  );
}

/** Slim header strip for upgrade cards that carry their own layout. */
export function PanelHead({
  label,
  title,
  right,
}: {
  label: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <header className="panel-head panel-head-mini">
      <div className="panel-heading">
        <span className="panel-label">{label}</span>
        <span className="panel-title">{title}</span>
      </div>
      {right && <div className="panel-right">{right}</div>}
    </header>
  );
}

export function MiniStat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: 'ink' | 'good' | 'warn' | 'bad' | 'dim';
}) {
  return (
    <div className={`mini-stat ${tone ? `tone-${tone}` : ''}`}>
      <small>{label}</small>
      <b>{value}</b>
      {sub && <em>{sub}</em>}
    </div>
  );
}

/** Segmented meter — the reference's tiny tick-bar readout. */
export function SegBar({
  pct,
  tone = '',
  segments = 14,
  label,
}: {
  pct: number;
  tone?: '' | 'good' | 'warn' | 'bad';
  segments?: number;
  label?: string;
}) {
  const safe = Math.max(0, Math.min(1, Number.isFinite(pct) ? pct : 0));
  const on = Math.round(safe * segments);
  return (
    <span className={`seg-bar ${tone ? `seg-${tone}` : ''}`} role="img" aria-label={label ?? `${Math.round(safe * 100)}%`}>
      {Array.from({ length: segments }, (_, i) => (
        <i key={i} className={i < on ? 'on' : ''} />
      ))}
    </span>
  );
}

export function Sigil({
  char = '?',
  size = 'md',
  className = '',
}: {
  char?: string;
  hue?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  return (
    <span
      className={`sigil sigil-${size} ${className}`}
      style={{ '--sigil-turn': `${((char || '?').charCodeAt(0) % 7) - 3}deg` } as CSSProperties}
      aria-hidden="true"
    >
      <span>{char}</span>
    </span>
  );
}
