import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createWorkshop,
  workshopLinks,
  workshopHint,
  workshopMove,
} from '../../web/play/live/workshop.mjs';

test('each seed starts mixed and can be restored in three or four moves', () => {
  for (const seed of [0, 1, 2, 3, 4, 5, 0xffffffff]) {
    let board = createWorkshop(seed);
    assert.deepEqual(board, createWorkshop(seed));
    const count = [0, 0];
    for (let i = 0; i < 4; i++) {
      const clue = workshopHint(board);
      if (!clue.length) break;
      count[clue.length - 1]++;
      board = workshopMove(board, ...clue);
    }
    assert.ok(count[0] && count[1]);
    assert.ok(count[0] + count[1] >= 3);
    assert.deepEqual(board, [1, 2, 3]);
    assert.deepEqual(workshopHint(board), []);
    assert.deepEqual(workshopLinks(board), [true, true, true, true]);
    assert.equal(workshopMove(board, 0), board);
  }
});

test('turning and swapping do not mutate the prior arrangement', () => {
  const board = [-1, 3, -2];
  assert.deepEqual(workshopMove(board, 2), [-1, 3, 2]);
  assert.deepEqual(workshopMove(board, 1, 0), [3, -1, -2]);
  assert.deepEqual(board, [-1, 3, -2]);
  for (const bad of [-1, 0.5, 3, NaN, '1']) {
    assert.equal(workshopMove(board, bad), board);
    assert.equal(workshopMove(board, 1, bad), board);
  }
});

test('only one of the 48 panel arrangements joins both bolts and both seams', () => {
  const winners = [];
  for (const order of [
    [1, 2, 3],
    [2, 1, 3],
    [3, 2, 1],
    [1, 3, 2],
    [3, 1, 2],
    [2, 3, 1],
  ]) {
    for (let mask = 0; mask < 8; mask++) {
      let board = order.map((p, i) => (mask & (1 << i) ? -p : p));
      if (workshopLinks(board).every(Boolean)) winners.push(board);
      for (let n = 0; n < 5; n++) {
        const clue = workshopHint(board);
        if (!clue.length) break;
        board = workshopMove(board, ...clue);
      }
      assert.deepEqual(board, [1, 2, 3]);
    }
  }
  assert.deepEqual(winners, [[1, 2, 3]]);
});
