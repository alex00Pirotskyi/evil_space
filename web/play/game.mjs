import { createGame, reduce, choices, shiftIncome } from './core/game.mjs';
import { anchors, startingLayout, evaluate, reachable, hint } from './core/room.mjs';
import { openStore } from './core/store.mjs';
import { drawWorld, zoomBy } from './scene.mjs';
import { icon } from './art/icons.mjs';

const $ = (selector) => document.querySelector(selector);
const tray = $('#tray'),
  sheet = $('#sheet');
const names = ['Linh', 'Mai', 'Max'];
const projects = ['Map of the bay', 'First app launch', 'Team introduction'];
const markets = { W: 'Walk-in', C: 'Private call', Q: 'Quiet day' };
const labels = { desk: 'Third desk', booth: 'Call booth', save: 'Keep cash' };
const finishes = { teal: '#278483', oak: '#cf9350', charcoal: '#4e515c' };
const money = (n) => (n ? n.toLocaleString('en-US') + 'k' : '0');
const cap = (text) => text[0].toUpperCase() + text.slice(1);
const button = (action, label, style = 'primary', attrs = '') =>
  '<button class="' + style + '" data-do="' + action + '" ' + attrs + '>' + label + '</button>';
const primary = (action, label) => button(action, label + icon('arrow'));
const option = (action, title, info) => button(action, title + '<small>' + info + '</small>', 'option');
const sprite = (name, finish = 'teal') =>
  '<canvas aria-hidden="true" data-sprite="' +
  name +
  '" data-finish="' +
  finish +
  '" width="234" height="226"></canvas>';
const row = (...buttons) => '<div class="row">' + buttons.join('') + '</div>';
const entry = (a, b) => '<div class="entry"><span>' + a + '</span><b>' + b + '</b></div>';
const status = $('#toast');
let store,
  revision,
  s,
  busy = false,
  modal = '',
  selected = 0,
  messageTimer;
let sound = false,
  audio,
  stale = false,
  clue = '';
let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function feedback(coin = false) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const source = audio.createOscillator(),
      gain = audio.createGain();
    const t = audio.currentTime;
    source.type = coin ? 'sine' : 'triangle';
    source.frequency.setValueAtTime(coin ? 1100 : 405, t);
    source.frequency.exponentialRampToValueAtTime(coin ? 1450 : 155, t + 0.047);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (coin ? 0.21 : 0.068));
    source.connect(gain).connect(audio.destination);
    source.start(t);
    source.stop(t + 0.24);
  } catch {
    sound = false;
  }
}
function toast(text) {
  clearTimeout(messageTimer);
  status.textContent = text;
  messageTimer = setTimeout(() => (status.textContent = ''), 3000);
}

