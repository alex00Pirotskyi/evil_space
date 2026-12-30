import assert from 'node:assert/strict';
import test from 'node:test';
import {
  audition,
  currentRoom,
  expand,
  finishActivity,
  openTower,
  previewTower,
  repairTower,
  selectFloor,
  total,
  towerStep,
} from '../../web/play/live/tower.mjs';
import {
  STEP,
  DAY,
  at,
  cancelJobs,
  cells,
  day,
  occupant,
  order,
  path,
  placementError,
  resale,
  tick,
  weather,
} from '../../web/play/live/sim.mjs';
import { demoRoom, drainNeeds, planMeeting, seedCommunity } from '../../web/play/live/community.mjs';
import { hire } from '../../web/play/live/host.mjs';
import { LEVELS } from '../../web/play/live/district.mjs';

function until(t, done, seconds = 45) {
  for (let i = 0; i < seconds / STEP && !done(); i++) towerStep(t);
  assert.ok(done(), 'Timed out at ' + currentRoom(t).t + 's waiting for ' + done);
}

for (const schema of [2, 3]) {
  test(
    'schema ' + schema + ' keeps a prepaid order, visits and guest identity on the original floor',
    () => {
      const old = demoRoom();
      old.t += 2 * DAY;
      assert.equal(order(old, 'buy', 9, 9, 'plant'), '');
      tick(old);
      old.schema = schema;
      if (schema === 2) {
        for (const key of Object.keys(seedCommunity())) delete old[key];
        for (const g of old.guests)
          for (const key of ['energy', 'food', 'meal', 'social']) delete g[key];
      }
      const t = openTower(structuredClone(old));
      const s = currentRoom(t);
      assert.equal(s.level, 0);
      assert.equal(t.floors.length, 1);
      assert.equal(t.account.league.day, 3);
      assert.equal(s.account, t.account);
      assert.equal(t.account.cash, old.cash);
      assert.deepEqual(t.account.ledger, old.ledger);
      assert.equal(s.visits, old.visits);
      assert.deepEqual(s.jobs, old.jobs);
      assert.deepEqual(
        s.guests.map((g) => g.id),
        old.guests.map((g) => g.id),
      );
      assert.ok(s.guests.every((g) => g.food > 0 && g.energy > 0));
      until(t, () => !s.jobs.length);
      assert.equal(at(s, 9).kind, 'plant');
      assert.equal(t.account.ledger.filter((e) => e.amount === -30).length, 1);
    },
  );
}

test('expansion is sequential, checks progress and charges the advertised price once', () => {
  const t = previewTower();
  const base = currentRoom(t);
  assert.equal(selectFloor(t, 1), false);
  assert.ok(expand(t, 2));
  t.account.cash = 649;
  assert.ok(expand(t, 1));
  t.account.cash++;
  base.roof = false;
  assert.ok(expand(t, 1));
  base.roof = true;
  base.visits = 4;
  assert.ok(expand(t, 1));
  base.visits++;
  assert.equal(expand(t, 1), '');
  assert.equal(t.account.cash, 0);
  const loft = currentRoom(t);
  assert.equal(loft.level, 1);
  assert.ok(expand(t, 1));
  assert.equal(selectFloor(t, 2), false);
  loft.visits = 6;
  t.account.cash = 1450;
  assert.ok(expand(t, 2));
  finishActivity(t, audition(t, 'studio'), 70);
  loft.visits--;
  assert.ok(expand(t, 2));
  loft.visits++;
  assert.equal(expand(t, 2), '');
  assert.equal(t.account.cash, 130);
  assert.deepEqual(
    t.account.ledger.filter((e) => e.amount < 0).map((e) => [e.floor, e.amount]),
    [
      [2, -1450],
      [1, -650],
    ],
  );
  assert.ok(expand(t, 3));
  for (const floor of [2, 0, 1]) {
    assert.ok(selectFloor(t, floor));
    assert.equal(currentRoom(t), t.floors[floor]);
  }
  for (const id of [-1, 1.5, '1', 3]) assert.equal(selectFloor(t, id), false);
  assert.equal(currentRoom(t), loft);
});

