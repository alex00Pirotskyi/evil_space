import test from 'node:test';
import assert from 'node:assert/strict';
import {
  previewTower,
  currentRoom,
  openTower,
  towerStep,
  audition,
  finishActivity,
} from '../../web/play/live/tower.mjs';
import { DAY, STEP, order, at, visitor } from '../../web/play/live/sim.mjs';
import { reserve, wishes, wishState, grantWish } from '../../web/play/live/wishes.mjs';
import { LEVELS } from '../../web/play/live/district.mjs';
import { hire } from '../../web/play/live/host.mjs';
import { pinDesk, preferred, buildHint } from '../../web/play/live/layout.mjs';

test('one pin per seat and person, following the actual desk across a move and reload', () => {
  const t = previewTower(),
    s = currentRoom(t);
  assert.ok(pinDesk(s, 'Bao', 1));
  assert.ok(pinDesk(s, 'Linh', 2));
  assert.equal(pinDesk(s, 'Linh', 1), '');
  assert.ok(pinDesk(s, 'Max', 1));
  assert.equal(pinDesk(s, 'Linh', 3), '');
  assert.equal(at(s, 1).favorite, undefined);
  assert.equal(preferred(s, 'Linh').cell, 3);
  assert.equal(order(s, 'move', 3, 9), '');
  while (s.jobs.length) towerStep(t);
  const restored = currentRoom(openTower(structuredClone(t)));
  assert.equal(preferred(restored, 'Linh').cell, 9);
  assert.equal(pinDesk(restored, 'Linh', 9), '');
  assert.equal(preferred(restored, 'Linh'), undefined);
});
test('walk-ins respect a pin when possible and still fill a lone desk', () => {
  const t = previewTower(),
    s = currentRoom(t);
  s.guests = [{ ...visitor(s, 'Linh'), stage: 'waiting' }];
  assert.equal(pinDesk(s, 'Linh', 3), '');
  towerStep(t);
  assert.equal(s.guests[0].seat, 3);
  s.guests = [{ ...visitor(s, 'Mai'), stage: 'waiting' }];
  s.items = [at(s, 3)];
  towerStep(t);
  assert.equal(s.guests[0].seat, 3);
});
test('range hints preview benefits without moving the object or debiting the wallet', () => {
  const t = previewTower(),
    s = currentRoom(t);
  const initial = structuredClone(t);
  assert.match(buildHint(s, { kind: 'router', source: -1, hover: 9 }), /seat.*in range/);
  assert.match(buildHint(s, { kind: 'desk', source: -1, hover: 9 }), /Suits/);
  assert.match(buildHint(s, { kind: 'router', source: -1, hover: 14 }), /entrance/);
  assert.deepEqual(initial, t);
});
test('changing a request has no cost and a leak cancels the match', () => {
  const t = previewTower(),
    s = currentRoom(t);
  assert.equal(reserve(s, 'Nina'), false);
  assert.ok(reserve(s, 'Linh'));
  const before = t.account.cash;
  assert.equal(grantWish(s, { name: 'Linh' }, { problem: 'Leaking', cozy: true }, 1), 0);
  assert.ok(reserve(s, 'Mai'));
  assert.ok(!wishState(s, 'Mai', { coffee: 0 }, { problem: '' }).every(Boolean));
  assert.equal(grantWish(s, { name: 'Linh' }, { problem: '', cozy: true }, 1), 0);
  assert.ok(reserve(s, 'Mai'));
  assert.equal(s.wish, null);
  assert.equal(t.account.cash, before);
});

for (const level of LEVELS)
  for (const name of level.locals) {
    test(name + ' can commission a rug from a real visit and can only pay once', () => {
      let t = previewTower(true);
      t.active = level.id;
      const s = currentRoom(t);
      assert.ok(reserve(s, name));
      if (name === 'Kai' || name === 'Minh') {
        assert.equal(order(s, 'buy', 12, 12, name === 'Kai' ? 'arcade' : 'snacks'), '');
        while (s.jobs.length) towerStep(t);
      }
      const needed = { Kai: 'arcade', Bao: 'studio', Nina: 'garden' }[name];
      if (needed) finishActivity(t, audition(t, needed), 88);
      for (let i = 0; i < (15 * DAY) / STEP && s.wish; i++) {
        if (!s.host) hire(s);
        towerStep(t);
      }
      assert.equal(s.wish, null);
      assert.ok(t.account.designs?.[name]);
      assert.equal(
        t.account.ledger.filter((e) => e.title === wishes[name].title && e.amount === 100).length,
        1,
      );
      t = openTower(structuredClone(t));
      assert.equal(reserve(currentRoom(t), name), false);
    });
  }
