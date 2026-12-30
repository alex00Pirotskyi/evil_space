// The entire simulation is serializable. Positions use 1536 × 1024 world units.
// The UI advances it in fixed 1/30-second steps, never from a wall clock.
import { grantWish, wishes } from './wishes.mjs';
import { account, extraProfiles, levelOf, uniqueKind, offered } from './district.mjs';
import { reviewVisit, workload, logTransaction, invoice } from './finance.mjs';
import { recordVisit } from './league.mjs';
import { hostStep } from './host.mjs';
import {
  projectsOf,
  amenity,
  arriveAtAmenity,
  beginBreak,
  drainNeeds,
  needs,
  seedCommunity,
  socialStep,
  powerStep,
} from './community.mjs';

export const STEP = 1 / 30,
  DAY = 120;
export const catalog = {
  roof: { name: 'Roof patch', price: 50, info: 'Stop both leaks for good.' },
  desk: { name: 'Desk', price: 110, info: 'Seat another guest.' },
  router: { name: 'Wi-Fi', price: 85, info: 'Signal reaches two tiles.' },
  plant: { name: 'Palm', price: 30, info: 'Comfort for nearby guests.' },
  coffee: { name: 'Coffee bar', price: 155, info: 'Brew for regulars during work.' },
  snacks: { name: 'Snack stand', price: 95, info: 'Hungry guests buy a 20k lunch.' },
  sofa: { name: 'Sofa', price: 135, info: 'Friends meet and start projects.' },
  divider: { name: 'Partition', price: 65, info: 'Privacy for adjacent desks.' },
  books: { name: 'Bookcase', price: 80, info: 'Reading bonus within two steps.' },
  arcade: { name: 'Arcade', price: 240, info: 'Ride a scooter in Bay Run.' },
  studio: { name: 'Mixer', price: 250, info: 'Record a podcast each day.' },
  garden: { name: 'Orchard', price: 280, info: 'Harvest fruit each day.' },
  booth: { name: 'Call booth', price: 220, info: 'Quiet seat for private calls.' },
};
export const GIFT_VISITS = 3;
export const names = levelOf({}).locals;
export const profiles = {
  ...extraProfiles,
  Linh: {
    gift: 'Bay painting',
    job: 'Illustrator',
    want: 'Window light',
    tip: 'The two seats by the back window are best.',
  },
  Mai: {
    gift: 'Neon sign',
    job: 'Developer',
    want: 'Wi-Fi',
    tip: 'Place a router within two steps of her desk.',
  },
  Max: {
    gift: 'Lanterns',
    job: 'Recruiter',
    want: 'Privacy',
    tip: 'Choose a booth or a spot away from other guests.',
  },
};
export const cells = Array.from({ length: 18 }, (_, i) => i);
export const leaks = [4, 12];
export const entry = [14, 15];
export const desks = (s) => s.items.filter((o) => o.kind === 'desk' || o.kind === 'booth');
export const at = (s, i) => s.items.find((o) => o.cell === i);
export const occupant = (s, i) => s.guests.find((g) => g.seat === i);
export const center = (i) => ({ x: 373 + 158 * (i % 6), y: 438 + 112 * Math.floor(i / 6) });
export const tile = (x, y) => {
  const col = Math.floor((x - 294) / 158),
    row = Math.floor((y - 382) / 112);
  return col < 0 || row < 0 || col >= 6 || row >= 3 ? -1 : row * 6 + col;
};
export const label = (i) => 'ABCDEF'[i % 6] + (1 + Math.floor(i / 6));
export const distance = (a, b) =>
  Math.abs((a % 6) - (b % 6)) + Math.abs(Math.floor(a / 6) - Math.floor(b / 6));