function task(tag, title, text, ...actions) {
  tray.classList.toggle('wide', actions.length > 1);
  tray.innerHTML =
    '<div class="tag">' +
    icon('hammer') +
    tag +
    '</div>' +
    '<div class="task"><h2>' +
    title +
    '</h2><p>' +
    text +
    '</p></div>' +
    '<div class="actions">' +
    actions.join('') +
    '</div>';
}
function soundButton() {
  $('#sound').innerHTML = icon(sound ? 'sound' : 'muted');
  $('#sound').setAttribute('aria-label', sound ? 'Mute effects' : 'Enable effects');
  $('#sound').setAttribute('aria-pressed', String(sound));
}
function render() {
  $('#game').dataset.step = s.step;
  $('#day').innerHTML = icon('sun') + 'Day ' + s.day;
  $('#cash').innerHTML = icon('coin') + money(s.cash);
  soundButton();
  $('#decorate').hidden = !s.firstGuest;
  switch (s.step) {
    case 'wreck':
      task(
        'First quest',
        'Build your first desk',
        'Salvage the old door to get started.',
        primary('salvage', 'Salvage door'),
      );
      break;
    case 'fit':
    case 'knob':
    case 'finish':
      task(
        'Salvage bench',
        'Make Desk 01',
        'Two supports, a coat of paint and a little imagination.',
        primary('bench', 'Back to work'),
      );
      break;
    case 'place':
      task(
        'Desk 01',
        'Where should it go?',
        'Your first guest will pay 50k for a quiet spot.',
        option('place:A1', 'Window', 'Linh · Artist'),
        option('place:E2', 'Entrance', 'Mai · Developer'),
      );
      break;
    case 'repair': {
      const first = s.day === 0;
      task(
        'Renovation',
        first ? 'First sale! +50k' : 'The second repair',
        first
          ? s.firstGuest === 'Linh'
            ? 'Linh is sketching the bay. How will you spend her first payment?'
            : 'Mai loves the desk. How will you spend her first payment?'
          : 'You earned 100k. Finish the basics and keep 50k for tomorrow.',
        ...(!s.roof ? [option('repair:roof', 'Patch roof', '50k · Second desk')] : []),
        ...(!s.router ? [option('repair:router', 'Buy router', '50k · Online work')] : []),
      );
      break;
    }
    case 'visits':
      task(
        'Open for business',
        s.roof ? 'A dry spot for two' : 'You’re online!',
        s.roof
          ? 'Two artists want to sketch the view. Each pays 50k.'
          : 'One remote worker needs Wi-Fi and will pay 100k.',
        primary('serve', s.roof ? 'Seat both' : 'Welcome guest'),
      );
      break;
    case 'swap':
      task(
        'Guest requests',
        'Who gets the window?',
        'Linh needs sunlight. Mai needs the monitor by the door. Four passes pay 400k either way.',
        option('seat:Linh', 'Linh', 'Illustrator'),
        option('seat:Mai', 'Mai', 'Developer'),
      );
      break;
    case 'invest':
      task(
        'Expansion',
        'One bay left',
        (s.window === 'Linh' ? 'Both guests loved it!' : 'They wanted to switch seats.') +
          ' Today’s forecast is ' +
          (s.forecast[0] === 'Q' ? 'quiet.' : s.forecast[0] === 'W' ? 'a walk-in.' : 'a private call.'),
        primary('market', 'Plan the week'),
      );
      break;
    case 'shift': {
      const wins = evaluate(s.layout, s.investment).length;
      task(
        'Seat the rush',
        markets[s.forecast[s.day - 3]] + ' · +' + money(shiftIncome(s)),
        wins === s.layout.length
          ? 'Everyone has what they need. You can open now.'
          : wins + ' of ' + s.layout.length + ' guests happy. Move desks before you open.',
        button('board', 'Arrange', 'secondary'),
        primary('open', 'Open shift'),
      );
      break;
    }
    case 'recap': {
      const h = s.lastHappy;
      const lines = [
        '“The light here is perfect.”',
        '“I shipped my first feature!”',
        '“That call went so smoothly.”',
      ];
      const comment = h.length ? h[(s.day - 3) % h.length] : '';
      task(
        'Shift complete',
        'Day ' + s.day + ' · +' + money(s.lastIncome),
        comment
          ? comment + ' ' + lines[names.indexOf(comment)]
          : 'The passes paid out. Try a new seating plan tomorrow.',
        button('journal', 'Projects', 'secondary'),
        primary('next', s.day === 7 ? 'Week recap' : 'Next day'),
      );
      break;
    }
    case 'final':
      task(
        'Week one',
        'From a door to a business',
        money(s.cash) +
          ' on hand. ' +
          names.filter((n) => s.stamps[n] === 3).length +
          ' projects finished. Your first week is saved.',
        button('ledger', 'Ledger', 'secondary'),
        primary('summary', 'See results'),
      );
  }
  drawWorld(s);
}

