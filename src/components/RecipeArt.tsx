import { useId, useMemo } from 'react';

const rand = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Top-down plate illustration for a recipe, drawn from its palette:
 * main colour (the Gac-coloured dish), a secondary tone and a garnish.
 */
export function PlateArt({ palette, seed = 1, label }: { palette: [string, string, string]; seed?: number; label: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [main, second, garnish] = palette;
  const path = useMemo(() => {
    // Wobbly closed curve (Catmull-Rom through n points, converted to cubic Béziers).
    const n = 9;
    const p = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const r = 60 + rand(seed * 10 + i) * 14;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
    let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const p0 = p[(i - 1 + n) % n];
      const p1 = p[i];
      const p2 = p[(i + 1) % n];
      const p3 = p[(i + 2) % n];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + 'Z';
  }, [seed]);
  const grains = useMemo(
    () => Array.from({ length: 70 }, (_, i) => ({ x: (rand(seed + i * 3.1) - 0.5) * 110, y: (rand(seed + i * 7.3) - 0.5) * 110, r: rand(i + seed) * 360 })),
    [seed],
  );
  const leaves = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ a: (i / 5) * Math.PI * 2 + seed, d: 30 + rand(i * 9 + seed) * 22 })), [seed]);
  return (
    <svg viewBox="-150 -110 300 220" role="img" aria-label={label} style={{ width: '100%', height: '100%' }} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`${id}-tbl`} cx="40%" cy="30%" r="90%">
          <stop offset="0" stopColor="#efeae3" />
          <stop offset="1" stopColor="#ddd5ca" />
        </radialGradient>
        <radialGradient id={`${id}-food`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d={path} />
        </clipPath>
        <filter id={`${id}-sh`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="3" dy="6" stdDeviation="6" floodColor="#1c1715" floodOpacity=".16" />
        </filter>
      </defs>
      <rect x="-150" y="-110" width="300" height="220" fill={`url(#${id}-tbl)`} />
      <g filter={`url(#${id}-sh)`}>
        <circle r="98" fill="#ffffff" />
        <circle r="84" fill="#f8f6f2" />
        <circle r="84" fill="none" stroke="#e3dfd8" strokeWidth="1.5" />
      </g>
      <path d={path} fill={main} />
      <g clipPath={`url(#${id}-clip)`}>
        {grains.map((g, i) => (
          <ellipse key={i} cx={g.x} cy={g.y} rx="5.5" ry="2.6" transform={`rotate(${g.r} ${g.x} ${g.y})`} fill={i % 3 === 0 ? second : '#000'} opacity={i % 3 === 0 ? 0.35 : 0.12} />
        ))}
      </g>
      <path d={path} fill={`url(#${id}-food)`} />
      {leaves.map((l, i) => (
        <path
          key={i}
          d="M0 0c6-8 18-8 24 0-6 8-18 8-24 0z"
          fill={garnish}
          transform={`translate(${Math.cos(l.a) * l.d} ${Math.sin(l.a) * l.d}) rotate(${(l.a * 180) / Math.PI + 40})`}
          opacity=".95"
        />
      ))}
      <circle cx="-118" cy="70" r="16" fill={second} opacity=".85" />
      <circle cx="-118" cy="70" r="16" fill={`url(#${id}-food)`} />
    </svg>
  );
}