export const weather = (s) => {
  const phase = s.t % 87;
  return phase < 40 ? 1 : phase < 45 ? (45 - phase) / 5 : phase < 80 ? 0 : (phase - 80) / 7;
};
export const wet = (s, i) => !s.roof && leaks.includes(i) && s.t >= s.dry[i] && weather(s) > 0.1;
export const day = (s) => 1 + Math.floor(s.t / DAY);
export const clock = (s) => {
  const minutes = 420 + Math.floor((s.t % DAY) * 7);
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
};
export function person(name, cell) {
  return { name, cell, ...center(cell), dir: 'down', phase: 'idle', walking: false, wait: 0, route: [] };
}
export function visitor(s, who) {
  const side = s.nextId % 2 === 0 ? 1 : -1;
  return {
    ...person(who, 14),
    ...needs(who, s.nextId),
    pass: s.rate ?? 'day',
    id: s.nextId++,
    x: 768 + side * 706,
    y: 871,
    stage: 'arrive',
    seat: null,
    progress: 0,
    patience: 21,
    coffee: 0,
    side,
  };
}
export function createWorld() {
  const s = {
    schema: 3,
    ...seedCommunity(),
    t: 0,
    seed: 41,
    nextId: 1,
    cash: 0,
    roof: false,
    visits: 0,
    earned: 0,
    stamps: { Linh: 0, Mai: 0, Max: 0 },
    dry: { 4: 0, 12: 0 },
    finish: 'teal',
    rug: 'bare',
    items: [
      { kind: 'door', cell: 8 },
      { kind: 'rubble', cell: 0 },
      { kind: 'rubble', cell: 5 },
      { kind: 'rubble', cell: 10 },
      { kind: 'rubble', cell: 13 },
    ],
    hero: person('Alex', 7),
    cat: person('Miso', 9),
    guests: [],
    jobs: [],
    events: [],
    ledger: [],
    nextArrival: Infinity,
    today: 0,
    yesterday: 0,
    streak: 0,
  };
  s.guests.push(visitor(s, 'Linh'));
  s.guests[0].x = 471;
  s.hero.route = [1, 2, 3];
  s.cat.route = [3, 2];
  return s;
}
function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
const near = cells.map((i) => cells.filter((j) => distance(i, j) === 1));
// Find a walking route to a free square, or beside an occupied one.
export function path(blocked, from, to, beside = false) {
  const queue = [[from]],
    seen = new Set([from]);
  for (const p of queue) {
    const here = p[p.length - 1];
    if (beside ? distance(here, to) === 1 : here === to) return p.slice(1);
    for (const q of near[here])
      if (!blocked.has(q) && !seen.has(q)) {
        seen.add(q);
        queue.push([...p, q]);
      }
  }
  return null;
}
function reserved(s, ignore = -1) {
  const b = new Set(s.items.filter((o) => o.cell !== ignore).map((o) => o.cell));
  for (const j of s.jobs) if (['salvage', 'buy', 'move'].includes(j.type)) b.add(j.dest);
  return b;
}
export function placementError(s, dest, source = -1) {
  if (!cells.includes(dest)) return 'Choose a spot on the floor.';
  if (dest === source) return 'Choose another spot.';
  if (entry.includes(dest)) return 'Keep the entrance open.';
  if (wet(s, dest)) return 'Mop the puddle or choose dry floor.';
  const blocked = reserved(s, source);
  if (blocked.has(dest)) return 'That space is taken.';
  blocked.add(dest);
  for (const p of cells)
    if (path(blocked, 14, p, blocked.has(p)) === null) return 'Leave a walking path to every spot.';
  return '';
}
export function emit(s, text, cell = 14, tone = 'good') {
  s.events.push({ text, cell, tone, born: s.t });
  if (s.events.length > 10) s.events.shift();
}
export function post(s, amount, title) {
  const book = account(s);
  logTransaction(s, amount);
  book.cash += amount;
  book.ledger.unshift({ day: day(s), time: clock(s), floor: s.level ?? 0, amount, title });
  book.ledger.length = Math.min(40, book.ledger.length);
}
function invalidate(s) {
  if (s.host) s.host.repath = true;
  for (const a of [s.hero, s.cat, ...s.guests]) {
    a.route = [];
    a.walking = false;
    if (['seating', 'leaving', 'break', 'lunch', 'lounge'].includes(a.stage)) a.repath = true;
  }
}
function amenityBusy(s, i) {
  return s.guests.some((g) => g.destination === i && ['lounge', 'lunch'].includes(g.stage));
}
export function resale(s, i) {
  const o = at(s, i);
  if (
    !o ||
    o.first ||
    o.included ||
    !catalog[o.kind] ||
    amenityBusy(s, i) ||
    occupant(s, i) ||
    s.jobs.some((j) => j.cell === i || j.dest === i)
  )
    return 0;
  return Math.floor(catalog[o.kind].price / 2);
}
export function jobTitle(j) {
  return {
    walk: 'Walk',
    clear: 'Clear rubble',
    mop: 'Mop leak',
    roof: 'Patch roof',
    move: 'Move furniture',
    sell: 'Sell furniture',
    salvage: 'Build Desk 01',
    buy: 'Install ' + (catalog[j.kind]?.name || ''),
  }[j.type];
}
export function cancelJobs(s) {
  const refund = s.jobs.reduce((v, j) => v + j.cost, 0);
  if (refund) post(s, refund, 'Unfinished work refunded');
  s.jobs = [];
  s.hero.route = [];
  s.hero.phase = 'idle';
  s.hero.walking = false;
}
export function order(s, type, cell, dest = cell, kind = '') {
  if (!cells.includes(cell) || !cells.includes(dest)) return 'Pick a spot inside the room.';
  const source = at(s, cell);
  if (s.jobs.length >= 6) return s.hero.name + ' has six jobs. Let one finish first.';
  if (s.jobs.some((j) => [j.cell, j.dest].includes(cell) || [j.cell, j.dest].includes(dest)))
    return 'Already in the work queue.';
  let cost = 0,
    duration = 1.3;
  if (type === 'walk') {
    if (reserved(s).has(cell)) return 'Choose open floor.';
    duration = 0;
  } else if (type === 'sell') {
    if (!resale(s, cell)) return 'Choose unoccupied furniture. Keep Desk 01.';
  } else if (type === 'clear') {
    if (source?.kind !== 'rubble') return 'Choose rubble to clear.';
  } else if (type === 'mop') {
    if (!wet(s, cell)) return 'Already dry.';
  } else if (type === 'roof') {
    if (s.roof || s.jobs.some((j) => j.type === 'roof')) return 'Roof repair already ordered.';
    cost = catalog.roof.price;
    duration = 3.2;
  } else if (['salvage', 'move', 'buy'].includes(type)) {
    if (type === 'salvage' && source?.kind !== 'door') return 'Select the old door first.';
    if (type === 'move' && (!source || ['door', 'rubble'].includes(source.kind)))
      return 'Select furniture to move.';
    if (type === 'move' && amenityBusy(s, cell)) return 'Wait until this break finishes.';
    if (type === 'move' && source.cell === dest) return 'Choose a different tile.';
    if (type === 'buy') {
      if (!Object.hasOwn(catalog, kind) || kind === 'roof' || cell !== dest || !offered(s, kind))
        return 'Select a building item.';
      if (
        uniqueKind(kind) &&
        (s.items.some((o) => o.kind === kind) || s.jobs.some((j) => j.kind === kind))
      )
        return 'One ' + catalog[kind].name.toLowerCase() + ' serves the whole room.';
      cost = catalog[kind].price;
    }
    const error = placementError(s, dest, type === 'buy' ? -1 : cell);
    if (error) return error;
    duration = type === 'salvage' ? 2.7 : 1.7;
  } else return 'Unknown job.';
  if (cost > account(s).cash) return 'Need ' + (cost - account(s).cash) + 'k more.';
  const job = { type, cell, dest, kind, cost, duration, progress: 0, started: false };
  if (!s.jobs.length) {
    s.hero.route = [];
    s.hero.walking = false;
  }
  s.jobs.push(job);
  if (cost) post(s, -cost, jobTitle(job));
  return '';
}

