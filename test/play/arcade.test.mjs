import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, steer, advanceRun } from '../../web/play/live/arcade.mjs';

test('Bay Run replays a seed, varies the route and allows a perfect ride on every course', () => {
  const courses = new Set();
  for (let seed = 0; seed < 512; seed++) {
    const run = createRun(seed);
    assert.deepEqual(run, createRun(seed));
    courses.add(run.rows.map((row) => row.lane).join(''));
    assert.equal(run.rows.length, 20);
    assert.equal(run.rows[0].lane, 1);
    for (const [i, row] of run.rows.entries()) {
      assert.equal(row.lanes.filter((item) => item === 'coin').length, 1);
      assert.equal(row.lanes[row.lane], 'coin');
      assert.ok(row.lanes.some((item) => item === 'puddle' || item === 'cone'));
      assert.ok(row.at - run.time > 0.8);
      assert.ok(Math.abs(row.lane - run.target) <= 1);
      // React 350 ms before each row. No need to steer before seeing a coin.
      advanceRun(run, row.at - run.time - 0.35);
      steer(run, row.lane - run.target);
      advanceRun(run, row.at - run.time);
      assert.equal(run.score, 5 * (i + 1));
      assert.equal(run.streak, i + 1);
    }
    advanceRun(run, 1.5);
    assert.equal(run.time, 24);
    assert.equal(run.score, 100);
  }
  assert.ok(courses.size > 400);
});

test('a lane change must actually reach the coin, and the road has hard edges', () => {
  const run = createRun(6);
  steer(run, -1);
  steer(run, -1);
  assert.equal(run.target, 0);
  advanceRun(run, 0.2);
  assert.equal(run.lane, 0);
  steer(run, 1);
  steer(run, 1);
  steer(run, 1);
  assert.equal(run.target, 2);
  advanceRun(run, run.rows[0].at - run.time - 0.02);
  steer(run, -1);
  advanceRun(run, 0.03);
  assert.equal(run.score, 0);
  assert.equal(run.last.lane, 2);
  assert.ok(run.lane > 1.5);
});

test('a safe miss breaks the streak, both hazards cost three and the score cannot go negative', () => {
  const run = createRun(91);
  for (const [i, item] of ['coin', null, 'cone', 'puddle'].entries()) {
    const row = run.rows[i];
    const target = row.lanes.indexOf(item);
    assert.notEqual(target, -1);
    for (let i = 0; i < 2; i++) steer(run, target - run.target);
    advanceRun(run, row.at - run.time);
    assert.equal(run.score, [5, 5, 2, 0][i]);
    assert.equal(run.streak, i === 0 ? 1 : 0);
    assert.equal(run.last.item, item);
  }
});

test('slow frames process every crossed row exactly once and the finish locks the score', () => {
  for (let seed = 0; seed < 50; seed++) {
    const fast = createRun(seed);
    const slow = createRun(seed);
    for (let i = 0; i < 6; i++) {
      const turn = ((seed + i) % 3) - 1;
      steer(fast, turn);
      steer(slow, turn);
      for (let j = 0; j < 256; j++) advanceRun(fast, 1 / 64);
      advanceRun(slow, 4);
      assert.deepEqual(fast, slow);
    }
    assert.equal(fast.next, 20);
    assert.ok(Number.isInteger(fast.score) && fast.score >= 0 && fast.score <= 100);
    steer(slow, slow.target === 0 ? 1 : -1);
    advanceRun(slow, 30);
    assert.deepEqual(fast, slow);
  }
});
