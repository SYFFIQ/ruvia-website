import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/env';
import { STILL_ROUTES, isStoryRoute, setupEntrances } from '../lib/entrances';
import { flightPending } from './SharedFlight';

/**
 * Page change: the old page fades out in 120 ms, the new one fades in over 220 ms
 * with a 12 px rise (no rise while a product picture is flying in, so it lands
 * in the right place). Reduced motion: opacity only. `onEnter` runs before paint
 * so the scroll position is set before the new page shows. Then the page's
 * sections are set up to ease in as they scroll into view (`src/lib/entrances.ts`).
 *
 * `data-motion` scopes the award-style CSS: "story" pages get masked image
 * wipes and bigger entrances, "calm" pages the plain ones.
 */
export function PageTransition({ children, onEnter }: { children: ReactNode; onEnter?: () => void }) {
  const reduced = useReducedMotion();
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const rise = reduced || flightPending() ? 0 : 12;
  useLayoutEffect(() => {
    onEnter?.(); // only on mount: each route gets a fresh PageTransition
    if (reduced || !ref.current || STILL_ROUTES.includes(pathname)) return;
    return setupEntrances(ref.current);
  }, []);
  return (
    <motion.div
      ref={ref}
      data-motion={isStoryRoute(pathname) ? 'story' : 'calm'}
      initial={{ opacity: 0, y: rise }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.65, 0, 0.35, 1] } }}
      exit={{ opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } }}
    >
      {children}
    </motion.div>
  );
}
