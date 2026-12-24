import type { ReactNode } from 'react';
import type { ViewId } from '../game/types';

const ART: Record<ViewId, ReactNode> = {
  home: (
    <>
      <circle cx="300" cy="300" r="282" />
      <circle cx="300" cy="300" r="222" strokeDasharray="2 10" />
      <circle cx="300" cy="300" r="162" />
      <rect x="232" y="232" width="136" height="136" rx="30" />
      <rect x="266" y="266" width="68" height="68" rx="14" />
      <path d="M264 232v-34M300 232v-34M336 232v-34M264 368v34M300 368v34M336 368v34M232 264h-34M232 300h-34M232 336h-34M368 264h34M368 300h34M368 336h34" />
    </>
  ),
  grid: (
    <>
      <circle cx="300" cy="300" r="256" />
      <ellipse cx="300" cy="300" rx="256" ry="96" />
      <ellipse cx="300" cy="300" rx="256" ry="180" />
      <ellipse cx="300" cy="300" rx="96" ry="256" />
      <ellipse cx="300" cy="300" rx="180" ry="256" />
      <path d="M300 44v512M44 300h512" strokeDasharray="2 10" />
      <circle cx="300" cy="300" r="14" />
      <circle cx="468" cy="170" r="7" />
      <circle cx="150" cy="420" r="7" />
      <circle cx="430" cy="452" r="7" />
      <circle cx="140" cy="180" r="7" />
    </>
  ),
  rig: (
    <>
      <path d="M300 168V86M282 86h36" />
      <circle cx="300" cy="70" r="12" />
      <rect x="212" y="168" width="176" height="360" rx="26" />
      <rect x="236" y="196" width="128" height="92" rx="12" />
      <path d="M256 214h88M256 232h56" />
      <path d="M244 330h112M244 356h112M244 382h112M244 408h112M244 434h112" />
      <circle cx="272" cy="480" r="9" />
      <path d="M300 480h48" />
      <path d="M176 226h-26v92h26M424 226h26v92h-26" />
      <path d="M176 448h-26v-70h26M424 448h26v-70h-26" />
    </>
  ),
  software: (
    <>
      <rect x="92" y="140" width="416" height="320" rx="30" />
      <path d="M92 196h416" />
      <circle cx="128" cy="168" r="4" />
      <circle cx="146" cy="168" r="4" />
      <circle cx="164" cy="168" r="4" />
      <path d="M138 262l26 24-26 24M184 310h76" />
      <path d="M138 380h64M226 380h96M346 380h58" strokeDasharray="2 10" />
      <path d="M346 286l36 22-36 22" />
      <path d="M118 430h364" strokeDasharray="2 10" />
    </>
  ),
  defense: (
    <>
      <path d="M300 56l180 62v186c0 122-86 198-180 240-94-42-180-118-180-240V118z" />
      <path d="M300 118l124 42v144c0 88-60 144-124 176-64-32-124-88-124-176V160z" />
      <circle cx="300" cy="282" r="48" />
      <path d="M280 284l15 16 27-36" />
      <path d="M300 330v62" />
      <path d="M120 452h-44M524 452h-44" strokeDasharray="2 10" />
    </>
  ),
};

export function Backdrop({ view }: { view: ViewId }) {
  return (
    <div className="bg-art" key={view}>
      <svg
        viewBox="0 0 600 600"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
      >
        {ART[view]}
      </svg>
    </div>
  );
}