function show(name, title, body, closable = true) {
  modal = name;
  sheet.innerHTML =
    '<div class="dialoghead"><h2 id="dialogTitle">' +
    title +
    '</h2>' +
    (closable ? button('close', icon('close'), '', 'aria-label="Close"') : '') +
    '</div>' +
    body;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  drawWorld(s);
}
function close() {
  modal = '';
  sheet.close();
}
function bench() {
  if (s.step === 'fit') {
    const supports = s.legs.map((rotation, i) => {
      const done = s.fitted[i];
      const action = rotation ? 'rotate' : 'fit';
      return button(
        action + ':' + i,
        '<span aria-hidden="true" class="leg" style="rotate:' +
          rotation * 90 +
          'deg"></span>' +
          (done ? 'Fitted' : cap(action) + ' ' + (i + 1)),
        done ? 'secondary' : 'primary',
        done ? 'disabled' : '',
      );
    });
    show(
      'bench',
      'Fit the supports',
      sprite('door') +
        '<p>Rotate each support until the wide bar is on top. Tap again to fit it.</p>' +
        '<div class="fitrow">' +
        supports.join('') +
        '</div>' +
        row(button('auto', 'Auto-fit both', 'secondary compact')),
    );
  } else if (s.step === 'knob') {
    show(
      'bench',
      'One snag left',
      sprite('door') +
        '<p>The brass knob sticks out. Keep the 01 plate as a reminder of where you started.</p>' +
        row(primary('remove', 'Remove knob')),
    );
  } else if (s.step === 'finish') {
    const colors = Object.entries(finishes).map(([name, color]) =>
      button(
        'paint:' + name,
        '<span class="swatch" style="--paint:' + color + '"></span>' + cap(name),
        'option',
        'aria-pressed="' + (name === s.finish) + '"',
      ),
    );
    show(
      'bench',
      'Choose a finish',
      sprite('desk', s.finish) +
        '<p>The old door is now Desk 01. Pick your paint.</p>' +
        '<div class="colors">' +
        colors.join('') +
        '</div>' +
        button('build', 'Place Desk 01' + icon('arrow'), 'primary full'),
    );
  }
}
function journal() {
  show(
    'journal',
    'Week journal',
    '<p>Earn one stamp per happy guest each day. Three stamps finish a project. Missed visits cost no stamps.</p>' +
      names
        .map((n, i) => entry(n + ' · ' + projects[i], s.stamps[n] === 3 ? 'Done' : s.stamps[n] + ' / 3'))
        .join('') +
      '<p>' +
      (s.firstGuest
        ? s.firstGuest + ' was the first to work at your ' + s.finish + ' desk.'
        : 'The first page is blank. Start with that teal door.') +
      '</p>' +
      entry('Roof', s.roof ? 'Fixed' : 'Leaking') +
      entry('Wi-Fi', s.router ? 'Online' : 'Offline') +
      (s.investment ? entry('Spare bay', labels[s.investment]) : '') +
      row(button('close', 'Back to room')),
  );
}
function ledger() {
  show(
    'ledger',
    'Coin ledger',
    (s.ledger.length
      ? s.ledger
          .map((e) =>
            entry('Day ' + e.day + ' · ' + e.label, (e.amount > 0 ? '+' : '') + money(e.amount)),
          )
          .join('')
      : '<p>You have the keys and zero coins. Your first desk costs nothing to build.</p>') +
      entry('Cash on hand', money(s.cash)) +
      row(button('close', 'Back to room')),
  );
}
function market() {
  show(
    'market',
    'Your last open bay',
    '<p>Lock in one choice for days 3–7. Base profit is 120k a day. Today brings ' +
      { W: 'a walk-in.', C: 'a private call.', Q: 'no extra booking.' }[s.forecast[0]] +
      ' Later days may bring a walk-in, a private call or neither.</p>' +
      Object.entries(choices)
        .map(
          ([id, c]) =>
            '<div class="row">' +
            option(
              'quote:' + id,
              labels[id] + ' · ' + money(c.price),
              id === 'save'
                ? 'No extra bookings. Hold on to all your coins.'
                : 'Earn +' + money(c.bonus) + ' per ' + markets[c.demand].toLowerCase() + '.',
            ) +
            '</div>',
        )
        .join(''),
  );
}
function quote(id) {
  const c = choices[id];
  const amount = s.cash - c.price;
  const bonus = c.demand === s.forecast[0] ? c.bonus : 0;
  show(
    'quote',
    labels[id] + '?',
    entry('Investment', money(c.price)) +
      entry('Cash after choice', money(amount)) +
      entry('Today’s profit', '+' + money(120 + bonus)) +
      '<p>This choice lasts through day 7.' +
      (id === 'booth' ? ' The booth also keeps Max’s calls quiet.' : '') +
      '</p>' +
      row(button('market', 'Back', 'secondary'), primary('invest:' + id, 'Confirm')),
  );
}

