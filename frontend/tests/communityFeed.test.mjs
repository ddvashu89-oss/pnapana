import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
const source = ts.transpileModule(readFileSync('src/app/community/communityFeed.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
vm.runInNewContext(source, { exports, URL, Date, Number, String, Array });
const { filterFeed, contributionStats, avatarDetails, isPhotoUrl } = exports;
const base = { plant_id: null, plant_name: null, caption: '', image_url: null, likes_count: 0, liked_by_me: false, coins_earned: 15 };
const posts = [
  { ...base, id: 1, user_id: 7, user_name: 'Vashu', plant_name: 'Money plant', image_url: 'data:image/jpeg;base64,A', caption: 'New leaf', likes_count: 4, created_at: '2026-12-20 12:00:00' },
  { ...base, id: 2, user_id: 8, user_name: 'Maya', caption: 'Garden update', likes_count: 9, liked_by_me: true, created_at: '2026-12-23 11:00:00' },
  { ...base, id: 3, user_id: '7', user_name: 'Vashu', caption: 'Repotted today', likes_count: 1, created_at: '2026-12-22 11:00:00' },
];
const ids = entries => Array.from(entries, post => post.id);
test('latest and popular sort without changing the loaded feed', () => {
  assert.deepEqual(ids(filterFeed(posts, 'all', '', 'latest', 7)), [2, 3, 1]);
  assert.deepEqual(ids(filterFeed(posts, 'all', '', 'popular', 7)), [2, 1, 3]);
  assert.deepEqual(ids(posts), [1, 2, 3]);
});
test('filters combine with search; ownership supports numeric PHP IDs', () => {
  assert.deepEqual(ids(filterFeed(posts, 'photos', ' MONEY ', 'latest', 7)), [1]);
  assert.deepEqual(ids(filterFeed(posts, 'mine', '', 'latest', 7)), [3, 1]);
  assert.deepEqual(ids(filterFeed(posts, 'liked', 'maya', 'latest', 7)), [2]);
  assert.deepEqual(ids(filterFeed(posts, 'photos', 'unrelated', 'latest', 7)), []);
});
test('contributions count only current user posts from the loaded feed', () => {
  assert.deepEqual({ ...contributionStats(posts, 7) }, { posts: 2, likes: 5 });
  assert.deepEqual({ ...contributionStats(posts, 999) }, { posts: 0, likes: 0 });
});
test('avatar initials and color are deterministic; custom photo links allow HTTP(S) only', () => {
  assert.equal(avatarDetails('DD Vashu').initials, 'DV');
  assert.equal(avatarDetails('  ').initials, '?');
  assert.equal(avatarDetails('DD Vashu').tone, avatarDetails('DD Vashu').tone);
  assert.equal(isPhotoUrl('https://example.com/plant.jpg'), true);
  assert.equal(isPhotoUrl('http://example.com/plant.jpg'), true);
  assert.equal(isPhotoUrl('javascript:alert(1)'), false);
  assert.equal(isPhotoUrl('data:image/jpeg;base64,abc'), false);
  assert.equal(isPhotoUrl('not a url'), false);
});
