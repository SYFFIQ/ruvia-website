import { useId, type CSSProperties, type ReactNode } from 'react';
import type { VisualKind } from '../data/products';
import { photosFor } from '../data/photos';

// Packaging illustrations drawn in SVG, used where a product has no photo
// (src/data/photos.ts). Each pack shares one light model: a cylindrical
// shade overlay + a glass highlight.

const C = { seed: '#130a09', husk: '#2a1916', aril: '#be1e32', rind: '#ff8b3d', pith: '#f5e6d8', leaf: '#8db58f' };

const LABEL: Record<VisualKind, string> = {
  juice: 'Passion Blend', latte: 'Plant Latte', powder: 'Nano Powder', shot: 'PURE', gummies: 'Gummies', scrub: 'Seed Scrub',
  sunscreen: 'SPF 50', serum: 'Serum', cream: 'Water Cream', paste: 'Fruit Paste', chili: 'Chili Sauce', ketchup: 'Ketchup',
};

function Brand({ x, y, color = C.seed, size = 6.5 }: { x: number; y: number; color?: string; size?: number }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontFamily="Unbounded, sans-serif" fontWeight={500} fontSize={size * 1.15} letterSpacing={-0.2} fill={color}>
      Ruvia
    </text>
  );
}
function Name({ x, y, children, color = C.seed, size = 9.5 }: { x: number; y: number; children: ReactNode; color?: string; size?: number }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontFamily="Onest, sans-serif" fontWeight={650} fontSize={size} fill={color}>
      {children}
    </text>
  );
}
function MiniMark({ cx, cy, r = 5 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={C.rind} />
      <circle cx={cx} cy={cy} r={r * 0.62} fill={C.aril} />
    </g>
  );
}

