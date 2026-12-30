import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOrchard,
  harvest,
  orchardHint,
  pickTree,
  undoPick,
} from '../../web/play/live/orchard.mjs';

function solve(game) {
  for (let i = 0; i < 9 && !harvest(game).delivered; i++) {
    const { next, undo } = orchardHint(game);
    assert.equal(undo, 0);
    assert.ok(pickTree(game, next));
  }
  const result = harvest(game);
  assert.equal(result.score, 100);
  assert.equal(result.delivered, true);
  assert.equal(result.steps, 0);
  assert.equal(result.moves.size, 0);
  assert.deepEqual(result.picked, game.order);
  assert.deepEqual(orchardHint(game), { undo: 0, next: null });
}

// Independently verify the path on the actual grid, including row boundaries,
// pond tiles and the type of each picked fruit, rather than trusting the score.
function checkBasket(game) {
  assert.equal(game.path.length, 10);
  assert.equal(new Set(game.path).size, 10);
  assert.equal(game.path[0], game.start);
  assert.equal(game.path[9], game.goal);
  const counts = [0, 0, 0];
  for (let i = 1; i < 10; i++) {
    const prev = game.path[i - 1],
      cell = game.path[i];
    assert.ok(cell >= 0 && cell < 25);
    assert.ok(!game.ponds.includes(cell));
    assert.equal(
      Math.abs((prev % 5) - (cell % 5)) + Math.abs(Math.floor(prev / 5) - Math.floor(cell / 5)),
      1,
    );
    if (cell !== game.goal) counts[game.fruit[cell]]++;
  }
  assert.deepEqual(counts, game.order);
}

test('daily puzzles are repeatable, with distinct trees and regulars across seeds', () => {
  const sample = createOrchard(17);
  assert.deepEqual(createOrchard(17), sample);
  assert.notDeepEqual(createOrchard(18).fruit, sample.fruit);
  assert.deepEqual(harvest(sample).picked, [0, 0, 0]);
  assert.equal(harvest(sample).score, 0);
  assert.equal(harvest(sample).steps, 9);
  assert.equal(harvest(sample).delivered, false);
  const clients = new Set();
  for (let i = 1; i <= 30; i++)
    clients.add(createOrchard(i * 96571 + 3 * 7919 + 'garden'.charCodeAt(0)).client);
  assert.deepEqual(clients, new Set(['Nina', 'Minh', 'Sol']));
});

test('every sampled seed has a verified full basket and a shorter, lower-scoring delivery', () => {
  const seeds = [
    0,
    0x9e3779b9,
    0xffffffff,
    ...Array.from({ length: 256 }, (_, i) => (i * 96571 + 23860) >>> 0),
  ];
  for (const seed of seeds) {
    const game = createOrchard(seed);
    assert.ok(game.order.every((count) => count >= 2));
    assert.equal(game.ponds.length, 2);
    assert.ok(harvest(game).moves.size >= 2);
    const shortcut = game.paths.find((path) => path.length < 10);
    const partial = harvest({ ...game, path: shortcut });
    assert.equal(partial.delivered, true);
    assert.ok(partial.score < 100 && partial.score >= 0 && Number.isInteger(partial.score));
    assert.equal(partial.moves.size, 0);
    solve(game);
    checkBasket(game);
  }
});

test('no jumps, repeated harvests, lily ponds or edits after delivery, and undo restores the basket', () => {
  const game = createOrchard(1204);
  const before = structuredClone(game);
  assert.equal(undoPick(game), false);
  for (const cell of [game.start, game.goal, ...game.ponds, NaN, -1, 25, 1.5]) {
    assert.equal(pickTree(game, cell), false);
  }
  assert.deepEqual(game, before);
  assert.ok(pickTree(game, orchardHint(game).next));
  assert.equal(pickTree(game, game.start), false);
  assert.equal(harvest(game).score, 13);
  assert.ok(undoPick(game));
  assert.deepEqual(game, before);
  solve(game);
  for (let i = 0; i < 25; i++) assert.equal(pickTree(game, i), false);
  assert.ok(undoPick(game));
  assert.equal(harvest(game).steps, 1);
  assert.equal(harvest(game).delivered, false);
  assert.deepEqual(harvest(game).picked, game.order);
  assert.ok(pickTree(game, game.goal));
});

test('extra fruit cannot substitute for a missing type and hints undo only the necessary steps', () => {
  const game = createOrchard(222);
  const wrong = game.paths.find((path) => path.length === 10 && harvest({ ...game, path }).score < 100);
  assert.ok(wrong);
  for (const cell of wrong.slice(1)) assert.ok(pickTree(game, cell));
  const partial = harvest(game);
  assert.ok(partial.picked.every((n, i) => n <= game.order[i]));
  const saved = structuredClone(game);
  const { undo, next } = orchardHint(game);
  assert.deepEqual(game, saved);
  assert.equal(next, null);
  assert.ok(undo >= 1);
  for (let count = undo; count > 0; count--) {
    assert.equal(orchardHint(game).undo, count);
    assert.ok(undoPick(game));
  }
  solve(game);
  checkBasket(game);
});
