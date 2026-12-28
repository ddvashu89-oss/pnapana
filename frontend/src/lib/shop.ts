import { authFetch, getApiUrl } from './api';

/** Store departments, in display order. */
export const departments: Record<string, string> = {
  fertilisers: 'Fertilisers & nutrition',
  soil: 'Soil & potting',
  tools: 'Gardening tools',
  watering: 'Watering',
  meters: 'Plant monitoring',
  protection: 'Plant protection',
  planters: 'Pots & accessories',
  kits: 'Gardening kits',
};
/** Every category the server accepts, including ones used by older products. */
export const categories: Record<string, string> = {
  all: 'All',
  ...departments,
  remedies: 'Remedies',
  gifts: 'Gift sets',
  compost: 'Compost',
  gloves: 'Gloves',
  supports: 'Supports',
  irrigation: 'Irrigation',
  accessories: 'Accessories',
};
export const tasks = [
  ['Feed my plants', 'fertilisers', 'compost'],
  ['Repot or refresh soil', 'soil', 'planters', 'supports', 'kits'],
  ['Manage pests', 'protection', 'remedies'],
  ['Water more easily', 'watering', 'meters', 'irrigation'],
  ['Trim or tidy up', 'tools', 'gloves', 'accessories'],
  ['Start a new garden', 'kits', 'gifts'],
];
export type Pack = { sku: string; label: string; price: number; stock: number; previous?: number };
export type Review = { stars: number; comment: string; verified?: boolean };
export type Product = {
  slug: string;
  name: string;
  category: string;
  space: string;
  image: number | string;
  description: string;
  words: string;
  essential: boolean;
  contents: string;
  packs: Pack[];
  state?: string;
  reviews?: Review[];
  tags?: string[];
  pairs?: string[];
  care?: string;
  featured?: boolean;
  gallery?: string[];
};
/** A compact product reference returned by recommendations and Garden AI. */
export type Card = {
  slug: string;
  name: string;
  category: string;
  image: number | string;
  space: string;
  sku: string;
  label: string;
  price: number;
  stock: number;
};
export type Coupon = { code: string; percent: number; note: string; min?: number };
export type StoreSettings = {
  free_from: number;
  delivery_fee: number;
  wrap_fee: number;
  low_stock: number;
  banner: string;
};
export type Catalog = {
  products: Product[];
  sample: boolean;
  mock: boolean;
  ready: boolean;
  settings: StoreSettings;
  coupons: Coupon[];
  testUpi: string;
};
export type Basket = { cart: Record<string, number>; saved: string[] };
export type Address = { id: string; address: string };
export type Alert = { sku: string; stock: number };
export type Account = {
  basket: Basket;
  revision: number;
  addresses: Address[];
  recent?: string[];
  alerts?: Alert[];
};
export type Bill = {
  subtotal: number;
  shipping: number;
  discount: number;
  wrap: number;
  total: number;
  quoteId: string;
  code?: string;
};
export type Payment = { reference: string; attempt: string; state: string; total: number };
export type OrderLine = {
  slug: string;
  sku: string;
  name: string;
  label: string;
  qty: number;
  price?: number;
};
export type Order = Payment & {
  tracking: string;
  created_at: string;
  is_test?: boolean;
  return_state?: string | null;
  events?: { event: string; created_at: string }[];
  snapshot: Bill & {
    address?: Record<string, string>;
    note: string;
    lines: OrderLine[];
    delivery?: Estimate | null;
  };
  /** Browser-only test orders keep their own simulated payment log. */
  local?: boolean;
  payments?: { id: string; state: string; at: string }[];
};
export type Estimate = { min: number; max: number; zone: string };

