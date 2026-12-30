import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  anchors,
  evaluate,
  hint,
  reachable,
  solutions,
  startingLayout,
} from '../../web/play/core/room.mjs';

function* layouts(count, remaining = anchors) {
  if (count === 0) {
    yield [];
    return;
  }
  for (const p of remaining) {
    for (const others of layouts(
      count - 1,
      remaining.filter((q) => q !== p),
    )) {
      yield [p, ...others];
    }
  }
}

// Independent walking oracle, including non-anchor floor tiles and the entry at C4.
function walkFromEntry(board) {
  const occupied = board.map((p) => 5 * (Number(p[1]) - 1) + 'ABCDE'.indexOf(p[0]));
  function neighbors(cell) {
    const result = [];
    if (cell >= 5) result.push(cell - 5);
    if (cell < 15) result.push(cell + 5);
    if (cell % 5 > 0) result.push(cell - 1);
    if (cell % 5 < 4) result.push(cell + 1);
    return result;
  }
  const visited = new Set([17]);
  for (const cell of visited) {
    for (const next of neighbors(cell)) if (!occupied.includes(next)) visited.add(next);
  }
  return occupied.every((cell) => neighbors(cell).some((p) => visited.has(p)));
}

test('all layouts match four-way walking from C4 and the reference study', () => {
  assert.deepEqual(anchors, ['A1', 'B1', 'C1', 'D1', 'E1', 'A2', 'C2', 'E2']);
  const boards = new Set(),
    legal = new Set(),
    ready = new Set();
  for (const count of [2, 3]) {
    for (const board of layouts(count)) {
      assert.equal(reachable(board), walkFromEntry(board), board.join());
      if (count === 2) continue;
      const id = [...board].sort().join();
      boards.add(id);
      if (reachable(board)) legal.add(id);
      if (solutions(board).length) ready.add(id);
    }
  }
  assert.deepEqual([boards.size, legal.size, ready.size], [56, 54, 14]);
});

test('seat ownership, noise boundary and booth affect individual guests', () => {
  const board = ['A1', 'C1', 'B1'];
  assert.deepEqual(solutions(board), []);
  assert.deepEqual(evaluate(board, 'desk'), ['Mai']);
  assert.deepEqual(evaluate(board, 'booth'), ['Linh', 'Mai', 'Max']);
  assert.deepEqual(evaluate(['A1', 'C2', 'C1'], 'desk'), ['Mai']);
  assert.deepEqual(evaluate(['A1', 'C1', 'C2'], 'desk'), ['Linh', 'Mai', 'Max']);
  assert.deepEqual(evaluate(['A2', 'C1'], 'save'), ['Linh', 'Mai']);
  assert.deepEqual(evaluate(['C1', 'A2'], 'save'), []);
  assert.deepEqual(solutions(['E1', 'A1', 'C1']), [{ linh: 'A1', mai: 'C1', max: 'E1' }]);
});

test('reject malformed boards, mismatched contracts and blocked corners', () => {
  for (const board of [
    null,
    {},
    ['A1'],
    ['C4', 'A1'],
    ['C1', 'C1'],
    ['D1', 'E1', 'E2'],
    ['A1', 'B1', 'A2'],
    ['A1', 'B1', 'C1', 'D1'],
    Array(2),
    [, 'A1'],
  ]) {
    assert.equal(reachable(board), false);
    assert.deepEqual(solutions(board), []);
    assert.equal(hint(board, 'desk'), null);
    assert.deepEqual(evaluate(board, 'desk'), []);
  }
  assert.deepEqual(evaluate(['A1', 'C1'], 'desk'), []);
  assert.deepEqual(evaluate(['A1', 'C1', 'E1'], 'save'), []);
  assert.deepEqual(evaluate(['A1', 'C1'], 'unknown'), []);
  assert.throws(() => startingLayout(2, 'desk'), RangeError);
  assert.throws(() => startingLayout(4, 'unknown'), RangeError);
});

// Compute all shortest distances independently, starting from every solved layout.
function distances(investment) {
  const seats = investment === 'save' ? 2 : 3;
  const boards = [...layouts(seats)].filter(walkFromEntry);
  const known = new Map();
  for (const board of boards) {
    if (evaluate(board, investment).length === seats) known.set(board, 0);
  }
  for (const [board, count] of known) {
    for (const other of boards) {
      if (known.has(other)) continue;
      if (other.filter((p, i) => p !== board[i]).length === 1) known.set(other, count + 1);
    }
  }
  assert.equal(known.size, boards.length);
  return new Map([...known].map(([board, n]) => [board.join(), n]));
}

for (const investment of ['desk', 'booth', 'save']) {
  test(investment + ' hints always follow a shortest legal path, including daily boards', () => {
    const steps = distances(investment);
    for (const [key, count] of steps) {
      const original = Object.freeze(key.split(','));
      const move = hint(original, investment);
      if (count === 0) {
        assert.equal(move, null);
      } else {
        const after = [...original];
        after[move.index] = move.anchor;
        assert.equal(steps.get(after.join()), count - 1, key);
      }
    }
    const days = [3, 4, 5, 6, 7].map((day) => startingLayout(day, investment).join());
    assert.equal(new Set(days).size, 5);
    assert.deepEqual(
      days.map((b) => steps.get(b)),
      [1, 1, 2, 2, investment === 'desk' ? 3 : 2],
    );
  });
}

test('the tutorial moves Max from B1 to E1 and never mutates the recipe', () => {
  const board = startingLayout(3, 'desk');
  assert.deepEqual(hint(board, 'desk'), { index: 2, anchor: 'E1' });
  board[2] = 'E1';
  assert.equal(hint(board, 'desk'), null);
  assert.deepEqual(startingLayout(3, 'desk'), ['A1', 'C1', 'B1']);
});
