import test from 'node:test';
import assert from 'node:assert/strict';
import {inventory as i} from '../src/registry.mjs';

const items = () => [
  {id: 'motor', stock: 40, reserved: 8, damaged: 3, unitPaise: 18000},
  {id: 'frame', stock: 12, reserved: 3, damaged: 1, unitPaise: 30000},
];
const get = (list, id) => list.find(x => x.id === id);

test('availableQuantity = stock - reserved - damaged, never below zero', () => {
  assert.equal(i.availableQuantity(get(items(), 'motor')), 29);
  assert.equal(i.availableQuantity({stock: 2, reserved: 3, damaged: 0}), 0);
});

test('reserveItems adds to the existing reservation and does not mutate input', () => {
  const input = items();
  const out = i.reserveItems(input, 'motor', 5);
  assert.equal(get(out, 'motor').reserved, 13);
  assert.equal(get(out, 'frame').reserved, 3);
  assert.equal(get(input, 'motor').reserved, 8);
});

test('releaseItems subtracts and stops at zero', () => {
  assert.equal(get(i.releaseItems(items(), 'motor', 3), 'motor').reserved, 5);
  assert.equal(get(i.releaseItems(items(), 'motor', 100), 'motor').reserved, 0);
});

test('lowStock is usable availability at or below the threshold', () => {
  assert.deepEqual(i.lowStock(items(), 8).map(x => x.id), ['frame']); // frame has exactly 8
  assert.deepEqual(i.lowStock(items(), 7), []);
});

test('bomRequirements = per-team quantity * team count', () => {
  const bom = [{itemId: 'motor', perTeam: 4}, {itemId: 'frame', perTeam: 1}];
  assert.deepEqual(i.bomRequirements(bom, 3), [{itemId: 'motor', quantity: 12}, {itemId: 'frame', quantity: 3}]);
});

test('canFulfill needs EVERY requirement covered; empty list is fulfillable', () => {
  assert.equal(i.canFulfill(items(), [{itemId: 'motor', quantity: 29}]), true);
  assert.equal(i.canFulfill(items(), [{itemId: 'motor', quantity: 30}]), false);
  assert.equal(i.canFulfill(items(), [{itemId: 'motor', quantity: 1}, {itemId: 'frame', quantity: 99}]), false);
  assert.equal(i.canFulfill(items(), [{itemId: 'ghost', quantity: 1}]), false);
  assert.equal(i.canFulfill(items(), []), true);
});

test('restock adds delivered units and preserves other records', () => {
  const out = i.restock(items(), 'frame', 5);
  assert.equal(get(out, 'frame').stock, 17);
  assert.equal(get(out, 'motor').stock, 40);
});

test('equipmentCost sums unit paise * quantity; unknown items cost zero', () => {
  const reqs = [{itemId: 'motor', quantity: 12}, {itemId: 'frame', quantity: 3}, {itemId: 'ghost', quantity: 5}];
  assert.equal(i.equipmentCost(reqs, items()), 12 * 18000 + 3 * 30000);
});
