// Starting data for the database (the API seeds it on first run). Products,
// categories, prices, vouchers, FAQs and recipes come from the shop's own data;
// people, orders, reviews and lucky draws are sample data made up with a fixed
// random seed. Settings → Sample data removes them (or puts them back).
// Used by the API only: the admin and the shop never import it.
import { CATEGORIES, FREE_SHIPPING, PRODUCTS } from '../data/products';
import { RECIPES } from '../data/recipes';
import { STAFF } from '../data/staff';
import type { AdminProduct, Category, ContentItem, Customer, DB, FulfilmentStatus, InventoryItem, LuckyDraw, Order, Review, Voucher, AdminUser } from './types';

export const DB_VERSION = 2;
const DAY = 86_400_000;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Nur Aisyah', 'Daniel', 'Kavitha', 'Ahmad Faiz', 'Mei Ling', 'Siti Hajar', 'Arjun', 'Farah', 'Hafiz', 'Jia Hui', 'Priya', 'Amirah', 'Wei Jie', 'Nadia', 'Irfan', 'Sharmila', 'Zulaikha', 'Kenneth', 'Haziq', 'Li Ting'];
const LAST = ['Abdullah', 'Lim', 'Rajan', 'Ismail', 'Tan', 'Hassan', 'Kumar', 'Ong', 'Yusof', 'Wong'];
const STATES = ['Perlis', 'Kedah', 'Penang', 'Selangor', 'Kuala Lumpur', 'Johor', 'Perak', 'Sabah', 'Sarawak', 'Melaka'];
const REVIEW_TEXT: [number, string][] = [
  [5, 'Lovely colour and taste. Will buy again.'],
  [5, 'Arrived quickly and well packed.'],
  [4, 'Good, but I wish it came in a bigger size.'],
  [5, 'My whole family likes this one.'],
  [4, 'Nice flavour, a little earthy as described.'],
  [3, 'It is fine. Delivery took longer than I expected.'],
  [5, 'Part of my daily routine now.'],
  [2, 'The bottle leaked a little in the box.'],
  [4, 'Easy to use and good value in the bundle.'],
  [1, 'Buy cheap followers at this link!!!'],
];

