import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createServer} from '../src/server.mjs';

// End-to-end checks through the real HTTP routes (quote, booking, cancel + waitlist promotion).
test('booking workflows over HTTP', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'stellar-flow-'));
  const server = await createServer({dataFile: join(dir, 'snapshot.json')});
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, payload) => fetch(base + path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  try {
    await t.test('quote applies STELLAR10 then 5% tax on the discounted net', async () => {
      const r = await post('/api/quote', {eventId: 'rovaris', seats: 2, coupon: 'STELLAR10'});
      assert.equal(r.status, 200);
      const q = await r.json();
      assert.equal(q.subtotalPaise, 50000);
      assert.equal(q.discountPaise, 5000);
      assert.equal(q.taxPaise, 2250);
      assert.equal(q.totalPaise, 47250);
      assert.equal(q.formatted, '₹472.50');
      assert.deepEqual(q.split, [23625, 23625]);
    });

    await t.test('a valid booking is confirmed, priced with tax, and a duplicate is rejected', async () => {
      const body = {eventId: 'celestial-dive', name: 'Test', email: 'New@VIT.ac.in', registration: '25bce2000', seats: 2};
      const r = await post('/api/bookings', body);
      assert.equal(r.status, 201);
      const {record} = await r.json();
      assert.equal(record.status, 'confirmed');
      assert.equal(record.paidPaise, 31500); // 2 * 15000 * 1.05
      assert.equal(record.email, 'new@vit.ac.in');
      assert.equal((await post('/api/bookings', body)).status, 409);
    });

    await t.test('invalid email domains and seat counts are rejected', async () => {
      const ok = {eventId: 'aerovate', name: 'T', email: 'x@vit.ac.in', registration: '25BCE3000', seats: 1};
      assert.equal((await post('/api/bookings', {...ok, email: 'x@evilvit.ac.in'})).status, 400);
      assert.equal((await post('/api/bookings', {...ok, seats: '1e2'})).status, 400);
      assert.equal((await post('/api/bookings', {...ok, seats: 5})).status, 400); // maxTeam is 4
      assert.equal((await post('/api/bookings', {...ok, registration: '25BCE300'})).status, 400);
    });

    await t.test('cancelling one booking cancels only it and promotes the waitlisted party', async () => {
      const r = await post('/api/bookings/cancel', {id: 'b-101'});
      assert.equal(r.status, 200);
      const {bookings} = await r.json();
      const by = id => bookings.find(x => x.id === id);
      assert.equal(by('b-101').status, 'cancelled');
      assert.equal(by('b-102').status, 'confirmed'); // untouched
      assert.equal(by('b-103').status, 'confirmed'); // promoted from waitlist
      assert.equal(by('b-103').paidPaise, 105000);   // 4 seats * 25000 * 1.05
      assert.ok(bookings.every(x => x.eventId === 'rovaris'));
    });

    await t.test('dashboard numbers reflect confirmed seats only', async () => {
      const data = await (await fetch(base + '/api/dashboard')).json();
      const rovaris = data.events.find(e => e.id === 'rovaris');
      assert.equal(rovaris.occupied, 7); // b-102 (3) + b-103 (4)
      assert.equal(rovaris.remaining, 5);
      assert.equal(rovaris.occupancy, 58);
    });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
    await rm(dir, {recursive: true, force: true});
  }
});
