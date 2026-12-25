import type { CSSProperties, ReactNode } from 'react';

export type IconName =
  | 'grid'
  | 'cpu'
  | 'ram'
  | 'code'
  | 'shield'
  | 'cooler'
  | 'sword'
  | 'coin'
  | 'terminal'
  | 'sound'
  | 'mute'
  | 'feed'
  | 'close'
  | 'bolt'
  | 'lock'
  | 'data'
  | 'warning'
  | 'check'
  | 'arrow'
  | 'clock'
  | 'target'
  | 'server';

const ICONS: Record<IconName, ReactNode> = {
  grid: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5" />
    </>
  ),
  cpu: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
      <rect x="9.5" y="9.5" width="5" height="5" />
      <path d="M9 6V3M12 6V3M15 6V3M9 21v-3M12 21v-3M15 21v-3M6 9H3M6 12H3M6 15H3M21 9h-3M21 12h-3M21 15h-3" />
    </>
  ),
  ram: (
    <>
      <rect x="4" y="7" width="16" height="10" rx="1.5" />
      <rect x="8" y="10" width="3" height="4" />
      <rect x="13" y="10" width="3" height="4" />
      <path d="M7 17v3M11 17v3M15 17v3" />
    </>
  ),
  code: (
    <>
      <polyline points="8 6 3 12 8 18" />
      <polyline points="16 6 21 12 16 18" />
      <path d="M13.5 5l-3 14" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v5.5c0 5-3.5 8.7-8 10-4.5-1.3-8-5-8-10V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </>
  ),
  cooler: (
    <>
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
      <path d="M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5M4 9.5L6.5 12 4 14.5M20 9.5L17.5 12 20 14.5" />
    </>
  ),
  sword: (
    <>
      <path d="M14.5 4H20v5.5L8.5 21 3 15.5z" />
      <path d="M5.5 13l5.5 5.5" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v9M14.8 9.4c-.6-.8-1.6-1.3-2.8-1.3-1.8 0-3 .9-3 2.3 0 2.9 5.6 1.8 5.6 4.5 0 1.2-1.2 2.1-2.8 2.1-1.3 0-2.4-.5-3-1.4" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2" />
      <polyline points="7 9.5 10.5 12.5 7 15.5" />
      <path d="M12.5 15.5h4.5" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9.5h4L13 5.5v13L8 14.5H4z" />
      <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h4L13 5.5v13L8 14.5H4z" />
      <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />
    </>
  ),
  feed: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M7 9h10M7 12.5h10M7 16h6" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  bolt: <path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 018 0v3" />
    </>
  ),
  data: (
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="3" />
      <path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" />
      <path d="M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.5L22 20.5H2z" />
      <path d="M12 9.5v5M12 17.5v.2" />
    </>
  ),
  check: <polyline points="4.5 12.5 9.5 17.5 19.5 6.5" />,
  arrow: (
    <>
      <path d="M4 12h16M14 6l6 6-6 6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <polyline points="12 7 12 12 15.5 14" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
      <circle cx="12" cy="12" r="1.5" />
    </>
  ),
  server: (
    <>
      <rect x="5.5" y="3" width="13" height="18" rx="2.5" />
      <path d="M9 7.75h6M9 12h6" />
      <circle cx="9.3" cy="16.6" r="0.6" />
      <circle cx="12.3" cy="16.6" r="0.6" />
    </>
  ),
};

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function Icon({ name, size = 20, className, style }: IconProps) {
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
