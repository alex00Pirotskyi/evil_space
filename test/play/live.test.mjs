import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STEP,
  GIFT_VISITS,
  resale,
  assign,
  at,
  cancelJobs,
  catalog,
  center,
  comfort,
  createWorld,
  occupant,
  order,
  person,
  placementError,
  serveCoffee,
  tick,
  wantsCoffee,
  wet,
} from '../../web/play/live/sim.mjs';

// Run real fixed steps, with an upper bound so a stuck route fails the test.
function until(s, done, seconds = 12) {
  for (let i = 0; i < seconds / STEP && !done(); i++) tick(s);
  assert.ok(done(), 'Timed out at ' + s.t.toFixed(2) + 's waiting for ' + done);
}

function finish(s, ...job) {
  assert.equal(order(s, ...job), '');
  until(s, () => !s.jobs.length);
}

test('the room moves before input, then the salvaged door earns its first 50k once', () => {
  const s = createWorld();
  const [linh] = s.guests;
  const before = [s.hero.y, s.cat.y, linh.x];
  tick(s);
  assert.ok(s.hero.y < before[0] && s.cat.y < before[1] && linh.x > before[2]);
  finish(s, 'salvage', 8, 1);
  assert.equal(at(s, 8), undefined);
  assert.equal(at(s, 1).first, true);
  assert.equal(at(s, 1).kind, 'desk');
  until(s, () => linh.stage === 'work');
  assert.deepEqual({ x: linh.x, y: linh.y }, center(1));
  assert.equal(s.cash, 0);
  until(s, () => s.visits === 1);
  assert.equal(s.cash, 50);
  assert.equal(s.stamps.Linh, 1);
  until(s, () => !s.guests.includes(linh));
  assert.equal(s.ledger.length, 1);
  until(s, () => s.visits === 3, 60);
  assert.equal(s.ledger.length, 3);
  assert.equal(s.stamps.Max, 1);
  assert.equal(s.cash, s.earned);
});

test('mopping buys time, repairing the roof keeps both leaks dry through later rain', () => {
  const s = createWorld();
  assert.ok(wet(s, 4));
  finish(s, 'mop', 4);
  assert.equal(wet(s, 4), false);
  assert.ok(wet(s, 12));
  until(s, () => wet(s, 4), 30);
  s.cash = catalog.roof.price;
  finish(s, 'roof', 4);
  assert.equal(s.cash, 0);
  assert.ok(s.roof);
  until(s, () => s.t >= 90, 65);
  assert.equal(wet(s, 4) || wet(s, 12), false);
  assert.ok(order(s, 'roof', 4));
});

test('preserve access, reserve a paid job and refund only unfinished work', () => {
  const s = createWorld();
  assert.match(placementError(s, 14), /entrance/i);
  assert.match(placementError(s, 4), /mop/i);
  assert.match(placementError(s, 7), /path/i);
  assert.equal(placementError(s, 11), '');
  const buy = () => order(s, 'buy', 11, 11, 'plant');
  assert.ok(buy()); // No funds yet.
  s.cash = catalog.plant.price;
  assert.equal(buy(), '');
  assert.equal(s.cash, 0);
  assert.ok(placementError(s, 11));
  until(s, () => s.hero.phase === 'build');
  cancelJobs(s);
  cancelJobs(s);
  assert.equal(s.cash, catalog.plant.price);
  assert.equal(at(s, 11), undefined);
  finish(s, 'buy', 11, 11, 'plant');
  cancelJobs(s);
  assert.equal(s.cash, 0);
  assert.equal(at(s, 11).kind, 'plant');
});

