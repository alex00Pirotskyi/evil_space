// Integer amounts are thousands of fictional coins. A booking pays once,
// independently of the project's stamps or how the player solved the room.
export const choices = Object.freeze({
  desk: Object.freeze({ price: 300, demand: 'W', bonus: 150 }),
  booth: Object.freeze({ price: 400, demand: 'C', bonus: 220 }),
  save: Object.freeze({ price: 0, demand: null, bonus: 0 }),
});

const firstSeed = 1729;
const guests = ['Linh', 'Mai', 'Max'];

function check(valid, message) {
  if (!valid) throw new Error(message);
}

export function forecastFor(seed = firstSeed) {
  check(Number.isSafeInteger(seed), 'Choose a whole-number seed.');
  // Each five-day schedule is a base-three number. Step by 73 (coprime
  // to 243) so consecutive seeds visit all schedules and vary the first day.
  // The introductory week starts at 01010 in base three, or W C W C W.
  const count = 3 ** 5;
  const offset = ((seed % count) - (firstSeed % count) + 2 * count) % count;
  const schedule = (30 + 73 * offset) % count;
  return [...schedule.toString(3).padStart(5, '0')].map((digit) => 'WCQ'[digit]);
}

export function createGame(seed = firstSeed) {
  return {
    seed,
    day: 0,
    step: 'wreck',
    cash: 0,
    legs: [0, 0],
    fitted: [false, false],
    knob: true,
    finish: 'teal',
    anchor: null,
    firstGuest: null,
    roof: false,
    router: false,
    ledger: [],
    forecast: forecastFor(seed),
    investment: null,
    stamps: { Linh: 0, Mai: 0, Max: 0 },
    window: null,
    lastHappy: [],
    lastIncome: 0,
  };
}

const passes = 2 * 100;
const service = 2 * 20;
const rent = 40;
const base = passes - service - rent;

export function shiftIncome(state) {
  const demand = state.forecast[state.day - 3];
  check(['W', 'C', 'Q'].includes(demand), 'No demand forecast for this shift.');
  const choice = choices[state.investment];
  return base + (choice?.demand === demand ? choice.bonus : 0);
}

function post(state, label, amount) {
  const cash = state.cash + amount;
  check(Number.isSafeInteger(cash) && cash >= 0, 'Not enough coins.');
  state.cash = cash;
  state.ledger.push({ day: state.day, label, amount });
}

function recordGuests(state, happy) {
  check(Array.isArray(happy) && new Set(happy).size === happy.length, 'Count each guest once.');
  for (const name of happy) {
    check(guests.includes(name), 'Unknown guest.');
    state.stamps[name] = Math.min(3, state.stamps[name] + 1);
  }
  state.lastHappy = [...happy];
}

function adjustLeg(state, command) {
  if (command.type === 'auto') {
    state.legs = [0, 0];
    state.fitted = [true, true];
  } else {
    const { index } = command;
    check(index === 0 || index === 1, 'Choose a support.');
    check(!state.fitted[index], 'This support is already fitted.');
    if (command.type === 'rotate') {
      state.legs[index] = (state.legs[index] + 1) % 4;
    } else {
      check(state.legs[index] === 0, 'Rotate the support to line it up.');
      state.fitted[index] = true;
    }
  }
  if (state.fitted.every(Boolean)) state.step = 'knob';
}

// Only the transition into recap settles the shift. A second settlement
// is invalid until the player has advanced to a new day.
const allowed = {
  wreck: ['salvage'],
  fit: ['rotate', 'fit', 'auto'],
  knob: ['remove'],
  finish: ['paint', 'build'],
  place: ['place'],
  repair: ['repair'],
  visits: ['serve'],
  swap: ['seat'],
  invest: ['invest'],
  shift: ['settle'],
  recap: ['next'],
  final: [],
};

export function reduce(state, command) {
  check(allowed[state.step]?.includes(command?.type), 'That action is unavailable now.');
  const next = structuredClone(state);
  switch (state.step) {
    case 'wreck':
      next.legs = [3, 2];
      next.step = 'fit';
      break;
    case 'fit':
      adjustLeg(next, command);
      break;
    case 'knob':
      next.knob = false;
      next.step = 'finish';
      break;
    case 'finish':
      if (command.type === 'paint') {
        check(['teal', 'oak', 'charcoal'].includes(command.finish), 'Unknown finish.');
        next.finish = command.finish;
      } else {
        next.step = 'place';
      }
      break;
    case 'place':
      check(['A1', 'E2'].includes(command.anchor), 'Choose the window or the entrance.');
      next.anchor = command.anchor;
      next.firstGuest = next.anchor === 'A1' ? 'Linh' : 'Mai';
      post(next, next.firstGuest + ' · first pass', 50);
      recordGuests(next, [next.firstGuest]);
      next.step = 'repair';
      break;
    case 'repair': {
      const { item } = command;
      check(item === 'roof' || item === 'router', 'Choose a repair.');
      check(!next[item], 'Already repaired.');
      post(next, item === 'roof' ? 'Roof patch' : 'Wi-Fi router', -50);
      next[item] = true;
      next.day++;
      next.step = next.roof && next.router ? 'swap' : 'visits';
      break;
    }
    case 'visits':
      post(next, next.roof ? 'Two offline passes' : 'One online pass', 100);
      next.step = 'repair';
      break;
    case 'swap':
      check(['Linh', 'Mai'].includes(command.window), 'Choose a window guest.');
      next.window = command.window;
      post(next, 'Four prepaid visits', 400);
      recordGuests(next, next.window === 'Linh' ? ['Linh', 'Mai'] : []);
      next.day = 3;
      next.step = 'invest';
      break;
    case 'invest': {
      const { item } = command;
      check(typeof item === 'string' && Object.hasOwn(choices, item), 'Unknown investment.');
      const { price } = choices[item];
      if (price) post(next, item === 'desk' ? 'Third desk' : 'Call booth', -price);
      next.investment = item;
      next.step = 'shift';
      break;
    }
    case 'shift': {
      recordGuests(next, command.happy);
      next.lastIncome = shiftIncome(next);
      post(next, 'Two day passes', passes);
      post(next, 'Service', -service);
      post(next, 'Rent', -rent);
      const bonus = next.lastIncome - base;
      if (bonus) post(next, next.investment === 'desk' ? 'Walk-in' : 'Private call', bonus);
      next.step = 'recap';
      break;
    }
    case 'recap':
      if (next.day === 7) {
        next.step = 'final';
      } else {
        next.day++;
        next.step = 'shift';
      }
      break;
  }
  return next;
}
