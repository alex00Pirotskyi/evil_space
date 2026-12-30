// A shift is prepaid. All movement, orders and time remaining live in the room save.
import { account, levelOf } from './district.mjs';
import {
  cells,
  center,
  distance,
  emit,
  follow,
  glide,
  path,
  person,
  post,
  serveCoffee,
  wantsCoffee,
} from './sim.mjs';

export const SHIFT = 120;
export const WAGE = 65;
export const BREW = 4.5;

function counter(s) {
  return s.items.find(
    (o) =>
      o.kind === 'coffee' &&
      !s.jobs.some((j) => j.cell === o.cell && (j.type === 'move' || j.type === 'sell')),
  );
}

export const weeklyWage = (s) => 6 * levelOf(s).wage;
export function hire(s, weekly = false) {
  const { wage, barista, brew, tip } = levelOf(s);
  if (s.host) return barista + ' is already here.';
  if (!counter(s)) return 'Set up a coffee bar first.';
  if (weekly && !s.projects.length) return 'Launch a project on this floor first.';
  const cost = weekly ? weeklyWage(s) : wage,
    duration = weekly ? 7 * SHIFT : SHIFT;
  if (account(s).cash < cost) return 'Need ' + (cost - account(s).cash) + 'k more.';
  post(s, -cost, barista + (weekly ? ' · weekly contract' : ' · barista shift'));
  s.host = {
    ...person(barista, 15),
    brew,
    tip,
    x: 1310,
    y: 870,
    stage: 'arrive',
    activity: 'Arriving',
    duration,
    until: s.t + duration,
    cups: 0,
    station: null,
    repath: true,
    target: null,
    progress: 0,
  };
  emit(s, barista + ' is on the way!', 15);
  return '';
}

function clearOrder(h) {
  h.phase = 'idle';
  h.target = null;
  h.progress = 0;
}

// An can start on a blocked tile if a player just built on it. Choose a
// reachable, open serving spot, preferring the side of the machine in a tie.
function routeToBar(blocked, from, bar) {
  const spots = cells
    .filter((i) => distance(i, bar) === 1 && !blocked.has(i))
    .map((i) => path(blocked, from, i))
    .filter(Boolean);
  const score = (route) => {
    const cell = route.at(-1) ?? from;
    return route.length + (cell % 6 === bar % 6 ? 0.5 : 0);
  };
  return spots.sort((a, b) => score(a) - score(b))[0];
}

function toStation(s, h, station, dt) {
  if (h.repath || h.station !== station) {
    const blocked = new Set(s.items.map((o) => o.cell));
    const route = station === null ? path(blocked, h.cell, 15) : routeToBar(blocked, h.cell, station);
    if (!route) {
      h.walking = false;
      h.repath = true;
      return false;
    }
    h.station = station;
    h.repath = false;
    h.route = route;
  }
  if (!follow(h, dt)) return false;
  const spot = center(h.cell);
  if (station === null) return glide(h, spot.x, spot.y + 17, 182, dt);

  // Leave the center of the square available for the guest collecting a cup.
  const machine = center(station);
  const dx = Math.sign(machine.x - spot.x);
  const dy = Math.sign(machine.y - spot.y);
  if (!glide(h, spot.x + (dx || 1) * 56, spot.y + 16 + dy * 20, 182, dt)) return false;
  h.dir = dx === 1 ? 'right' : 'left';
  return true;
}

function leave(s, h, dt) {
  if (h.stage === 'leaving') {
    if (toStation(s, h, null, dt)) h.stage = 'exit';
  } else if (h.stage === 'exit') {
    if (glide(h, 786, 870, 183, dt)) h.stage = 'gone';
  } else if (glide(h, 1605, 870, 185, dt)) s.host = null;
}

export function hostStep(s, dt) {
  const h = s.host;
  if (!h) return;
  if (s.t >= h.until) {
    if (!['leaving', 'exit', 'gone'].includes(h.stage)) {
      clearOrder(h);
      h.stage = 'leaving';
      h.repath = true;
      h.activity = 'Off shift';
      emit(s, 'Shift over · ' + h.cups + (h.cups === 1 ? ' cup' : ' cups'), h.cell);
    }
    return leave(s, h, dt);
  }
  if (h.stage === 'arrive') {
    if (glide(h, 786, 870, 183, dt)) h.stage = 'enter';
    return;
  }
  if (h.stage === 'enter') {
    if (glide(h, 786, 707, 183, dt)) h.stage = 'inside';
    return;
  }

  const bar = counter(s);
  const ready = toStation(s, h, bar?.cell ?? null, dt);
  if (!bar || !ready) {
    clearOrder(h);
    h.activity = bar ? 'Heading to bar' : 'Needs a bar';
    return;
  }

  // Keep the same order through a walk to the counter. A player who beats
  // An to a pour gets their own tip instead, and the next order starts fresh.
  const guest =
    s.guests.find((g) => g.id === h.target && wantsCoffee(s, g)) ??
    s.guests.find((g) => wantsCoffee(s, g));
  if (!guest) {
    clearOrder(h);
    h.activity = 'At the bar';
    return;
  }
  if (guest.id !== h.target) {
    h.target = guest.id;
    h.progress = 0;
  }
  h.activity = 'Brewing for ' + guest.name;
  h.phase = 'build';
  h.progress += dt;
  if (h.progress >= (h.brew ?? BREW)) {
    if (serveCoffee(s, guest.id, false, h.tip ?? 15)) h.cups++;
    clearOrder(h);
    h.activity = 'At the bar';
  }
}