test('switch desks without losing work, then serve a single coffee with the pass', () => {
  for (const perfect of [false, true]) {
    const s = createWorld();
    const [linh] = s.guests;
    s.cash = catalog.desk.price + catalog.coffee.price;
    finish(s, 'salvage', 8, 1);
    finish(s, 'buy', 2, 2, 'desk');
    until(s, () => linh.progress > 2);
    assert.equal(wantsCoffee(s, linh), false);
    const progress = linh.progress;
    assert.ok(assign(s, linh, 3)); // Bare floor.
    assert.equal(assign(s, linh, 2), '');
    until(s, () => linh.stage === 'work');
    assert.equal(linh.progress, progress);
    assert.equal(occupant(s, 2), linh);
    finish(s, 'buy', 11, 11, 'coffee');
    assert.ok(wantsCoffee(s, linh));
    assert.ok(serveCoffee(s, linh.id, perfect));
    assert.equal(serveCoffee(s, linh.id, true), false);
    assert.equal(linh.phase, 'drink');
    until(s, () => s.visits === 1);
    assert.equal(s.cash, 50 + (perfect ? 35 : 15));
  }
});

test('Wi-Fi range, adjacent greenery, private booths and leaks affect comfort', () => {
  const s = createWorld();
  const mai = { ...person('Mai', 1), seat: 1 };
  const max = { ...person('Max', 2), seat: 2 };
  s.guests = [mai, max];
  s.items = [
    { kind: 'desk', cell: 1 },
    { kind: 'desk', cell: 2 },
    { kind: 'router', cell: 3 },
    { kind: 'plant', cell: 7 },
  ];
  assert.deepEqual(comfort(s, mai), { met: true, cozy: true, problem: '', score: 3 });
  assert.equal(comfort(s, mai, 0).met, false);
  assert.equal(comfort(s, max).met, false);
  at(s, 2).kind = 'booth';
  assert.equal(comfort(s, max).score, 4);
  assert.equal(comfort(s, max, 4).problem, 'Leaking');
});

test('interrupting a haul preserves the door, reloading it mid-route completes exactly once', () => {
  const s = createWorld();
  assert.equal(order(s, 'salvage', 8, 1), '');
  until(s, () => s.jobs[0]?.carrying);
  const saved = structuredClone(s);
  cancelJobs(s);
  assert.equal(at(s, 8).kind, 'door');
  assert.equal(at(s, 1), undefined);
  until(saved, () => !saved.jobs.length);
  assert.equal(at(saved, 1).first, true);
  assert.equal(at(saved, 8), undefined);
  assert.ok(order(saved, 'sell', 1));
});

test('a regular takes a coffee break, saves the desk and returns to finish the visit', () => {
  const s = createWorld();
  s.cash = catalog.coffee.price;
  finish(s, 'buy', 11, 11, 'coffee');
  finish(s, 'salvage', 8, 1);
  const g = s.guests[0];
  until(s, () => g.stage === 'break' && g.breakLeft < 4, 25);
  assert.ok(g.cell !== 1);
  assert.equal(occupant(s, 1), g);
  assert.ok(serveCoffee(s, g.id, true));
  until(s, () => g.stage === 'work');
  assert.equal(g.cell, 1);
  until(s, () => s.visits === 1);
  assert.equal(s.cash, 85);
  assert.equal(resale(s, 11), 77);
  finish(s, 'sell', 11);
  assert.equal(s.cash, 162);
  assert.equal(at(s, 11), undefined);
  assert.ok(order(s, 'sell', 11));
});

test('happy repeat visitors bring gifts over multiple days without input', () => {
  const s = createWorld();
  finish(s, 'salvage', 8, 1);
  s.cash = 600;
  for (const i of [10, 13, 0, 5]) finish(s, 'clear', i);
  finish(s, 'buy', 3, 3, 'desk');
  finish(s, 'buy', 11, 11, 'booth');
  finish(s, 'buy', 2, 2, 'router');
  until(s, () => Object.values(s.stamps).every((n) => n >= GIFT_VISITS), 250);
  assert.ok(s.events.some((e) => /from /.test(e.text)));
  assert.equal(s.ledger.filter((e) => e.title.endsWith('day pass')).length, s.visits);
});
