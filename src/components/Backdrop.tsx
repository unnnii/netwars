import type { ReactNode } from 'react';
import type { ViewId } from '../game/types';

const ART: Record<ViewId, ReactNode> = {
  rig: (
    <>
      <rect x="96" y="96" width="408" height="408" rx="42" />
      <rect x="246" y="200" width="108" height="108" rx="12" />
      <rect x="278" y="232" width="44" height="44" rx="6" />
      <path d="M246 254H150M354 254H450M300 200V140M300 308V368" />
      <path d="M150 254V160H190M150 254V348H190M450 254V160H410M450 254V348H410" />
      <circle cx="120" cy="120" r="7" />
      <circle cx="480" cy="120" r="7" />
      <circle cx="120" cy="480" r="7" />
      <circle cx="480" cy="480" r="7" />
      <path d="M140 140h40M420 140h40M140 460h40M420 460h40" strokeDasharray="2 10" />
    </>
  ),
  network: (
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
  ops: (
    <>
      <rect x="92" y="120" width="416" height="360" rx="30" />
      <path d="M92 176h416" />
      <circle cx="128" cy="148" r="4" />
      <circle cx="146" cy="148" r="4" />
      <circle cx="164" cy="148" r="4" />
      <path d="M138 232l26 24-26 24M184 280h76" />
      <path d="M138 346h64M232 346h96M358 346h58" strokeDasharray="2 10" />
      <path d="M138 400h120M290 400h90" strokeDasharray="2 10" />
      <path d="M346 252l36 22-36 22" />
    </>
  ),
  market: (
    <>
      <path d="M120 150l86-44 86 44-86 44z" />
      <path d="M120 240l86-44 86 44-86 44z" />
      <path d="M120 330l86-44 86 44-86 44z" />
      <path d="M330 190l86-44 86 44-86 44z" />
      <path d="M330 280l86-44 86 44-86 44z" />
      <path d="M330 370l86-44 86 44-86 44z" />
      <circle cx="300" cy="300" r="256" strokeDasharray="2 10" />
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
