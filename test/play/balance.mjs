// Playtest instrument. Run with node test/play/balance.mjs [days].
// Compares policies on prebuilt rooms, omitting capital costs, competition,
// project rewards and manual pours so operating income is comparable.
import assert from 'node:assert/strict';
import { day, visitor } from '../../web/play/live/sim.mjs';
import { currentRoom, openTower, previewTower, towerStep } from '../../web/play/live/tower.mjs';
import { PASSES, setPass } from '../../web/play/live/finance.mjs';
import { hire, WAGE } from '../../web/play/live/host.mjs';

const days = Number(process.argv[2] ?? 14);
if (!Number.isInteger(days) || days < 1 || days > 365) throw Error('Choose 1 to 365 simulated days.');
const scenarios = [
  ['One desk', (o) => o.first || o.kind === 'plant'],
  ['Two desks', (o) => o.kind === 'desk' || o.kind === 'router'],
  ['Quiet room', (o) => !['snacks', 'coffee', 'sofa'].includes(o.kind)],
  ['Full café', () => true],
  ['With barista', () => true, true],
];

function compare([layout, keep, staff], rate) {
  let t = previewTower();
  let room = currentRoom(t);
  setPass(room, rate);
  // Begin at opening time. A new queue gets the selected pass on arrival.
  room.t = 0;
  room.items = room.items.filter(keep);
  room.nextId = 1;
  room.nextArrival = 10;
  room.guests = [visitor(room, 'Linh')];
  room.visits = 0;
  room.earned = 0;
  room.bonds.fill(0);
  for (const guest of Object.keys(room.stamps)) room.stamps[guest] = 0;
  let sales = 0,
    visits = 0,
    paid = 0,
    happy = 0,
    lost = 0;

  for (let d = 1; d <= days; d++) {
    while (day(room) === d) {
      if (staff && !room.host) {
        assert.equal(hire(room), '');
        paid += WAGE;
      }
      towerStep(t);
    }
    const [today, finished] = t.account.books;
    assert.equal(finished.open + finished.received - finished.spent, today.open);
    assert.equal(today.open + today.received - today.spent, t.account.cash);

    assert.ok(finished.passes > 0, 'No sales for a full day in ' + layout + ' with ' + rate);
    sales += finished.rooms[0].income;
    visits += finished.passes;
    happy += finished.happy;
    lost += finished.lost;
    t = openTower(structuredClone(t));
    room = currentRoom(t);
  }

  return {
    layout,
    offer: PASSES[rate].name,
    'passes/day': +(visits / days).toFixed(1),
    'left/day': +(lost / days).toFixed(1),
    'happy %': Math.round((100 * happy) / visits),
    'sales k/day': Math.round(sales / days),
    'wages k/day': Math.round(paid / days),
    'net k/day': Math.round((sales - paid) / days),
  };
}
console.log(
  'Prebuilt rooms · ' +
    days +
    ' game days per offer · Net equals pass and service receipts less barista wages.',
);
console.table(scenarios.flatMap((layout) => Object.keys(PASSES).map((rate) => compare(layout, rate))));
