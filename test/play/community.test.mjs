import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, STEP, tick, order, occupant, at, desks, day } from '../../web/play/live/sim.mjs';
import { hire } from '../../web/play/live/host.mjs';
import {
  resumeRoom,
  seedCommunity,
  demoRoom,
  planMeeting,
  introduce,
  PROJECT_BONUS,
  restorePower,
  drainNeeds,
} from '../../web/play/live/community.mjs';

function until(s, done, seconds = 30) {
  for (let i = 0; i < seconds / STEP && !done(); i++) tick(s);
  assert.ok(done(), 'Timed out at ' + s.t + 's waiting for ' + done);
}

test('the previous live save migrates in place without repeating an in-flight purchase', () => {
  const old = createWorld();
  order(old, 'salvage', 8, 1);
  until(old, () => old.cash === 50);
  order(old, 'roof', 4);
  until(old, () => old.jobs[0].progress > 0);
  old.schema = 2;
  for (const k of Object.keys(seedCommunity())) delete old[k];
  for (const g of old.guests) for (const k of ['energy', 'food', 'meal', 'social']) delete g[k];
  const s = resumeRoom(structuredClone(old));
  assert.ok(s.guests.every((g) => g.food > 0 && g.energy > 0));
  assert.deepEqual(s.ledger, old.ledger);
  assert.deepEqual(s.jobs, old.jobs);
  assert.equal(s.schema, 3);
  assert.equal(s.cash, 0);
  until(s, () => s.roof);
  assert.equal(s.ledger.filter((e) => e.amount < 0).length, 1);
  assert.deepEqual(s.ledger, old.ledger);
  assert.equal(resumeRoom(s), s);
  assert.throws(() => resumeRoom({ schema: 999 }), /Unknown save/);
});

test('a conversation reserves both desks, survives a reload and pays for its project only once', () => {
  const s = demoRoom();
  const seats = s.guests.map((g) => g.seat);
  assert.equal(planMeeting(s, 0), '');
  until(s, () => s.chat.seconds > 2);
  assert.ok(order(s, 'move', 13, 12));
  assert.ok(order(s, 'sell', 13));
  assert.ok(planMeeting(s, 0));
  const saved = resumeRoom(structuredClone(s));
  for (let i = 0; i < 2; i++) {
    const room = [s, saved][i];
    until(room, () => room.chat === null);
    assert.equal(room.cash, 280 + PROJECT_BONUS);
    assert.deepEqual(room.bonds, [3, 0, 1]);
    for (const seat of seats) {
      assert.equal(occupant(room, seat).energy, 100);
      assert.equal(occupant(room, seat).stage, 'seating');
    }
    assert.ok(introduce(room, 0));
  }
  assert.deepEqual(s, saved);
});

test('book a future pair or cancel it, then let the room run through many shifts', () => {
  const s = demoRoom();
  assert.equal(hire(s), '');
  until(s, () => s.chat?.seconds > 1);
  assert.equal(planMeeting(s, 2), '');
  assert.equal(s.invite, 2);
  assert.equal(planMeeting(s, 2), '');
  assert.equal(s.invite, null);
  assert.equal(planMeeting(s, 2), '');
  until(s, () => s.chat?.pair === 2, 130);
  assert.equal(s.invite, null);
  until(s, () => day(s) > 10, 1200);
  assert.ok(s.visits > 40);
  assert.deepEqual(s.bonds, [3, 3, 3]);
  assert.deepEqual(s.projects.map((p) => p.pair).sort(), [0, 1, 2]);
  assert.ok(Object.values(s.stamps).every((value) => value >= 10));
  assert.ok(s.guests.every((g) => Number.isFinite(g.food + g.energy)));
  assert.equal(desks(s).length, 3);
  assert.equal(s.host, null);
});

test('a hungry guest walks to lunch, keeps the desk and pays exactly once on checkout', () => {
  const s = demoRoom();
  s.guests.length = 1;
  s.nextArrival = 200;
  s.items = s.items.filter((o) => !['sofa', 'coffee'].includes(o.kind));
  const [g] = s.guests;
  g.food = 18;
  const id = g.id;
  const balance = s.cash;
  until(s, () => g.stage === 'lunch' && g.arrived);
  assert.equal(occupant(s, 1).id, id);
  assert.ok(order(s, 'sell', 5));
  assert.equal(at(s, 5).kind, 'snacks');
  until(s, () => g.meal);
  assert.equal(s.cash, balance);
  assert.equal(g.meal, 20);
  assert.equal(g.food, 100);
  until(s, () => s.visits === 8);
  assert.equal(s.cash, balance + 90);
  assert.match(s.ledger[0].title, /lunch/);
  assert.equal(s.ledger.length, 1);
});

test('a storm temporarily slows work and awards a single optional repair bonus', () => {
  const s = demoRoom();
  until(s, () => s.power);
  const { seed } = s.power;
  const guest = { energy: 75, food: 90 };
  assert.equal(drainNeeds(s, guest, 0), 0.7);
  assert.equal(restorePower(s, seed + 1, 3, 3), 0);
  const alternate = structuredClone(s);
  const unattended = structuredClone(s);
  assert.equal(restorePower(s, seed, 6, 6), 65);
  assert.equal(restorePower(s, seed, 6, 6), 0);
  assert.equal(drainNeeds(s, guest, 0), 1);
  assert.equal(restorePower(alternate, seed, 8, 6), 45);
  until(unattended, () => !unattended.power, 46);
  assert.equal(unattended.repairs, 0);
  assert.equal(restorePower(unattended, seed, 6, 6), 0);
  assert.equal(unattended.ledger.filter((e) => e.title === 'Emergency repair').length, 0);
});