function Pack({ kind, id }: { kind: VisualKind; id: string }) {
  const cyl = `url(#${id}-cyl)`;
  const liquid = `url(#${id}-liq)`;
  const amber = `url(#${id}-amb)`;
  switch (kind) {
    case 'juice': {
      const body = 'M84 42h32v16c0 8 22 14 22 34v124a10 10 0 0 1-10 10H72a10 10 0 0 1-10-10V92c0-20 22-26 22-34z';
      return (
        <g>
          <path d={body} fill={liquid} />
          <path d={body} fill={cyl} />
          <rect x="82" y="22" width="36" height="22" rx="4" fill={C.husk} />
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={85 + i * 5.5} y="24" width="2" height="18" fill="#000" opacity=".25" />)}
          <rect x="62" y="126" width="76" height="62" fill={C.pith} />
          <MiniMark cx={100} cy={143} />
          <Brand x={100} y={161} />
          <Name x={100} y={176} size={8.5}>Passion Blend</Name>
          <rect x="68" y="98" width="5" height="114" rx="2.5" fill="#fff" opacity=".28" />
        </g>
      );
    }
    case 'latte':
      return (
        <g>
          <clipPath id={`${id}-can`}><rect x="64" y="48" width="72" height="180" rx="12" /></clipPath>
          <rect x="64" y="48" width="72" height="180" rx="12" fill={C.pith} />
          <g clipPath={`url(#${id}-can)`}>
            <path d="M60 150c16-10 30 8 46-2s24-10 34-4v90H60z" fill={C.rind} />
            <path d="M60 176c16-10 30 8 46-2s24-10 34-4v64H60z" fill={C.aril} opacity=".9" />
          </g>
          <rect x="64" y="48" width="72" height="180" rx="12" fill={cyl} />
          <ellipse cx="100" cy="50" rx="35" ry="6" fill="#d6c3b2" />
          <rect x="92" y="46" width="16" height="5" rx="2.5" fill="#a8968a" />
          <Brand x={100} y={92} />
          <Name x={100} y={110} size={11}>Plant</Name>
          <Name x={100} y={123} size={11}>Latte</Name>
          <text x="100" y="138" textAnchor="middle" fontFamily="Onest, sans-serif" fontSize="6.5" fill={C.husk}>oat · caffeine-free</text>
        </g>
      );
    case 'powder': {
      const body = 'M54 50h92l7 162q0 16-16 16H63q-16 0-16-16z';
      return (
        <g>
          <path d={body} fill={C.husk} />
          <path d={body} fill={cyl} opacity=".8" />
          <rect x="54" y="50" width="92" height="14" fill="#1a0e0c" />
          <path d="M54 72h92" stroke="#000" strokeOpacity=".45" strokeWidth="2" />
          <path d="M54 72h92" stroke="#fff" strokeOpacity=".08" strokeWidth="1" transform="translate(0 2)" />
          <circle cx="146" cy="57" r="3" fill={C.seed} />
          <Brand x={100} y={100} color={C.pith} size={8} />
          <Name x={100} y={118} color={C.rind} size={11}>Nano Powder</Name>
          <rect x="72" y="134" width="56" height="62" rx="28" fill={C.rind} />
          {Array.from({ length: 26 }).map((_, i) => (
            <circle key={i} cx={78 + ((i * 37) % 44)} cy={140 + ((i * 23) % 52)} r={0.9} fill={C.aril} opacity=".7" />
          ))}
          <rect x="72" y="134" width="56" height="62" rx="28" fill="none" stroke="#fff" strokeOpacity=".25" />
          <text x="100" y="214" textAnchor="middle" fontFamily="Onest, sans-serif" fontSize="7" fill={C.pith} opacity=".7">100 g · freeze-dried</text>
        </g>
      );
    }
    case 'shot': {
      const vial = (x: number, y: number, s: number, k: number) => (
        <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
          <rect x="0" y="22" width="34" height="98" rx="9" fill={amber} />
          <rect x="0" y="22" width="34" height="98" rx="9" fill={cyl} />
          <rect x="5" y="4" width="24" height="20" rx="4" fill={C.husk} />
          <rect x="0" y="58" width="34" height="40" fill={C.pith} />
          <text x="17" y="76" textAnchor="middle" fontFamily="Unbounded, sans-serif" fontWeight="600" fontSize="7.4" fill={C.aril}>PURE</text>
          <text x="17" y="88" textAnchor="middle" fontFamily="Onest, sans-serif" fontSize="5.4" fill={C.seed}>50 ml</text>
          <rect x="4" y="30" width="3.5" height="80" rx="1.7" fill="#fff" opacity=".3" />
        </g>
      );
      return <g>{[vial(40, 96, 0.92, 0), vial(126, 96, 0.92, 1), vial(79, 70, 1.25, 2)]}</g>;
    }
    case 'gummies':
      return (
        <g>
          <rect x="52" y="96" width="96" height="132" rx="20" fill={C.pith} />
          <rect x="52" y="96" width="96" height="132" rx="20" fill={cyl} />
          <rect x="56" y="70" width="88" height="32" rx="8" fill={C.aril} />
          {Array.from({ length: 12 }).map((_, i) => <rect key={i} x={60 + i * 7} y="73" width="2" height="26" fill="#000" opacity=".18" />)}
          <rect x="52" y="128" width="96" height="66" fill={C.seed} />
          <Brand x={100} y={148} color={C.pith} size={7.5} />
          <Name x={100} y={166} color={C.rind} size={12}>Gummies</Name>
          <text x="100" y="182" textAnchor="middle" fontFamily="Onest, sans-serif" fontSize="6.5" fill={C.pith} opacity=".75">beta-carotene + zinc</text>
          <g>
            <path d="M34 214c0-8 6-12 12-12s12 4 12 12-5 12-12 12-12-4-12-12z" fill={C.rind} />
            <path d="M152 218c0-6 5-10 10-10s10 4 10 10-5 10-10 10-10-4-10-10z" fill={C.aril} />
            <ellipse cx="40" cy="209" rx="4" ry="2" fill="#fff" opacity=".35" />
          </g>
        </g>
      );
    case 'scrub':
      return (
        <g>
          <rect x="42" y="152" width="116" height="76" rx="14" fill={C.pith} />
          <rect x="42" y="152" width="116" height="76" rx="14" fill={cyl} />
          <rect x="36" y="128" width="128" height="32" rx="11" fill={C.husk} />
          <rect x="36" y="128" width="128" height="32" rx="11" fill={cyl} opacity=".7" />
          <Brand x={100} y={184} size={7.5} />
          <Name x={100} y={202} size={11}>Seed Scrub</Name>
          <text x="100" y="216" textAnchor="middle" fontFamily="Onest, sans-serif" fontSize="6.5" fill={C.husk}>microplastic-free</text>
          {[[26, 222, 20], [170, 220, -30], [178, 228, 60]].map(([x, y, r], i) => (
            <ellipse key={i} cx={x} cy={y} rx="6" ry="4" fill={C.seed} stroke="#3b2420" transform={`rotate(${r} ${x} ${y})`} />
          ))}
        </g>
      );
    case 'sunscreen': {
      const tube = 'M62 34h76l-9 164H71z';
      return (
        <g>
          <path d={tube} fill={C.pith} />
          <path d={tube} fill={cyl} />
          <rect x="60" y="24" width="80" height="12" rx="2" fill="#d9c6b5" />
          {Array.from({ length: 13 }).map((_, i) => <rect key={i} x={63 + i * 6} y="25" width="1.5" height="10" fill="#000" opacity=".15" />)}
          <circle cx="100" cy="78" r="15" fill={C.rind} />
          <circle cx="100" cy="78" r="22" fill="none" stroke={C.rind} strokeOpacity=".4" strokeDasharray="2 4" />
          <text x="100" y="124" textAnchor="middle" fontFamily="Unbounded, sans-serif" fontWeight="500" fontSize="15" letterSpacing="-.8" fill={C.aril}>SPF 50</text>
          <Brand x={100} y={142} size={7} />
          <text x="100" y="156" textAnchor="middle" fontFamily="Onest, sans-serif" fontSize="6.5" fill={C.husk}>mineral · lycopene</text>
          <rect x="68" y="196" width="64" height="32" rx="10" fill={C.rind} />
          <rect x="68" y="196" width="64" height="32" rx="10" fill={cyl} opacity=".8" />
        </g>
      );
    }
    case 'serum':
      return (
        <g>
          <rect x="64" y="108" width="72" height="120" rx="16" fill={amber} />
          <rect x="64" y="108" width="72" height="120" rx="16" fill={cyl} />
          <rect x="84" y="90" width="32" height="22" rx="3" fill="#c9a36b" />
          <rect x="84" y="90" width="32" height="22" rx="3" fill={cyl} />
          <path d="M88 92V58c0-14 6-20 12-20s12 6 12 20v34z" fill={C.seed} />
          <path d="M93 86V60c0-8 3-12 5-13" stroke="#fff" strokeOpacity=".22" strokeWidth="3" strokeLinecap="round" fill="none" />
          <rect x="70" y="150" width="60" height="56" rx="4" fill={C.pith} />
          <MiniMark cx={100} cy={164} r={4.5} />
          <Brand x={100} y={180} size={6.5} />
          <Name x={100} y={196} size={10}>Serum</Name>
          <rect x="70" y="116" width="5" height="100" rx="2.5" fill="#fff" opacity=".25" />
        </g>
      );
    case 'cream':
      return (
        <g>
          <rect x="44" y="134" width="112" height="94" rx="14" fill={C.pith} />
          <path d="M44 196h112v18a14 14 0 0 1-14 14H58a14 14 0 0 1-14-14z" fill={C.rind} />
          <rect x="44" y="134" width="112" height="94" rx="14" fill={cyl} />
          <rect x="40" y="104" width="120" height="34" rx="8" fill="#cfc6bd" />
          <rect x="40" y="104" width="120" height="34" rx="8" fill={cyl} opacity=".8" />
          <rect x="40" y="132" width="120" height="4" fill={C.husk} opacity=".5" />
          <MiniMark cx={100} cy={152} r={4.5} />
          <Brand x={100} y={168} size={6.5} />
          <Name x={100} y={184} size={9}>Water Cream</Name>
          <text x="100" y="210" textAnchor="middle" fontFamily="Onest, sans-serif" fontWeight="600" fontSize="7" fill={C.seed}>50 g</text>
        </g>
      );
    case 'paste': {
      const pouch = 'M56 72q44-14 88 0l11 140q0 16-16 16H61q-16 0-16-16z';
      return (
        <g>
          <path d={pouch} fill={C.aril} />
          <path d={pouch} fill={cyl} />
          <rect x="91" y="50" width="18" height="22" fill={C.pith} />
          <rect x="85" y="28" width="30" height="24" rx="6" fill={C.rind} />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={89 + i * 6.5} y="31" width="2" height="18" fill="#000" opacity=".18" />)}
          <rect x="66" y="118" width="68" height="78" rx="12" fill={C.pith} />
          <MiniMark cx={100} cy={136} />
          <Brand x={100} y={154} size={7} />
          <Name x={100} y={170} size={10}>Fruit</Name>
          <Name x={100} y={182} size={10}>Paste</Name>
          <path d="M64 92q6 60 2 118" stroke="#fff" strokeOpacity=".2" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      );
    }
    case 'chili': {
      const b = 'M76 70c0-10 12-16 12-26V32h24v12c0 10 12 16 12 26v146a12 12 0 0 1-12 12H88a12 12 0 0 1-12-12z';
      return (
        <g>
          <path d={b} fill="#d9381e" />
          <path d={b} fill={cyl} />
          <rect x="86" y="12" width="28" height="22" rx="5" fill={C.leaf} />
          <rect x="96" y="4" width="8" height="10" rx="3" fill={C.leaf} />
          <rect x="76" y="118" width="48" height="74" fill={C.pith} />
          <MiniMark cx={100} cy={134} r={4.5} />
          <Brand x={100} y={150} size={6} />
          <Name x={100} y={166} size={10}>Chili</Name>
          <Name x={100} y={178} size={10}>Sauce</Name>
          <rect x="80" y="76" width="4" height="138" rx="2" fill="#fff" opacity=".25" />
        </g>
      );
    }
    case 'ketchup': {
      const b = 'M60 44q40-18 80 0v138q0 16-16 18H76q-16-2-16-18z';
      return (
        <g>
          <path d={b} fill="#b3261e" />
          <path d={b} fill={cyl} />
          <rect x="68" y="194" width="64" height="34" rx="9" fill={C.pith} />
          <rect x="68" y="194" width="64" height="34" rx="9" fill={cyl} opacity=".7" />
          <rect x="64" y="92" width="72" height="66" rx="6" fill={C.pith} />
          <MiniMark cx={100} cy={108} />
          <Brand x={100} y={126} size={7} />
          <Name x={100} y={144} size={11}>Ketchup</Name>
          <path d="M68 56q-2 60 0 126" stroke="#fff" strokeOpacity=".22" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      );
    }
  }
}

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-cyl`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity=".5" />
        <stop offset=".16" stopColor="#fff" stopOpacity=".2" />
        <stop offset=".3" stopColor="#fff" stopOpacity=".04" />
        <stop offset=".7" stopColor="#000" stopOpacity=".08" />
        <stop offset="1" stopColor="#000" stopOpacity=".55" />
      </linearGradient>
      <linearGradient id={`${id}-liq`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#ffa25a" />
        <stop offset=".55" stopColor="#ff6a2a" />
        <stop offset="1" stopColor="#be1e32" />
      </linearGradient>
      <linearGradient id={`${id}-amb`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#e2482a" />
        <stop offset="1" stopColor="#8f1324" />
      </linearGradient>
    </defs>
  );
}

export function ProductVisual({ kind, bundle, title }: { kind: VisualKind; bundle?: VisualKind[]; title?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-_]/g, '');
  const kinds = bundle && bundle.length > 1 ? bundle : null;
  return (
    <svg viewBox="0 0 200 240" role="img" aria-label={title ?? LABEL[kind]} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
      <Defs id={id} />
      {kinds ? (
        kinds.map((k, i) => {
          const n = kinds.length;
          const w = n === 2 ? 128 : 104;
          const x = n === 2 ? [6, 66][i] : [-6, 48, 102][i];
          const y = n === 2 ? [40, 56][i] : [62, 40, 70][i];
          return (
            <svg key={k + i} x={x} y={y} width={w} height={w * 1.2} viewBox="0 0 200 240" overflow="visible">
              <Pack kind={k} id={id} />
            </svg>
          );
        })
      ) : (
        <Pack kind={kind} id={id} />
      )}
    </svg>
  );
}

/**
 * Product image on neutral stone. With a `slug` that has photos, it shows photo
 * number `view` (a close-up of the first one with `zoom`, or when there's no such photo);
 * otherwise the SVG pack with a soft floor shadow. No cursor light or glow.
 * `title` is the alt text ('' for decorative); without it, a photo describes itself.
 */
export function VisualFrame({
  kind,
  bundle,
  title,
  className = '',
  style,
  children,
  slug,
  view = 0,
  zoom = false,
  sizes = '(min-width: 992px) 25vw, 50vw',
  priority = false,
}: {
  kind: VisualKind;
  bundle?: VisualKind[];
  title?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  slug?: string;
  view?: number;
  zoom?: boolean;
  sizes?: string;
  priority?: boolean;
}) {
  const photos = photosFor(slug);
  const photo = photos[view] ?? photos[0];
  if (photo) {
    const closeup = zoom || (view > 0 && !photos[view]);
    return (
      <div className={`visual-frame has-photo ${closeup ? 'photo-closeup' : ''} ${className}`} style={style}>
        <img
          className="visual-photo"
          src={photo.src}
          srcSet={photo.srcSet}
          sizes={sizes}
          alt={title ?? photo.alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          draggable={false}
          style={{ objectPosition: photo.position, transformOrigin: closeup ? photo.focus : undefined }}
        />
        {children}
      </div>
    );
  }
  return (
    <div className={`visual-frame ${className}`} style={style}>
      <span className="visual-shadow" />
      <div className="visual-float">
        <ProductVisual kind={kind} bundle={bundle} title={title} />
      </div>
      {children}
    </div>
  );
}