export const iso = (t: number) => new Date(t).toISOString();
export const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function seed(now = Date.now()): DB {
  const r = rng(552);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const at = (daysAgo: number) => iso(now - daysAgo * DAY - int(0, 10 * 3_600_000));

  // ── Catalogue ──
  const categories: Category[] = CATEGORIES.map((c, i) => ({ id: c.id, name: c.name, slug: c.id, description: c.blurb, order: i + 1 }));
  const skuPrefix: Record<string, string> = { 'food-beverage': 'FB', supplements: 'SU', skincare: 'SK', cooking: 'CK', bundles: 'BD' };
  const products: AdminProduct[] = PRODUCTS.map((p, i) => ({
    id: p.slug,
    name: p.name,
    slug: p.slug,
    categoryId: p.category,
    price: p.compareAt ?? p.price,
    salePrice: p.compareAt ? p.price : undefined,
    sku: `RV-${skuPrefix[p.category]}-${String(i + 1).padStart(3, '0')}`,
    size: p.size,
    description: p.description.join('\n\n'),
    ingredients: p.ingredients,
    nutrients: p.benefits.join('; '),
    halal: true,
    images: [],
    visual: p.visual,
    status: 'Active',
    createdAt: at(200 - i * 4),
  }));
  products.push({
    id: 'gac-seed-oil',
    name: 'Gac Seed Oil (draft)',
    slug: 'gac-seed-oil',
    categoryId: 'skincare',
    price: 69,
    sku: 'RV-SK-015',
    size: '30 ml',
    description: 'Draft product for the admin demo. Not on the shop.',
    ingredients: 'To be confirmed.',
    nutrients: '',
    halal: true,
    images: [],
    visual: 'serum',
    status: 'Draft',
    createdAt: at(6),
  });

  const low = new Set(['gac-nano-powder', 'spf-50-sunscreen', 'antioxidant-chili-sauce']);
  const inventory: InventoryItem[] = products.map((p) => {
    const reorderLevel = p.categoryId === 'bundles' ? 10 : 20;
    const onHand = low.has(p.id) ? int(3, reorderLevel - 4) : p.status === 'Draft' ? 0 : int(35, 180);
    const restockAt = at(int(8, 40));
    return {
      id: p.id,
      productId: p.id,
      onHand,
      reorderLevel,
      lastRestock: p.status === 'Draft' ? undefined : restockAt,
      adjustments:
        p.status === 'Draft'
          ? []
          : [{ id: `adj-${p.id}-1`, type: 'Restock', qty: onHand + int(20, 60), note: 'Opening stock from Chuping', by: 'u-afeef', at: restockAt }],
    };
  });

  // ── People ──
  const customers: Customer[] = Array.from({ length: 40 }, (_, i) => {
    // The second 20 get a different surname, so every name and email is unique.
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 3 + Math.floor(i / FIRST.length)) % LAST.length]}`;
    const state = pick(STATES);
    return {
      id: `c-${String(i + 1).padStart(3, '0')}`,
      name,
      email: `${slugify(name).replace(/-/g, '.')}@example.com`,
      phone: `+60 1${int(0, 9)}-${int(100, 999)} ${int(1000, 9999)}`,
      addresses: [{ label: 'Home', line: `${int(1, 120)}, Jalan ${pick(['Merdeka', 'Bunga Raya', 'Kangar', 'Seri Indah', 'Damai'])}, ${state}` }],
      rewardsPoints: 0,
      status: i === 37 ? 'Blocked' : 'Active',
      joinedAt: at(int(95, 400)),
    };
  });

  const users: AdminUser[] = STAFF.map((u) => ({ ...u, status: 'Active' }));

  // ── Vouchers (RUVIA10 and PERLIS15 are the shop's own codes) ──
  const vouchers: Voucher[] = [
    { id: 'RUVIA10', code: 'RUVIA10', type: 'Percent', value: 10, minSpend: 0, startsAt: at(120), endsAt: iso(now + 60 * DAY), usageLimit: 500, used: 0, appliesTo: 'all', active: true },
    { id: 'PERLIS15', code: 'PERLIS15', type: 'Percent', value: 15, minSpend: 50, startsAt: at(120), endsAt: iso(now + 60 * DAY), usageLimit: 300, used: 0, appliesTo: 'all', active: true },
    { id: 'MERDEKA8', code: 'MERDEKA8', type: 'Fixed', value: 8, minSpend: 60, startsAt: at(100), endsAt: at(80), usageLimit: 200, used: 0, appliesTo: 'all', active: true },
    { id: 'NEWYEAR', code: 'NEWYEAR', type: 'Free shipping', value: 0, minSpend: 40, startsAt: iso(now + 30 * DAY), endsAt: iso(now + 45 * DAY), usageLimit: 1000, used: 0, appliesTo: 'all', active: true },
  ];

  // ── Orders: 120 over the last 90 days, newest have open statuses ──
  const live = products.filter((p) => p.status === 'Active');
  const orders: Order[] = [];
  for (let i = 0; i < 120; i++) {
    const daysAgo = Math.floor(((119 - i) / 120) * 90 + r() * 0.7); // RV-240001 is the oldest
    const created = now - daysAgo * DAY - int(0, 20 * 3_600_000);
    const cust = customers[i % 10 === 0 ? i % 10 : int(0, customers.length - 1)];
    const items = Array.from({ length: int(1, 3) }, () => {
      const p = pick(live);
      return { productId: p.id, name: p.name, qty: int(1, 3), unitPrice: p.salePrice ?? p.price };
    }).filter((it, k, a) => a.findIndex((x) => x.productId === it.productId) === k);
    const subtotal = round(items.reduce((n, it) => n + it.qty * it.unitPrice, 0));
    const v = r() < 0.25 ? pick([vouchers[0], vouchers[1]]) : undefined;
    const discount = v && subtotal >= v.minSpend ? round(subtotal * (v.value / 100)) : 0;
    if (v && discount) v.used++;
    const shipping = subtotal - discount >= FREE_SHIPPING ? 0 : r() < 0.15 ? 15 : 8;
    let status: FulfilmentStatus;
    if (daysAgo <= 1) status = pick(['Pending', 'Pending', 'Paid', 'Paid']);
    else if (daysAgo <= 4) status = pick(['Paid', 'Packed', 'Shipped', 'Shipped']);
    else if (daysAgo <= 8) status = pick(['Shipped', 'Delivered', 'Delivered']);
    else status = r() < 0.06 ? 'Cancelled' : r() < 0.05 ? 'Return requested' : 'Delivered';
    const paid = status !== 'Pending' && status !== 'Cancelled';
    const by = 'u-syafiq';
    const timeline = [{ at: iso(created), text: 'Order placed online', by: 'Shopper' }];
    const steps: FulfilmentStatus[] = ['Paid', 'Packed', 'Shipped', 'Delivered'];
    const reach = status === 'Return requested' ? 4 : steps.indexOf(status) + 1;
    for (let s = 0; s < reach; s++) timeline.push({ at: iso(created + (s + 1) * DAY * 0.6), text: `Marked ${steps[s]}`, by });
    if (status === 'Return requested') timeline.push({ at: iso(created + 4 * DAY), text: 'Return requested by customer', by: 'Shopper' });
    if (status === 'Cancelled') timeline.push({ at: iso(created + 0.3 * DAY), text: 'Cancelled: customer changed their mind', by });
    const total = round(subtotal - discount + shipping);
    orders.push({
      id: `RV-${String(240001 + i)}`,
      customerId: cust.id,
      items,
      subtotal,
      discount,
      voucherCode: discount ? v!.code : undefined,
      shipping,
      sst: 0,
      total,
      paymentStatus: paid ? 'Paid' : 'Unpaid',
      fulfilmentStatus: status,
      tracking: ['Shipped', 'Delivered', 'Return requested'].includes(status) ? `MY${int(10000000, 99999999)}` : undefined,
      notes: '',
      cancelReason: status === 'Cancelled' ? 'Customer changed their mind' : undefined,
      channel: r() < 0.1 ? 'Phone' : 'Online',
      source: 'sample',
      timeline,
      createdAt: iso(created),
    });
    if (status !== 'Cancelled') cust.rewardsPoints += Math.floor(subtotal - discount);
  }
  orders.reverse(); // newest first

  // ── Reviews: 60, about 8 waiting, 3 hidden ──
  const reviews: Review[] = Array.from({ length: 60 }, (_, i) => {
    const [rating, text] = i === 4 ? REVIEW_TEXT[9] : REVIEW_TEXT[i % 9];
    const status = i === 4 ? 'Pending' : i < 8 ? 'Pending' : i % 20 === 7 ? 'Hidden' : 'Approved';
    return {
      id: `r-${String(i + 1).padStart(3, '0')}`,
      productId: pick(live).id,
      customerId: pick(customers).id,
      rating,
      text,
      status,
      adminReply: status === 'Approved' && i % 6 === 0 ? 'Thank you for the kind words!' : '',
      createdAt: at(Math.floor(i * 1.4) + 1),
    };
  });

  // ── Lucky draw (entry rule as on the Rewards page) ──
  const entrants = customers.slice(0, 24).map((c, i) => ({ customerId: c.id, entries: 1 + (i % 4) }));
  const draws: LuckyDraw[] = [
    {
      id: 'd-001',
      name: 'Monthly lucky draw: Inside-Out Glow Set',
      startsAt: at(30),
      endsAt: iso(now + 6 * DAY),
      prizes: [{ name: 'Inside-Out Glow Set', qty: 3 }],
      entryRule: 'One entry per RM 20 spent as a member',
      entrants,
      winners: [],
      published: false,
      status: 'Running',
    },
    {
      id: 'd-000',
      name: 'Last month: Kitchen Trio',
      startsAt: at(62),
      endsAt: at(31),
      prizes: [{ name: 'Kitchen Trio', qty: 3 }],
      entryRule: 'One entry per RM 20 spent as a member',
      entrants: customers.slice(10, 30).map((c, i) => ({ customerId: c.id, entries: 1 + (i % 3) })),
      winners: [
        { customerId: customers[12].id, prize: 'Kitchen Trio' },
        { customerId: customers[19].id, prize: 'Kitchen Trio' },
        { customerId: customers[25].id, prize: 'Kitchen Trio' },
      ],
      published: true,
      status: 'Ended',
    },
  ];

  // ── Content: banners, the shop's recipes and FAQs ──
  const content: ContentItem[] = [
    { id: 'b-1', type: 'banner', title: 'Grown in Perlis. Made to glow.', body: 'Home hero', link: '#/shop', buttonText: 'Shop bestsellers', linkedProducts: [], status: 'Published', publishAt: at(60), order: 1, updatedAt: at(10) },
    { id: 'b-2', type: 'banner', title: 'Inside-Out Glow Set', body: 'Bundle promotion', link: '#/product/inside-out-glow-set', buttonText: 'See the set', linkedProducts: ['inside-out-glow-set'], status: 'Published', publishAt: at(20), order: 2, updatedAt: at(5) },
    { id: 'b-3', type: 'banner', title: 'Free delivery over RM 80', body: 'Shipping promotion', link: '#/shop', buttonText: 'Start shopping', linkedProducts: [], status: 'Draft', publishAt: iso(now + 7 * DAY), order: 3, updatedAt: at(2) },
    ...RECIPES.map<ContentItem>((rc, i) => ({
      id: `rc-${rc.slug}`,
      type: 'recipe',
      title: rc.name,
      body: `${rc.ingredients.map((g) => `${g.qty} ${g.name}`).join('\n')}\n\n${rc.steps.map((s, k) => `${k + 1}. ${s}`).join('\n')}`,
      link: `#/recipes/${rc.slug}`,
      buttonText: 'View recipe',
      linkedProducts: [rc.uses],
      status: 'Published',
      publishAt: at(90),
      order: i + 1,
      updatedAt: at(30 - i),
    })),
    ...FAQS.map<ContentItem>(([q, a], i) => ({ id: `f-${i + 1}`, type: 'faq', title: q, body: a, link: '#/help', buttonText: '', linkedProducts: [], status: 'Published', publishAt: at(90), order: i + 1, updatedAt: at(40) })),
  ];

  return {
    version: DB_VERSION,
    seededAt: iso(now),
    products,
    categories,
    inventory,
    orders,
    customers,
    reviews,
    vouchers,
    draws,
    content,
    users,
    activity: [],
    settings: {
      storeName: 'Ruvia',
      email: 'hello@ruvia.my',
      phone: '+60 1X-XXX XXXX',
      address: 'Chuping, Perlis, Malaysia',
      shippingStandard: 8,
      shippingExpress: 15,
      freeShippingThreshold: FREE_SHIPPING,
      sstRate: 0,
      demoSlow: false,
      demoError: false,
    },
  };
}

const FAQS: [string, string][] = [
  ['Are Ruvia products Halal?', 'Yes. All our ingredients come from JAKIM-recognised Halal-certified suppliers. Certificate details will be listed here once issued.'],
  ['How long does delivery take?', 'Standard delivery takes 2–4 working days in Peninsular Malaysia and 4–7 in Sabah, Sarawak and Labuan. Express is next working day in Peninsular Malaysia.'],
  ['How do I earn and use Rewards points?', 'You earn a point for every RM 1 you spend and 20 points per review. Redeem them at checkout for vouchers, free delivery or free products.'],
  ['Do you ship outside Malaysia?', 'Not yet. We plan to ship to Singapore and Brunei next.'],
];

export const round = (n: number) => Math.round(n * 100) / 100;
