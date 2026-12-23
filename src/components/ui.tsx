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
        <h1 className="view-title" data-text={title}>
          {title}
        </h1>
        {sub && <p className="view-sub">{sub}</p>}
      </div>
      {children && <div className="view-head-side">{children}</div>}
    </header>
  );
}

export function SectionHead({
  title,
  count,
  hint,
}: {
  title: string;
  count?: number;
  hint?: string;
}) {
  return (
    <div className="section-head">
      <h2>
        <span className="section-mark">▸</span>
        {title}
        {count !== undefined && <span className="section-count">{count}</span>}
      </h2>
      {hint && <span className="section-hint">{hint}</span>}
    </div>
  );
}

/**
 * OS-style window chrome (Grey Hack / terminal-desktop flavour).
 * `Win` is a full panel; `WinBar` alone lets cards re-use the title strip.
 */
export function WinBar({
  title,
  code,
  right,
  mini = false,
}: {
  title: string;
  code?: string;
  right?: ReactNode;
  mini?: boolean;
}) {
  return (
    <header className={`win-bar ${mini ? 'mini' : ''}`}>
      <span className="win-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="win-name">
        <b>{title}</b>
        {code && <em>{code}</em>}
      </span>
      {right && <span className="win-right">{right}</span>}
      <span className="win-ctrls" aria-hidden="true">
        <i className="min" />
        <i className="max" />
        <i className="close" />
      </span>
    </header>
  );
}

export function Win({
  title,
  code,
  accent,
  right,
  className = '',
  bodyClassName = '',
  children,
}: {
  title: string;
  code?: string;
  accent?: string;
  right?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`win panel ${className}`}
      style={accent ? ({ '--accent': accent } as CSSProperties) : undefined}
    >
      <WinBar title={title} code={code} right={right} />
      <div className={`win-body ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function MiniStat({
  label,
  value,
  tone,
  accent,
}: {
  label: string;
  value: ReactNode;
  tone?: 'data' | 'credit' | 'warn' | 'good' | 'bad';
  accent?: string;
}) {
  return (
    <div
      className={`mini-stat ${tone ? `tone-${tone}` : ''}`}
      style={accent ? ({ '--accent': accent } as CSSProperties) : undefined}
    >
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}

/** Cut-corner avatar used by targets, ops and probes. */
export function Sigil({
  char,
  hue,
  size = 'md',
  className = '',
}: {
  char: string;
  hue: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  return (
    <span
      className={`sigil sigil-${size} ${className}`}
      style={
        {
          '--s1': `hsl(${hue} 95% 62%)`,
          '--s2': `hsl(${(hue + 55) % 360} 90% 42%)`,
          '--glow': `hsl(${hue} 95% 60%)`,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span>{char}</span>
    </span>
  );
}