export const DEFAULT_SETTINGS: StoreSettings = {
  free_from: 79900,
  delivery_fee: 6900,
  wrap_fee: 7900,
  low_stock: 5,
  banner: '',
};
export const TEST_UPI_ID = 'pnapana.test@sandbox.invalid';
export const money = (n: number) => '₹' + (n / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const bulk = (p: Pack) => ['30 kg', '50 kg'].includes(p.label);

/** Where a product picture comes from: sprite sheet cell, bundled art or an admin upload. */
export function imageUrl(image: number | string): string | null {
  if (typeof image === 'number') return null;
  if (image.startsWith('products/')) return '/shop-art/' + image;
  return '/backend/uploads/shop/' + image;
}

export async function shop<T = void>(action: string, body: object = {}): Promise<T> {
  const path = 'shop.php?action=' + encodeURIComponent(action);
  const res =
    action === 'catalog'
      ? await fetch(getApiUrl(path), { cache: 'no-store' })
      : await authFetch(path, {
          method: 'POST',
          body: body instanceof FormData ? body : JSON.stringify(body),
        });
  const data = await res.json();
  if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Store unavailable.');
  return data;
}

/** Public, rule-based suggestions. Products and prices always come from the server catalogue. */
export async function recommend(params: {
  tags?: string[];
  q?: string;
  season?: boolean;
  budget?: number;
  limit?: number;
  exclude?: string[];
  signal?: AbortSignal;
}): Promise<{ products: Card[]; sample: boolean }> {
  const search = new URLSearchParams({ action: 'recommend', limit: String(params.limit || 4) });
  if (params.tags?.length) search.set('tags', params.tags.join(','));
  if (params.q) search.set('q', params.q.slice(0, 300));
  if (params.season) search.set('season', '1');
  if (params.budget) search.set('budget', String(Math.max(1, Math.round(params.budget / 100)))); // paise → rupees
  if (params.exclude?.length) search.set('exclude', params.exclude.join(','));
  try {
    const res = await fetch(getApiUrl('shop.php?' + search), { signal: params.signal });
    const data = await res.json();
    if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Suggestions unavailable.');
    return data;
  } catch (error) {
    // Free-text questions need the server's keyword rules; tag rails can use the bundled sample.
    if (params.signal?.aborted || params.q) throw error;
    const res = await fetch('/shop-art/catalog.json', { cache: 'force-cache', signal: params.signal });
    if (!res.ok) throw error;
    const sample: Product[] = (await res.json()).products;
    const tags = [...(params.tags || []), ...(params.season ? season().tags : [])];
    return { products: pick(sample, tags, params).map(toCard), sample: true };
  }
}

/** Load the catalogue, falling back to the bundled sample file if the API is unreachable. */
export async function loadCatalog(): Promise<Catalog> {
  try {
    const data = await shop<Catalog>('catalog');
    return { ...data, settings: { ...DEFAULT_SETTINGS, ...data.settings }, coupons: data.coupons || [] };
  } catch {
    const res = await fetch('/shop-art/catalog.json', { cache: 'force-cache' });
    if (!res.ok) throw new Error('Store unavailable.');
    const data = await res.json();
    return {
      products: data.products,
      sample: true,
      mock: false,
      ready: false,
      settings: DEFAULT_SETTINGS,
      coupons: data.coupons || [],
      testUpi: TEST_UPI_ID,
    };
  }
}

export function merge(products: Product[], account: Basket, guest: Basket): Basket {
  const cart: Basket['cart'] = {};
  for (const p of products)
    for (const { sku } of p.packs) {
      const n = Math.max(Number(guest.cart?.[sku]) || 0, Number(account.cart?.[sku]) || 0);
      if (Number.isInteger(n) && n > 0) cart[sku] = Math.min(n, 99);
    }
  const saved = products
    .filter((p) => account.saved?.includes(p.slug) || guest.saved?.includes(p.slug))
    .map((p) => p.slug);
  return { cart, saved };
}

export const defaults = {
  category: 'all',
  space: '',
  min: 0,
  max: 0,
  essential: false,
  big: false,
  task: -1,
  available: false,
};
export type Filter = typeof defaults;
const clean = (s: string) => s.toLowerCase().replaceAll('fertilizer', 'fertiliser').trim();
const haystackOf = (p: Product) =>
  clean([p.name, p.words, categories[p.category], p.contents, (p.tags || []).join(' ')].join(' '));

export function results(
  products: Product[],
  f: Filter,
  search: string,
  sort: string,
  chosen: Record<string, string>,
) {
  const terms = clean(search).split(/\s+/);
  const rows = products.flatMap((p) => {
    if (
      (f.category !== 'all' && p.category !== f.category) ||
      (f.space && p.space !== 'both' && p.space !== f.space) ||
      (f.essential && !p.essential) ||
      (f.task >= 0 && !tasks[f.task].includes(p.category))
    )
      return [];
    const haystack = haystackOf(p);
    const packs = p.packs.filter(
      (a) =>
        (!f.max || a.price <= f.max) &&
        (!f.min || a.price >= f.min) &&
        (!f.big || bulk(a)) &&
        (!f.available || a.stock > 0) &&
        terms.every((t) => haystack.includes(t) || clean(a.label).includes(t)),
    );
    const a = packs.find((a) => a.sku === chosen[p.slug]) || packs.find((a) => a.stock) || packs[0];
    return a ? [{ p, a, packs }] : [];
  });
  if (sort === 'az') rows.sort((x, y) => x.p.name.localeCompare(y.p.name));
  if (['cheap', 'high'].includes(sort))
    rows.sort((x, y) => (x.a.price - y.a.price) * (sort === 'cheap' ? 1 : -1));
  if (sort === 'featured')
    rows.sort((x, y) => Number(!!y.p.featured) - Number(!!x.p.featured) || Number(y.p.essential) - Number(x.p.essential));
  if (sort === 'relevance' && search.trim()) {
    const q = clean(search);
    rows.sort((x, y) => Number(clean(y.p.name).includes(q)) - Number(clean(x.p.name).includes(q)));
  }
  return rows;
}

/** Search-as-you-type suggestions: matching departments first, then product names. */
export function suggestions(products: Product[], query: string, limit = 6) {
  const q = clean(query);
  if (q.length < 2) return { departments: [] as string[], products: [] as Product[] };
  const terms = q.split(/\s+/);
  const deps = Object.entries(departments)
    .filter(([key, label]) => clean(label).includes(q) || key.startsWith(q))
    .map(([key]) => key)
    .slice(0, 2);
  const matches = products
    .filter((p) => terms.every((t) => haystackOf(p).includes(t)))
    .sort((a, b) => Number(clean(b.name).startsWith(q)) - Number(clean(a.name).startsWith(q)))
    .slice(0, limit);
  return { departments: deps, products: matches };
}

export function cheapest(p: Product): Pack | undefined {
  return [...p.packs].filter((a) => a.stock > 0).sort((a, b) => a.price - b.price)[0] || p.packs[0];
}

export function toCard(p: Product): Card {
  const a = cheapest(p)!;
  return {
    slug: p.slug,
    name: p.name,
    category: p.category,
    image: p.image,
    space: p.space,
    sku: a.sku,
    label: a.label,
    price: a.price,
    stock: a.stock,
  };
}

/**
 * In-store personalised ranking. Mirrors the server rules: treatments are only
 * offered when the tags name a pest or disease, and sold-out items are skipped.
 */
export function pick(products: Product[], tags: string[], opts: { budget?: number; limit?: number; exclude?: string[] } = {}) {
  const treatment = tags.some((t) => ['pests', 'sticky-leaves', 'fungus', 'leaf-spots', 'fungus-gnats'].includes(t));
  return products
    .flatMap((p) => {
      const a = cheapest(p);
      if (!a || !a.stock || opts.exclude?.includes(p.slug) || (opts.budget && a.price > opts.budget)) return [];
      if (p.category === 'protection' && !treatment && !tags.some((t) => ['scorch', 'dusty-leaves'].includes(t))) return [];
      if (tags.includes('indoor') && p.space === 'outdoor') return [];
      let score = tags.length ? (p.tags || []).filter((t) => tags.includes(t)).length * 10 : p.essential ? 5 : p.featured ? 3 : 0;
      if (score <= 0) return [];
      score += p.essential ? 1 : 0;
      return [{ p, score, price: a.price }];
    })
    .sort((x, y) => y.score - x.score || x.price - y.price)
    .slice(0, opts.limit || 4)
    .map(({ p }) => p);
}

/** Season in India for the current month. */
export function season(month = new Date().getMonth() + 1) {
  if (month >= 3 && month <= 6) return { name: 'Summer', tags: ['summer', 'scorch', 'dry-soil', 'vacation'] };
  if (month >= 7 && month <= 9) return { name: 'Monsoon', tags: ['monsoon', 'drainage', 'overwatering', 'monitoring'] };
  return { name: 'Winter', tags: ['winter', 'dry-air', 'humidity', 'pale-leaves'] };
}

// --- Shared browser state: cart count and adds made outside the shop page ---------
const PENDING = 'shop.pending';
const COUNT = 'shop.count';
export const CART_EVENT = 'pnapana:cart';

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) || 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function cartCount(): number {
  return Number(read<number>(COUNT, 0)) || 0;
}