function board() {
  const layout = s.layout,
    happy = evaluate(layout, s.investment);
  const solved = happy.length === layout.length;
  const info = [
    'Window A, away from calls',
    'Monitor C',
    s.investment === 'booth' ? 'Private booth' : 'More than 2 steps from Linh',
  ];
  const needs = layout
    .map(
      (_, i) =>
        '<div class="need ' +
        (happy.includes(names[i]) ? 'goodtext' : '') +
        '">' +
        (happy.includes(names[i]) ? '✓ ' : '• ') +
        names[i] +
        ' · ' +
        info[i] +
        '</div>',
    )
    .join('');
  const cells = ['A1', 'B1', 'C1', 'D1', 'E1', 'A2', null, 'C2', null, 'E2'].map((a) => {
    if (!a) return '<span class="aisle">Aisle</span>';
    const i = layout.indexOf(a);
    const style =
      i < 0
        ? ''
        : 'occupied' + (happy.includes(names[i]) ? ' good' : '') + (i === selected ? ' selected' : '');
    return button(
      'cell:' + a,
      a + '<small>' + (i < 0 ? 'Free' : names[i]) + '</small>',
      style,
      'aria-pressed="' + (selected === i) + '"',
    );
  });
  show(
    'board',
    'Seat the rush',
    needs +
      '<p class="explain">Pick a guest, then a free spot. Count steps across and down. Keep a path to every desk.</p>' +
      '<div class="grid">' +
      cells.join('') +
      '</div><p class="explain" role="status">' +
      (clue || (solved ? 'Everyone is happy!' : names[selected] + ' selected. Choose a free spot.')) +
      '</p>' +
      row(
        button('hint', 'Hint', 'secondary compact', solved ? 'disabled' : ''),
        button('undo', 'Undo', 'secondary compact', s.undo.length ? '' : 'disabled'),
        button('assist', 'Auto-seat', 'secondary compact', solved ? 'disabled' : ''),
      ) +
      row(button('open', 'Open shift · +' + money(shiftIncome(s)))),
  );
}
function openShift() {
  const happy = evaluate(s.layout, s.investment);
  if (happy.length === s.layout.length) return act({ type: 'settle', happy });
  show(
    'confirm',
    'Open anyway?',
    '<p>Only ' +
      happy.length +
      ' of ' +
      s.layout.length +
      ' guests will get a stamp. You still earn ' +
      money(shiftIncome(s)) +
      '.</p>' +
      row(button('board', 'Arrange', 'secondary'), button('settle', 'Open anyway')),
  );
}
function decorate() {
  const options = (items, selected, key) =>
    '<div class="colors">' +
    Object.entries(items)
      .map(([name, color]) =>
        button(
          key + ':' + name,
          '<span class="swatch" style="--paint:' + color + '"></span>' + cap(name),
          'option',
          'aria-pressed="' + (name === selected) + '"',
        ),
      )
      .join('') +
    '</div>';
  show(
    'decorate',
    'Make it yours',
    '<p>Desk 01 · Pick a finish</p>' +
      sprite('desk', s.finish) +
      options(finishes, s.finish, 'finish') +
      '<p>Floor rug</p>' +
      options({ bare: '#fbd897', lagoon: '#237f84', coral: '#bb4650' }, s.rug, 'rug') +
      row(button('plant', s.plant ? 'Remove palm' : 'Add palm', 'secondary'), button('close', 'Done')) +
      '<p class="explain">Changes save immediately. Décor is free.</p>',
  );
}
async function customize(key, value) {
  if (!s.firstGuest) return;
  if (key === 'finish' && !Object.hasOwn(finishes, value)) return;
  if (key === 'rug' && !['bare', 'coral', 'lagoon'].includes(value)) return;
  const next = { ...s, [key]: key === 'plant' ? !s.plant : value };
  if (await commit(next)) {
    render();
    decorate();
  }
}
function settings() {
  show(
    'settings',
    'Game settings',
    '<p>' +
      (store.persistent
        ? 'Progress saves automatically in this browser.'
        : 'Storage is unavailable. Closing this tab loses your progress.') +
      '</p>' +
      row(
        button(
          'motion',
          reduced ? 'Motion reduced' : 'Reduce motion',
          'secondary',
          'aria-pressed="' + reduced + '"',
        ),
        button('zoom', 'Reset zoom', 'secondary'),
      ) +
      row(button('journal', 'Journal', 'secondary'), button('ledger', 'Ledger', 'secondary')) +
      row(button('restart', 'Start over', 'secondary danger'), button('close', 'Resume')),
  );
}
function summary() {
  show(
    'summary',
    'Your first week',
    sprite('desk', s.finish) +
      entry('Cash on hand', money(s.cash)) +
      entry('First guest', s.firstGuest) +
      entry('Regulars', names.filter((n) => s.stamps[n] >= 2).join(', ') || 'None yet') +
      entry('Projects finished', names.filter((n) => s.stamps[n] === 3).length + ' / 3') +
      entry('Weekly choice', labels[s.investment]) +
      '<p>You’ve reached the end of the first playable chapter. A fresh run brings a new forecast.</p>' +
      row(button('close', 'Keep room', 'secondary'), button('restart', 'New run')),
  );
}
function restart() {
  show(
    'restart',
    'Start over?',
    '<p>This replaces your local room and all progress from this run. The new week has a different forecast.</p>' +
      row(button('close', 'Cancel', 'secondary'), button('reset', 'Start over')),
  );
}

