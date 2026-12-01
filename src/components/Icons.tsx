import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base = (props: P) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
  ...props,
});

export const IconSearch = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>);
export const IconUser = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2" /></svg>);
export const IconBag = (p: P) => (<svg {...base(p)}><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>);
export const IconPlus = (p: P) => (<svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>);
export const IconMinus = (p: P) => (<svg {...base(p)}><path d="M5 12h14" /></svg>);
export const IconCheck = (p: P) => (<svg {...base(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconClose = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const IconArrow = (p: P) => (<svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IconArrowLeft = (p: P) => (<svg {...base(p)}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>);
export const IconMenu = (p: P) => (<svg {...base(p)}><path d="M4 8h16M4 16h16" /></svg>);
export const IconStar = (p: P) => (<svg {...base({ ...p, fill: 'currentColor', stroke: 'none' })}><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" /></svg>);
export const IconTruck = (p: P) => (<svg {...base(p)}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.6" /><circle cx="17" cy="18" r="1.6" /></svg>);
export const IconShield = (p: P) => (<svg {...base(p)}><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" /><path d="m9 12 2 2 4-4" /></svg>);
export const IconLeaf = (p: P) => (<svg {...base(p)}><path d="M4 20c8 0 14-6 14-16C8 4 4 10 4 20z" /><path d="M4 20l8-8" /></svg>);
export const IconReturn = (p: P) => (<svg {...base(p)}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>);
export const IconLock = (p: P) => (<svg {...base(p)}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const IconSpark = (p: P) => (<svg {...base(p)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>);
export const IconQr = (p: P) => (<svg {...base(p)}><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" /></svg>);
export const IconChat = (p: P) => (<svg {...base(p)}><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z" /></svg>);
export const IconEye = (p: P) => (<svg {...base(p)}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></svg>);
export const IconSun = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>);
export const IconBolt = (p: P) => (<svg {...base(p)}><path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z" /></svg>);
export const IconDrop = (p: P) => (<svg {...base(p)}><path d="M12 3.5s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z" /></svg>);
export const IconPan = (p: P) => (<svg {...base(p)}><path d="M3 12h13a0 0 0 0 1 0 0 5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM16 12l5-2" /><path d="M7 8c0-1 1-1 1-2M11 8c0-1 1-1 1-2" /></svg>);
export const IconGift = (p: P) => (<svg {...base(p)}><rect x="4" y="9" width="16" height="11" rx="1.5" /><path d="M3 9h18M12 9v11M12 9c-2.5 0-4.5-1-4.5-2.7S9.6 4 12 9c2.4-5 4.5-4.4 4.5-2.7S14.5 9 12 9z" /></svg>);
export const IconClock = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>);
export const IconUsers = (p: P) => (<svg {...base(p)}><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c1.1-3 3.6-4.5 6.5-4.5s5.4 1.5 6.5 4.5" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18.2 15.3c1.5.7 2.6 2 3.3 4.2" /></svg>);
export const IconMail = (p: P) => (<svg {...base(p)}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>);
export const IconPin = (p: P) => (<svg {...base(p)}><path d="M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>);
export const IconGrab = (p: P) => (<svg {...base(p)}><path d="M8 11V6.5a1.5 1.5 0 0 1 3 0V11M11 10V5a1.5 1.5 0 0 1 3 0v5M14 10V6.5a1.5 1.5 0 0 1 3 0V13c0 4-2.5 7-6 7-2.7 0-4.2-1.4-5.6-3.6L4 14a1.5 1.5 0 0 1 2.4-1.8L8 14" /></svg>);

/** Ruvia mark: a halved Gac fruit (rind ring, aril, seeds) with a vine leaf. */
export const GacMark = (p: P) => (
  <svg viewBox="0 0 64 64" aria-hidden focusable="false" {...p}>
    <circle cx="32" cy="35" r="25" fill="#ff8b3d" />
    <circle cx="32" cy="35" r="17.5" fill="#be1e32" />
    <g fill="#130a09">
      <ellipse cx="32" cy="26" rx="2.6" ry="3.8" />
      <ellipse cx="40.5" cy="32" rx="2.6" ry="3.8" transform="rotate(70 40.5 32)" />
      <ellipse cx="37.5" cy="42" rx="2.6" ry="3.8" transform="rotate(140 37.5 42)" />
      <ellipse cx="26.5" cy="42" rx="2.6" ry="3.8" transform="rotate(-140 26.5 42)" />
      <ellipse cx="23.5" cy="32" rx="2.6" ry="3.8" transform="rotate(-70 23.5 32)" />
    </g>
    <path d="M33 10.5c3.5-6.5 11-7.5 14-5.5-5.3.8-9.5 3.6-11.8 7.4z" fill="#8db58f" />
  </svg>
);
export const IconPause = (p: P) => (<svg {...base({ ...p, fill: 'currentColor', stroke: 'none' })}><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>);
export const IconPlay = (p: P) => (<svg {...base({ ...p, fill: 'currentColor', stroke: 'none' })}><path d="M7 4.8v14.4a1 1 0 0 0 1.5.9l11.4-7.2a1 1 0 0 0 0-1.7L8.5 3.9A1 1 0 0 0 7 4.8z" /></svg>);
