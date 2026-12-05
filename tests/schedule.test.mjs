import test from 'node:test';
import assert from 'node:assert/strict';
import {schedule as s} from '../src/registry.mjs';

test('overlaps uses half-open intervals (adjacent sessions do not overlap)', () => {
  const a = {start: '2027-01-20T09:00:00+05:30', end: '2027-01-20T10:00:00+05:30'};
  assert.equal(s.overlaps(a, {start: '2027-01-20T10:00:00+05:30', end: '2027-01-20T11:00:00+05:30'}), false);
  assert.equal(s.overlaps(a, {start: '2027-01-20T09:30:00+05:30', end: '2027-01-20T11:00:00+05:30'}), true);
  // same instant written with a different offset: 04:30Z == 10:00 IST
  assert.equal(s.overlaps(a, {start: '2027-01-20T04:30:00Z', end: '2027-01-20T05:30:00Z'}), false);
});

test('durationMinutes is elapsed minutes across midnight and offsets', () => {
  assert.equal(s.durationMinutes('2027-01-30T22:00:00+05:30', '2027-01-31T01:00:00+05:30'), 180);
  assert.equal(s.durationMinutes('2027-01-20T09:00:00+05:30', '2027-01-20T04:00:00Z'), 30);
});

test('sortSessions sorts by absolute instant, not by written text, without mutating', () => {
  const late = {id: 'late', start: '2027-01-20T09:00:00+00:00'};   // 09:00Z
  const early = {id: 'early', start: '2027-01-20T10:00:00+05:30'}; // 04:30Z
  const input = [late, early];
  assert.deepEqual(s.sortSessions(input).map(x => x.id), ['early', 'late']);
  assert.deepEqual(input.map(x => x.id), ['late', 'early']);
});

test('conflicts returns each same-venue overlapping pair once, in input order', () => {
  const t = (id, venue, a, b) => ({id, venue, start: `2027-01-20T${a}:00+05:30`, end: `2027-01-20T${b}:00+05:30`});
  const sessions = [t('s1', 'Lab', '09:00', '10:00'), t('s2', 'Lab', '09:30', '10:30'), t('s3', 'Hall', '09:30', '10:30'), t('s4', 'Lab', '10:00', '11:00')];
  assert.deepEqual(s.conflicts(sessions), [['s1', 's2'], ['s2', 's4']]);
});

test('minutesUntil rounds partial minutes up and clamps the past to zero', () => {
  const now = '2027-01-10T10:00:00+05:30';
  assert.equal(s.minutesUntil('2027-01-10T10:01:00+05:30', now), 1);
  assert.equal(s.minutesUntil('2027-01-10T10:00:01+05:30', now), 1);
  assert.equal(s.minutesUntil('2027-01-10T10:01:01+05:30', now), 2);
  assert.equal(s.minutesUntil('2027-01-10T09:00:00+05:30', now), 0);
});

test('withinWindow requires the whole session inside the window (ends inclusive)', () => {
  const w = {start: '2027-01-20T09:00:00+05:30', end: '2027-01-20T18:00:00+05:30'};
  const t = (a, b) => ({start: `2027-01-20T${a}:00+05:30`, end: `2027-01-20T${b}:00+05:30`});
  assert.equal(s.withinWindow(t('09:00', '18:00'), w), true);
  assert.equal(s.withinWindow(t('10:00', '11:00'), w), true);
  assert.equal(s.withinWindow(t('08:00', '10:00'), w), false);
  assert.equal(s.withinWindow(t('17:00', '19:00'), w), false);
});

test('shiftSession shifts start and end by minutes and keeps other fields', () => {
  const session = {id: 'x', name: 'Briefing', start: '2027-01-20T09:00:00+05:30', end: '2027-01-20T10:00:00+05:30'};
  const out = s.shiftSession(session, 90);
  assert.equal(Date.parse(out.start) - Date.parse(session.start), 90 * 60000);
  assert.equal(Date.parse(out.end) - Date.parse(session.end), 90 * 60000);
  assert.equal(out.name, 'Briefing');
  assert.equal(out.id, 'x');
});

test('dayIndex is a one-based count of elapsed 24-hour blocks from event start', () => {
  const ev = '2027-01-20T09:00:00+05:30';
  assert.equal(s.dayIndex('2027-01-20T09:00:00+05:30', ev), 1);
  assert.equal(s.dayIndex('2027-01-21T08:59:00+05:30', ev), 1);
  assert.equal(s.dayIndex('2027-01-21T09:00:00+05:30', ev), 2);
  assert.equal(s.dayIndex('2027-01-22T10:00:00+05:30', ev), 3);
});
