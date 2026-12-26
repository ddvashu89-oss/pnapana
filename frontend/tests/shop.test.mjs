import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
const source = ts.transpileModule(readFileSync('src/lib/shop.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
vm.runInNewContext(source, { exports, require: () => ({}) });
const { merge, defaults, results, categories, tasks } = exports;
const products = JSON.parse(readFileSync('src/app/shop/preview.json', 'utf8'));
const search = (f = {}, q = '', sort = 'featured', chosen = {}) =>
  results(products, { ...defaults, ...f }, q, sort, chosen);

test('all categories have sample products and each variant has a distinct SKU', () => {
  assert.equal(search().length, 36);
  for (const category of Object.keys(categories)) assert.ok(search({ category }).length, category);
  const skus = products.flatMap((p) => p.packs.map((a) => a.sku));
  assert.equal(skus.length, new Set(skus).size);
});
test('filters and sorting operate on matching packs', () => {
  assert.equal(search({ essential: true }).length, 6);
  assert.ok(search({}, 'fertilizer').length);
  assert.equal(search({}, 'नीम')[0].p.slug, 'neem-care-spray');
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
