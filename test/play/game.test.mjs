import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, forecastFor, reduce, shiftIncome } from '../../web/play/core/game.mjs';

const act = (state, type, args) => reduce(state, { type, ...args });
const restore = (state) => JSON.parse(JSON.stringify(state));

function atPlacement(seed) {
  return ['salvage', 'auto', 'remove', 'build'].reduce(
    (state, type) => act(state, type),
    createGame(seed),
  );
}

function dayTwo(first, seed, anchor = 'A1') {
  const placed = act(atPlacement(seed), 'place', { anchor });
  const repaired = act(placed, 'repair', { item: first });
  const served = act(repaired, 'serve');
  return act(served, 'repair', { item: first === 'roof' ? 'router' : 'roof' });
}

test('fit supports in either order, resume midway and change finish for free', () => {
  const start = createGame();
  assert.equal(start.cash, 0);
  assert.equal(start.step, 'wreck');
  assert.throws(() => act(start, 'build'));
  for (const order of [
    [0, 1],
    [1, 0],
  ]) {
    let state = act(start, 'salvage');
    for (const index of order) {
      assert.throws(() => act(state, 'fit', { index }));
      for (let i = 0; i <= index; i++) state = act(state, 'rotate', { index });
      assert.equal(state.legs[index], 0);
      state = restore(act(state, 'fit', { index }));
      assert.throws(() => act(state, 'rotate', { index }));
      assert.throws(() => act(state, 'fit', { index }));
    }
    assert.equal(state.step, 'knob');
    assert.equal(state.knob, true);
    state = act(state, 'remove');
    assert.equal(state.knob, false);
    assert.deepEqual(state.fitted, [true, true]);
    assert.throws(() => act(state, 'paint', { finish: 'silver' }));
    for (const finish of ['charcoal', 'teal', 'oak']) {
      state = act(state, 'paint', { finish });
      assert.equal(state.finish, finish);
    }
    assert.deepEqual(act(state, 'build'), { ...atPlacement(), finish: 'oak' });
  }
  assert.deepEqual(start, createGame());
});

test('invalid supports, anchor and out-of-order actions leave the snapshot intact', () => {
  const scene = act(createGame(), 'salvage');
  for (const index of [2, -1, '1', null, '__proto__', 0.1]) {
    assert.throws(() => act(scene, 'rotate', { index }));
    assert.throws(() => act(scene, 'fit', { index }));
  }
  assert.deepEqual(scene, act(createGame(), 'salvage'));
  const ready = atPlacement();
  for (const anchor of ['C4', 'A2', 'B1', null, undefined]) {
    assert.throws(() => act(ready, 'place', { anchor }));
  }
  for (const command of [null, {}, { type: 'repair', item: 'roof' }, { type: 'serve' }]) {
    assert.throws(() => reduce(ready, command));
  }
  assert.deepEqual(ready, atPlacement());
});

test('both opening routes pay once per booking and keep the first guest after a reload', () => {
  for (const [anchor, guest] of [
    ['A1', 'Linh'],
    ['E2', 'Mai'],
  ]) {
    for (const [first, other] of [
      ['roof', 'router'],
      ['router', 'roof'],
    ]) {
      const ready = atPlacement();
      const placed = restore(act(ready, 'place', { anchor }));
      assert.equal(placed.step, 'repair');
      assert.equal(placed.firstGuest, guest);
      assert.equal(placed.stamps[guest], 1);
      assert.equal(placed.cash, 50);
      assert.deepEqual(ready, atPlacement());
      assert.throws(() => act(placed, 'place', { anchor }));
      assert.throws(() => act(placed, 'repair', { item: 'cash' }));
      assert.throws(() => act({ ...placed, cash: 49 }, 'repair', { item: first }));
      const repair = restore(act(placed, 'repair', { item: first }));
      assert.equal(repair.day, 1);
      assert.equal(repair.step, 'visits');
      assert.equal(repair[first], true);
      assert.equal(repair[other], false);
      assert.equal(repair.cash, 0);
      const visit = act(repair, 'serve');
      assert.equal(visit.cash, 100);
      assert.throws(() => act(visit, 'serve'));
      assert.throws(() => act(visit, 'repair', { item: first }));
      const swap = act(visit, 'repair', { item: other });
      assert.equal(swap.day, 2);
      assert.equal(swap.step, 'swap');
      assert.equal(swap.cash, 50);
      assert.ok(swap.router && swap.roof);
      assert.throws(() => act(swap, 'seat', { window: 'Max' }));
      const match = act(swap, 'seat', { window: 'Linh' });
      const miss = act(swap, 'seat', { window: 'Mai' });
      assert.deepEqual(miss.stamps, placed.stamps);
      assert.equal(match.stamps[guest], 2);
      assert.equal(match.stamps[guest === 'Linh' ? 'Mai' : 'Linh'], 1);
      assert.deepEqual(match.lastHappy, ['Linh', 'Mai']);
      assert.deepEqual(miss.lastHappy, []);
      for (const state of [match, miss]) {
        assert.equal(state.day, 3);
        assert.equal(state.step, 'invest');
        assert.equal(state.cash, 450);
        assert.equal(state.firstGuest, guest);
        assert.equal(state.anchor, anchor);
        assert.deepEqual(
          state.ledger.map((r) => [r.day, r.amount]),
          [
            [0, 50],
            [0, -50],
            [1, 100],
            [1, -50],
            [2, 400],
          ],
        );
        assert.throws(() => act(state, 'seat', { window: 'Linh' }));
      }
    }
  }
});

