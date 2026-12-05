import test from 'node:test';
import assert from 'node:assert/strict';
import {booking as b} from '../src/registry.mjs';

const make = () => [
  {id: 'a', eventId: 'e1', email: 'A@vit.ac.in', seats: 4, status: 'confirmed'},
  {id: 'b', eventId: 'e1', email: 'b@vit.ac.in', seats: 3, status: 'waitlisted'},
  {id: 'c', eventId: 'e2', email: 'c@vit.ac.in', seats: 2, status: 'confirmed'},
  {id: 'd', eventId: 'e1', email: 'd@vit.ac.in', seats: 1, status: 'cancelled'},
];

test('occupiedSeats counts only confirmed seats of the requested event', () => {
  assert.equal(b.occupiedSeats(make(), 'e1'), 4); // waitlisted + cancelled ignored
  assert.equal(b.occupiedSeats(make(), 'e2'), 2);
});

test('canReserve allows exactly filling capacity and rejects bad requests', () => {
  assert.equal(b.canReserve(12, 8, 4), true);
  assert.equal(b.canReserve(12, 8, 5), false);
  assert.equal(b.canReserve(12, 0, 0), false);
  assert.equal(b.canReserve(12, 0, -1), false);
  assert.equal(b.canReserve(12, 0, 1.5), false);
});

test('cancelBooking cancels only the target and does not mutate input', () => {
  const input = make();
  const out = b.cancelBooking(input, 'a');
  assert.equal(out.find(x => x.id === 'a').status, 'cancelled');
  assert.equal(out.find(x => x.id === 'b').status, 'waitlisted');
  assert.equal(out.find(x => x.id === 'c').status, 'confirmed');
  assert.equal(out.length, input.length);
  assert.equal(input[0].status, 'confirmed');
});

test('promoteWaitlist skips non-fitting parties and never exceeds free seats', () => {
  const list = [
    {id: 'w1', eventId: 'e1', seats: 5, status: 'waitlisted'},
    {id: 'w2', eventId: 'e1', seats: 2, status: 'waitlisted'},
    {id: 'w3', eventId: 'e1', seats: 1, status: 'waitlisted'},
    {id: 'x', eventId: 'e2', seats: 1, status: 'waitlisted'},
  ];
  const three = b.promoteWaitlist(list, 'e1', 3).map(x => x.status);
  assert.deepEqual(three, ['waitlisted', 'confirmed', 'confirmed', 'waitlisted']); // w1 skipped, other event untouched
  const two = b.promoteWaitlist(list, 'e1', 2).map(x => x.status);
  assert.deepEqual(two, ['waitlisted', 'confirmed', 'waitlisted', 'waitlisted']);   // w3 would exceed free seats
  assert.equal(list[1].status, 'waitlisted'); // input not mutated
});

test('duplicateBooking blocks same event + normalised email unless cancelled', () => {
  assert.equal(b.duplicateBooking(make(), 'e1', '  a@VIT.ac.in '), true);
  assert.equal(b.duplicateBooking(make(), 'e1', 'd@vit.ac.in'), false); // cancelled
  assert.equal(b.duplicateBooking(make(), 'e2', 'a@vit.ac.in'), false); // different event
});

test('remainingSeats never goes negative', () => {
  assert.equal(b.remainingSeats(12, 5), 7);
  assert.equal(b.remainingSeats(12, 15), 0);
});

test('eventBookings scopes by eventId, not booking id', () => {
  assert.deepEqual(b.eventBookings(make(), 'e1').map(x => x.id), ['a', 'b', 'd']);
  assert.deepEqual(b.eventBookings(make(), 'a'), []);
});

test('teamReady needs enough distinct members and everyone accepted', () => {
  const m = [{email: 'a@x.in', accepted: true}, {email: 'A@x.in ', accepted: true}, {email: 'b@x.in', accepted: true}];
  assert.equal(b.teamReady(m, 2), true);   // a and A are the same person -> 2 distinct
  assert.equal(b.teamReady(m, 3), false);
  assert.equal(b.teamReady([{email: 'a@x.in', accepted: true}, {email: 'b@x.in', accepted: false}], 2), false);
});