test('both new rooms have walkable layouts and keep the free desk and specialty equipment', () => {
  const t = previewTower();
  t.account.cash = 3000;
  for (const level of [1, 2]) {
    assert.equal(expand(t, level), '');
    const s = currentRoom(t);
    const blocked = new Set(s.items.map((o) => o.cell));
    for (const cell of cells)
      assert.ok(path(blocked, 14, cell, blocked.has(cell)), 'Unreachable cell ' + cell);
    assert.ok(cells.some((cell) => !placementError(s, cell)));
    const equipment = level === 1 ? 'studio' : 'garden';
    const home = s.items.find((o) => o.kind === equipment);
    assert.equal(s.hero.name, LEVELS[level].builder);
    assert.equal(s.cat.name, LEVELS[level].pet);
    assert.equal(resale(s, home.cell), 0);
    assert.equal(resale(s, s.items.find((o) => o.first).cell), 0);
    assert.ok(order(s, 'buy', 9, 9, equipment));
    assert.ok(order(s, 'buy', 9, 9, level === 1 ? 'garden' : 'studio'));
    // Tile 4 used to be boxed in between the gear and two piles of debris.
    assert.equal(order(s, 'walk', 4), '');
    if (level === 1) {
      finishActivity(t, audition(t, 'studio'), 50);
      s.visits = 6;
    }
  }
  selectFloor(t, 0);
  until(t, () => t.floors.every((s) => !s.jobs.length));
  for (const s of t.floors.slice(1)) assert.equal(s.hero.cell, 4);
});

test('same-cell orders on separate floors share funds and refund only the canceled order after reload', () => {
  let t = previewTower(true);
  t.account.cash = 60;
  const buy = (s) => order(s, 'buy', 9, 9, 'plant');
  assert.equal(buy(t.floors[0]), '');
  assert.equal(buy(t.floors[1]), '');
  assert.ok(buy(t.floors[2]));
  assert.equal(t.account.cash, 0);
  towerStep(t);
  const saved = structuredClone(t);
  // Simulate a storage layer that duplicates references.
  for (const s of saved.floors) s.account = structuredClone(s.account);
  t = openTower(saved);
  for (const s of t.floors) assert.equal(s.account, t.account);
  const [base, loft, garden] = t.floors;
  cancelJobs(loft);
  cancelJobs(loft);
  assert.equal(t.account.cash, 30);
  assert.equal(buy(garden), '');
  until(t, () => t.floors.every((s) => !s.jobs.length));
  assert.equal(at(base, 9).kind, 'plant');
  assert.equal(at(garden, 9).kind, 'plant');
  assert.equal(at(loft, 9), undefined);
  assert.equal(t.account.cash, 0);
  assert.deepEqual(
    t.account.ledger.map((e) => e.amount),
    [-30, 30, -30, -30],
  );
});

test('a guest keeps the correct seat across a meetup, a move and a floor switch', () => {
  const t = previewTower(true);
  const [base, loft] = t.floors;
  const bao = occupant(loft, 1);
  assert.equal(bao.id, occupant(base, 1).id);
  assert.equal(planMeeting(loft, 0), '');
  until(t, () => loft.chat);
  assert.ok(order(loft, 'sell', 1));
  assert.equal(order(loft, 'move', 1, 9), '');
  selectFloor(t, 0);
  until(t, () => !loft.jobs.length);
  assert.equal(occupant(loft, 9), bao);
  assert.equal(occupant(loft, 1), undefined);
  assert.equal(at(base, 1).kind, 'desk');
  assert.equal(at(base, 9), undefined);
  until(t, () => bao.stage === 'work');
  assert.equal(bao.cell, 9);
  assert.equal(loft.bonds[0], 1);
});

