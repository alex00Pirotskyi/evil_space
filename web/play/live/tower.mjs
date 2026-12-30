import { advanceBook } from './finance.mjs';
// Keep an independent simulation per floor. All rooms share exactly one
// structured-cloneable account, including the ledger and current competition.
import { createWorld, day, DAY, desks, emit, person, post, STEP, tick, visitor } from './sim.mjs';
import { demoRoom, resumeRoom, amenity, restorePower } from './community.mjs';
import { createLeague, startDay } from './league.mjs';
import { ACTIVITY, LEVELS, levelOf } from './district.mjs';

const SNAPSHOT = 4;
export const currentRoom = (t) => t.floors[t.active];
export const total = (t, key) => t.floors.reduce((sum, s) => sum + s[key], 0);
const attach = (s, level, account) => {
  // Avoid two sources of truth when upgrading old single-floor saves.
  delete s.cash;
  delete s.ledger;
  Object.assign(s, { level, account });
  s.games ??= {};
  s.paint ??= 'original';
  return s;
};
export function openTower(saved) {
  if (saved?.schema === SNAPSHOT) {
    if (
      !saved.account?.league ||
      !Number.isSafeInteger(saved.active) ||
      !Array.isArray(saved.floors) ||
      !currentRoom(saved) ||
      saved.floors.length > LEVELS.length
    )
      throw Error('Incomplete building');
    saved.floors.forEach((s, i) => attach(resumeRoom(s), i, saved.account));
    advanceBook(saved.account, day(saved.floors[0]));
    return saved;
  }
  const base = resumeRoom(saved);
  const account = { cash: base.cash, ledger: base.ledger, league: createLeague(day(base)) };
  advanceBook(account, day(base));
  return { schema: SNAPSHOT, active: 0, account, floors: [attach(base, 0, account)] };
}
export function selectFloor(t, id) {
  if (!Number.isInteger(id) || !t.floors[id]) return false;
  t.active = id;
  return true;
}
function upperRoom(t, id) {
  const base = t.floors[0],
    cfg = LEVELS[id];
  const s = attach(createWorld(), id, t.account);
  Object.assign(s, {
    roof: true,
    t: base.t,
    seed: 41 + 137 * id,
    gridDown: !!base.power,
    finish: id === 1 ? 'charcoal' : 'oak',
    stamps: Object.fromEntries(cfg.locals.map((n) => [n, 0])),
    hero: person(cfg.builder, 7),
    cat: person(cfg.pet, 9),
    nextId: 1,
    // There's always a way back from zero. The supplied desk and specialty
    // equipment can be moved but cannot be resold.
    items: [
      { kind: 'desk', cell: 1, first: true },
      { kind: id === 1 ? 'studio' : 'garden', cell: 3, included: true },
      ...[0, 5, 12, 13].map((cell) => ({ kind: 'rubble', cell })),
    ],
  });
  s.guests = [visitor(s, cfg.locals[0])];
  return s;
}
export function requirements(t, id) {
  const parent = t.floors[id - 1];
  const goals =
    id === 1
      ? [
          ['Repair the roof', +!!parent?.roof, 1],
          ['Install two seats', parent ? desks(parent).length : 0, 2],
          ['Sell five passes', parent?.visits ?? 0, 5],
        ]
      : [
          ['Open Signal Loft', +!!parent, 1],
          ['Record a podcast', parent?.games.studio?.plays ?? 0, 1],
          ['Sell six loft passes', parent?.visits ?? 0, 6],
        ];
  return [...goals, ['Cash', t.account.cash, LEVELS[id].cost]];
}
export function expand(t, id) {
  if (!Number.isInteger(id) || id !== t.floors.length || !LEVELS[id])
    return 'Choose the next locked floor.';
  const missing = requirements(t, id).find(([, n, goal]) => n < goal);
  if (missing)
    return missing[0] === 'Cash'
      ? 'Save another ' + (missing[2] - missing[1]) + 'k.'
      : missing[0] + ' first.';
  const s = upperRoom(t, id);
  t.floors.push(s);
  post(s, -LEVELS[id].cost, 'Opened ' + LEVELS[id].name);
  selectFloor(t, id);
  emit(s, 'Welcome!', 8);
  return '';
}
export function towerStep(t, dt = STEP) {
  const base = t.floors[0];
  const tomorrow = 1 + Math.floor((base.t + dt) / DAY);
  if (tomorrow > day(base)) {
    advanceBook(t.account, tomorrow);
    const reward = startDay(t.account.league, tomorrow, t.floors.length);
    if (reward) {
      // Post at dawn, before the new day's first sale.
      post({ ...base, t: base.t + dt }, reward, 'Neighborhood cup');
      emit(currentRoom(t), 'Cup +' + reward + 'k', 8);
    }
  }
  tick(base, dt);
  for (let i = 1; i < t.floors.length; i++) {
    const s = t.floors[i];
    s.gridDown = !!base.power;
    tick(s, dt);
  }
}
export function repairTower(t, seed, moves, par) {
  const reward = restorePower(t.floors[0], seed, moves, par);
  if (reward) for (const s of t.floors) s.gridDown = false;
  return reward;
}
export function audition(t, kind) {
  const s = currentRoom(t);
  const obj = amenity(s, kind);
  if (!Object.hasOwn(ACTIVITY, kind) || !obj) return null;
  const n = day(s);
  const seed = (n * 96571 + 7919 * (s.level + 1) + kind.charCodeAt(0) * 149) >>> 0;
  return { level: s.level, kind, seed, day: n, cell: obj.cell, practice: s.games[kind]?.day === n };
}
export function finishActivity(t, ticket, score) {
  if (!ticket || !Number.isFinite(score) || score < 0 || score > 100) return null;
  const s = currentRoom(t);
  const { kind } = ticket;
  const match = audition(t, kind);
  if (!match || ['level', 'day', 'seed', 'cell', 'practice'].some((k) => match[k] !== ticket[k]))
    return null;
  const previous = s.games[kind];
  score = Math.round(score);
  const best = Math.max(score, previous?.best ?? 0);
  if (kind === 'arcade') t.account.arcadeBest = Math.max(best, t.account.arcadeBest ?? 0);
  if (ticket.practice) {
    previous.best = best;
    return { score, best, reward: 0 };
  }
  const reward = {
    studio: 60 + score,
    garden: 30 + Math.round(1.2 * score),
    arcade: 15 + Math.round(score / 2),
  }[kind];
  s.games[kind] = { day: ticket.day, best, plays: (previous?.plays ?? 0) + 1 };
  post(s, reward, ACTIVITY[kind].title);
  emit(s, '+' + reward + 'k', ticket.cell);
  return { score, best, reward };
}
// Demos are created from scratch, never serialized into the player's save.
export function previewTower(all = false) {
  const t = openTower(demoRoom());
  if (!all) return t;
  t.account.cash = 980;
  t.account.books[0].open = 980;
  t.account.league = createLeague(1, 3);
  t.floors[0].items.push({ kind: 'arcade', cell: 12 });
  // Preserve an open path to the entrance and to every workstation.
  for (const i of [1, 2]) {
    const s = upperRoom(t, i);
    s.items = s.items.filter((o) => o.kind !== 'rubble');
    s.items.push(
      { kind: 'desk', cell: 5 },
      { kind: 'sofa', cell: 13 },
      { kind: 'coffee', cell: 17 },
      { kind: i === 1 ? 'divider' : 'books', cell: 0 },
      { kind: i === 1 ? 'router' : 'plant', cell: 2 },
      { kind: 'booth', cell: 11 },
    );
    s.rug = i === 1 ? 'coral' : 'lagoon';
    s.visits = 6;
    const a = s.guests[0];
    Object.assign(a, { ...person(a.name, 1), seat: 1, stage: 'work', progress: 2, phase: 'work' });
    s.guests.push(visitor(s, levelOf(s).locals[1]));
    s.nextArrival = s.t + 9;
    t.floors.push(s);
  }
  t.active = 1;
  return t;
}

