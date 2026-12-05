import test from 'node:test';
import assert from 'node:assert/strict';
import {analytics as a} from '../src/registry.mjs';

const bookings = () => [
  {id: '1', eventId: 'e1', email: 'A@vit.ac.in', seats: 2, status: 'confirmed', paidPaise: 1000},
  {id: '2', eventId: 'e1', email: ' a@vit.ac.in', seats: 1, status: 'confirmed', paidPaise: 500},
  {id: '3', eventId: 'e2', email: 'c@vit.ac.in', seats: 3, status: 'waitlisted', paidPaise: 0},
  {id: '4', eventId: 'e2', email: 'd@vit.ac.in', seats: 1, status: 'cancelled', paidPaise: 777},
];

test('revenue sums paidPaise of confirmed bookings only', () => {
  assert.equal(a.revenue(bookings()), 1500);
});

test('occupancyPercent = occupied / capacity, rounded; zero capacity gives 0', () => {
  assert.equal(a.occupancyPercent(7, 12), 58);
  assert.equal(a.occupancyPercent(12, 12), 100);
  assert.equal(a.occupancyPercent(0, 0), 0);
  assert.equal(a.occupancyPercent(3, 0), 0);
});

test('uniqueParticipants counts distinct normalised emails of confirmed bookings', () => {
  assert.equal(a.uniqueParticipants(bookings()), 1); // A@vit.ac.in and " a@vit.ac.in" are one person
});

test('groupByEvent groups ALL bookings under eventId, preserving order', () => {
  const groups = a.groupByEvent(bookings());
  assert.deepEqual(Object.keys(groups).sort(), ['e1', 'e2']);
  assert.deepEqual(groups.e1.map(x => x.id), ['1', '2']);
  assert.deepEqual(groups.e2.map(x => x.id), ['3', '4']);
});

test('completionPercent rounds and clamps to 0..100; nonpositive total gives 0', () => {
  assert.equal(a.completionPercent(1, 3), 33);
  assert.equal(a.completionPercent(5, 3), 100);
  assert.equal(a.completionPercent(-1, 3), 0);
  assert.equal(a.completionPercent(1, 0), 0);
});

test('median sorts numerically, averages the middle pair, and does not mutate', () => {
  assert.equal(a.median([10, 9, 100]), 10); // a text sort would give 100
  assert.equal(a.median([1, 2, 3, 4]), 2.5);
  assert.equal(a.median([]), 0);
  const input = [3, 1, 2];
  a.median(input);
  assert.deepEqual(input, [3, 1, 2]);
});

test('topEvents ranks by descending total, ties by ascending id, limited', () => {
  const events = [{id: 'b'}, {id: 'a'}, {id: 'c'}];
  const top = a.topEvents(events, {a: 5, b: 5, c: 9}, 2);
  assert.deepEqual(top.map(e => e.id), ['c', 'a']);
});

test('csvCell quotes cells with comma/quote/newline and doubles inner quotes', () => {
  assert.equal(a.csvCell('plain'), 'plain');
  assert.equal(a.csvCell('a,b'), '"a,b"');
  assert.equal(a.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(a.csvCell('x\ny'), '"x\ny"');
  assert.equal(a.csvCell(null), '');
  assert.equal(a.csvCell(5), '5');
});