test('shift settlement cannot be repeated, change the investment or duplicate a stamp', () => {
  const buyer = act(dayTwo('router'), 'seat', { window: 'Linh' });
  for (const item of ['constructor', 'roof', 'toString', ['save']]) {
    assert.throws(() => act(buyer, 'invest', { item }));
  }
  assert.throws(() => act({ ...buyer, cash: 399 }, 'invest', { item: 'booth' }));
  const shift = act(buyer, 'invest', { item: 'desk' });
  assert.throws(() => act(shift, 'invest', { item: 'save' }));
  assert.throws(() => act(shift, 'next'));
  for (const happy of [['Max', 'Max'], ['Linh', 'Invalid'], 'Mai', null]) {
    assert.throws(() => act(shift, 'settle', { happy }));
  }
  const happy = ['Linh', 'Mai', 'Max'];
  const recap = act(shift, 'settle', { happy });
  happy.length = 0;
  assert.deepEqual(recap.lastHappy, ['Linh', 'Mai', 'Max']);
  assert.deepEqual(shift.stamps, { Linh: 2, Mai: 1, Max: 0 });
  assert.deepEqual(recap.stamps, { Linh: 3, Mai: 2, Max: 1 });
  assert.equal(recap.lastIncome, 270);
  assert.equal(recap.cash, 420);
  assert.throws(() => act(restore(recap), 'settle', { happy: [] }));
  const next = act(recap, 'next');
  const fail = act(next, 'settle', { happy: [] });
  const succeed = act(next, 'settle', { happy: ['Linh', 'Mai'] });
  assert.deepEqual(fail.stamps, recap.stamps);
  assert.deepEqual(succeed.stamps, { Linh: 3, Mai: 3, Max: 1 });
  assert.equal(fail.cash, succeed.cash);
  assert.equal(fail.lastIncome, 120);
});

test('forecast survives a round trip and all schedules are available from consecutive seeds', () => {
  assert.equal(createGame().forecast.join(''), 'WCWCW');
  assert.throws(() => createGame(NaN));
  const forecasts = new Set();
  for (let seed = -121; seed <= 121; seed++) {
    const state = restore(createGame(seed));
    assert.deepEqual(state.forecast, forecastFor(seed));
    const seq = state.forecast.join('');
    assert.match(seq, /^[WCQ]{5}$/);
    forecasts.add(seq);
  }
  assert.equal(forecasts.size, 243);
});

test('all 1,458 routes match the week-one ledger model through day 7', () => {
  let low = Infinity,
    high = -Infinity;
  for (let seed = 0; seed < 243; seed++) {
    for (const first of ['router', 'roof']) {
      const buyer = act(dayTwo(first, seed), 'seat', { window: 'Linh' });
      for (const item of ['save', 'desk', 'booth']) {
        let state = act(buyer, 'invest', { item });
        let expected = 450 - { save: 0, desk: 300, booth: 400 }[item];
        assert.equal(state.cash, expected);
        for (const [i, signal] of buyer.forecast.entries()) {
          assert.equal(state.step, 'shift');
          assert.equal(state.day, i + 3);
          const bonus =
            item === 'desk' && signal === 'W' ? 150 : item === 'booth' && signal === 'C' ? 220 : 0;
          assert.equal(shiftIncome(state), 120 + bonus);
          expected += 120 + bonus;
          const recap = act(state, 'settle', { happy: [] });
          assert.equal(recap.step, 'recap');
          assert.equal(recap.cash, expected);
          assert.equal(
            recap.ledger.reduce((sum, row) => sum + row.amount, 0),
            expected,
          );
          state = act(recap, 'next');
        }
        assert.equal(state.day, 7);
        assert.equal(state.step, 'final');
        assert.throws(() => act(state, 'next'));
        assert.throws(() => act(state, 'settle', { happy: [] }));
        low = Math.min(low, state.cash);
        high = Math.max(high, state.cash);
      }
    }
  }
  assert.deepEqual([low, high], [650, 1750]);
});
