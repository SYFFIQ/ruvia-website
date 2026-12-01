// Data model for Ruvia Admin (see "Core data entities" in the requirements doc).
// Stored in Netlify Database by the API (netlify/functions/api); see the schema in
// netlify/database/migrations.
import type { VisualKind } from '../data/products';

export type { StaffRole as Role } from '../data/staff';
import type { StaffRole as Role } from '../data/staff';

export type ProductStatus = 'Draft' | 'Active' | 'Archived';
export interface AdminProduct {
  id: string; // the shop slug for seeded products
  name: string;
  slug: string;
  categoryId: string;
  price: number;
  salePrice?: number;
  sku: string;
  size: string;
  description: string;
  ingredients: string;
  nutrients: string;
  halal: boolean;
  images: string[]; // data URLs from local files
  visual: VisualKind;
  status: ProductStatus;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
  order: number;
}

export type AdjustmentType = 'Restock' | 'Damage' | 'Correction' | 'Sale' | 'Reversal';
export interface Adjustment {
  id: string;
  type: AdjustmentType;
  qty: number; // signed
  note: string;
  by: string;
  at: string;
}
export interface InventoryItem {
  id: string; // = productId
  productId: string;
  onHand: number;
  reorderLevel: number;
  lastRestock?: string;
  adjustments: Adjustment[];
}

export type PaymentStatus = 'Unpaid' | 'Paid' | 'Refunded';
export type FulfilmentStatus = 'Pending' | 'Paid' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Return requested' | 'Returned';
export interface OrderItem { productId: string; name: string; qty: number; unitPrice: number; pack?: string }
export interface ShipTo { name: string; email: string; phone: string; address: string }
export interface TimelineEntry { at: string; text: string; by: string }
export interface Order {
  id: string;
  customerId: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  voucherCode?: string;
  shipping: number;
  sst: number;
  total: number;
  paymentStatus: PaymentStatus;
  fulfilmentStatus: FulfilmentStatus;
  tracking?: string;
  notes: string;
  cancelReason?: string;
  channel: 'Online' | 'Phone' | 'Walk-in';
  source: 'sample' | 'shop' | 'admin';
  timeline: TimelineEntry[];
  createdAt: string;
  // Orders placed on the shop also carry:
  shipTo?: ShipTo;
  delivery?: 'standard' | 'express';
  paymentMethod?: string; // e.g. "FPX", "Card", "GrabPay"
  points?: number; // Rewards points the order earns once paid
  savings?: number; // saved against compare-at prices
}

export interface Address { label: string; line: string }
export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  addresses: Address[];
  rewardsPoints: number;
  status: 'Active' | 'Blocked' | 'Anonymised';
  joinedAt: string;
}

export type ReviewStatus = 'Pending' | 'Approved' | 'Hidden';
export interface Review {
  id: string;
  productId: string;
  customerId: string;
  rating: number;
  text: string;
  status: ReviewStatus;
  adminReply: string;
  createdAt: string;
}

export type VoucherType = 'Percent' | 'Fixed' | 'Free shipping';
export interface Voucher {
  id: string; // = code
  code: string;
  type: VoucherType;
  value: number;
  minSpend: number;
  startsAt: string;
  endsAt: string;
  usageLimit: number;
  used: number;
  appliesTo: string; // 'all', or a category id
  active: boolean; // false = deactivated
}

export interface Prize { name: string; qty: number }
export interface Winner { customerId: string; prize: string }
export interface LuckyDraw {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  prizes: Prize[];
  entryRule: string;
  entrants: { customerId: string; entries: number }[];
  winners: Winner[];
  published: boolean;
  status: 'Draft' | 'Scheduled' | 'Running' | 'Ended';
}

export type ContentType = 'banner' | 'recipe' | 'faq';
export interface ContentItem {
  id: string;
  type: ContentType;
  title: string;
  body: string;
  image?: string;
  link: string;
  buttonText: string;
  linkedProducts: string[];
  status: 'Draft' | 'Published' | 'Unpublished';
  publishAt: string;
  order: number;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: 'Active' | 'Invited' | 'Deactivated';
  lastSignIn?: string;
  /** True once a password is set (the password itself never leaves the server). */
  hasPassword?: boolean;
}

export interface ActivityEntry {
  id: string;
  userId: string;
  action: 'Created' | 'Updated' | 'Deleted' | 'Signed in' | 'Signed out' | 'Reset';
  entity: string;
  entityId: string;
  summary: string;
  at: string;
}

export interface Settings {
  storeName: string;
  email: string;
  phone: string;
  address: string;
  shippingStandard: number;
  shippingExpress: number;
  freeShippingThreshold: number;
  sstRate: number; // percent
  demoSlow: boolean; // show loading skeletons for 800 ms
  demoError: boolean; // lists show the error state
}

/** Record versions from the database, per collection and id (for safe concurrent edits). */
export type Versions = Partial<Record<Collection, Record<string, number>>>;

export interface DB {
  version: number;
  seededAt: string;
  products: AdminProduct[];
  categories: Category[];
  inventory: InventoryItem[];
  orders: Order[];
  customers: Customer[];
  reviews: Review[];
  vouchers: Voucher[];
  draws: LuckyDraw[];
  content: ContentItem[];
  users: AdminUser[];
  activity: ActivityEntry[];
  settings: Settings;
}

export type Collection = Exclude<keyof DB, 'version' | 'seededAt' | 'settings' | 'activity'>;