function finishJob(s, j) {
  const item = at(s, j.cell);
  switch (j.type) {
    case 'salvage':
      item.kind = 'desk';
      item.first = true;
      item.cell = j.dest;
      emit(s, 'Desk 01', j.dest);
      break;
    case 'sell': {
      const price = Math.floor(catalog[item.kind].price / 2);
      s.items.splice(s.items.indexOf(item), 1);
      if (item.kind === 'sofa' || desks(s).length < 2) s.invite = null;
      post(s, price, 'Sold ' + catalog[item.kind].name);
      emit(s, '+' + price + 'k', j.cell);
      break;
    }
    case 'clear':
      s.items.splice(s.items.indexOf(item), 1);
      post(s, 10, 'Reclaimed timber');
      emit(s, '+10k', j.cell);
      break;
    case 'mop':
      s.dry[j.cell] = s.t + 26;
      emit(s, 'Dry for 26s', j.cell);
      break;
    case 'roof':
      s.roof = true;
      emit(s, 'Roof fixed!', j.cell);
      break;
    case 'buy':
      s.items.push({ kind: j.kind, cell: j.dest });
      emit(s, catalog[j.kind].name, j.dest);
      break;
    case 'move': {
      const g = occupant(s, j.cell);
      item.cell = j.dest;
      if (g) {
        g.seat = j.dest;
        if (!['break', 'lunch', 'lounge'].includes(g.stage)) {
          g.stage = 'seating';
          g.phase = 'idle';
        }
      }
      emit(s, 'Moved', j.dest);
      break;
    }
  }
  s.jobs.shift();
  invalidate(s);
  s.hero.phase = 'idle';
  s.hero.wait = 3;
}
export function glide(a, x, y, speed, dt) {
  const dx = x - a.x,
    dy = y - a.y,
    d = Math.hypot(dx, dy);
  a.walking = d > 1;
  if (d > 1) a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  if (d <= speed * dt) {
    a.x = x;
    a.y = y;
    a.walking = false;
    return true;
  }
  a.x += (dx * speed * dt) / d;
  a.y += (dy * speed * dt) / d;
  return false;
}
export function follow(a, dt, speed = 182) {
  if (!a.route.length) {
    a.walking = false;
    return true;
  }
  const p = center(a.route[0]);
  if (glide(a, p.x, p.y + 17, speed, dt)) a.cell = a.route.shift();
  return !a.route.length;
}
function wander(s, a, dt, cat = false) {
  if (a.route.length) {
    a.phase = 'idle';
    if (follow(a, dt, cat ? 112 : 141)) a.wait = (cat ? 2 : 3) + random(s) * 3;
    return;
  }
  a.wait -= dt;
  if (a.wait > 0) {
    if (cat && a.wait < 1.7) a.phase = 'sleep';
    return;
  }
  const available = cells.filter((i) => !at(s, i) && !wet(s, i) && i !== a.cell);
  const p = available[Math.floor(random(s) * available.length)];
  a.route = path(new Set(s.items.map((o) => o.cell)), a.cell, p) || [];
  a.wait = 2;
}
function work(s, dt) {
  const h = s.hero,
    j = s.jobs[0];
  if (!j) return wander(s, h, dt);
  // Keep the original object reserved until construction finishes, so
  // canceling a haul or reloading mid-trip never loses furniture.
  if (!j.started) {
    if (!j.carrying) j.collecting = j.type === 'salvage' || (j.type === 'move' && !occupant(s, j.cell));
    const blocked = new Set(s.items.map((o) => o.cell));
    if (j.carrying) blocked.delete(j.cell);
    if (j.collecting) blocked.delete(j.cell);
    h.route = path(
      blocked,
      h.cell,
      j.collecting ? j.cell : j.dest,
      !j.collecting && j.type !== 'walk' && (j.type !== 'mop' || blocked.has(j.cell)),
    );
    if (h.route === null) {
      h.route = [];
      cancelJobs(s);
      emit(s, 'Path blocked', j.cell, 'warn');
      return;
    }
    h.phase = 'idle';
    j.started = true;
  }
  if (!follow(h, dt, j.carrying ? 175 : 227)) return;
  if (j.collecting) {
    h.phase = 'build';
    j.lift = (j.lift || 0) + dt;
    if (j.lift >= 0.55) {
      j.collecting = false;
      j.carrying = true;
      j.started = false;
      h.phase = 'idle';
    }
    return;
  }
  if (j.type !== 'walk') {
    h.phase = 'build';
    h.dir = j.dest < h.cell ? 'left' : 'right';
  }
  j.progress += dt;
  if (j.progress >= j.duration) finishJob(s, j);
}

