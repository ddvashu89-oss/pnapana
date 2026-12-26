import { authFetch, getApiUrl } from './api';

export const categories: Record<string, string> = {
  all: 'All',
  fertilisers: 'Fertilisers',
  remedies: 'Remedies',
  tools: 'Tools',
  soil: 'Soil & mixes',
  watering: 'Watering',
  planters: 'Planters',
  gifts: 'Gift sets',
  compost: 'Compost',
  protection: 'Pest control',
  gloves: 'Gloves',
  supports: 'Supports',
  meters: 'Meters',
  irrigation: 'Irrigation',
  accessories: 'Accessories',
};
export const tasks = [
  ['Feed my plants', 'fertilisers', 'compost'],
  ['Repot or refresh soil', 'soil', 'planters', 'supports'],
  ['Manage pests', 'protection', 'remedies'],
  ['Water more easily', 'watering', 'meters', 'irrigation'],
  ['Trim or tidy up', 'tools', 'gloves', 'accessories'],
  ['Choose a gift', 'gifts'],
];
export type Pack = { sku: string; label: string; price: number; stock: number; previous?: number };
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
  reviews?: { stars: number; comment: string }[];
};
export type Basket = { cart: Record<string, number>; saved: string[] };
export type Address = { id: string; address: string };
export type Account = { basket: Basket; revision: number; addresses: Address[] };
export type Bill = {
  subtotal: number;
  shipping: number;
  discount: number;
  wrap: number;
  total: number;
  quoteId: string;
};
export type Payment = { reference: string; attempt: string; state: string; total: number };
export type Order = Payment & {
  tracking: string;
  created_at: string;
  snapshot: Bill & {
    address: Record<string, string>;
    note: string;
    lines: { slug: string; sku: string; name: string; label: string; qty: number }[];
  };
};
export const money = (n: number) => '₹' + (n / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const bulk = (p: Pack) => ['30 kg', '50 kg'].includes(p.label);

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
  max: 0,
  essential: false,
  big: false,
  task: -1,
  available: false,
};
export type Filter = typeof defaults;
const clean = (s: string) => s.toLowerCase().replaceAll('fertilizer', 'fertiliser').trim();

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
    const haystack = clean([p.name, p.words, categories[p.category], p.contents].join(' '));
    const packs = p.packs.filter(
      (a) =>
        (!f.max || a.price <= f.max) &&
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
  return rows;
}