export const FESTIVAL_COST = 3500;
export function festivalGoals(t) {
  const plays = Object.keys(ACTIVITY).filter((kind) => t.floors.some((s) => s.games[kind]?.plays > 0));
  return [
    ['Open all three floors', t.floors.length, 3],
    ['Try each game', plays.length, Object.keys(ACTIVITY).length],
    ['Launch community projects', t.floors.reduce((sum, s) => sum + s.projects.length, 0), 3],
    ['Cash', t.account.cash, FESTIVAL_COST],
  ];
}
export function launchFestival(t) {
  if (t.account.festival) return 'The lanterns are already yours.';
  const missing = festivalGoals(t).find(([, n, target]) => n < target);
  if (missing)
    return missing[0] === 'Cash'
      ? 'Save another ' + (FESTIVAL_COST - t.account.cash) + 'k.'
      : missing[0] + ' first.';
  const s = t.floors[2];
  post(s, -FESTIVAL_COST, 'Lantern festival');
  t.account.festival = { day: day(s), time: s.t };
  selectFloor(t, 2);
  s.night = true;
  emit(s, 'Lantern festival!', 8);
  return '';
}

// The brass inlay can be restored after the desk itself is built. Store the
// keepsake on the original floor so it travels with Desk 01 across moves.
export function restoreInlay(t) {
  const s = t.floors[0];
  const desk = s.items.find((o) => o.first && o.kind === 'desk');
  if (!desk || s.inlay) return 0;
  s.inlay = { day: day(s) };
  post(s, 35, 'Brass inlay');
  emit(s, 'Restored +35k', desk.cell);
  return 35;
}
