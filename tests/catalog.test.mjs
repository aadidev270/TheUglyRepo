import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog as c} from '../src/registry.mjs';

const events = () => [
  {id: 'rovaris', name: 'Rovaris', description: 'Rover workshop', tags: ['rover', 'build', 'Workshop'], start: '2027-01-20T09:00:00+05:30'},
  {id: 'aerovate', name: 'Aerovate', description: 'Rocket launch', tags: ['rocket', 'build'], start: '2027-01-25T09:00:00+05:30'},
  {id: 'celestial-dive', name: 'Celestial Dive', description: 'Stargazing', tags: ['stars', 'night'], start: '2027-01-30T20:00:00+05:30'},
];
const ids = list => list.map(e => e.id);

test('searchEvents matches name, description and tags case-insensitively; blank returns all', () => {
  assert.deepEqual(ids(c.searchEvents(events(), 'ROVER')), ['rovaris']);
  assert.deepEqual(ids(c.searchEvents(events(), 'NIGHT')), ['celestial-dive']);
  assert.deepEqual(ids(c.searchEvents(events(), 'rocket')), ['aerovate']);
  assert.deepEqual(ids(c.searchEvents(events(), 'build')), ['rovaris', 'aerovate']);
  assert.equal(c.searchEvents(events(), '   ').length, 3);
});

test('filterByTag requires ALL tags, ignores case, empty list means no filter', () => {
  assert.deepEqual(ids(c.filterByTag(events(), ['build', 'rocket'])), ['aerovate']);
  assert.deepEqual(ids(c.filterByTag(events(), ['BUILD'])), ['rovaris', 'aerovate']);
  assert.deepEqual(ids(c.filterByTag(events(), ['workshop'])), ['rovaris']);
  assert.equal(c.filterByTag(events(), []).length, 3);
});

test('sortByStart sorts ascending by instant without mutating the input', () => {
  const [r, a, d] = events();
  const input = [d, r, a];
  assert.deepEqual(ids(c.sortByStart(input)), ['rovaris', 'aerovate', 'celestial-dive']);
  assert.deepEqual(ids(input), ['celestial-dive', 'rovaris', 'aerovate']);
});

test('paginate is one-based and returns empty beyond the data', () => {
  const items = [1, 2, 3, 4, 5];
  assert.deepEqual(c.paginate(items, 1, 2), [1, 2]);
  assert.deepEqual(c.paginate(items, 2, 2), [3, 4]);
  assert.deepEqual(c.paginate(items, 3, 2), [5]);
  assert.deepEqual(c.paginate(items, 4, 2), []);
});

test('availableEvents counts only confirmed seats', () => {
  const ev = [{id: 'x', capacity: 4}];
  const partly = [{eventId: 'x', seats: 2, status: 'confirmed'}, {eventId: 'x', seats: 5, status: 'waitlisted'}, {eventId: 'x', seats: 9, status: 'cancelled'}];
  assert.deepEqual(ids(c.availableEvents(ev, partly)), ['x']);
  assert.deepEqual(ids(c.availableEvents(ev, [{eventId: 'x', seats: 4, status: 'confirmed'}])), []);
});

test('registrationOpen: open at opensAt, closed at closesAt, compares absolute instants', () => {
  const ev = {opensAt: '2027-01-01T00:00:00+05:30', closesAt: '2027-01-19T18:00:00+05:30'};
  assert.equal(c.registrationOpen(ev, '2027-01-01T00:00:00+05:30'), true);
  assert.equal(c.registrationOpen(ev, '2026-12-31T18:29:59Z'), false);
  assert.equal(c.registrationOpen(ev, '2027-01-19T12:29:59Z'), true);  // 17:59:59 IST
  assert.equal(c.registrationOpen(ev, '2027-01-19T12:30:00Z'), false); // exactly 18:00 IST
});

test('findEvent trims and ignores case; unknown id gives null', () => {
  assert.equal(c.findEvent(events(), '  ROVARIS ').id, 'rovaris');
  assert.equal(c.findEvent(events(), 'nope'), null);
});

test('distinctTags returns sorted unique lowercase tags', () => {
  assert.deepEqual(c.distinctTags(events()), ['build', 'night', 'rocket', 'rover', 'stars', 'workshop']);
});