test('recording, gardening and arcade tickets pay once per day and practice preserves the high score', () => {
  const t = previewTower(true);
  const start = t.account.cash;
  const tickets = [];
  for (const [floor, kind, score, reward] of [
    [0, 'arcade', 0, 15],
    [1, 'studio', 99.6, 160],
    [2, 'garden', 50, 90],
  ]) {
    selectFloor(t, floor);
    const offer = audition(t, kind);
    assert.equal(offer.practice, false);
    tickets.push(offer);
    for (const bad of [-1, 101, NaN, Infinity, '50']) assert.equal(finishActivity(t, offer, bad), null);
    for (const key of ['seed', 'level', 'cell', 'day'])
      assert.equal(finishActivity(t, { ...offer, [key]: offer[key] + 1 }, 100), null);
    const rounded = Math.round(score);
    assert.deepEqual(finishActivity(t, offer, score), { score: rounded, best: rounded, reward });
    assert.equal(finishActivity(t, offer, 100), null);
    const again = audition(t, kind);
    assert.equal(again.practice, true);
    assert.equal(again.seed, offer.seed);
    assert.deepEqual(finishActivity(t, again, 100), { score: 100, best: 100, reward: 0 });
    assert.deepEqual(finishActivity(t, again, 10), { score: 10, best: 100, reward: 0 });
    assert.equal(currentRoom(t).games[kind].plays, 1);
  }
  assert.equal(t.account.cash, start + 265);
  const reload = openTower(structuredClone(t));
  assert.equal(audition(reload, 'garden').practice, true);
  until(reload, () => day(currentRoom(reload)) === 2, DAY);
  for (const offer of tickets) {
    selectFloor(reload, offer.level);
    assert.equal(finishActivity(reload, offer, 100), null);
    const next = audition(reload, offer.kind);
    assert.notEqual(next.seed, offer.seed);
    assert.equal(next.practice, false);
    const result = finishActivity(reload, next, 0);
    assert.equal(result.best, 100);
    assert.ok(result.reward > 0);
    assert.equal(currentRoom(reload).games[offer.kind].plays, 2);
  }
});

test('switching floors or moving the console invalidates an unpaid ticket', () => {
  const t = previewTower(true);
  const s = currentRoom(t);
  const ticket = audition(t, 'studio');
  assert.equal(audition(t, 'garden'), null);
  selectFloor(t, 2);
  assert.equal(finishActivity(t, ticket, 70), null);
  selectFloor(t, 1);
  assert.equal(order(s, 'move', ticket.cell, 9), '');
  assert.equal(audition(t, 'studio'), null);
  assert.equal(finishActivity(t, ticket, 70), null);
  until(t, () => !s.jobs.length);
  assert.equal(finishActivity(t, ticket, 70), null);
  assert.equal(audition(t, 'studio').cell, 9);
  assert.equal(resale(s, 9), 0);
  assert.equal(s.games.studio, undefined);
});

test('staff on all floors take orders and post pass income while just one floor is visible', () => {
  const t = previewTower(true),
    opening = t.account.cash;
  const before = t.floors.map((s) => s.visits);
  for (const s of t.floors) {
    const cfg = LEVELS[s.level];
    assert.equal(hire(s), '');
    assert.ok(hire(s));
    assert.equal(s.host.name, cfg.barista);
    assert.equal(s.host.brew, cfg.brew);
    assert.equal(s.host.tip, cfg.tip);
  }
  assert.equal(t.account.cash, opening - LEVELS.reduce((sum, l) => sum + l.wage, 0));
  until(t, () => t.floors.every((s) => s.host.cups > 0));
  for (const s of t.floors) assert.ok(s.guests.some((g) => g.coffee === LEVELS[s.level].tip));
  until(t, () => t.floors.every((s) => s.visits > before[s.level]));
  assert.equal(t.active, 1);
  assert.equal(total(t, 'visits') - before.reduce((a, b) => a + b), t.account.league.today.visits);
  for (const s of t.floors) {
    assert.equal(s.t, currentRoom(t).t);
    assert.ok(s.earned > 0);
    const passSales = t.account.ledger.filter(
      (e) => e.floor === s.level && LEVELS[s.level].locals.some((n) => e.title.startsWith(n + ' ·')),
    );
    assert.equal(
      passSales.reduce((sum, e) => sum + e.amount, 0),
      s.earned,
    );
  }
  assert.equal(t.account.cash, opening + t.account.ledger.reduce((sum, e) => sum + e.amount, 0));
});

