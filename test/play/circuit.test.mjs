import assert from 'node:assert/strict';
import test from 'node:test';
import { createCircuit, rotateWire, solveCircuit, traceCircuit } from '../../web/play/live/circuit.mjs';

test('power requires a matching wire and cannot wrap around the side of the board', () => {
  const board = { source: 0, target: 2, tiles: Array(9).fill(10) }; // horizontal bars
  assert.equal(traceCircuit(board).connected, true);
  assert.deepEqual(solveCircuit(board), []);
  board.target = 5;
  assert.equal(traceCircuit(board).connected, false);
  assert.equal(solveCircuit(board), null);
  board.target = 2;
  board.tiles[1] = rotateWire(board.tiles[1]);
  assert.deepEqual([...traceCircuit(board).live.keys()], [0]);
  assert.deepEqual(solveCircuit(board), [1]);
});

test('seeded boards start live but disconnected, and repeated hints meet the target', () => {
  const variants = new Set();
  for (let seed = 0; seed < 512; seed++) {
    const board = createCircuit(seed);
    assert.deepEqual(board, createCircuit(seed));
    variants.add(board.tiles.join(','));
    assert.ok(board.par >= 4 && board.par <= 8);
    assert.ok(traceCircuit(board).live.size > 0);
    for (let left = board.par; left > 0; left--) {
      assert.equal(traceCircuit(board).connected, false);
      const plan = solveCircuit(board);
      assert.equal(plan.length, left);
      board.tiles[plan[0]] = rotateWire(board.tiles[plan[0]]);
    }
    assert.ok(traceCircuit(board).connected);
  }
  assert.ok(variants.size > 400);
});

test('hints recalculate after arbitrary extra turns', () => {
  for (let seed = 0; seed < 64; seed++) {
    const board = createCircuit(seed);
    for (let i = 0; i < 9; i++) {
      board.tiles[i] = rotateWire(board.tiles[i]);
      const detour = structuredClone(board);
      for (const move of solveCircuit(detour)) detour.tiles[move] = rotateWire(detour.tiles[move]);
      assert.ok(traceCircuit(detour).connected);
    }
  }
});