function newRun(seed) {
  return { ...createGame(seed), schema: 1, layout: null, undo: [], rug: 'bare', plant: false };
}
async function commit(next) {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  try {
    const result = await store.commit(revision, next, id);
    revision = result.revision;
    s = result.state;
    return true;
  } catch (error) {
    stale = error.code === 'STALE';
    show(
      'issue',
      stale ? 'Game open elsewhere' : 'Save interrupted',
      '<p>' +
        (stale
          ? 'Another tab changed this room. Reload to use the latest save.'
          : 'Could not save that move. Your previous state is safe. Make space or check storage and try again.') +
        '</p>' +
        row(stale ? button('reload', 'Reload game') : button('close', 'Back')),
      !stale,
    );
    return false;
  }
}
async function act(command) {
  const oldCash = s.cash;
  const next = reduce(s, command);
  if (next.step === 'shift') {
    next.layout = startingLayout(next.day, next.investment);
    next.undo = [];
    selected = 0;
    clue = '';
  }
  if (!(await commit(next))) return;
  render();
  if (['fit', 'knob', 'finish'].includes(s.step)) bench();
  else if (s.step === 'shift') board();
  else if (s.step === 'final') summary();
  else close();
  if (s.cash > oldCash) {
    feedback(true);
    if (!sheet.open) toast('+' + money(s.cash - oldCash) + ' coins');
  }
}
async function rearrange(action, anchor) {
  if (s.step !== 'shift') return;
  clue = '';
  const next = structuredClone(s);
  const index = next.layout.indexOf(anchor);
  if (action === 'cell' && index >= 0) {
    selected = index;
  } else if (action === 'hint') {
    const move = hint(next.layout, s.investment);
    if (move) {
      selected = move.index;
      clue = 'Try moving ' + names[selected] + ' to ' + move.anchor + '.';
    }
  } else {
    if (action === 'undo') {
      if (!next.undo.length) return;
      next.layout = next.undo.pop();
    } else {
      next.undo = [...next.undo.slice(-29), [...s.layout]];
      if (action === 'assist') {
        let move;
        while ((move = hint(next.layout, s.investment))) next.layout[move.index] = move.anchor;
      } else {
        if (!anchors.includes(anchor)) return;
        next.layout[selected] = anchor;
        if (!reachable(next.layout)) {
          clue = 'That blocks a desk. Try another spot.';
          return board();
        }
      }
    }
    if (!(await commit(next))) return;
    render();
  }
  board();
}

