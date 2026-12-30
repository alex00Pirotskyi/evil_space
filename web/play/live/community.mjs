// The simulation owns the clock and movement. This module manages needs,
// reservations for shared amenities, friendships and the storm event.
import { upperProjects } from './district.mjs';
import {
  at,
  center,
  clock,
  createWorld,
  day,
  emit,
  follow,
  glide,
  path,
  person,
  post,
  weather,
} from './sim.mjs';

export const PROJECTS = [
  {
    pair: ['Linh', 'Mai'],
    title: 'Illustrated city map',
    lines: [
      ['Love your art!', 'Need a website?'],
      ['How about a map?', 'Of local cafés?'],
      ['Sketch the bay?', 'I’ll code the map!'],
      ['New café?', 'I’ll add a pin!'],
    ],
  },
  {
    pair: ['Linh', 'Max'],
    title: 'Studio art fair',
    lines: [
      ['I make prints.', 'Can I see one?'],
      ['Show my work?', 'I know a venue!'],
      ['An art fair?', 'See you Friday!'],
      ['Sold a print!', 'Save one for me!'],
    ],
  },
  {
    pair: ['Mai', 'Max'],
    title: 'Local jobs board',
    lines: [
      ['Hiring devs?', 'Three this week!'],
      ['A jobs board?', 'For remote work!'],
      ['Ready to ship!', 'First job is up!'],
      ['Two new jobs!', 'Already filled!'],
    ],
  },
];
export const projectsOf = (s) => upperProjects[s.level] ?? PROJECTS;
export const PROJECT_BONUS = 120;
export function seedCommunity() {
  return {
    host: null,
    chat: null,
    invite: null,
    bonds: [0, 0, 0],
    projects: [],
    power: null,
    nextStorm: 38,
    repairs: 0,
  };
}
export function needs(name, id = 1) {
  // Vary appetite on return visits, keeping every replay deterministic.
  const full = id > 3 && (id * 7) % 11 < 3;
  return {
    energy: name === 'Mai' ? 64 : 78,
    food: full ? 100 : name === 'Max' ? 60 : 76,
    meal: 0,
    social: false,
  };
}
export function resumeRoom(saved) {
  if (!saved) return createWorld();
  if (saved.schema === 3) return saved;
  if (saved.schema !== 2) throw new Error('Unknown save format');
  // Upgrade once and keep in-flight work, ledgers, belongings and seat ownership.
  const room = { ...seedCommunity(), ...saved, schema: 3, nextStorm: saved.t + 25 };
  room.guests = saved.guests.map((g) => ({ ...needs(g.name), ...g }));
  return room;
}
export function demoRoom() {
  const s = createWorld();
  Object.assign(s, {
    t: 8,
    nextStorm: 32,
    roof: true,
    cash: 280,
    rug: 'lagoon',
    finish: 'oak',
    visits: 7,
    stamps: { Linh: 3, Mai: 2, Max: 2 },
    bonds: [2, 0, 1],
    nextArrival: 10,
    nextId: 3,
    items: [
      ['desk', 1],
      ['router', 2],
      ['desk', 3],
      ['snacks', 5],
      ['booth', 11],
      ['sofa', 13],
      ['coffee', 17],
      ['plant', 0],
    ].map(([kind, cell]) => ({ kind, cell, first: cell === 1 })),
    hero: person('Alex', 6),
    cat: person('Miso', 10),
  });
  s.guests = ['Linh', 'Mai'].map((name, i) => {
    const seat = i ? 3 : 1;
    return {
      ...person(name, seat),
      ...needs(name),
      id: i + 1,
      stage: 'work',
      seat,
      progress: i ? 1 : 4,
      patience: 21,
      coffee: 0,
      side: i ? 1 : -1,
      phase: 'work',
    };
  });
  return s;
}
export function drainNeeds(s, g, dt) {
  g.food = Math.max(0, g.food - dt * 3.2);
  g.energy = Math.max(0, g.energy - dt * 3.6);
  // Needs can slow a visit, never halt it or invalidate a good seat.
  const low = g.food < 30 || g.energy < 30;
  const boost = (g.coffee ? 0.3 : 0) + (g.meal ? 0.3 : 0) + (g.social ? 0.3 : 0);
  return (s.power || s.gridDown ? 0.7 : 1) * (low ? 0.75 : 1) * (1 + boost);
}
export function amenity(s, kind) {
  return s.items.find(
    (o) =>
      o.kind === kind && !s.jobs.some((j) => ['move', 'sell'].includes(j.type) && j.cell === o.cell),
  );
}
const working = (g) => g.stage === 'work' && !(g.sip > 0);
const available = (g) => working(g) && !g.social;
export function pairsReady(s) {
  const free = s.guests.filter(available);
  return projectsOf(s)
    .map((p, i) => (p.pair.every((n) => free.some((g) => g.name === n)) ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => s.bonds[a] - s.bonds[b]);
}
function send(g, stage, dest, slot = 0) {
  Object.assign(g, {
    stage,
    phase: 'idle',
    destination: dest,
    slot,
    arrived: false,
    repath: true,
    route: [],
    walking: false,
    stay: 0,
  });
}
function back(g) {
  g.stage = 'seating';
  g.phase = 'idle';
  g.arrived = false;
  g.repath = true;
  g.route = [];
  delete g.destination;
}
// One invitation can be left open until both coworkers are at their desks.
// The current conversation always finishes before another one can begin.
export function planMeeting(s, i) {
  if (!projectsOf(s)[i]) return 'Choose two regulars.';
  if (s.invite === i) {
    s.invite = null;
    return '';
  }
  if (!amenity(s, 'sofa')) return 'Build a sofa for introductions.';
  if (s.items.filter((o) => o.kind === 'desk' || o.kind === 'booth').length < 2)
    return 'Add a second seat first.';
  if (s.chat?.pair === i) return 'Already meeting.';
  if (!s.chat && !s.guests.some((g) => g.stage === 'lounge') && pairsReady(s).includes(i))
    return introduce(s, i);
  s.invite = i;
  return '';
}
export function introduce(s, i) {
  const couch = amenity(s, 'sofa');
  if (!couch) return 'Build a sofa for introductions.';
  if (s.chat || s.guests.some((g) => g.stage === 'lounge')) return 'The sofa is in use.';
  if (!pairsReady(s).includes(i)) return 'Both guests need to be working and free to chat.';
  const guests = projectsOf(s)[i].pair.map((n) => s.guests.find((g) => g.name === n));
  s.invite = null;
  s.chat = { pair: i, seconds: 0, ids: guests.map((g) => g.id) };
  guests.forEach((g, k) => send(g, 'lounge', couch.cell, k ? 1 : -1));
  return '';
}
export function beginBreak(s, g) {
  if (!working(g)) return false;
  const counter = amenity(s, 'snacks');
  if (g.food <= 43 && !g.meal && counter && !s.guests.some((a) => a.stage === 'lunch')) {
    send(g, 'lunch', counter.cell);
    return true;
  }
  const sofa = amenity(s, 'sofa');
  if (
    sofa &&
    s.invite === null &&
    g.energy < 33 &&
    !g.social &&
    !s.chat &&
    !s.guests.some((a) => a.stage === 'lounge') &&
    !pairsReady(s).length
  ) {
    send(g, 'lounge', sofa.cell);
    return true;
  }
  return false;
}
export function arriveAtAmenity(s, g, dt) {
  const lounge = g.stage === 'lounge';
  if (at(s, g.destination)?.kind !== (lounge ? 'sofa' : 'snacks')) return back(g);
  if (!g.arrived) {
    if (g.repath) {
      g.route = path(new Set(s.items.map((o) => o.cell)), g.cell, g.destination, true);
      if (!g.route) return back(g);
      g.repath = false;
    }
    if (!follow(g, dt, 177)) return;
    const p = center(g.destination);
    if (lounge) {
      if (!glide(g, p.x + g.slot * 26, p.y + 40, 161, dt)) return;
      g.cell = g.destination;
    } else {
      // Stop on the accessible side of the counter rather than clipping into it.
      const q = center(g.cell);
      if (!glide(g, (q.x + p.x) / 2, (q.y + p.y) / 2 + 26, 166, dt)) return;
    }
    g.arrived = true;
    g.walking = false;
    g.phase = lounge ? 'work' : 'drink';
    g.dir = 'down';
  }
  g.stay += dt;
  if (lounge) {
    g.energy = Math.min(100, g.energy + dt * 15);
    if (!s.chat && g.stay >= 3.5) back(g);
  } else if (g.stay >= 2) {
    g.food = 100;
    g.meal = 20;
    emit(s, 'Lunch +20k', g.destination);
    back(g);
  }
}
export function socialStep(s, dt) {
  if (!s.chat) {
    if (!amenity(s, 'sofa') || s.guests.some((g) => g.stage === 'lounge')) return;
    // Give the owner time to choose a pair before regulars introduce themselves.
    const free = pairsReady(s);
    if (s.invite !== null) {
      if (free.includes(s.invite)) introduce(s, s.invite);
      return;
    }
    const i = free.find(
      (i) =>
        (s.bonds[i] < 3 || s.projects.length === 3) &&
        projectsOf(s)[i].pair.every((n) => s.guests.find((g) => g.name === n).progress >= 2.5),
    );
    if (i !== undefined) introduce(s, i);
    return;
  }
  const { ids, pair } = s.chat;
  const people = ids.map((id) => s.guests.find((g) => g.id === id));
  if (people.some((g) => g?.stage !== 'lounge')) {
    for (const g of people) if (g?.stage === 'lounge') back(g);
    s.chat = null;
    return;
  }
  if (!people.every((g) => g.arrived)) return;
  s.chat.seconds += dt;
  if (s.chat.seconds < 4.5) return;
  const seat = people[0].destination;
  for (const g of people) {
    g.social = true;
    g.energy = 100;
    back(g);
  }
  s.chat = null;
  if (s.bonds[pair] < 3) {
    s.bonds[pair]++;
    if (s.bonds[pair] === 3) {
      s.projects.push({ pair, day: day(s), time: clock(s) });
      post(s, PROJECT_BONUS, projectsOf(s)[pair].title);
      emit(s, 'Project +' + PROJECT_BONUS + 'k', seat);
      return;
    }
  }
  emit(s, 'Friends ' + s.bonds[pair] + '/3', seat);
}
export function powerStep(s, dt) {
  if (s.power) {
    s.power.left -= dt;
    if (s.power.left <= 0) {
      s.power = null;
      emit(s, 'Grid back on', 8);
    }
  } else if (s.visits >= 2 && s.t >= s.nextStorm && weather(s) > 0.35) {
    // One board per incident. Closing and reopening preserves the seed.
    const seed = (Math.imul(65537, s.visits + 1) + Math.floor(s.t)) >>> 0;
    s.power = { seed, left: 45 };
    s.nextStorm = s.t + 175 + (seed % 85);
  }
}
export function restorePower(s, seed, moves, par) {
  if (!s.power || s.power.seed !== seed) return 0;
  const reward = moves <= par ? 65 : 45;
  s.power = null;
  s.repairs++;
  post(s, reward, 'Emergency repair');
  emit(s, 'Power +' + reward + 'k', 8);
  return reward;
}
