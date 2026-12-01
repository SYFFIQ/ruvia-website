import { useEffect, useRef, useState } from 'react';
import type Matter from 'matter-js';
import { useReducedMotion } from '../lib/env';
import { IconGrab } from './Icons';

// The six strongest facts already on the site (Gac Fruit 101, Farm-to-Bottle, About).
// The smaller claims (Vitamin C, zinc, dairy-free, microplastic-free) live on their product pages.
const FACTS = [
  { id: 'lyc', fact: 'Lycopene', value: 'up to 70× tomato' },
  { id: 'beta', fact: 'Beta-carotene', value: 'up to 10× carrot' },
  { id: 'keep', fact: 'Natural nutrients kept', value: 'up to 97%' },
  { id: 'e', fact: 'Vitamin E', value: 'from the aril' },
  { id: 'halal', fact: 'Ingredients', value: 'Halal' },
  { id: 'gap', fact: 'Farm', value: 'myGAP-certified' },
];

type Phase = 'assembled' | 'apart' | 'returning';

/**
 * A literal nutrition label. At rest it is still and readable. "Take it apart"
 * drops its rows with Matter.js physics (drag them around); "Put it back"
 * returns them in 400 ms. With reduced motion the rows jump to a still pile.
 */
export function NutrientPlayground() {
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const stop = useRef<(() => void) | null>(null);
  const run = useRef(0); // bumps on "Put it back" so a slow import can't restart physics
  const [phase, setPhase] = useState<Phase>('assembled');

  const els = () => rows.current.filter(Boolean) as HTMLLIElement[];

  const takeApart = async () => {
    const st = stage.current;
    if (!st || phase !== 'assembled') return;
    const sr = st.getBoundingClientRect();
    const W = st.clientWidth;
    const H = st.clientHeight;
    const homes = els().map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, w: r.width, h: r.height };
    });
    setPhase('apart');

    if (reduced) {
      const twoCols = W > 2 * homes[0].w + 48;
      els().forEach((el, i) => {
        const h = homes[i];
        const col = twoCols ? i % 2 : 0;
        const row = twoCols ? Math.floor(i / 2) : i;
        const tx = twoCols ? (col ? W * 0.74 : W * 0.26) : W / 2;
        const ty = H - 16 - h.h / 2 - row * (h.h + 6);
        el.style.transform = `translate(${tx - h.x}px, ${ty - h.y}px) rotate(${i % 2 ? 3 : -3}deg)`;
      });
      return;
    }

    // Matter.js loads only now, on the first press, so it never slows the first paint.
    const token = ++run.current;
    const M = (await import('matter-js')).default;
    if (token !== run.current) return;
    const { Engine, Bodies, Body, Composite, Constraint, Vector, Sleeping } = M;
    const eng = Engine.create({ gravity: { x: 0, y: 1, scale: 0.0012 }, enableSleeping: true });
    const T = 400;
    const walls = [
      Bodies.rectangle(W / 2, -T / 2, W + T * 2, T, { isStatic: true }),
      Bodies.rectangle(W / 2, H + T / 2, W + T * 2, T, { isStatic: true }),
      Bodies.rectangle(-T / 2, H / 2, T, H + T * 2, { isStatic: true }),
      Bodies.rectangle(W + T / 2, H / 2, T, H + T * 2, { isStatic: true }),
    ];
    const bodies = homes.map((h) => {
      const b = Bodies.rectangle(h.x, h.y, h.w, h.h, { restitution: 0.25, friction: 0.5, frictionAir: 0.012, density: 0.002, chamfer: { radius: 6 } });
      Body.setVelocity(b, { x: (Math.random() - 0.5) * 5, y: -1.5 - Math.random() * 2 });
      Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.08);
      return b;
    });
    Composite.add(eng.world, [...walls, ...bodies]);

    // Drag a row with a spring from the pointer to the point that was grabbed.
    let grab: { c: Matter.Constraint; i: number } | null = null;
    const local = (e: PointerEvent) => {
      const r = st.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const offs = els().map((el, i) => {
      const down = (e: PointerEvent) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const p = local(e);
        const b = bodies[i];
        Sleeping.set(b, false);
        const c = Constraint.create({ pointA: p, bodyB: b, pointB: Vector.rotate(Vector.sub(p, b.position), -b.angle), stiffness: 0.2, damping: 0.1, length: 0 });
        Composite.add(eng.world, c);
        grab = { c, i };
        el.classList.add('is-grabbed');
      };
      const move = (e: PointerEvent) => {
        if (grab?.i === i) grab.c.pointA = local(e);
      };
      const up = () => {
        if (grab?.i !== i) return;
        Composite.remove(eng.world, grab.c);
        el.classList.remove('is-grabbed');
        grab = null;
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      return () => {
        el.removeEventListener('pointerdown', down);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        el.classList.remove('is-grabbed');
      };
    });

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const step = 1000 / 60;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      acc += Math.min(now - last, 100);
      last = now;
      if (!grab && bodies.every((b) => b.isSleeping)) {
        acc = 0;
        return; // everything has come to rest: nothing moves until the next drag
      }
      while (acc >= step) {
        Engine.update(eng, step);
        acc -= step;
      }
      els().forEach((el, i) => {
        const b = bodies[i];
        el.style.transform = `translate(${b.position.x - homes[i].x}px, ${b.position.y - homes[i].y}px) rotate(${b.angle}rad)`;
      });
    };
    raf = requestAnimationFrame(loop);

    stop.current = () => {
      cancelAnimationFrame(raf);
      offs.forEach((off) => off());
      Composite.clear(eng.world, false);
      Engine.clear(eng);
    };
  };

  const putBack = () => {
    run.current++;
    stop.current?.();
    stop.current = null;
    setPhase(reduced ? 'assembled' : 'returning');
    if (reduced) els().forEach((el) => (el.style.transform = ''));
  };

  // Returning: the .is-home class adds a 400 ms transition, then the rows go home.
  useEffect(() => {
    if (phase !== 'returning') return;
    const raf = requestAnimationFrame(() => els().forEach((el) => (el.style.transform = '')));
    const t = window.setTimeout(() => setPhase('assembled'), 420);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [phase]);

  // A resize while apart would leave the walls in the wrong place: reassemble.
  useEffect(() => {
    if (phase !== 'apart') return;
    const st = stage.current;
    if (!st) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      putBack();
    });
    ro.observe(st);
    return () => ro.disconnect();
  });

  useEffect(() => () => stop.current?.(), []);

  const loose = phase !== 'assembled';
  return (
    <div>
      <div ref={stage} className="nlabel-stage" role="group" aria-label="Ruvia nutrition label">
        <div className={`nlabel ${loose ? 'is-apart' : ''}`}>
          <div className="nlabel-head">
            <p className="nlabel-title">What's in Gac</p>
            <p className="nlabel-sub">The red aril, grown in Chuping, Perlis</p>
          </div>
          <ul className="nlabel-list">
            {FACTS.map((f, i) => (
              <li
                key={f.id}
                ref={(n) => {
                  rows.current[i] = n;
                }}
                className={`nlabel-row ${loose ? 'is-loose' : ''} ${phase === 'returning' ? 'is-home' : ''}`}
              >
                <span className="nl-fact">{f.fact}</span>
                <span className="nl-value">{f.value}</span>
              </li>
            ))}
          </ul>
          <p className="nlabel-foot mb-0">Lycopene and beta-carotene compared gram for gram with tomato and carrot.</p>
        </div>
      </div>
      <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
        {phase === 'assembled' ? (
          <button type="button" className="btn btn-ghost" onClick={takeApart}>Take it apart</button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={putBack} disabled={phase === 'returning'}>Put it back</button>
        )}
        {phase === 'apart' && !reduced && (
          <p className="small text-muted-2 mb-0 d-inline-flex align-items-center gap-2" aria-live="polite">
            <IconGrab width={18} /> Drag the pieces around, then put the label back together.
          </p>
        )}
      </div>
    </div>
  );
}