async function dispatch(action, arg) {
  switch (action) {
    case 'close':
      return close();
    case 'sound':
      sound = !sound;
      soundButton();
      if (sound) feedback();
      return;
    case 'motion':
      reduced = !reduced;
      document.documentElement.classList.toggle('reduced', reduced);
      return settings();
    case 'settings':
      return settings();
    case 'decorate':
      return decorate();
    case 'plant':
    case 'rug':
    case 'finish':
      return customize(action, arg);
    case 'zoom':
      zoomBy(0);
      return close();
    case 'plus':
      return zoomBy(1);
    case 'minus':
      return zoomBy(-1);
    case 'journal':
      return journal();
    case 'ledger':
      return ledger();
    case 'cat':
      return toast(s.roof ? 'Prrr… A dry spot at last!' : 'Miso • Meow!');
    case 'bench':
      return bench();
    case 'board':
      clue = '';
      return board();
    case 'market':
      return market();
    case 'quote':
      return quote(arg);
    case 'summary':
      return summary();
    case 'restart':
      return restart();
    case 'reset':
      if (await commit(newRun(s.seed + 1))) {
        close();
        zoomBy(0);
        render();
        toast('A fresh start');
      }
      return;
    case 'reload':
      return location.reload();
    case 'rotate':
    case 'fit':
      return act({ type: action, index: Number(arg) });
    case 'paint':
      return act({ type: action, finish: arg });
    case 'place':
      return act({ type: action, anchor: arg });
    case 'repair':
    case 'invest':
      return act({ type: action, item: arg });
    case 'seat':
      return act({ type: action, window: arg });
    case 'cell':
    case 'hint':
    case 'assist':
    case 'undo':
      return rearrange(action, arg);
    case 'open':
      return openShift();
    case 'settle':
      return act({ type: action, happy: evaluate(s.layout, s.investment) });
    default:
      return act({ type: action });
  }
}

async function start() {
  store = await openStore();
  const current = await store.load();
  revision = current.revision;
  s = current.state || newRun();
  if (s.schema !== 1) throw new Error('Unsupported save version.');
  if (!store.persistent) {
    $('#notice').textContent = 'Session only · Storage unavailable';
    $('#notice').hidden = false;
  }
  $('#decorate').innerHTML = icon('paint');
  $('#settings').innerHTML = icon('settings');
  for (const key of ['plus', 'minus']) $('[data-do=' + key + ']').innerHTML = icon(key);
  render();
  if (['fit', 'knob', 'finish'].includes(s.step)) bench();
  sheet.addEventListener('cancel', (e) => {
    if (stale) e.preventDefault();
    else modal = '';
  });
  document.addEventListener('click', async (event) => {
    const el = event.target.closest('button[data-do]');
    if (!el || busy) return;
    const [action, arg] = el.dataset.do.split(':');
    const keyboard = event.detail === 0;
    const previous = modal;
    if (stale && action !== 'reload') return;
    busy = true;
    if (action !== 'sound') feedback();
    try {
      await dispatch(action, arg);
      if (keyboard) {
        const parent = sheet.open ? sheet : tray;
        const same =
          previous === modal && parent.querySelector('[data-do="' + el.dataset.do + '"]:enabled');
        (
          same ||
          parent.querySelector('button:enabled:not([data-do=close])') ||
          parent.querySelector('button')
        )?.focus();
      }
    } catch (error) {
      console.error(error);
      toast('Could not do that. Please try again.');
    } finally {
      busy = false;
    }
  });
}
start().catch((error) => {
  console.error(error);
  tray.innerHTML =
    '<div><h2>Could not open your room</h2><p>Your save was left untouched. Try reloading in the latest version.</p></div>';
});
