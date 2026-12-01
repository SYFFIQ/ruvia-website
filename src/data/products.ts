// The starting catalogue. The API seeds the database from it, and the shop shows it
// until the live catalogue arrives. Prices are sample values: change them in Ruvia Admin.

export type CategoryId = 'food-beverage' | 'supplements' | 'skincare' | 'cooking' | 'bundles';
export type Goal = 'skin' | 'eyes' | 'energy' | 'cooking' | 'uv';
export type VisualKind =
  | 'juice' | 'latte' | 'powder' | 'shot' | 'gummies' | 'scrub' | 'sunscreen' | 'serum' | 'cream' | 'paste' | 'chili' | 'ketchup';

export interface Pack { id: string; label: string; price: number }

export interface Product {
  slug: string;
  name: string;
  category: CategoryId;
  short: string;
  description: string[];
  price: number;
  compareAt?: number;
  packs?: Pack[];
  goals: Goal[];
  rating: number;
  reviews: number;
  visual: VisualKind;
  bundle?: string[]; // product slugs inside a bundle
  benefits: string[];
  howToUse: string;
  ingredients: string;
  size: string;
  pairsWith: string[];
}

export const CATEGORIES: { id: CategoryId; name: string; blurb: string; visual: VisualKind | 'bundle' }[] = [
  { id: 'food-beverage', name: 'Food & Beverage', blurb: 'Cold-pressed blends, a dairy-free latte and freeze-dried powder for everyday drinks.', visual: 'juice' },
  { id: 'supplements', name: 'Supplements', blurb: 'Concentrated shots and gummies for eyes, skin and daily energy.', visual: 'shot' },
  { id: 'skincare', name: 'Skincare & Beauty', blurb: 'A glow serum, a water-cream moisturiser, SPF 50 sunscreen and a seed scrub, all made with Gac.', visual: 'serum' },
  { id: 'cooking', name: 'Cooking Essentials', blurb: 'Paste, sauce and ketchup that add colour and nutrients to the food you already cook.', visual: 'paste' },
  { id: 'bundles', name: 'Bundles', blurb: 'Sets built around a routine, priced lower than buying each item.', visual: 'bundle' },
];

export const GOALS: { id: Goal; name: string }[] = [
  { id: 'skin', name: 'Skin glow & anti-aging' },
  { id: 'eyes', name: 'Eye health' },
  { id: 'energy', name: 'Immunity & energy' },
  { id: 'cooking', name: 'Everyday cooking' },
  { id: 'uv', name: 'UV protection' },
];

export const FREE_SHIPPING = 80;

