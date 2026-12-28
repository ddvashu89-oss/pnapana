import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
const source = ts.transpileModule(readFileSync('src/lib/shop.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
vm.runInNewContext(source, { exports, require: () => ({}) });
const { merge, defaults, results, categories, departments, tasks, pick, suggestions, estimateFor, season } = exports;
const catalog = JSON.parse(readFileSync('public/shop-art/catalog.json', 'utf8'));
const products = catalog.products;
const search = (f = {}, q = '', sort = 'featured', chosen = {}) =>
  results(products, { ...defaults, ...f }, q, sort, chosen);

test('every department has sample products and each variant has a distinct SKU', () => {
  assert.ok(catalog.sample, 'catalogue must be flagged as sample data');
  assert.ok(products.length >= 50);
  assert.equal(search().length, products.length);
  for (const category of Object.keys(departments)) assert.ok(search({ category }).length >= 5, category);
  const skus = products.flatMap((p) => p.packs.map((a) => a.sku));
  assert.equal(skus.length, new Set(skus).size);
});
test('filters and sorting operate on matching packs', () => {
  assert.equal(search({ essential: true }).length, products.filter((p) => p.essential).length);
  assert.ok(search({}, 'fertilizer').length);
  assert.ok(search({}, 'नीम').some((r) => r.p.slug.startsWith('neem')));
  assert.ok(search({ min: 50000 }).every((r) => r.a.price >= 50000));
  assert.equal(search({ big: true, max: 25000 }).length, 0);
  const rows = search({ big: true }, '', 'cheap');
  assert.ok(rows.length > 1 && rows[0].a.price <= rows[1].a.price);
  assert.ok(
    search({ max: 25000 }, '', 'high', { 'everyday-plant-food': 'everyday-plant-food-2' }).every(
      (r) => r.a.price <= 25000,
    ),
  );
  for (const task of tasks.keys()) assert.ok(search({ task, space: 'indoor' }).length);
});
test('guest merge is idempotent, drops unpublished SKUs and preserves the larger quantity', () => {
  const sku = products[0].packs[0].sku;
  const guest = { cart: { [sku]: 1, unknown: 2 }, saved: [products[0].slug] };
  const account = { cart: { [sku]: 2 }, saved: [products[1].slug] };
  const m = merge(products, account, guest);
  assert.equal(m.saved.length, 2);
  assert.deepEqual({ ...m.cart }, { [sku]: 2 });
  assert.deepEqual(merge(products, m, guest), m);
});

test('Garden AI supply suggestions resolve to known categories with sample items', () => {
  const advice = readFileSync('../backend/shop/advice.php', 'utf8');
  const keys = advice.match(/const ADVICE_CATEGORIES = \[(.*?)\]/)[1].match(/[a-z]+/g);
  assert.ok(keys.length > 0);
  for (const category of keys) {
    assert.ok(Object.hasOwn(categories, category));
    assert.ok(search({ category, available: true }).length, category);
    assert.ok(!['all', 'protection', 'remedies'].includes(category));
  }
});

test('sample catalogue sells supplies only, with images and no fabricated reviews', () => {
  const banned = /\b(sapling|seedling|live plant|seeds?)\b/i;
  for (const p of products) {
    assert.ok(!banned.test(p.name), p.name);
    assert.ok(p.packs.length && p.packs.every((a) => Number.isInteger(a.price) && a.price > 0), p.slug);
    assert.ok(typeof p.image === 'number' ? p.image >= 0 && p.image < 36 : existsSync('public/shop-art/' + p.image), p.slug);
    assert.ok(!p.reviews?.length, 'sample product has reviews: ' + p.slug);
    for (const pair of p.pairs || []) assert.ok(products.some((x) => x.slug === pair), p.slug + ' pairs ' + pair);
  }
});
test('recommendations never assume treatments and respect indoor, stock and budget', () => {
  const yellow = pick(products, ['overwatering', 'indoor']);
  assert.ok(yellow.length);
  assert.ok(yellow.every((p) => p.category !== 'protection'), 'no treatment without a pest or disease sign');
  assert.ok(yellow.every((p) => p.space !== 'outdoor'));
  assert.ok(pick(products, ['pests']).some((p) => p.category === 'protection'));
  const cheap = pick(products, [], { budget: 30000, limit: 8 });
  assert.ok(cheap.every((p) => p.packs.some((a) => a.stock > 0 && a.price <= 30000)));
  assert.ok(season(7).tags.includes('monsoon'));
});
test('search suggestions and delivery estimates follow simple rules', () => {
  const tips = suggestions(products, 'pot');
  assert.ok(tips.products.length > 0 && tips.products.length <= 6);
  assert.equal(estimateFor('110001').zone.includes('Metro'), true);
  assert.equal(estimateFor('012345'), null);
});
