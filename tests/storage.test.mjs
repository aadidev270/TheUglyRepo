import test from 'node:test';
import assert from 'node:assert/strict';
import {storage as st} from '../src/registry.mjs';

test('parseSnapshot accepts only object snapshots, otherwise returns a CLONED fallback', () => {
  assert.deepEqual(st.parseSnapshot('{"a":1}', {z: 1}), {a: 1});
  const fallback = {z: 1};
  for (const raw of ['[1,2]', 'null', '5', '"text"', 'not json']) {
    const out = st.parseSnapshot(raw, fallback);
    assert.deepEqual(out, {z: 1}, raw);
    assert.notEqual(out, fallback, raw + ' must be a clone');
  }
});

test('migrateSnapshot turns v1 quantity into v2 seats and keeps everything else', () => {
  const input = {bookings: [{id: 'a', quantity: 3, name: 'x'}, {id: 'b', seats: 2, quantity: 9}], extra: true};
  const out = st.migrateSnapshot(input);
  assert.equal(out.version, 2);
  assert.equal(out.bookings[0].seats, 3);
  assert.equal(out.bookings[0].name, 'x');
  assert.equal(out.bookings[1].seats, 2); // existing seats wins
  assert.equal(out.extra, true);
  assert.equal(input.version, undefined); // input untouched
  const v2 = {version: 2, bookings: [{id: 'a', seats: 5}]};
  assert.deepEqual(st.migrateSnapshot(v2), v2);
});

test('upsertById merges with incoming fields winning and appends unknown ids', () => {
  const records = [{id: 'a', x: 1, y: 2}, {id: 'b', x: 5}];
  assert.deepEqual(st.upsertById(records, {id: 'a', x: 9}), [{id: 'a', x: 9, y: 2}, {id: 'b', x: 5}]);
  assert.deepEqual(st.upsertById(records, {id: 'c', x: 7}), [{id: 'a', x: 1, y: 2}, {id: 'b', x: 5}, {id: 'c', x: 7}]);
  assert.deepEqual(records[0], {id: 'a', x: 1, y: 2}); // input untouched
});

test('removeById removes only that id and clones the rest', () => {
  const records = [{id: 'a'}, {id: 'b'}];
  const out = st.removeById(records, 'a');
  assert.deepEqual(out, [{id: 'b'}]);
  assert.notEqual(out[0], records[1]);
});

test('cacheFresh means 0 <= age < ttl; future-dated entries are stale', () => {
  const entry = {savedAt: 1000};
  assert.equal(st.cacheFresh(entry, 1000, 500), true);
  assert.equal(st.cacheFresh(entry, 1499, 500), true);
  assert.equal(st.cacheFresh(entry, 1500, 500), false);
  assert.equal(st.cacheFresh(entry, 900, 500), false);
});

test('patchPreferences patches only theme/pageSize/eventId and keeps explicit falsy values', () => {
  const current = {theme: 'dark', pageSize: 6, eventId: 'rovaris'};
  const out = st.patchPreferences(current, {pageSize: 0, eventId: '', theme: 'light', hacker: 1});
  assert.deepEqual(out, {theme: 'light', pageSize: 0, eventId: ''});
  assert.deepEqual(current, {theme: 'dark', pageSize: 6, eventId: 'rovaris'});
});

test('mergeSnapshots keeps the greatest updatedAt, incoming wins ties, first-seen order', () => {
  const local = [{id: 'a', updatedAt: 5, v: 'local'}, {id: 'b', updatedAt: 1, v: 'local'}];
  const incoming = [{id: 'a', updatedAt: 3, v: 'in'}, {id: 'b', updatedAt: 1, v: 'in'}, {id: 'c', updatedAt: 2, v: 'in'}];
  const out = st.mergeSnapshots(local, incoming);
  assert.deepEqual(out.map(r => r.id), ['a', 'b', 'c']);
  assert.equal(out[0].v, 'local');  // local is newer
  assert.equal(out[1].v, 'in');     // tie -> incoming
  assert.equal(st.mergeSnapshots(local, [{id: 'a', updatedAt: 9, v: 'in'}])[0].v, 'in');
});

test('retainAudit keeps the LAST limit entries in order; nonpositive limit gives empty', () => {
  const entries = [1, 2, 3, 4, 5].map(n => ({n}));
  assert.deepEqual(st.retainAudit(entries, 2), [{n: 4}, {n: 5}]);
  assert.deepEqual(st.retainAudit(entries, 10).length, 5);
  assert.deepEqual(st.retainAudit(entries, 0), []);
  assert.deepEqual(st.retainAudit(entries, -1), []);
});
