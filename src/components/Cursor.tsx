import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { useCoarsePointer, useReducedMotion } from '../lib/env';
import { STILL_ROUTES } from '../lib/entrances';

type Mode = '' | 'link' | 'label' | 'text';
const INTERACTIVE = 'a, button, [role="button"], [role="tab"], [role="radio"], label, summary, select';
const TYPING = 'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]';

/**
 * Follower cursor for mouse users: a small ring that trails the pointer, grows
 * over links and buttons, and turns into a red label ("View", "Drag") over
 * elements with `data-cursor`. The system cursor stays visible. Off on touch,
 * with reduced motion, and on cart, checkout, sign-in and account.
 */
export function Cursor() {
  const reduced = useReducedMotion();
  const coarse = useCoarsePointer();
  const { pathname } = useLocation();
  const off = reduced || coarse || STILL_ROUTES.includes(pathname);

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 420, damping: 36, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 420, damping: 36, mass: 0.5 });
  const [mode, setMode] = useState<Mode>('');
  const [label, setLabel] = useState('');
  const [shown, setShown] = useState(false);
  const [down, setDown] = useState(false);

  useEffect(() => {
    if (off) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x.set(e.clientX);
      y.set(e.clientY);
      setShown(true);
    };
    const over = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      const tag = t.closest<HTMLElement>('[data-cursor]');
      const hit = t.closest(INTERACTIVE);
      if (t.closest(TYPING)) setMode('text');
      // A label wins over empty space and over a card's own covering link
      // (`.stretched-link`, `.pc-name a`); real buttons inside it get the ring.
      else if (tag && (!hit || hit === tag || !tag.contains(hit) || hit.matches('.stretched-link, .pc-name a'))) {
        setMode('label');
        setLabel(tag.dataset.cursor ?? '');
      } else setMode(hit ? 'link' : '');
    };
    const leave = () => setShown(false);
    const press = () => setDown(true);
    const release = () => setDown(false);
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    document.addEventListener('pointerdown', press);
    document.addEventListener('pointerup', release);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('pointerup', release);
    };
  }, [off, x, y]);

  // A new page may have nothing interactive under the pointer.
  useEffect(() => setMode(''), [pathname]);

  if (off) return null;
  const state = { 'data-mode': mode, 'data-shown': shown, 'data-down': down };
  return (
    <>
      <div className="cursor-layer is-blend" aria-hidden {...state}>
        <motion.div className="cursor-pos" style={{ x: sx, y: sy }}><span className="cursor-ring" /></motion.div>
        <motion.div className="cursor-pos" style={{ x, y }}><span className="cursor-dot" /></motion.div>
      </div>
      <div className="cursor-layer" aria-hidden {...state}>
        <motion.div className="cursor-pos" style={{ x: sx, y: sy }}>
          <span className="cursor-label">{label}</span>
        </motion.div>
      </div>
    </>
  );
}