export function comfort(s, g, seat = g.seat) {
  if (seat === null) return { score: 0, met: false, cozy: false, problem: 'Needs a desk' };
  const isBooth = at(s, seat)?.kind === 'booth';
  const within = (kind, d) => s.items.some((o) => o.kind === kind && distance(o.cell, seat) <= d);
  const cozy = within('plant', 1) || within('garden', 2);
  const privateDesk = isBooth || within('divider', 1);
  const library = within('books', 2);
  const noise =
    !privateDesk &&
    s.guests.some(
      (other) =>
        other !== g &&
        other.seat !== null &&
        at(s, other.seat)?.kind !== 'booth' &&
        distance(other.seat, seat) <= 1,
    );
  let met;
  switch (g.name) {
    case 'Linh':
      met = seat === 1 || seat === 2;
      break;
    case 'Mai':
    case 'Kai':
      met = within('router', 2);
      break;
    case 'Max':
      met = privateDesk || !noise;
      break;
    case 'Bao':
      met = privateDesk;
      break;
    case 'Vy':
      met = within('studio', 2);
      break;
    case 'Nina':
      met = seat < 6;
      break;
    case 'Minh':
      met = cozy;
      break;
    case 'Sol':
      met = library;
      break;
    default:
      met = false;
  }
  const problem = wet(s, seat) ? 'Leaking' : met ? '' : profiles[g.name].want;
  return {
    met,
    cozy,
    problem,
    score:
      (met ? 2 : 0) +
      (cozy ? 1 : 0) +
      (library ? 1 : 0) +
      (isBooth && ['Max', 'Bao'].includes(g.name) ? 2 : 0) -
      (wet(s, seat) ? 4 : 0),
  };
}
export function assign(s, g, seat) {
  if (!s.guests.includes(g) || !['work', 'seating', 'waiting'].includes(g.stage))
    return 'Let the guest enter first.';
  if (!desks(s).some((d) => d.cell === seat)) return 'Pick a desk or booth.';
  if (g.seat === seat) return 'Already here.';
  if (occupant(s, seat) && occupant(s, seat) !== g) return 'That seat is occupied.';
  if (s.jobs.some((j) => ['move', 'sell'].includes(j.type) && j.cell === seat))
    return 'That seat is moving.';
  g.seat = seat;
  g.stage = 'seating';
  g.phase = 'idle';
  g.route = [];
  g.repath = true;
  return '';
}
export const wantsCoffee = (s, g) =>
  (g.stage === 'work' || g.stage === 'break') && g.progress > 2 && !g.coffee && !!amenity(s, 'coffee');
