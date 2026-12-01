/**
 * Section entrances: each block of a page fades in and rises 16 px once, as it
 * scrolls into view. Blocks that arrive together are staggered by 60 ms, so a
 * heading lands just before its cards. The CSS is in `src/styles/_motion.scss`.
 *
 * Runs once per page from `PageTransition`. Not used when the OS asks for
 * reduced motion, and not on task pages (cart, checkout, sign-in), which stay still.
 *
 * What counts as a block, inside each top-level `<section>` or `.page-hero`:
 * - the children of its `container*` element (or of the section itself);
 * - a `.row`, `.cat-grid` or `[data-rv="group"]` is opened up, so each column,
 *   tile or child arrives on its own;
 * - `data-rv="off"` on an element skips it and everything inside it.
 */

export const STILL_ROUTES = ['/cart', '/checkout', '/order-confirmation', '/login', '/account'];

/**
 * Story pages carry the award-style motion (masked headings, image wipes,
 * parallax, pinned scenes, magnetic buttons). Shop and Product stay calmer, and
 * the STILL_ROUTES above stay still.
 */
const STORY = ['/gac-fruit-101', '/farm-to-bottle', '/about', '/recipes', '/membership'];
export const isStoryRoute = (path: string) => path === '/' || STORY.some((r) => path === r || path.startsWith(`${r}/`));

const GROUP = '.row, .cat-grid, [data-rv="group"]';
const SKIP_TAGS = new Set(['BR', 'SCRIPT', 'STYLE', 'TEMPLATE']);
const STAGGER_MS = 60;
const MAX_STEPS = 6; // the longest wait is 360 ms

function collect(parent: Element, out: HTMLElement[]) {
  for (const child of Array.from(parent.children)) {
    if (!(child instanceof HTMLElement) || SKIP_TAGS.has(child.tagName)) continue;
    if (child.dataset.rv === 'off') continue;
    if (child.getClientRects().length === 0) continue; // display: none (for example a desktop-only column on a phone)
    if (child.matches(GROUP) || child.querySelector('[data-rv="group"]')) collect(child, out);
    else out.push(child);
  }
}

/** Marks the blocks under `root` and reveals them as they scroll into view. Returns a cleanup function. */
export function setupEntrances(root: HTMLElement): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};

  const regions = Array.from(root.querySelectorAll<HTMLElement>('section, .page-hero')).filter(
    (s) => s.dataset.rv !== 'off' && !s.closest('footer') && !s.parentElement?.closest('section, .page-hero'),
  );

  const items: HTMLElement[] = [];
  for (const region of regions) {
    const container = Array.from(region.children).find((c) => Array.from(c.classList).some((k) => k.startsWith('container')));
    collect(container ?? region, items);
  }
  if (!items.length) return () => {};

  const order = new Map(items.map((el, i) => [el as Element, i]));
  for (const el of items) el.dataset.rvState = 'pre';

  const io = new IntersectionObserver(
    (entries) => {
      const arrived = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
      arrived.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
      arrived.forEach((el, step) => {
        el.style.setProperty('--rv-delay', `${Math.min(step, MAX_STEPS) * STAGGER_MS}ms`);
        el.dataset.rvState = 'in';
        io.unobserve(el);
      });
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  items.forEach((el) => io.observe(el));

  return () => io.disconnect();
}
