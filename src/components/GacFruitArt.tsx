import { useId, useMemo } from 'react';

// Deterministic pseudo-random so the fruit looks the same on every render.
const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

/** Bumpy spines on a Gac rind, laid out on a sunflower spiral. */
function useSpines(n: number, radius: number) {
  return useMemo(() => {
    const out: { x: number; y: number; r: number; shade: number }[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt((i + 0.5) / n) * radius;
      const a = i * golden;
      const edge = d / radius;
      out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 3.4 * (1 - edge * 0.45) + rand(i) * 0.8, shade: edge });
    }
    return out;
  }, [n, radius]);
}

export function GacWhole({ size = 220, className }: { size?: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const spines = useSpines(240, 86);
  return (
    <svg viewBox="-110 -125 220 240" width={size} height={size * (240 / 220)} className={className} role="img" aria-label="Whole Gac fruit">
      <defs>
        <radialGradient id={`${id}-sh`} cx="36%" cy="30%" r="80%" fx="36%" fy="30%">
          <stop offset="0" stopColor="#ffb06b" />
          <stop offset=".45" stopColor="#f2621f" />
          <stop offset="1" stopColor="#7a1a12" />
        </radialGradient>
      </defs>
      <ellipse cx="0" cy="0" rx="92" ry="100" fill={`url(#${id}-sh)`} />
      <g transform="scale(1 1.087)">
        {spines.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.shade > 0.8 ? '#a8331a' : '#ff9a52'} opacity={0.55 - s.shade * 0.3} />
        ))}
      </g>
      <path d="M0-98c2-10 8-16 16-18" stroke="#5d7a4f" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M14-114c10-8 24-8 32-2-10 2-20 6-28 10z" fill="#8db58f" />
    </svg>
  );
}

/** Cross-section: rind ring, crimson aril, seeds. Pieces exported for exploded views. */
export function GacRindRing({ id }: { id: string }) {
  return (
    <g>
      <circle r="100" fill={`url(#${id}-rind)`} />
      <circle r="84" fill="#ffcf8a" />
      <circle r="80" fill="#f7a35c" />
    </g>
  );
}
export function GacAril({ id }: { id: string }) {
  return <circle r="76" fill={`url(#${id}-aril)`} />;
}
export function GacSeeds() {
  const seeds = useMemo(() => {
    const out: { x: number; y: number; rot: number }[] = [];
    const rings = [
      { n: 6, d: 26 },
      { n: 11, d: 52 },
    ];
    rings.forEach((ring, k) => {
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + k * 0.3;
        out.push({ x: Math.cos(a) * ring.d, y: Math.sin(a) * ring.d, rot: (a * 180) / Math.PI + 90 });
      }
    });
    return out;
  }, []);
  return (
    <g>
      {seeds.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.rot})`}>
          <ellipse rx="7.5" ry="11" fill="#1c0e0b" />
          <path d="M-6 0c3-2 9-2 12 0M-5 -5c3-1.5 7-1.5 10 0M-5 5c3 1.5 7 1.5 10 0" stroke="#4a2b24" strokeWidth="1" fill="none" />
          <ellipse cx="-2" cy="-4" rx="2" ry="3" fill="#fff" opacity=".18" />
        </g>
      ))}
    </g>
  );
}
export function GacDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-rind`}>
        <stop offset=".78" stopColor="#ff8b3d" />
        <stop offset=".93" stopColor="#e2541c" />
        <stop offset="1" stopColor="#9c2a14" />
      </radialGradient>
      <radialGradient id={`${id}-aril`}>
        <stop offset="0" stopColor="#ff4a52" />
        <stop offset=".7" stopColor="#c8202f" />
        <stop offset="1" stopColor="#8c1222" />
      </radialGradient>
    </defs>
  );
}

export function GacHalf({ size = 220, className }: { size?: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="-105 -105 210 210" width={size} height={size} className={className} role="img" aria-label="Gac fruit cut in half showing red aril and black seeds">
      <GacDefs id={id} />
      <GacRindRing id={id} />
      <GacAril id={id} />
      <GacSeeds />
    </svg>
  );
}