export function serveCoffee(s, id, perfect, amount = 15) {
  const g = s.guests.find((a) => a.id === id);
  if (!g || !wantsCoffee(s, g)) return false;
  g.coffee = perfect ? 35 : amount;
  g.energy = Math.min(100, g.energy + 50);
  g.phase = 'drink';
  g.sip = 2;
  emit(s, perfect ? 'Perfect brew!' : 'Coffee!', g.stage === 'break' ? g.cell : g.seat);
  return true;
}
function leave(s, g) {
  g.stage = 'leaving';
  g.phase = 'idle';
  g.seat = null;
  g.repath = true;
  g.route = [];
}
function settle(s, g) {
  const c = comfort(s, g);
  const bill = invoice(s, g, c);
  const { revenue } = bill;
  reviewVisit(s, g, bill, day(s));
  g.feedback = c.problem
    ? 'Could be better'
    : bill.change === 45
      ? 'Worth it!'
      : g.coffee
        ? 'Loved the brew!'
        : 'See you soon!';
  g.checkout = s.t;
  post(
    s,
    revenue,
    g.name +
      ' · ' +
      (bill.plan === 'day' ? 'day pass' : bill.plan === 'club' ? 'Club' : 'Express') +
      (g.coffee ? ' + coffee' : '') +
      (g.meal ? ' + lunch' : ''),
  );
  if (s.account?.league)
    recordVisit(s.account.league, {
      happy: !c.problem,
      coffee: g.coffee,
      lunch: g.meal,
      booth: at(s, g.seat)?.kind === 'booth',
      floor: s.level,
      amount: revenue,
    });
  s.visits++;
  s.earned += revenue;
  s.today += revenue;
  if (!c.problem) {
    s.stamps[g.name]++;
    s.streak++;
    if (s.stamps[g.name] === GIFT_VISITS) emit(s, profiles[g.name].gift + ' from ' + g.name + '!', 8);
  } else s.streak = 0;
  const commission = grantWish(s, g, c, day(s));
  if (commission) {
    post(s, commission, wishes[g.name].title);
    emit(s, g.name + ' · Rug +' + commission + 'k', 8);
  }
  emit(s, '+' + revenue + 'k', g.seat);
  leave(s, g);
}
function guestStep(s, g, dt) {
  switch (g.stage) {
    case 'arrive':
      if (glide(g, 768, 871, 144, dt)) g.stage = 'enter';
      break;
    case 'enter':
      if (glide(g, 768, 711, 140, dt)) {
        g.stage = 'waiting';
        g.dir = 'up';
      }
      break;
    case 'waiting': {
      const free = desks(s).filter(
        (d) =>
          !occupant(s, d.cell) &&
          !s.jobs.some((j) => ['move', 'sell'].includes(j.type) && j.cell === d.cell),
      );
      // Preserve scarce window and booth seats when the guest has another
      // suitable option. A direct assignment by the player always wins.
      const value = (d) =>
        comfort(s, g, d.cell).score +
        (d.favorite === g.name ? 12 : d.favorite ? -8 : 0) -
        (!s.level && g.name !== 'Linh' && [1, 2].includes(d.cell) ? 1.5 : 0) -
        (s.level === 2 && g.name !== 'Nina' && d.cell < 6 ? 1 : 0) -
        (!['Max', 'Bao'].includes(g.name) && d.kind === 'booth' ? 1.5 : 0);
      free.sort((a, b) => value(b) - value(a));
      if (free.length) {
        assign(s, g, free[0].cell);
        break;
      }
      if (!desks(s).length) break;
      const slot = s.guests.filter((v) => v.stage === 'waiting').indexOf(g);
      glide(g, slot ? 850 : 690, 709, 131, dt);
      g.cell = slot ? 15 : 14;
      g.patience -= dt;
      if (g.patience <= 0) {
        reviewVisit(s, g, { lost: true }, day(s));
        emit(s, 'No free seat', g.cell, 'warn');
        leave(s, g);
      }
      break;
    }
    case 'seating':
    case 'leaving': {
      const seating = g.stage === 'seating';
      if (g.repath) {
        const blocked = new Set(s.items.map((o) => o.cell));
        g.route = path(blocked, g.cell, seating ? g.seat : 14, seating);
        if (!g.route) {
          g.route = [];
          return;
        }
        g.repath = false;
      }
      if (!follow(g, dt, 171)) break;
      const p = seating ? center(g.seat) : { x: 768, y: 710 };
      if (glide(g, p.x, p.y, 163, dt)) {
        if (seating) {
          g.stage = 'work';
          g.phase = 'work';
          g.dir = 'down';
          g.cell = g.seat;
        } else g.stage = 'exit';
      }
      break;
    }
    case 'break': {
      // Hold the seat for the guest. Only one person lines up at the counter.
      const bar = s.items.find((o) => o.kind === 'coffee');
      if (!bar) {
        g.stage = 'seating';
        g.repath = true;
        g.phase = 'idle';
        break;
      }
      if (g.repath) {
        g.route = path(new Set(s.items.map((o) => o.cell)), g.cell, bar.cell, true) || [];
        g.repath = false;
      }
      if (!follow(g, dt, 160)) break;
      g.dir = g.cell < bar.cell ? 'right' : 'left';
      if (g.sip > 0) {
        g.sip -= dt;
        if (g.sip > 0) break;
      }
      g.breakLeft -= dt;
      if (g.coffee || g.breakLeft <= 0) {
        g.stage = 'seating';
        g.repath = true;
        g.phase = 'idle';
      }
      break;
    }
    case 'lounge':
    case 'lunch':
      arriveAtAmenity(s, g, dt);
      break;
    case 'work':
      g.progress += dt * drainNeeds(s, g, dt);
      if (s.visits && g.progress < workload(s, g) - 2 && beginBreak(s, g)) break;
      if (
        g.progress > 6 &&
        !g.tookBreak &&
        wantsCoffee(s, g) &&
        !s.guests.some((v) => v.stage === 'break')
      ) {
        g.tookBreak = true;
        g.stage = 'break';
        g.breakLeft = 4;
        g.repath = true;
        g.phase = 'idle';
        break;
      }
      if (g.sip > 0) {
        g.sip -= dt;
        if (g.sip <= 0) g.phase = 'work';
      }
      if (g.progress >= workload(s, g)) settle(s, g);
      break;
    case 'exit':
      if (glide(g, 768, 873, 159, dt)) g.stage = 'gone';
      break;
    case 'gone':
      if (glide(g, g.side < 0 ? 1620 : -85, 872, 149, dt)) g.done = true;
      break;
  }
}
export function tick(s, dt = STEP) {
  const oldDay = day(s);
  s.t += dt;
  if (day(s) !== oldDay) {
    s.yesterday = s.today;
    s.today = 0;
    emit(s, 'Day ' + day(s), 8);
  }
  s.events = s.events.filter((e) => s.t - e.born < 2.25);
  work(s, dt);
  wander(s, s.cat, dt, true);
  for (const g of s.guests) guestStep(s, g, dt);
  socialStep(s, dt);
  hostStep(s, dt);
  if (!s.level) powerStep(s, dt);
  s.guests = s.guests.filter((g) => !g.done);
  if (desks(s).length) {
    if (!Number.isFinite(s.nextArrival)) s.nextArrival = s.t + 8;
    if (s.t >= s.nextArrival) {
      const names = levelOf(s).locals;
      const free = names.filter((name) => !s.guests.some((g) => g.name === name));
      if (free.length) {
        const invited = projectsOf(s)[s.invite]?.pair.find((n) => free.includes(n));
        const who =
          invited ??
          (free.includes(s.wish) ? s.wish : null) ??
          (free.includes(names[(s.nextId - 1) % 3]) ? names[(s.nextId - 1) % 3] : free[0]);
        s.guests.push(visitor(s, who));
        s.nextArrival = s.t + 10;
      }
    }
  }
}
