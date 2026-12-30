import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CUP_PRIZE,
  createLeague,
  chooseFocus,
  leagueSummary,
  recordVisit,
  startDay,
} from '../../web/play/live/league.mjs';

const reload = (l) => JSON.parse(JSON.stringify(l));

test('only a paid pass counts and locks the focus shared by every floor', () => {
  const league = createLeague(9);
  const initial = reload(league);
  for (const amount of [0, -10, undefined, NaN, Infinity])
    assert.equal(recordVisit(league, { amount, happy: true }), 0);
  assert.equal(chooseFocus(league, '__proto__'), false);
  assert.equal(chooseFocus(league, 'welcome'), false);
  assert.deepEqual(league, initial);
  assert.ok(chooseFocus(league, 'private'));
  assert.ok(chooseFocus(league, 'cafe'));
  assert.equal(recordVisit(league, { amount: 79, floor: 1, lunch: 20, coffee: true }), 3);
  assert.ok(chooseFocus(league, 'private'));
  assert.equal(recordVisit(league, { amount: 80, floor: 0, booth: true, happy: true, coffee: 15 }), 4);
  assert.equal(recordVisit(league, { amount: 55, floor: 2, booth: true, coffee: false }), 1);
  assert.equal(league.scores[0], 8);
  assert.deepEqual(league.today, { visits: 3, points: 8, bonuses: { welcome: 1, cafe: 3, private: 6 } });
  const saved = reload(league);
  assert.equal(startDay(saved, 10, 3), 0);
  assert.deepEqual(saved.yesterday, { ...league.today, focus: 'cafe' });
  assert.equal(saved.focus, 'private');
  assert.equal(recordVisit(saved, { amount: 50, booth: true }), 4);
  assert.equal(saved.scores[0], 12);
  startDay(saved, 11, 3);
  assert.equal(saved.focus, 'private');
  assert.equal(saved.yesterday.visits, 1);
});

test('a migrated game gets seven cup days and a tied victory pays only once across reloads', () => {
  const league = createLeague(16);
  assert.equal(leagueSummary(league), '3rd · 0 pts');
  recordVisit(league, { amount: 50 });
  assert.equal(leagueSummary(league), '3rd · 1 pt');
  assert.equal(startDay(league, 22), 0);
  assert.equal(league.round, 7);
  assert.equal(league.history.length, 0);
  const target = Math.max(...league.scores);
  for (let i = 1; i < target; i++) recordVisit(league, { amount: 55 });
  assert.equal(leagueSummary(league), 'Tied 1st · ' + target + ' pts');
  const atDawn = reload(league);
  assert.equal(startDay(atDawn, 23), CUP_PRIZE);
  assert.equal(atDawn.week, 2);
  assert.equal(atDawn.round, 1);
  assert.equal(atDawn.level, 1);
  assert.equal(atDawn.scores[0], 0);
  assert.equal(atDawn.cups, 1);
  assert.deepEqual(atDawn.history, [{ week: 1, place: 1, scores: league.scores }]);
  assert.equal(atDawn.yesterday.visits, target - 1);
  const paid = reload(atDawn);
  for (const day of [23, 23, 22, -1, 23.5, NaN, Infinity]) assert.equal(startDay(paid, day), 0);
  assert.deepEqual(paid, atDawn);
});

function playWeek(l, floors, dailySales, pass) {
  let cash = 0;
  for (let i = 0; i < 7; i++) {
    for (let floor = 0; floor < floors; floor++)
      for (let n = 0; n < dailySales; n++) recordVisit(l, { ...pass, floor });
    cash += startDay(l, l.day + 1, floors);
  }
  return cash;
}

test('a café serving five customers per floor per day can win by choosing its specialty', () => {
  const receipt = { amount: 75, happy: true, lunch: 20, coffee: 15 };
  for (const floors of [1, 2, 3]) {
    const a = createLeague(1, floors);
    const b = reload(a);
    chooseFocus(b, 'cafe');
    assert.equal(playWeek(a, floors, 5, receipt), 0);
    assert.equal(playWeek(b, floors, 5, receipt), CUP_PRIZE);
    assert.equal(b.history[0].place, 1);
    assert.deepEqual(a.history[0].scores.slice(1), b.history[0].scores.slice(1));
    assert.equal(a.level, 0);
    assert.equal(b.level, 1);
  }
});

test('rivals scale at dawn and alternate their midweek meetup', () => {
  const a = createLeague();
  const b = reload(a);
  startDay(a, 2, 1);
  startDay(b, 2, 3);
  assert.ok(b.scores[1] > a.scores[1]);
  assert.ok(b.scores[2] > a.scores[2]);
  assert.equal(startDay(a, 15), 0);
  assert.equal(a.history.length, 2);
  const [later, first] = a.history;
  assert.equal(first.scores[1] - first.scores[2], 4);
  assert.equal(later.scores[2] - later.scores[1], 4);
  assert.equal(first.place, 3);
  assert.equal(a.cups, 0);
});

test('long runs keep lifetime trophies and bounded history, with an easier race after losses', () => {
  const l = createLeague();
  for (let i = 0; i < 12; i++) assert.equal(playWeek(l, 1, 6, { amount: 90, happy: true }), CUP_PRIZE);
  assert.equal(l.level, 3);
  assert.equal(l.cups, 12);
  assert.deepEqual(
    l.history.map((r) => r.week),
    [12, 11, 10, 9, 8, 7],
  );
  const tougher = l.scores.slice(1);
  assert.equal(startDay(l, l.day + 7), 0);
  assert.equal(l.level, 2);
  assert.ok(l.scores[1] < tougher[0] && l.scores[2] < tougher[1]);
  assert.equal(startDay(l, l.day + 7 * 30), 0);
  assert.equal(l.cups, 12);
  assert.equal(l.level, 0);
  assert.equal(l.history.length, 6);
  assert.ok(l.history.every((row) => row.place === 3));
});
