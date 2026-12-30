import assert from 'node:assert/strict';
import test from 'node:test';
import { BREW, SHIFT, WAGE, hire, hostStep } from '../../web/play/live/host.mjs';
import {
  STEP,
  createWorld,
  distance,
  order,
  person,
  serveCoffee,
  tick,
} from '../../web/play/live/sim.mjs';

function cafe() {
  const s = createWorld();
  s.cash = WAGE;
  s.roof = true;
  s.items = [
    { kind: 'desk', cell: 1, first: true },
    { kind: 'coffee', cell: 11 },
  ];
  return s;
}

function until(s, check, step = tick, max = 20) {
  for (let i = 0; i < max / STEP && !check(); i++) step(s);
  assert.ok(check(), 'Timed out waiting for ' + check);
}

// Freeze guest actions to exercise a race for the same order and a shift ending mid-pour.
function staffOnly(s) {
  s.t += STEP;
  hostStep(s, STEP);
}
function customers(s) {
  s.items.push({ kind: 'desk', cell: 2 });
  s.guests = ['Linh', 'Mai'].map((name, index) => ({
    ...person(name, index + 1),
    stage: 'work',
    seat: index + 1,
    progress: 4,
    energy: 45,
    id: index + 1,
    coffee: 0,
  }));
}

test('hiring requires a working counter and charges a single prepaid shift', () => {
  const s = createWorld();
  s.cash = WAGE;
  assert.match(hire(s), /bar/i);
  s.items.push({ kind: 'coffee', cell: 11 });
  s.cash--;
  assert.ok(hire(s));
  assert.equal(s.ledger.length, 0);
  s.cash++;
  assert.equal(hire(s), '');
  assert.equal(s.cash, 0);
  assert.equal(s.host.until, s.t + SHIFT);
  assert.equal(s.host.name, 'An');
  assert.ok(hire(s));
  assert.deepEqual(
    s.ledger.map((e) => e.amount),
    [-WAGE],
  );
});

test('An walks to the bar and a saved order earns one regular coffee on checkout', () => {
  const s = cafe();
  assert.equal(hire(s), '');
  const start = s.host.x;
  tick(s);
  assert.ok(s.host.walking && s.host.x < start);
  until(s, () => s.host.progress > 1);
  assert.equal(distance(s.host.cell, 11), 1);
  assert.equal(s.host.phase, 'build');
  const saved = structuredClone(s);
  for (const room of [s, saved]) {
    until(room, () => room.host.cups === 1);
    assert.equal(room.guests[0].coffee, 15);
    assert.equal(room.cash, 0);
    until(room, () => room.visits === 1);
    assert.equal(room.cash, 65);
  }
  assert.deepEqual(saved, s);
});

test('a manual pour wins the race and the next customer needs a full brew', () => {
  const s = cafe();
  customers(s);
  assert.equal(hire(s), '');
  until(s, () => s.host.progress > BREW - 0.2, staffOnly);
  assert.equal(s.host.target, 1);
  assert.ok(serveCoffee(s, 1, true));
  staffOnly(s);
  assert.equal(s.host.target, 2);
  assert.equal(s.host.progress, STEP);
  assert.equal(s.host.cups, 0);
  until(s, () => s.host.cups === 1, staffOnly);
  assert.deepEqual(
    s.guests.map((g) => g.coffee),
    [35, 15],
  );
  assert.equal(serveCoffee(s, 2, true), false);
});

test('moving, selling and rebuilding the bar redirects An without billing again', () => {
  const s = cafe();
  s.guests = [];
  s.items.shift();
  s.cash = 500;
  assert.equal(hire(s), '');
  until(s, () => s.host.activity === 'At the bar');
  assert.equal(order(s, 'move', 11, 0), '');
  until(s, () => !s.jobs.length && s.host.activity === 'At the bar');
  assert.equal(distance(s.host.cell, 0), 1);
  assert.equal(order(s, 'sell', 0), '');
  until(s, () => !s.jobs.length && s.host.activity === 'Needs a bar');
  assert.equal(order(s, 'buy', 17, 17, 'coffee'), '');
  until(s, () => !s.jobs.length && s.host.activity === 'At the bar');
  assert.equal(distance(s.host.cell, 17), 1);
  assert.equal(s.ledger.filter((e) => e.amount === -WAGE).length, 1);
});

test('shift expires mid-pour, An walks out and a new shift can be booked', () => {
  const s = cafe();
  customers(s);
  s.guests.forEach((g) => (g.coffee = 15));
  assert.equal(hire(s), '');
  until(s, () => s.t > SHIFT - 2, staffOnly, SHIFT);
  s.guests[0].coffee = 0;
  until(s, () => s.t >= SHIFT, staffOnly);
  assert.equal(s.host.activity, 'Off shift');
  assert.equal(s.host.cups, 0);
  until(s, () => !s.host, staffOnly);
  assert.equal(s.guests[0].coffee, 0);
  s.cash = WAGE;
  assert.equal(hire(s), '');
  assert.equal(s.ledger.length, 2);
});

test('An finds a new serving spot when a delivery fills the tile they stood on', () => {
  const s = cafe();
  s.items = [{ kind: 'coffee', cell: 11 }];
  s.guests = [];
  s.cash = WAGE + 30;
  assert.equal(hire(s), '');
  until(s, () => s.host.activity === 'At the bar');
  const previous = s.host.cell;
  assert.equal(order(s, 'buy', previous, previous, 'plant'), '');
  until(s, () => !s.jobs.length && s.host.activity === 'At the bar');
  assert.notEqual(s.host.cell, previous);
  assert.equal(distance(s.host.cell, 11), 1);
});

test('manual drinks wait for a moved bar just like barista orders', () => {
  const s = cafe();
  s.visits = 1;
  customers(s);
  for (const g of s.guests) g.food = 95;
  assert.equal(order(s, 'move', 11, 9), '');
  assert.equal(serveCoffee(s, 1, true), false);
  until(s, () => s.jobs[0]?.carrying);
  assert.equal(serveCoffee(s, 1, true), false);
  until(s, () => !s.jobs.length);
  assert.equal(serveCoffee(s, 1, true), true);
  assert.equal(s.guests.find((g) => g.id === 1).coffee, 35);
});
