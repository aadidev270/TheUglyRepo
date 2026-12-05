import test from 'node:test';
import assert from 'node:assert/strict';
import {validation as v} from '../src/registry.mjs';

test('normalizeEmail trims and lowercases the whole address', () => {
  assert.equal(v.normalizeEmail('  Riya@VitStudent.AC.in '), 'riya@vitstudent.ac.in');
});

test('isVitEmail accepts only exactly vit.ac.in / vitstudent.ac.in', () => {
  assert.equal(v.isVitEmail('a@vit.ac.in'), true);
  assert.equal(v.isVitEmail('a@vitstudent.ac.in'), true);
  assert.equal(v.isVitEmail(' A@VIT.AC.IN '), true);
  assert.equal(v.isVitEmail('a@evilvit.ac.in'), false);
  assert.equal(v.isVitEmail('a@vit.ac.in.evil.com'), false);
  assert.equal(v.isVitEmail('a@sub.vit.ac.in'), false);
  assert.equal(v.isVitEmail('@vit.ac.in'), false);
  assert.equal(v.isVitEmail('a@b@vit.ac.in'), false);
});

test('validTeamSize is an integer in 1..max inclusive', () => {
  assert.equal(v.validTeamSize(1, 4), true);
  assert.equal(v.validTeamSize(4, 4), true);
  assert.equal(v.validTeamSize(5, 4), false);
  assert.equal(v.validTeamSize(0, 4), false);
  assert.equal(v.validTeamSize(2.5, 4), false);
});

test('parseSeats accepts only positive safe integers written as digits', () => {
  assert.equal(v.parseSeats('3'), 3);
  assert.equal(v.parseSeats(' 3 '), 3);
  assert.equal(v.parseSeats(3), 3);
  for (const bad of ['0', '-1', '1e2', '0x10', '3abc', '2.5', '', '   ', '99999999999999999999']) {
    assert.equal(v.parseSeats(bad), null, JSON.stringify(bad));
  }
});

test('validRegistration is 2 digits + 3 letters + 4 digits (case/edge-space insensitive)', () => {
  assert.equal(v.validRegistration('25BCE1001'), true);
  assert.equal(v.validRegistration(' 25bce1001 '), true);
  assert.equal(v.validRegistration('25BCE100'), false);
  assert.equal(v.validRegistration('25BCE10012'), false);
  assert.equal(v.validRegistration('2BCE1001'), false);
});

test('uniqueMembers dedupes by normalised email and keeps the first original record', () => {
  const members = [{email: 'A@vit.ac.in', n: 1}, {email: ' a@vit.ac.in', n: 2}, {email: 'b@vit.ac.in', n: 3}];
  const out = v.uniqueMembers(members);
  assert.equal(out.length, 2);
  assert.equal(out[0].n, 1);
  assert.equal(out[0].email, 'A@vit.ac.in');
});

test('validateCoordinates: lat in [-90,90], lon in [-180,180], finite numbers only', () => {
  assert.equal(v.validateCoordinates(12.97, 79.16), true);
  assert.equal(v.validateCoordinates(0, 180), true);
  assert.equal(v.validateCoordinates(0, -180), true);
  assert.equal(v.validateCoordinates(91, 0), false);
  assert.equal(v.validateCoordinates(0, 181), false);
  assert.equal(v.validateCoordinates(NaN, 0), false);
  assert.equal(v.validateCoordinates('1', 2), false);
});

test('requiredFields treats 0 and false as present values', () => {
  const record = {a: 0, b: false, c: '', d: '  ', e: null, f: 'x'};
  assert.deepEqual(v.requiredFields(record, ['a', 'b', 'c', 'd', 'e', 'f', 'g']), ['c', 'd', 'e', 'g']);
});
