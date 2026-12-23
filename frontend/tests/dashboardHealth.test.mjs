import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const exports = {};
vm.runInNewContext(ts.transpileModule(readFileSync('src/app/dashboard/dashboardHealth.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText, { exports, Number, String, Map, Set });
const { gardenHealth } = exports;
const plant = (id, status = 'Thriving', status_color = 'green') => ({ id, status, status_color });
const counts = health => ({ ...health.counts });

test('attention is prioritized; soil checks and routine reminders are not health diagnoses', () => {
  const plants = [plant(1), plant('2'), plant(3, 'Check plant', 'orange'), plant(4), plant(5, 'Needs water', 'orange')];
  const health = gardenHealth(plants, [2, 3], [{ plant_id: 4, title: 'Rotate plant' }], 'ready');
  assert.deepEqual(counts(health), { attention: 1, care: 3, clear: 1, unknown: 0 });
  assert.deepEqual(Array.from(health.entries, entry => Number(entry.plant.id)), [3, 2, 4, 5, 1]);
  assert.equal(health.entries[0].needsSoil, true);
  assert.equal(health.total, 5);
});

test('a recovery reminder is prioritized even if stored status is green', () => {
  const health = gardenHealth([plant(1)], [], [
    { plant_id: '1', type: 'rotation_days' },
    { plant_id: 1, type: 'disease_followup' },
  ], 'ready');
  assert.equal(health.entries[0].category, 'attention');
  assert.equal(health.entries[0].reminder.type, 'disease_followup');
});

test('unavailable or pending reminders do not imply a clear garden', () => {
  for (const state of ['checking', 'unavailable']) {
    const result = gardenHealth([plant(1), plant(2, 'Check Again', 'orange'), plant(3, 'Needs water', 'orange')], [1], [{ plant_id: 1 }], state);
    assert.deepEqual(counts(result), { attention: 1, care: 1, clear: 0, unknown: 1 });
  }
});

test('missing records or unknown status never become a fabricated health score', () => {
  assert.deepEqual(counts(gardenHealth([], [], [], 'ready')), { attention: 0, care: 0, clear: 0, unknown: 0 });
  assert.deepEqual(counts(gardenHealth([{ id: 1 }, plant(2, 'No visible issue', 'green')], [], [], 'ready')), { attention: 0, care: 0, clear: 1, unknown: 1 });
});
