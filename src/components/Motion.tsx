import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type ReactNode } from 'react';
import { motion, useAnimationFrame, useInView, useMotionValue, useScroll, useSpring, useTransform, useVelocity, type MotionValue } from 'motion/react';
import { clamp, useMedia, useReducedMotion } from '../lib/env';
import { IconPause, IconPlay } from './Icons';

/**
 * Award-style motion primitives for the story pages (Home, Gac 101, Farm,
 * About, Recipes, Rewards). Every one has a still version with reduced motion.
 * CSS for these lives in `src/styles/_motion.scss`.
 */

/** Marks `ref` as "pre" on mount and "in" once it scrolls into view (data-split). */
function useOnceIn<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const el = ref.current;
    if (reduced || !el || typeof IntersectionObserver === 'undefined') return;
    el.dataset.split = 'pre';
    const show = () => {
      el.dataset.split = 'in';
      io.disconnect();
    };
    const io = new IntersectionObserver(([e]) => e.isIntersecting && show(), { rootMargin: '0px 0px -6% 0px' });
    io.observe(el);
    window.addEventListener('beforeprint', show);
    return () => {
      io.disconnect();
      window.removeEventListener('beforeprint', show);
      delete el.dataset.split;
    };
  }, [reduced]);
  return ref;
}

/**
 * Masked heading reveal: each word (or each line, with `lines`) rises out of its
 * own mask, 45 ms apart, once, when the heading scrolls into view. Put it inside
 * the heading: `<h2><SplitText text="Bestsellers" /></h2>`.
 */
export function SplitText({ text, lines, delay = 0, className = '' }: { text?: string; lines?: string[]; delay?: number; className?: string }) {
  const ref = useOnceIn<HTMLSpanElement>();
  const words = text?.split(' ') ?? [];
  return (
    <span ref={ref} className={`split ${className}`} style={{ '--sd': `${delay}ms` } as CSSProperties}>
      {lines
        ? lines.map((line, i) => (
            <span key={i} className="split-line">
              <span style={{ '--i': i * 3 } as CSSProperties}>{line}</span>
            </span>
          ))
        : words.map((w, i) => (
            <Fragment key={i}>
              <span className="split-w">
                <span style={{ '--i': i } as CSSProperties}>{w}</span>
              </span>
              {i < words.length - 1 ? ' ' : ''}
            </Fragment>
          ))}
    </span>
  );
}

