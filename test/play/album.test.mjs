import test from 'node:test';
import assert from 'node:assert/strict';
import { memories } from '../../web/play/live/album.mjs';
import { openTower, previewTower } from '../../web/play/live/tower.mjs';
import { demoRoom } from '../../web/play/live/community.mjs';
import { LEVELS } from '../../web/play/live/district.mjs';

test('a new album has nine distinct regulars and only the ground floor open', () => {
  const tower = openTower();
  const cards = memories(tower);
  assert.equal(cards.length, 9);
  assert.deepEqual(
    cards.filter((c) => c.open).map((c) => c.name),
    LEVELS[0].locals,
  );
  assert.equal(new Set(cards.map((c) => c.name)).size, 9);
  for (const card of cards) {
    assert.equal(card.goals.length, 4);
    assert.equal(card.earned, false);
    assert.equal(card.note, '');
    assert.ok(card.goals.every((goal) => !goal.done));
  }
});
test('older saves retain gifts and projects, and a collaboration credits both friends', () => {
  const room = demoRoom();
  room.bonds[0] = 3;
  room.projects = [{ pair: 0, day: 1, time: 6 }];
  const tower = openTower(room);
  const [linh, mai, max] = memories(tower);
  assert.equal(linh.goals.filter((g) => g.done).length, 2);
  assert.equal(mai.goals.filter((g) => g.done).length, 1);
  assert.equal(max.goals.filter((g) => g.done).length, 0);
  assert.equal(linh.goals[2].title, mai.goals[2].title);
  assert.equal(linh.goals[2].progress, 'Day 1');
  assert.equal(linh.earned, false);
  assert.equal(linh.note, '');
});
test('all nine notes are unique and persist without new save fields or extra payments', () => {
  const tower = previewTower(true);
  for (const s of tower.floors) {
    s.bonds = [3, 3, 3];
    s.projects = s.bonds.map((_, pair) => ({ pair, day: 2, time: 140 }));
    s.stamps = Object.fromEntries(LEVELS[s.level].locals.map((n) => [n, 7]));
  }
  assert.ok(memories(tower).every((c) => !c.earned));
  tower.account.designs = Object.fromEntries(
    LEVELS.flatMap((v) => v.locals.map((name) => [name, { level: v.id, day: 4 }])),
  );
  const before = structuredClone(tower);
  const cards = memories(tower);
  assert.ok(cards.every((c) => c.earned && c.note.length > 20 && c.note.length < 81));
  assert.equal(new Set(cards.map((c) => c.note)).size, 9);
  assert.deepEqual(tower, before);
  assert.deepEqual(memories(openTower(structuredClone(tower))), cards);
  delete tower.account.designs.Sol;
  assert.deepEqual(
    memories(tower)
      .filter((c) => !c.earned)
      .map((c) => c.name),
    ['Sol'],
  );
});