test('a single storm slows every floor, resets on its own and can be repaired only once', () => {
  const t = previewTower(true);
  const [base] = t.floors;
  selectFloor(t, 2);
  until(t, () => base.power);
  const { seed } = base.power;
  const speed = (s) => drainNeeds(s, { energy: 80, food: 80 }, 0);
  for (const s of t.floors) {
    assert.equal(weather(s), weather(base));
    assert.equal(speed(s), 0.7);
  }
  const unattended = openTower(structuredClone(t));
  const cash = t.account.cash;
  assert.equal(repairTower(t, seed + 1, 4, 4), 0);
  assert.equal(repairTower(t, seed, 4, 4), 65);
  assert.equal(repairTower(t, seed, 4, 4), 0);
  assert.equal(t.account.cash, cash + 65);
  for (const s of t.floors) assert.equal(speed(s), 1);
  until(unattended, () => !unattended.floors[0].power, 46);
  assert.equal(repairTower(unattended, seed, 4, 4), 0);
  assert.equal(unattended.floors[0].repairs, 0);
  for (const s of unattended.floors) assert.equal(speed(s), 1);
});

test('a new zero-cash room can fund all three floors on actual pass sales', () => {
  const t = openTower();
  const cafe = currentRoom(t);
  assert.equal(t.account.cash, 0);
  assert.equal(order(cafe, 'salvage', 8, 1), '');
  until(t, () => t.account.cash === 50);
  assert.equal(order(cafe, 'roof', 4), '');
  until(t, () => cafe.visits >= 5 && t.account.cash >= LEVELS[1].cost, DAY * 5);
  // Even a profitable one-desk café needs a second seat before expansion.
  assert.ok(expand(t, 1));
  assert.equal(order(cafe, 'buy', 2, 2, 'desk'), '');
  until(t, () => !cafe.jobs.length && t.account.cash >= LEVELS[1].cost, DAY * 2);
  assert.equal(expand(t, 1), '');
  const loft = currentRoom(t);
  assert.ok(finishActivity(t, audition(t, 'studio'), 80));
  until(t, () => loft.visits >= 6 && t.account.cash >= LEVELS[2].cost, DAY * 4);
  assert.equal(expand(t, 2), '');
  until(t, () => currentRoom(t).visits > 0);
  assert.ok(t.floors.every((s) => s.earned > 0));
});

test('a local project unlocks seven prepaid shifts for six wages with no renewal', () => {
  let t = previewTower(true);
  const s = currentRoom(t);
  const cash = t.account.cash;
  assert.ok(hire(s, true));
  assert.equal(t.account.cash, cash);
  s.projects.push({ pair: 0, day: 1, time: '08:00' });
  const price = 6 * LEVELS[s.level].wage;
  t.account.cash = price - 1;
  assert.ok(hire(s, true));
  t.account.cash = cash;
  assert.equal(hire(s, true), '');
  assert.equal(t.account.cash, cash - price);
  assert.equal(s.host.until, s.t + 7 * DAY);
  assert.ok(hire(s, true));
  t = openTower(structuredClone(t));
  const book = t.account;
  for (let i = 0; i < (7 * DAY) / STEP - 1; i++) towerStep(t);
  assert.ok(currentRoom(t).host.cups > 0);
  until(t, () => !currentRoom(t).host, 20);
  const charges = book.books.reduce((total, b) => total + b.spent, 0);
  assert.equal(charges, price);
});