/** Drifts its children against the scroll: `offset` px down at the bottom of the screen, up at the top. */
export function Parallax({ children, offset = 60, className = '', style }: { children: ReactNode; offset?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  return (
    <motion.div ref={ref} className={className} style={reduced ? style : { ...style, y }}>
      {children}
    </motion.div>
  );
}

/** For images inside a rounded, clipped frame: the picture is 112% and slides inside the frame as you scroll. */
export function ParallaxMedia({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  return (
    <div ref={ref} className="pmedia">
      <motion.div className="pmedia-in" style={reduced ? undefined : { y, scale: 1.12 }}>
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Scroll-lit statement: words start faint and light up one by one as the
 * paragraph moves up the screen. `_word_` is set in italics.
 */
export function ScrollText({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'end 0.5'] });
  let italic = false;
  const words = text.split(' ').map((raw) => {
    const [, pre, open, core, close, post] = raw.match(/^([(“"]?)(_?)(.*?)(_?)([).,;:!?”"]*)$/) ?? ['', '', '', raw, '', ''];
    if (open) italic = true;
    const w = { pre, core, post, em: italic };
    if (close) italic = false;
    return w;
  });
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => {
        const node = <>{w.pre}{w.em ? <em>{w.core}</em> : w.core}{w.post}</>;
        return (
          <Fragment key={i}>
            {reduced ? node : <LitWord p={scrollYProgress} from={i / words.length} to={(i + 1) / words.length}>{node}</LitWord>}
            {i < words.length - 1 ? ' ' : ''}
          </Fragment>
        );
      })}
    </p>
  );
}
function LitWord({ p, from, to, children }: { p: MotionValue<number>; from: number; to: number; children: ReactNode }) {
  const opacity = useTransform(p, [from, to], [0.18, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}

const wrap = (min: number, max: number, v: number) => {
  const r = max - min;
  return ((((v - min) % r) + r) % r) + min;
};

/**
 * A line of facts that drifts sideways. Scrolling speeds it up, and scrolling
 * back up turns it round. Stops on hover, has a Pause button (WCAG 2.2.2), and
 * stands still with reduced motion.
 */
export function Marquee({ items, label }: { items: string[]; label: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [paused, setPaused] = useState(false);
  const hover = useRef(false);
  const dir = useRef(-1);
  const x = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const boost = useTransform(velocity, [-1200, 0, 1200], [-4, 0, 4], { clamp: false });
  const tx = useTransform(x, (v) => `${v}%`);

  useAnimationFrame((_, delta) => {
    if (reduced || paused || hover.current || !inView) return;
    const b = boost.get();
    if (b < -0.05) dir.current = 1;
    else if (b > 0.05) dir.current = -1;
    x.set(wrap(-50, 0, x.get() + dir.current * 1.6 * (Math.min(delta, 64) / 1000) * (1 + Math.abs(b))));
  });

  const row = (copy: number) => (
    <span className="marquee-copy" key={copy}>
      {items.map((t) => (
        <span key={t} className="marquee-item">
          {t}
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M12 2l2.4 7.2H22l-6 4.6 2.3 7.2L12 16.6 5.7 21l2.3-7.2-6-4.6h7.6z" fill="currentColor" /></svg>
        </span>
      ))}
    </span>
  );

  return (
    <div ref={ref} className="marquee-band" data-bs-theme="dark" onPointerEnter={() => (hover.current = true)} onPointerLeave={() => (hover.current = false)}>
      <p className="visually-hidden">{label}: {items.join('. ')}.</p>
      <div className="marquee-view" aria-hidden>
        <motion.div className="marquee-track" style={reduced ? undefined : { x: tx }}>
          {row(0)}
          {row(1)}
        </motion.div>
      </div>
      {!reduced && (
        <button type="button" className="marquee-toggle" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play the moving facts' : 'Pause the moving facts'}>
          {paused ? <IconPlay width={14} /> : <IconPause width={14} />}
        </button>
      )}
    </div>
  );
}

/**
 * Pinned horizontal scene (desktop): the section holds still while its cards
 * slide sideways as you scroll, with a progress line under them. Phones and
 * reduced motion get a plain swipe row. Tabbing to a card scrolls it into view.
 */
export function PinnedTrack({ head, children, label }: { head: ReactNode; children: ReactNode; label: string }) {
  const reduced = useReducedMotion();
  const wide = useMedia('(min-width: 992px)');
  const pin = wide && !reduced;
  const outer = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [dist, setDist] = useState(0);
  const { scrollYProgress } = useScroll({ target: outer, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, (v) => -v * dist);

  useLayoutEffect(() => {
    const el = track.current;
    if (!pin || !el) return;
    const measure = () => setDist(Math.max(0, el.scrollWidth - (el.parentElement?.clientWidth ?? 0)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pin]);

  const focus = (e: FocusEvent<HTMLDivElement>) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('.htrack-item');
    const box = outer.current;
    if (!item || !box || !dist) return;
    (item.parentElement?.parentElement as HTMLElement | null)?.scrollTo({ left: 0 });
    const top = box.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + clamp(item.offsetLeft / dist, 0, 1) * dist, behavior: 'auto' });
  };

  if (!pin) {
    return (
      <div ref={outer} className="htrack-static">
        {head}
        <div className="htrack-row" role="list" aria-label={label}>{children}</div>
      </div>
    );
  }
  return (
    <div ref={outer} className="htrack" style={{ height: `calc(100vh - var(--header-h) - var(--announce-h) + ${dist}px)` }} data-rv="off">
      <div className="htrack-sticky">
        {head}
        <div className="htrack-view" onFocus={focus}>
          <motion.div ref={track} className="htrack-row" style={{ x }} role="list" aria-label={label}>
            {children}
          </motion.div>
        </div>
        <div className="htrack-progress" aria-hidden>
          <motion.i style={{ scaleX: scrollYProgress }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Magnetic pull for large buttons on story pages: the button leans up to about
 * 10 px toward the pointer and settles back when it leaves. Mouse only.
 */
export function useMagnetic(on: boolean) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 18, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 18, mass: 0.6 });
  useEffect(() => {
    if (!on) {
      x.set(0);
      y.set(0);
    }
  }, [on, x, y]);
  if (!on) return { style: undefined, handlers: {} };
  return {
    style: { x: sx, y: sy },
    handlers: {
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set(clamp((e.clientX - r.left - r.width / 2) * 0.3, -12, 12));
        y.set(clamp((e.clientY - r.top - r.height / 2) * 0.4, -10, 10));
      },
      onPointerLeave: () => {
        x.set(0);
        y.set(0);
      },
    },
  };
}
