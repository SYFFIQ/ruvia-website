// Product photos, by product slug. The serum, sunscreen and moisturiser are real
// photoshoot pictures; the rest are AI images made for the project. Each file is
// cropped square in src/assets/products as WebP, 540 px and up to 1080 px wide.
// Shop and admin only: the API never imports this (it can't bundle images).
import type { CategoryId } from './products';

const FILES = import.meta.glob<string>('../assets/products/*.webp', { eager: true, import: 'default' });
const file = (name: string, w: number): string | undefined => FILES[`../assets/products/${name}-${w}.webp`];

export interface Photo {
  src: string;
  srcSet: string;
  /** The 540 px file, for small thumbnails. */
  thumb: string;
  alt: string;
  /** Gallery tab name on the product page. */
  label: string;
  /** Shown under the product page gallery when the picture isn't a real photo. */
  note?: string;
  /** Where to zoom in for the close-up view (CSS transform-origin). */
  focus: string;
  /** Which part stays in view when a wide frame crops the square (CSS object-position). */
  position?: string;
}

const AI_NOTE = 'AI-generated image: the real pack may differ.';

/** `large` is the real width of the large file (smaller sources aren't enlarged). A missing file gives null. */
function photo(name: string, large: number, alt: string, opts: { label?: string; note?: string; focus?: string; position?: string } = {}): Photo | null {
  const small = file(name, 540);
  const big = file(name, 1080);
  if (!small || !big) {
    console.warn(`Product photo ${name} is missing from src/assets/products.`);
    return null;
  }
  return {
    src: big,
    thumb: small,
    srcSet: `${small} 540w, ${big} ${large}w`,
    alt,
    label: opts.label ?? 'Front',
    note: opts.note,
    focus: opts.focus ?? '50% 50%',
    position: opts.position,
  };
}
const ai = (name: string, alt: string, focus = '70% 50%', position?: string) => [photo(name, 1080, alt, { note: AI_NOTE, focus, position })];

const PHOTOS: Record<string, (Photo | null)[]> = {
  // Real photoshoot (December 2026)
  'revitalizing-anti-aging-serum': [
    photo('serum-set', 680, 'Gac Fruit Glow Serum dropper bottle beside its orange and white box'),
    photo('serum-bottle', 680, 'Gac Fruit Glow Serum 30 ml dropper bottle on a wooden table', { label: 'Close-up' }),
  ],
  'spf-50-sunscreen': [
    photo('sunscreen-set', 1080, 'Gac Fruit Sunscreen SPF 50 PA++++ bottle beside its box on a wooden table'),
    photo('sunscreen-bottle', 680, 'Gac Fruit Sunscreen 50 ml bottle against an orange brick wall', { label: 'Close-up' }),
  ],
  'gac-radiance-moisturiser': [
    photo('moisturiser-set', 810, 'Gac Radiance Moisturiser box and 50 g jar with frangipani flowers'),
    photo('moisturiser-jar', 660, 'Gac Brightening Water Cream 50 g jar with a silver lid', { label: 'Close-up' }),
  ],
  // AI images
  'gac-passion-fruit-blend': ai('passion-blend', 'Bottle of Gac & Passion Fruit Blend with a glass of juice and halved fruit', '62% 50%'),
  'gac-plant-based-latte': ai('latte', 'Bottle of Gac Plant-Based Latte with a glass, oats and soy beans', '62% 50%'),
  'gac-nano-powder': ai('nano-powder', 'Pouch of Gac Nano Powder with a bowl of orange powder and baked goods'),
  'pure-rtd-shots': ai('rtd-shots', 'PURE RTD Shots 50 ml bottle with a shot glass and a halved Gac fruit'),
  'antioxidant-gummies': ai('gummies', 'Jar of Antioxidant Gummies with a bowl of orange gummies'),
  'gentle-exfoliating-scrub': ai('scrub', 'Tube of Gentle Exfoliating Scrub with a bowl of scrub and Gac seeds'),
  'gac-fruit-paste': ai('paste', 'Spout pouch of Gac Fruit Paste with a bowl of red paste'),
  'antioxidant-chili-sauce': ai('chili-sauce', 'Bottle of Antioxidant Chili Sauce with chillies and a bowl of sauce'),
  'lycopene-rich-ketchup': ai('ketchup', 'Bottle of Lycopene-Rich Ketchup with tomatoes and a bowl of ketchup'),
  'kitchen-trio': ai('bundle-kitchen', 'Gac Fruit Paste, Lycopene-Rich Ketchup and Antioxidant Chili Sauce together', '50% 50%'),
  'daily-wellness-pack': ai('bundle-wellness', 'PURE RTD Shots and Gac Plant-Based Latte bottles with glasses', '50% 65%', '50% 80%'),
  'inside-out-glow-set': [
    photo('bundle-glow', 1080, 'Gac Fruit Glow Serum with its box, beside a jar of Antioxidant Gummies', {
      note: 'The serum is a real photo; the gummies image is AI-generated.',
    }),
  ],
};

/** Photos for a product, first one is the main picture. Empty when it has none (it falls back to its SVG pack). */
export const photosFor = (slug: string | undefined): Photo[] => (slug ? PHOTOS[slug]?.filter((x): x is Photo => !!x) ?? [] : []);

/** The product whose photo stands for each category on Home. */
export const CATEGORY_PHOTO: Record<CategoryId, string> = {
  'food-beverage': 'gac-passion-fruit-blend',
  supplements: 'pure-rtd-shots',
  skincare: 'revitalizing-anti-aging-serum',
  cooking: 'gac-fruit-paste',
  bundles: 'kitchen-trio',
};
