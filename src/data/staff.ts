// The four starting staff accounts for Ruvia Admin. The API seeds them into the
// database on first run; their first password comes from the ADMIN_SEED_PASSWORD
// environment variable (see README). Shared by the admin and the API.
export type StaffRole = 'super' | 'product' | 'marketing' | 'support';

export const STAFF: { id: string; name: string; email: string; role: StaffRole }[] = [
  { id: 'u-zaim', name: 'Zaim Muntasir', email: 'zaim@ruvia.my', role: 'super' },
  { id: 'u-afeef', name: 'Muhammad Afeef Ikhwan', email: 'afeef@ruvia.my', role: 'product' },
  { id: 'u-amirul', name: 'Muhammad Amirul', email: 'amirul@ruvia.my', role: 'marketing' },
  { id: 'u-syafiq', name: 'Mohamad Syafiq', email: 'syafiq@ruvia.my', role: 'support' },
];

/** Ruvia Admin, served next to the shop. */
export const ADMIN_URL = '/admin.html';
