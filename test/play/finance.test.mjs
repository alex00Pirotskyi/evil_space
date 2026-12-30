import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceBook, invoice, quote, setPass, workload } from '../../web/play/live/finance.mjs';
import { DAY, STEP, order, cancelJobs, post, visitor } from '../../web/play/live/sim.mjs';
import {
  previewTower,
  openTower,
  towerStep,
  currentRoom,
  finishActivity,
  audition,
  launchFestival,
  restoreInlay,
  festivalGoals,
} from '../../web/play/live/tower.mjs';

test('a quoted pass belongs to the visitor and cannot change in mid-visit', () => {
  const t = previewTower(true),
    s = currentRoom(t);
  const prior = s.guests[0];
  assert.equal(setPass(s, 'quick'), true);
  const a = visitor(s, 'Kai');
  assert.equal(workload(s, a), 11);
  assert.equal(workload(s, prior), 17);
  assert.equal(setPass(s, 'club'), true);
  assert.equal(setPass(s, '__proto__'), false);
  const b = visitor(s, 'Bao');
  assert.equal(workload(s, a), 11);
  assert.equal(workload(s, b), 22);
  assert.equal(invoice(s, a, { problem: '', score: 2 }).revenue, 60);
  assert.equal(invoice(s, b, { problem: '', score: 2 }).change, -15);
  b.meal = 20;
  assert.equal(invoice(s, b, { problem: '', score: 2 }).change, 45);
  assert.equal(invoice(s, b, { problem: 'Sound', score: 0 }).change, -15);
  s.visits = 0;
  assert.equal(workload(s, b), 9);
  assert.equal(invoice(s, b, { problem: '', score: 2 }).change, 0);
});
test('holding a paid order at closing time and refunding it tomorrow balances both days', () => {
  const t = previewTower(),
    s = currentRoom(t);
  const start = t.account.cash;
  s.t = DAY - 0.01;
  assert.equal(order(s, 'buy', 9, 9, 'plant'), '');
  towerStep(t);
  cancelJobs(s);
  const [today, yesterday] = t.account.books;
  assert.equal(yesterday.open, start);
  assert.equal(yesterday.spent, 30);
  assert.equal(today.open, start - 30);
  assert.equal(today.received, 30);
  assert.equal(t.account.cash, start);
  advanceBook(t.account, 2);
  assert.equal(t.account.books.length, 2);
});
test('rotating policies keep eight balanced statements, twelve notes and forty ledger entries', () => {
  let t = previewTower(true);
  for (let i = 0; i < (10 * DAY) / STEP; i++) {
    if (i % 900 === 0)
      for (const s of t.floors) setPass(s, ['quick', 'club', 'day'][(i / 900 + s.level) % 3]);
    towerStep(t);
    if (i % 1000 === 0) t = openTower(structuredClone(t));
  }
  const a = t.account;
  assert.equal(a.books.length, 8);
  assert.equal(a.reviews.length, 12);
  assert.equal(a.ledger.length, 40);
  let closing = a.cash;
  for (const b of a.books) {
    assert.equal(b.open + b.received - b.spent, closing);
    assert.equal(
      b.rooms.reduce((n, r) => n + r.passes, 0),
      b.passes,
    );
    closing = b.open;
  }
  for (const r of a.reviews) assert.ok(quote(r));
  assert.match(quote({ lost: true }), /waited/);
  assert.match(quote({ problem: 'Leaking' }), /roof/);
});
test('the original desk keeps its inlay after a move and a reload, with no second grant', () => {
  let t = openTower();
  assert.equal(restoreInlay(t), 0);
  let s = currentRoom(t);
  assert.equal(order(s, 'salvage', 8, 1), '');
  while (s.jobs.length) towerStep(t);
  assert.equal(restoreInlay(t), 35);
  assert.equal(order(s, 'move', 1, 2), '');
  while (s.jobs.length) towerStep(t);
  t = openTower(structuredClone(t));
  s = currentRoom(t);
  assert.equal(s.items.find((o) => o.first).cell, 2);
  assert.equal(s.inlay.day, 1);
  assert.equal(restoreInlay(t), 0);
  assert.equal(t.account.ledger.filter((r) => r.title === 'Brass inlay').length, 1);
});
test('all games and real sofa collaborations unlock a single paid lantern festival', () => {
  let t = previewTower(true);
  assert.ok(launchFestival(t));
  for (const [level, id] of ['arcade', 'studio', 'garden'].entries()) {
    t.active = level;
    const ticket = audition(t, id);
    finishActivity(t, ticket, 80);
    finishActivity(t, audition(t, id), 100);
    assert.equal(festivalGoals(t)[1][1], level + 1);
  }
  assert.ok(launchFestival(t));
  for (let i = 0; i < (DAY * 8) / STEP && festivalGoals(t)[2][1] < 3; i++) towerStep(t);
  assert.ok(festivalGoals(t)[2][1] >= 3);
  post(currentRoom(t), 3499 - t.account.cash, 'Test balance');
  assert.ok(launchFestival(t));
  assert.equal(t.account.cash, 3499);
  post(currentRoom(t), 1, 'Top up');
  t.active = 0;
  assert.equal(launchFestival(t), '');
  assert.equal(t.active, 2);
  assert.equal(t.account.cash, 0);
  assert.ok(currentRoom(t).night);
  t = openTower(structuredClone(t));
  assert.ok(t.account.festival);
  assert.ok(launchFestival(t));
  assert.equal(t.account.ledger.filter((r) => r.title === 'Lantern festival').length, 1);
});