export function publishCount(n: number) {
  try {
    localStorage.setItem(COUNT, JSON.stringify(n));
  } catch {
    // Storage can be unavailable in private modes; the badge is cosmetic.
  }
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: n }));
}

/** Queue an item added from Garden AI, Plant Doctor or the dashboard. The shop merges it on load. */
export function queueAdd(sku: string, qty = 1) {
  const pending = read<Record<string, number>>(PENDING, {});
  pending[sku] = Math.min(99, (pending[sku] || 0) + qty);
  try {
    localStorage.setItem(PENDING, JSON.stringify(pending));
  } catch {
    return false;
  }
  publishCount(cartCount() + qty);
  return true;
}

export function takePending(): Record<string, number> {
  const pending = read<Record<string, number>>(PENDING, {});
  localStorage.removeItem(PENDING);
  return pending;
}

// --- Browser-only test orders (used when the server sandbox is off) ----------------
const LOCAL_ORDERS = 'shop.testOrders';
export function localOrders(): Order[] {
  const list = read<Order[]>(LOCAL_ORDERS, []);
  return Array.isArray(list) ? list : [];
}
export function saveLocalOrders(list: Order[]) {
  try {
    localStorage.setItem(LOCAL_ORDERS, JSON.stringify(list.slice(0, 30)));
  } catch {
    // Test history is optional.
  }
}
export function testReference(prefix = 'TEST') {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return prefix + '-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export const ORDER_STEPS = ['pending', 'paid', 'packed', 'shipped', 'delivered'];
export const RETURN_REASONS: Record<string, string> = {
  damaged: 'Arrived damaged',
  'wrong-item': 'Wrong item',
  'missing-item': 'Item missing',
  'not-as-described': 'Not as described',
  'no-longer-needed': 'No longer needed',
};

/** Same PIN-zone rules as the server, used if the API cannot be reached. */
export function estimateFor(pin: string): Estimate | null {
  if (!/^[1-9][0-9]{5}$/.test(pin)) return null;
  if (['11', '40', '56', '60', '70', '50', '41', '38'].includes(pin.slice(0, 2))) return { min: 2, max: 3, zone: 'Metro' };
  if (pin[0] === '7' || pin[0] === '8') return { min: 5, max: 7, zone: 'East & North-East' };
  if (pin[0] === '9') return { min: 7, max: 10, zone: 'Army postal' };
  return { min: 3, max: 5, zone: 'Regional' };
}

export async function getEstimate(pin: string): Promise<Estimate> {
  const local = estimateFor(pin);
  if (!local) throw new Error('Enter a valid 6-digit PIN code.');
  try {
    const res = await fetch(getApiUrl('shop.php?action=estimate&pin=' + encodeURIComponent(pin)));
    const data = await res.json();
    if (res.ok && data.status === 'success') return data.estimate;
  } catch {
    // Fall back to the bundled rules below.
  }
  return local;
}
