// Roles, the CRUD matrix and the sidebar, straight from the requirements doc.
import type { Role } from './types';

export type ModuleId =
  | 'dashboard' | 'reports'
  | 'products' | 'categories' | 'inventory'
  | 'orders' | 'customers' | 'reviews'
  | 'vouchers' | 'draws' | 'content'
  | 'users' | 'activity' | 'settings';

export type Op = 'C' | 'R' | 'U' | 'D';

export const ROLE_LABEL: Record<Role, string> = {
  super: 'Super Admin',
  product: 'Product Manager',
  marketing: 'Marketing',
  support: 'Order / Support',
};

// '' = the module is hidden for that role.
const MATRIX: Record<ModuleId, Record<Role, string>> = {
  dashboard: { super: 'R', product: 'R', marketing: 'R', support: 'R' },
  reports: { super: 'R', product: 'R', marketing: 'R', support: 'R' },
  products: { super: 'CRUD', product: 'CRUD', marketing: 'R', support: 'R' },
  categories: { super: 'CRUD', product: 'CRUD', marketing: 'R', support: 'R' },
  inventory: { super: 'CRU', product: 'CRU', marketing: 'R', support: 'R' },
  orders: { super: 'CRU', product: 'R', marketing: 'R', support: 'CRU' },
  customers: { super: 'CRUD', product: 'R', marketing: 'R', support: 'CRU' },
  reviews: { super: 'RUD', product: 'R', marketing: 'RUD', support: 'R' },
  vouchers: { super: 'CRUD', product: 'R', marketing: 'CRUD', support: 'R' },
  draws: { super: 'CRUD', product: '', marketing: 'CRU', support: 'R' },
  content: { super: 'CRUD', product: 'CRU', marketing: 'CRUD', support: '' },
  users: { super: 'CRUD', product: '', marketing: '', support: '' },
  activity: { super: 'R', product: '', marketing: '', support: '' },
  settings: { super: 'RU', product: '', marketing: '', support: '' },
};

export const can = (role: Role | undefined, m: ModuleId, op: Op = 'R') => !!role && MATRIX[m][role].includes(op);
export const rights = (role: Role, m: ModuleId) => MATRIX[m][role];

export type IconName =
  | 'home' | 'chart' | 'box' | 'folder' | 'layers' | 'receipt' | 'users' | 'star'
  | 'ticket' | 'gift' | 'image' | 'shield' | 'list' | 'gear';

export interface NavItem { id: ModuleId; label: string; to: string; icon: IconName; badge?: 'orders' | 'reviews' | 'stock' }
export interface NavGroup { id: string; label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', to: '/admin', icon: 'home' },
      { id: 'reports', label: 'Reports', to: '/admin/reports', icon: 'chart' },
    ],
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    items: [
      { id: 'products', label: 'Products', to: '/admin/products', icon: 'box' },
      { id: 'categories', label: 'Categories', to: '/admin/categories', icon: 'folder' },
      { id: 'inventory', label: 'Inventory', to: '/admin/inventory', icon: 'layers', badge: 'stock' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    items: [
      { id: 'orders', label: 'Orders', to: '/admin/orders', icon: 'receipt', badge: 'orders' },
      { id: 'customers', label: 'Customers', to: '/admin/customers', icon: 'users' },
      { id: 'reviews', label: 'Reviews', to: '/admin/reviews', icon: 'star', badge: 'reviews' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    items: [
      { id: 'vouchers', label: 'Vouchers', to: '/admin/vouchers', icon: 'ticket' },
      { id: 'draws', label: 'Lucky draw', to: '/admin/lucky-draw', icon: 'gift' },
      { id: 'content', label: 'Content', to: '/admin/content', icon: 'image' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { id: 'users', label: 'Admin users', to: '/admin/users', icon: 'shield' },
      { id: 'activity', label: 'Activity log', to: '/admin/activity', icon: 'list' },
      { id: 'settings', label: 'Settings', to: '/admin/settings', icon: 'gear' },
    ],
  },
];

/** The sidebar item and group for a path, for the breadcrumb and the active state. */
export function navFor(path: string): { group: NavGroup; item: NavItem } | null {
  let best: { group: NavGroup; item: NavItem } | null = null;
  for (const group of NAV)
    for (const item of group.items) {
      const hit = item.to === '/admin' ? path === '/admin' || path === '/admin/' : path === item.to || path.startsWith(item.to + '/');
      if (hit && (!best || item.to.length > best.item.to.length)) best = { group, item };
    }
  return best;
}