export const PRODUCTS: Product[] = [
  {
    slug: 'gac-passion-fruit-blend',
    name: 'Gac & Passion Fruit Blend',
    category: 'food-beverage',
    short: '250 ml cold-pressed juice, tangy and refreshing',
    description: [
      'Cold-pressed Gac aril and Perlis passion fruit in a 250 ml bottle. The passion fruit brings the tang; Gac brings the colour and the carotenoids.',
      'Best served cold, straight from the bottle or poured over ice.',
    ],
    price: 9.9,
    packs: [
      { id: 'single', label: '1 bottle', price: 9.9 },
      { id: 'six', label: '6 bottles', price: 54.9 },
    ],
    goals: ['eyes', 'energy'],
    rating: 4.7,
    reviews: 212,
    visual: 'juice',
    benefits: ['Beta-carotene for healthy eyes', 'No added refined sugar', 'Cold-pressed to keep nutrients'],
    howToUse: 'Shake well. Drink chilled within 3 days of opening.',
    ingredients: 'Gac aril juice, passion fruit juice, filtered water, lemon juice.',
    size: '250 ml',
    pairsWith: ['antioxidant-gummies', 'gac-plant-based-latte'],
  },
  {
    slug: 'gac-plant-based-latte',
    name: 'Gac Plant-Based Latte',
    category: 'food-beverage',
    short: 'Dairy-free, caffeine-free oat or soy latte',
    description: [
      'A creamy, caffeine-free latte made with oat or soy milk and freeze-dried Gac. Mild, slightly earthy and naturally orange.',
      'A gentle afternoon drink for anyone avoiding dairy or caffeine.',
    ],
    price: 12.9,
    packs: [
      { id: 'oat', label: 'Oat milk', price: 12.9 },
      { id: 'soy', label: 'Soy milk', price: 12.9 },
    ],
    goals: ['energy'],
    rating: 4.6,
    reviews: 148,
    visual: 'latte',
    benefits: ['Dairy-free and caffeine-free', 'Vitamin E from Gac aril', 'Plant protein from oat or soy'],
    howToUse: 'Enjoy chilled, or warm gently in a pan. Do not boil.',
    ingredients: 'Oat or soy milk, freeze-dried Gac powder, cane sugar, sea salt.',
    size: '240 ml',
    pairsWith: ['pure-rtd-shots', 'gac-nano-powder'],
  },
  {
    slug: 'gac-nano-powder',
    name: 'Gac Nano Powder',
    category: 'food-beverage',
    short: 'Freeze-dried powder for smoothies and baking',
    description: [
      'Gac aril, freeze-dried and milled into a fine powder that dissolves into smoothies, water, batters and doughs.',
      'One spoon turns a pale smoothie a deep sunset orange.',
    ],
    price: 49,
    goals: ['skin', 'eyes', 'cooking'],
    rating: 4.8,
    reviews: 96,
    visual: 'powder',
    benefits: ['Up to 97% of nutrients retained', 'Natural food colouring', 'No fillers or flow agents'],
    howToUse: 'Stir 1 teaspoon (3 g) into drinks, smoothies or batters. Reseal the pouch after use.',
    ingredients: '100% freeze-dried Gac aril.',
    size: '100 g',
    pairsWith: ['gac-fruit-paste', 'gac-plant-based-latte'],
  },
  {
    slug: 'pure-rtd-shots',
    name: 'PURE RTD Shots',
    category: 'supplements',
    short: '50 ml shot of raw Gac aril extract with Vitamin C',
    description: [
      'Concentrated 50 ml grab-and-go wellness shots made with pure, raw Gac aril extract and fortified with Vitamin C.',
      'Gac aril contains up to 70 times more lycopene than tomatoes, giving each shot a strong antioxidant boost.',
    ],
    price: 39,
    packs: [
      { id: 'six', label: 'Pack of 6', price: 39 },
      { id: 'twelve', label: 'Pack of 12', price: 72 },
    ],
    goals: ['energy', 'skin'],
    rating: 4.9,
    reviews: 324,
    visual: 'shot',
    benefits: ['Lycopene and beta-carotene', 'Added Vitamin C for immunity', 'No artificial preservatives'],
    howToUse: 'Shake and drink one shot a day, ideally with breakfast. Keep refrigerated.',
    ingredients: 'Raw Gac aril extract, apple juice, Vitamin C (ascorbic acid), lemon juice.',
    size: '50 ml per shot',
    pairsWith: ['gac-plant-based-latte', 'antioxidant-gummies'],
  },
  {
    slug: 'antioxidant-gummies',
    name: 'Antioxidant Gummies',
    category: 'supplements',
    short: 'Plant-based gummies with beta-carotene and zinc',
    description: [
      'Chewable, plant-based gummies with Gac beta-carotene and zinc. Made with pectin, so they are gelatine-free.',
      'A simple daily habit for screen-heavy days.',
    ],
    price: 59,
    goals: ['eyes', 'skin'],
    rating: 4.7,
    reviews: 187,
    visual: 'gummies',
    benefits: ['Beta-carotene for eyes', 'Zinc for skin', 'Gelatine-free, Halal ingredients'],
    howToUse: 'Chew 2 gummies a day. Not suitable for children under 12.',
    ingredients: 'Gac aril extract, pectin, cane sugar, zinc citrate, citric acid, natural flavour.',
    size: '60 gummies',
    pairsWith: ['revitalizing-anti-aging-serum', 'pure-rtd-shots'],
  },
  {
    slug: 'gentle-exfoliating-scrub',
    name: 'Gentle Exfoliating Scrub',
    category: 'skincare',
    short: 'Gac seed scrub, microplastic-free',
    description: [
      'Finely ground Gac seed shells in a soft cream base. Polishes without microbeads, so nothing plastic washes into the drain.',
      'Uses the seeds left over from our aril processing.',
    ],
    price: 45,
    goals: ['skin'],
    rating: 4.5,
    reviews: 74,
    visual: 'scrub',
    benefits: ['Microplastic-free exfoliation', 'Made from upcycled Gac seeds', 'Gentle enough for twice a week'],
    howToUse: 'Massage onto damp skin in small circles, then rinse. Use 2–3 times a week.',
    ingredients: 'Ground Gac seed shell, glycerin, Gac seed oil, shea butter, natural fragrance.',
    size: '120 g',
    pairsWith: ['revitalizing-anti-aging-serum', 'spf-50-sunscreen'],
  },
  {
    slug: 'spf-50-sunscreen',
    name: 'Gac Fruit Sunscreen SPF 50',
    category: 'skincare',
    short: 'Broad-spectrum SPF 50 PA++++ with niacinamide',
    description: [
      'A daily facial sunscreen with broad-spectrum SPF 50 PA++++. A physical, antioxidant-rich cream with niacinamide and Gac fruit.',
      'Made for Malaysian heat: it dries quickly and stays put through humidity.',
    ],
    price: 55,
    goals: ['uv', 'skin'],
    rating: 4.8,
    reviews: 132,
    visual: 'sunscreen',
    benefits: ['Broad-spectrum SPF 50 PA++++', 'Physical filter with niacinamide', 'Helps prevent sun damage', 'Hydrates while it protects'],
    howToUse: 'Apply generously as the last step of your morning routine, 15 minutes before sun exposure. Reapply every 2 hours.',
    ingredients: 'Zinc oxide, titanium dioxide, niacinamide, Gac seed oil, lycopene, aloe vera, vitamin E.',
    size: '50 ml',
    pairsWith: ['gac-radiance-moisturiser', 'revitalizing-anti-aging-serum'],
  },
  {
    slug: 'revitalizing-anti-aging-serum',
    name: 'Gac Fruit Glow Serum',
    category: 'skincare',
    short: 'Brightening and hydrating serum, rich in vitamins C and E',
    description: [
      'A daily facial serum made with Gac fruit and rich in vitamins C and E. It brightens and hydrates for radiant-looking skin.',
      'Press a few drops in after cleansing, then seal it in with the Gac Radiance Moisturiser.',
    ],
    price: 89,
    goals: ['skin'],
    rating: 4.9,
    reviews: 241,
    visual: 'serum',
    benefits: ['Rich in vitamins C and E', 'Brightens and hydrates', 'Restores, hydrates, radiates', 'Light enough for every day'],
    howToUse: 'Press 2–3 drops onto clean skin, morning and evening. Follow with moisturiser, and sunscreen in the morning.',
    ingredients: 'Aqua, Gac aril extract, vitamin C, tocopherol (vitamin E), hyaluronic acid, squalane.',
    size: '30 ml',
    pairsWith: ['gac-radiance-moisturiser', 'spf-50-sunscreen'],
  },
  {
    slug: 'gac-radiance-moisturiser',
    name: 'Gac Radiance Moisturiser',
    category: 'skincare',
    short: 'Brightening water cream that nourishes and hydrates',
    description: [
      'Our Gac Brightening Water Cream: a 50 g moisturiser made with Gac fruit to nourish, hydrate and bring out your glow.',
      'It is the step after the Glow Serum. Use it morning and night, with sunscreen on top in the day.',
    ],
    price: 69,
    goals: ['skin'],
    rating: 0,
    reviews: 0,
    visual: 'cream',
    benefits: ['Nourishes and hydrates', 'Brightening water cream', 'Made with Gac fruit', 'Follows the Glow Serum'],
    howToUse: 'Smooth a small amount over clean face and neck, morning and evening, after the serum. In the day, finish with sunscreen.',
    ingredients: 'Gac fruit extract. Full ingredient list to be added from the pack.',
    size: '50 g',
    pairsWith: ['revitalizing-anti-aging-serum', 'spf-50-sunscreen'],
  },
  {
    slug: 'gac-fruit-paste',
    name: 'Gac Fruit Paste',
    category: 'cooking',
    short: 'Spout pouch, natural red colouring for cooking',
    description: [
      'Ready-to-use Gac aril paste in a resealable spout pouch. No fruit prep: squeeze it straight into rice, noodles or dough.',
      'The shortcut to a proper Xôi Gấc.',
    ],
    price: 15.9,
    goals: ['cooking'],
    rating: 4.8,
    reviews: 166,
    visual: 'paste',
    benefits: ['Natural red colouring', 'Ready to use, no fruit prep', 'Resealable pouch'],
    howToUse: 'Use 2 tablespoons per 500 g of rice. Refrigerate after opening and use within 14 days.',
    ingredients: 'Gac aril, cooking oil, salt.',
    size: '200 g',
    pairsWith: ['antioxidant-chili-sauce', 'lycopene-rich-ketchup'],
  },
  {
    slug: 'antioxidant-chili-sauce',
    name: 'Antioxidant Chili Sauce',
    category: 'cooking',
    short: 'Spicy everyday sauce infused with Gac extract',
    description: [
      'A bright, everyday chili sauce with Gac extract stirred in. Same heat you expect, with more colour.',
      'Good with fried rice, eggs and anything off the grill.',
    ],
    price: 11.9,
    goals: ['cooking'],
    rating: 4.6,
    reviews: 89,
    visual: 'chili',
    benefits: ['Gac extract for antioxidants', 'No artificial colouring', 'Medium heat'],
    howToUse: 'Shake well. Refrigerate after opening.',
    ingredients: 'Chili, Gac extract, garlic, vinegar, sugar, salt.',
    size: '340 g',
    pairsWith: ['gac-fruit-paste', 'lycopene-rich-ketchup'],
  },
  {
    slug: 'lycopene-rich-ketchup',
    name: 'Lycopene-Rich Ketchup',
    category: 'cooking',
    short: 'A cleaner alternative to sugary ketchup',
    description: [
      'Tomato ketchup boosted with Gac, which carries far more lycopene than tomato alone, and made with less sugar.',
      'Kid-friendly flavour, grown-up ingredient list.',
    ],
    price: 10.9,
    goals: ['cooking'],
    rating: 4.5,
    reviews: 102,
    visual: 'ketchup',
    benefits: ['Extra lycopene from Gac', 'Less sugar than regular ketchup', 'No preservatives'],
    howToUse: 'Shake well. Refrigerate after opening.',
    ingredients: 'Tomato paste, Gac aril, vinegar, cane sugar, salt, onion, spices.',
    size: '325 g',
    pairsWith: ['gac-fruit-paste', 'antioxidant-chili-sauce'],
  },
  {
    slug: 'inside-out-glow-set',
    name: 'Inside-Out Glow Set',
    category: 'bundles',
    short: 'Glow Serum + Antioxidant Gummies',
    description: [
      'Care for your skin from both sides: gummies for the inside, serum for the outside.',
      'Save compared with buying them separately.',
    ],
    price: 129,
    compareAt: 148,
    bundle: ['revitalizing-anti-aging-serum', 'antioxidant-gummies'],
    goals: ['skin'],
    rating: 4.9,
    reviews: 58,
    visual: 'serum',
    benefits: ['Serum + gummies in one routine', 'Save RM 19', 'Gift-ready box'],
    howToUse: 'Gummies each morning; serum each evening.',
    ingredients: 'See each product for its full ingredient list.',
    size: '2 items',
    pairsWith: ['spf-50-sunscreen'],
  },
  {
    slug: 'kitchen-trio',
    name: 'Kitchen Trio',
    category: 'bundles',
    short: 'Fruit Paste + Chili Sauce + Ketchup',
    description: [
      'Everything you need to cook every recipe on our Recipes page.',
      'Save compared with buying them separately.',
    ],
    price: 34.9,
    compareAt: 38.7,
    bundle: ['gac-fruit-paste', 'antioxidant-chili-sauce', 'lycopene-rich-ketchup'],
    goals: ['cooking'],
    rating: 4.8,
    reviews: 77,
    visual: 'paste',
    benefits: ['Covers all our recipes', 'Save RM 3.80', 'Pantry-stable until opened'],
    howToUse: 'See each product for storage after opening.',
    ingredients: 'See each product for its full ingredient list.',
    size: '3 items',
    pairsWith: ['gac-nano-powder'],
  },
  {
    slug: 'daily-wellness-pack',
    name: 'Daily Wellness Pack',
    category: 'bundles',
    short: 'PURE RTD Shots + Plant-Based Latte',
    description: ['A morning shot and an afternoon latte, for a full week.', 'Save compared with buying them separately.'],
    price: 45,
    compareAt: 51.9,
    bundle: ['pure-rtd-shots', 'gac-plant-based-latte'],
    goals: ['energy'],
    rating: 4.7,
    reviews: 41,
    visual: 'shot',
    benefits: ['6 shots + 1 latte', 'Save RM 6.90', 'Caffeine-free routine'],
    howToUse: 'One shot each morning; latte whenever you need a break.',
    ingredients: 'See each product for its full ingredient list.',
    size: '2 items',
    pairsWith: ['antioxidant-gummies'],
  },
];

// Every product the shop knows, listed or not (catalogue.ts hides archived ones from PRODUCTS
// and adds products created in Ruvia Admin), so carts, bundles, recipes and old links still resolve.
const KNOWN = new Map<string, Product>();
export const registerProduct = (p: Product) => void KNOWN.set(p.slug, p);
export const productBySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug) ?? KNOWN.get(slug);
export const categoryName = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
export const priceFor = (p: Product, packId?: string) => p.packs?.find((k) => k.id === packId)?.price ?? p.price;
export const formatRM = (n: number) => `RM ${n.toFixed(2)}`;
