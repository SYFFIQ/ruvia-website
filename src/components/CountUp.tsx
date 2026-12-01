import { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../lib/env';

const fmt = (v: number, decimals: number) =>
  v.toLocaleString('en-MY', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/**
 * A number that counts up from zero once (800 ms, easing out) when it scrolls
 * into view. Screen readers and reduced motion get the final value straight away.
 */
export function CountUp({ to, decimals = 0, duration = 800 }: { to: number; decimals?: number; duration?: number }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(to);

  useLayoutEffect(() => {
    const el = ref.current;
    if (reduced || !el || typeof IntersectionObserver === 'undefined') return;
    let raf = 0;
    setN(0);
    const showFinal = () => setN(to); // printing never scrolls the number into view
    window.addEventListener('beforeprint', showFinal);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const k = Math.min(1, (now - start) / duration);
          setN(to * (1 - Math.pow(1 - k, 3)));
          if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('beforeprint', showFinal);
    };
  }, [to, duration, reduced]);

  const final = fmt(to, decimals);
  return (
    <span ref={ref} className="count-up" style={{ minWidth: `${final.length}ch` }}>
      <span aria-hidden="true">{fmt(n, decimals)}</span>
      <span className="visually-hidden">{final}</span>
    </span>
  );
}
