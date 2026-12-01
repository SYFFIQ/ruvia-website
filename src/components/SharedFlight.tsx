import { useEffect, useState, useSyncExternalStore } from 'react';
import { motion } from 'motion/react';
import type { VisualKind } from '../data/products';
import { prefersReducedMotion } from '../lib/env';
import { VisualFrame } from './ProductVisual';

/**
 * Card-to-product transition: clicking a product card lifts its picture off the
 * card, and it flies into the product page's gallery while the pages crossfade.
 * Skipped with reduced motion and when the gallery never arrives.
 */
type Box = { top: number; left: number; width: number; height: number; radius: number };
type Flight = { id: number; slug: string; kind: VisualKind; bundle?: VisualKind[]; from: Box; to?: Box; landed?: () => void };

let flight: Flight | null = null;
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (f: Flight | null) => {
  flight = f;
  emit();
};

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12 };
};

/** Called from a product card's link before the route changes. */
export function launchFlight(slug: string, kind: VisualKind, bundle: VisualKind[] | undefined, from: Element) {
  if (prefersReducedMotion()) return;
  const id = ++seq;
  set({ id, slug, kind, bundle, from: boxOf(from) });
  window.setTimeout(() => flight?.id === id && !flight.to && set(null), 1000); // the gallery never showed up
}

/** True while a picture is on its way to this product's gallery. */
export const flightFor = (slug: string) => !!flight && flight.slug === slug && !flight.to;
export const flightPending = () => !!flight && !flight.to;

/** Called by the gallery once it is on screen; `done` runs when the picture lands. */
export function landFlight(slug: string, target: Element, done: () => void) {
  if (!flight || flight.slug !== slug) return done();
  set({ ...flight, to: boxOf(target), landed: done });
}

export function FlightLayer() {
  const f = useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => flight);
  const [lift, setLift] = useState(false);
  useEffect(() => setLift(!!f), [f?.id]);
  if (!f) return null;
  const at = f.to ?? f.from;
  return (
    <motion.div
      key={f.id}
      className="flight"
      aria-hidden
      initial={{ top: f.from.top, left: f.from.left, width: f.from.width, height: f.from.height, borderRadius: f.from.radius }}
      animate={{
        top: at.top,
        left: at.left,
        width: at.width,
        height: at.height,
        borderRadius: at.radius,
        scale: f.to ? 1 : lift ? 1.04 : 1,
      }}
      transition={{ duration: f.to ? 0.55 : 0.2, ease: [0.65, 0, 0.35, 1] }}
      onAnimationComplete={() => {
        if (!f.to) return;
        f.landed?.();
        set(null);
      }}
    >
      <VisualFrame kind={f.kind} bundle={f.bundle} className="h-100" slug={f.slug} title="" sizes="50vw" />
    </motion.div>
  );
}
