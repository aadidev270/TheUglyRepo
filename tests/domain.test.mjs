import test from 'node:test';
import assert from 'node:assert/strict';
import {pricing as p} from '../src/registry.mjs';

const coupon = {active: true, startsAt: '2027-01-01T00:00:00+05:30', expiresAt: '2027-01-20T00:00:00+05:30', minPaise: 50000};
const NOW = '2027-01-10T10:00:00+05:30';

test('subtotal multiplies unit paise by quantity and sums all lines', () => {
  assert.equal(p.subtotal([{unitPaise: 25000, quantity: 2}, {unitPaise: 100, quantity: 3}]), 50300);
  assert.equal(p.subtotal([]), 0);
});

test('discountAmount clamps percent to 0..100 and rounds to integer paise', () => {
  assert.equal(p.discountAmount(50000, 10), 5000);
  assert.equal(p.discountAmount(1000, 150), 1000);
  assert.equal(p.discountAmount(1000, -5), 0);
  assert.equal(p.discountAmount(333, 10), 33);
  assert.equal(p.discountAmount(335, 10), 34);
});

test('couponValid needs active, a start/expiry window (end exclusive) and minimum met', () => {
  assert.equal(p.couponValid(coupon, NOW, 50000), true);        // exactly the minimum is allowed
  assert.equal(p.couponValid(coupon, NOW, 49999), false);
  assert.equal(p.couponValid({...coupon, active: false}, NOW, 50000), false);
  assert.equal(p.couponValid(coupon, coupon.startsAt, 50000), true);   // startsAt <= now
  assert.equal(p.couponValid(coupon, coupon.expiresAt, 50000), false); // now < expiresAt
});

test('taxAmount uses basis points (10000 = 100%) and rounds once', () => {
  assert.equal(p.taxAmount(10000, 500), 500);
  assert.equal(p.taxAmount(45000, 500), 2250);
  assert.equal(p.taxAmount(333, 500), 17); // 16.65 -> 17
});

test('totalDue = max(0, subtotal - discount) + tax', () => {
  assert.equal(p.totalDue(50000, 5000, 2250), 47250);
  assert.equal(p.totalDue(100, 500, 10), 10); // discount larger than subtotal clamps at 0
});

test('refundAmount: 100% at >=48h, floor 50% at >=24h, else 0', () => {
  assert.equal(p.refundAmount(1000, 48), 1000);
  assert.equal(p.refundAmount(1000, 47.9), 500);
  assert.equal(p.refundAmount(1000, 24), 500);
  assert.equal(p.refundAmount(1001, 24), 500);
  assert.equal(p.refundAmount(1000, 23.9), 0);
});

test('splitCost gives the extra paise to the first remainder people', () => {
  assert.deepEqual(p.splitCost(10, 3), [4, 3, 3]);
  assert.deepEqual(p.splitCost(11, 3), [4, 4, 3]);
  assert.deepEqual(p.splitCost(9, 3), [3, 3, 3]);
  assert.deepEqual(p.splitCost(47250, 2), [23625, 23625]);
  assert.deepEqual(p.splitCost(100, 0), []);
});

test('formatINR shows paise as rupees with two decimals', () => {
  assert.equal(p.formatINR(47250), '₹472.50');
  assert.equal(p.formatINR(5), '₹0.05');
  assert.equal(p.formatINR(100), '₹1.00');
});
