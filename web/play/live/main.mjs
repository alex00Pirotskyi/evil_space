import {
  createWorld,
  resale,
  STEP,
  clock,
  weather,
  day,
  tick,
  at,
  tile,
  desks,
  order,
  jobTitle,
  cancelJobs,
  catalog,
  wet,
  profiles,
  assign,
  occupant,
  wantsCoffee,
  serveCoffee,
  label,
} from './sim.mjs';
import { makeBadges, updateBadges, roster, refreshRoster } from './roster.mjs';
import { planMeeting, demoRoom, resumeRoom, restorePower } from './community.mjs';
import { hire } from './host.mjs';
import { mountCircuit } from './circuit.mjs';
import { drawPerson } from './actors.mjs';
import { drawProp } from './props.mjs';
import { paint, loadBay } from './world.mjs';
import { openStore } from '../core/store.mjs';
import { icon } from '../art/icons.mjs';

const $ = (q) => document.querySelector(q);
const button = (action, title, style = 'gold', attr = '') =>
  '<button data-action="' + action + '" class="' + style + '" ' + attr + '>' + title + '</button>';
const ctrl = (name) => $('[data-action="' + name + '"]');
const cash = (n) => n.toLocaleString('en-US') + (n ? 'k' : '');
const room = $('#room'),
  ctx = room.getContext('2d'),
  port = $('#port'),
  panel = $('#panel'),
  dialog = $('dialog');
const ui = {
  panel: '',
  mode: '',
  source: -1,
  kind: '',
  hover: -1,
  catUntil: 0,
  guest: null,
  lite: matchMedia('(prefers-reduced-motion:reduce)').matches,
};
let home = null;
let s,
  store,
  rev,
  saving = false,
  pending = false,
  blocked = false,
  paused = false,
  speed = 1,
  drag,
  zoom = 0,
  pan = 0;
let accum = 0,
  previous = 0,
  lastDraw = 0,
  lastSave = 0,
  lastTone = 0,
  infoTimer;
let brewTarget = null,
  brewStart = 0,
  focusCell = 8,
  portraitName = '';
let audio,
  volume,
  sound = false;
const html = (id, value) => {
  const e = $(id);
  if (e.textContent !== String(value)) e.textContent = value;
};
const svg = (path) =>
  '<svg viewBox="0 0 20 20" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">' +
  path +
  '</svg>';
const pauseIcon = svg('<path d="M4 3h4v14H4zM12 3h4v14h-4z"/>');
const playIcon = svg('<path d="M5 2h2v2h3v2h3v2h3v4h-3v2h-3v2H7v2H5z"/>');
const clouds = svg(
  '<path fill="#91b5dd" d="M2 10V7h2V5h3V3h6v2h2v2h3v5H2z"/><path fill="#fdf7ed" d="M2 7h2V5h3V3h6v2h-2v1H7v1H5v2H2z"/><path fill="#6bddf6" d="M4 14h2v3H4zM9 15h2v4H9zM14 14h2v3h-2z"/>',
);
const sym = {
  build: icon('hammer'),
  style: icon('paint'),
  move: svg('<path d="M10 0l4 5h-3v4h4V6l5 4-5 4v-3h-4v4h3l-4 5-4-5h3v-4H5v3l-5-4 5-4v3h4V5H6z"/>'),
  people: svg(
    '<path d="M2 6h1V4h6v2h1v5H9v1H8v1h3v1h2v5H0v-5h2v-1h2v-1H3v-1H2zM11 3h1V2h5v2h1v6h-2v2h3v1h1v5h-6v-5h-2v-2h1V9h-2z"/><path fill="#ffbe7d" d="M4 7h4v4H4zM13 5h3v4h-3z"/><path fill="#29bcac" d="M2 15h8v2H2z"/><path fill="#ee8571" d="M14 13h4v3h-4z"/>',
  ),
};
for (const id in sym) ctrl(id).querySelector('i').innerHTML = sym[id];
ctrl('menu').innerHTML = icon('settings');
ctrl('cancel').innerHTML = icon('close');
ctrl('sound').innerHTML = icon('muted');
$('#coin').innerHTML = icon('coin');
loadBay('rain');

function tell(text) {
  clearTimeout(infoTimer);
  html('#info', text);
  infoTimer = setTimeout(() => html('#info', ''), 2800);
}
function audioToggle() {
  try {
    if (!audio) {
      audio = new AudioContext();
      const rain = audio.createBufferSource(),
        low = audio.createBiquadFilter();
      const b = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate),
        data = b.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
      rain.buffer = b;
      rain.loop = true;
      low.type = 'lowpass';
      low.frequency.value = 1250;
      volume = audio.createGain();
      volume.gain.value = 0;
      rain.connect(low).connect(volume).connect(audio.destination);
      rain.start();
    }
    sound = !sound;
    if (sound) audio.resume().catch(() => {});
    ctrl('sound').innerHTML = icon(sound ? 'sound' : 'muted');
    ctrl('sound').setAttribute('aria-label', sound ? 'Mute sound' : 'Enable sound');
    if (!sound) volume.gain.value = 0;
  } catch {
    tell('Sound is unavailable in this browser.');
  }
}
function tone(pay = false) {
  if (!sound || !audio) return;
  const a = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  a.type = pay ? 'sine' : 'triangle';
  a.frequency.value = pay ? 1080 : 348;
  a.frequency.exponentialRampToValueAtTime(pay ? 1560 : 110, t + 0.06);
  gain.gain.value = 0.065;
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
  a.connect(gain).connect(audio.destination);
  a.start();
  a.stop(t + 0.2);
}
function layout() {
  const w = port.clientWidth,
    h = port.clientHeight;
  const mobile = w <= 800 && h > w;
  const base = mobile
    ? Math.min(1.49 * w, Math.max(w, 1.46 * (h - 238)))
    : Math.min(2.16 * h, Math.max(w, 1.5 * h));
  const width = base * (1 + zoom * 0.25);
  const height =
    (mobile
      ? Math.min(Math.max(base / 1.5, h - 252), base * 0.84)
      : Math.max(h, Math.min(base / 1.5, h * 1.13))) *
    (1 + zoom * 0.17);
  const max = Math.max(0, (width - w) / 2);
  pan = Math.max(-max, Math.min(max, pan));
  // On wide screens the floor stays visible between the time and command bars.
  const cy = mobile ? (h - 45) / 2 : h * 0.5 + Math.min(33, 0.035 * h);
  room.style.width = width + 'px';
  room.style.height = height + 'px';
  room.style.left = (w - width) / 2 + pan + 'px';
  room.style.top = cy - height * 0.535 + 'px';
  ctrl('zoomIn').disabled = zoom >= 2;
  ctrl('zoomOut').disabled = zoom <= 0;
}
function setZoom(change) {
  zoom = Math.min(2, Math.max(0, zoom + change));
  if (!zoom) pan = 0;
  layout();
}
new ResizeObserver(layout).observe(port);
function controls() {
  ctrl('speed').textContent = speed + 'x';
  ctrl('pause').innerHTML = paused ? playIcon : pauseIcon;
  ctrl('pause').setAttribute('aria-label', paused ? 'Play' : 'Pause');
  $('#paused').hidden = !paused;
}
function portrait(name) {
  if (name === portraitName) return;
  portraitName = name;
  const c = $('#avatar').getContext('2d');
  c.clearRect(0, 0, 100, 100);
  c.save();
  c.translate(50, name === 'Miso' ? 120 : 151);
  c.scale(name === 'Miso' ? 2.4 : 1.65, name === 'Miso' ? 2.4 : 1.65);
  drawPerson(c, { name, x: 0, y: 0, phase: 'idle', dir: 'down' }, 0);
  c.restore();
}
function objective() {
  const guest = s.guests.find((g) => g.id === ui.guest);
  let title,
    body,
    avatar = 'Alex';
  const job = s.jobs[0],
    door = s.items.find((o) => o.kind === 'door');
  if (ui.mode === 'salvage') {
    title = 'Place Desk 01';
    body = 'Pick a green spot. Linh loves the window.';
  } else if (ui.mode === 'relocate') {
    title = 'Move furniture';
    body = 'Tap a desk, plant or appliance, then a new spot.';
  } else if (ui.mode === 'move' || ui.mode === 'buy') {
    title = (ui.mode === 'move' ? 'Move ' : 'Place ') + catalog[ui.kind].name;
    body = 'Pick a green spot on the floor.';
  } else if (ui.mode === 'assign' && guest) {
    title = 'Seat ' + guest.name;
    avatar = guest.name;
    body = profiles[guest.name].tip;
  } else if (job) {
    title = jobTitle(job);
    body = job.collecting
      ? 'Picking up at ' + label(job.cell)
      : job.carrying && !job.progress
        ? 'Carrying to ' + label(job.dest)
        : job.progress > 0
          ? 'Working at ' +
            label(job.dest) +
            ' · ' +
            Math.ceil((job.progress / job.duration) * 100) +
            '%'
          : 'Walking to ' + label(job.dest);
  } else if (door) {
    title = 'Your first desk';
    body = 'Drag the teal door onto a dry spot to build a desk.';
  } else if (!s.visits) {
    title = 'Your first customer';
    avatar = 'Linh';
    body = 'Linh pays 50k after work. Tap rubble to clear it while you wait.';
  } else if (s.power) {
    title = 'Storm outage';
    avatar = 'Mai';
    body = 'Work has slowed. Fix the circuit for up to 65k or wait for power to return.';
  } else if (home && !s.host) {
    title = 'Meet your barista';
    avatar = 'An';
    body = 'Open Guests, then Staff to hire An. Your own room stays paused.';
  } else if (!s.roof) {
    title = 'Stop the leaks';
    body = 'Build a roof patch for 50k or mop puddles by tapping them.';
  } else if (desks(s).length < 2) {
    title = 'Make room for two';
    body =
      s.cash >= 110
        ? 'Open Build and place a desk for the next guest.'
        : 'Clear debris and save 110k for another desk.';
  } else if (!s.items.some((o) => o.kind === 'router')) {
    title = 'Get Mai online';
    avatar = 'Mai';
    body = 'Build a router within two tiles of a desk.';
  } else if (!s.items.some((o) => o.kind === 'coffee')) {
    title = 'Coffee break';
    avatar = 'Max';
    body = 'Build a coffee bar for 155k to start serving drinks.';
  } else if (!s.items.some((o) => o.kind === 'sofa')) {
    title = 'Bring people together';
    avatar = 'Linh';
    body = 'Build a sofa for 135k. Three chats start a project worth 120k.';
  } else if (!s.items.some((o) => o.kind === 'snacks')) {
    title = 'Lunch rush';
    avatar = 'Mai';
    body = 'A 95k snack stand lets hungry guests grab lunch and adds 20k to their pass.';
  } else if (!s.host && s.guests.some((g) => wantsCoffee(s, g))) {
    title = 'Fresh coffee';
    body = 'Tap the bar to brew or hire An under Guests / Staff.';
  } else if (!s.items.some((o) => o.kind === 'booth')) {
    title = 'A private call';
    avatar = 'Max';
    body = 'Save 220k for a booth so Max can work in peace.';
  } else if (s.projects.length < 3) {
    title = 'Community projects';
    avatar = 'Linh';
    body =
      s.projects.length + ' of 3 launched. Tap the sofa to check friendships or introduce two regulars.';
  } else {
    title = 'A place of their own';
    avatar = 'Miso';
    body = s.visits + ' passes sold · ' + s.streak + ' happy visits in a row.';
  }
  if (blocked) {
    title = 'Save changed';
    body = 'Reload to continue.';
  }
  if (!home && !store.persistent) body = 'Session only · ' + body;
  html('#objective', title);
  html('#detail', body);
  portrait(avatar);
  $('#back').hidden = !ui.mode;
  const value = ui.mode === 'move' ? resale(s, ui.source) : 0;
  ctrl('sell').hidden = !value;
  if (value) html('[data-action=sell]', 'Sell +' + cash(value));
  const count = s.jobs.length;
  if ($('#tasks').dataset.count !== String(count)) {
    $('#tasks').dataset.count = count;
    $('#tasks').innerHTML = count
      ? button('stop', icon('close') + 'Cancel ' + count + (count === 1 ? ' task' : ' tasks'), 'dark')
      : '';
  }
}
function status() {
  html('#time', clock(s));
  html('#day', 'Day ' + day(s));
  html('#cash', cash(s.cash));
  const sky = weather(s) > 0.1 ? 'rain' : 'sun';
  if ($('#sky').dataset.weather !== sky) {
    $('#sky').dataset.weather = sky;
    $('#sky').innerHTML = sky === 'sun' ? icon('sun') : clouds;
  }
  objective();
  updateBadges($('#badges'), s);
  ctrl('repair').hidden = !s.power;
  if (s.power) html('[data-action=repair]', 'Fix power · ' + Math.ceil(s.power.left) + 's');
  if (ui.panel === 'people') refreshRoster(panel, s);
  if (ui.panel === 'build') prices();
  if (
    ui.mode === 'assign' &&
    !s.guests.some((g) => g.id === ui.guest && ['work', 'waiting', 'seating'].includes(g.stage))
  )
    cancel();
  if (volume)
    volume.gain.setTargetAtTime(
      sound && !paused && !document.hidden && !dialog.open ? weather(s) * 0.082 : 0,
      audio.currentTime,
      0.12,
    );
}
function shell(title, body) {
  return (
    '<div class="head"><h2 id="title">' +
    title +
    '</h2>' +
    button('close', icon('close'), 'dark', 'aria-label="Close"') +
    '</div>' +
    body
  );
}
function show(name, title, body) {
  ui.panel = name;
  panel.innerHTML = shell(title, body).replace('id="title"', 'id="panelTitle"');
  panel.hidden = false;
  panel.scrollTop = 0;
}
function modal(title, body) {
  panel.hidden = true;
  ui.panel = '';
  dialog.innerHTML = shell(title, body);
  dialog.showModal();
}
function cancel() {
  ui.mode = '';
  ui.panel = '';
  ui.source = -1;
  ui.kind = '';
  ui.guest = null;
  ui.hover = -1;
  panel.hidden = true;
  brewTarget = null;
  if (dialog.open) dialog.close();
}
function choose(mode, source = -1, kind = '') {
  cancel();
  ui.mode = mode;
  ui.source = source;
  ui.kind = kind;
  ui.hover = -1;
}
function prices() {
  for (const el of panel.querySelectorAll('[data-item]')) {
    const id = el.dataset.item,
      owned =
        id === 'roof'
          ? s.roof
          : ['coffee', 'sofa', 'snacks'].includes(id) && s.items.some((o) => o.kind === id);
    const queued = s.jobs.some((j) => j.kind === id || j.type === id);
    el.disabled = owned || queued || s.cash < catalog[id].price;
    const price = owned ? 'Installed' : queued ? 'Queued' : cash(catalog[id].price);
    const label = el.querySelector('strong');
    if (label.textContent !== price) label.textContent = price;
  }
}
function build() {
  const choices = Object.entries(catalog).map(([id, item]) =>
    button(
      'buy:' + id,
      '<canvas width="170" height="114" aria-hidden="true"></canvas>' +
        item.name +
        '<strong></strong><small>' +
        item.info +
        '</small>',
      '',
      'data-item="' + id + '"',
    ),
  );
  show('build', 'Build & repair', '<div id="stock">' + choices.join('') + '</div>');
  for (const el of panel.querySelectorAll('[data-item]')) {
    const c = el.querySelector('canvas').getContext('2d'),
      id = el.dataset.item;
    if (id === 'roof') {
      drawProp(c, 'toolbox', 70, 64);
      drawProp(c, 'bucket', 124, 71);
    } else drawProp(c, id, 85, 58, { finish: s.finish });
  }
  prices();
}
function people(tab = 'Guests', focus = '') {
  roster(panel, show, tab, focus);
  refreshRoster(panel, s);
}
function inspect(n) {
  cancel();
  people(n === 'An' ? 'Staff' : 'Guests', n);
}
const row = (a, b) => '<div class="item"><span>' + a + '</span><strong>' + b + '</strong></div>';
function repair() {
  if (!s.power) return;
  const seed = s.power.seed;
  cancel();
  modal(
    'Restore power',
    '<div id="circuit"></div><p class="bonus">Earn 45k for a repair or 65k at the target. The clock is paused.</p>',
  );
  mountCircuit($('#circuit'), seed, ({ moves, par }) => {
    const reward = restorePower(s, seed, moves, par);
    if (!reward) return;
    tone(true);
    checkpoint();
    dialog.querySelector('.bonus').textContent =
      'Power restored in ' + moves + ' moves. You earned ' + reward + 'k!';
    dialog.querySelector('.circuit .tools').innerHTML = button('close', 'Back to work');
    dialog.querySelector('.circuit .tip').textContent = 'Power restored! +' + reward + 'k';
    dialog.querySelector('.tools button').focus();
  });
}
function toggleDemo(save = true) {
  cancel();
  clearTimeout(infoTimer);
  html('#info', '');
  ui.catUntil = 0;
  if (home) {
    ({ s, paused, speed, pan, zoom, lastSave, accum } = home);
    home = null;
    if (location.hash === '#demo') location.hash = '';
  } else {
    if (save) checkpoint();
    home = { s, paused, speed, pan, zoom, lastSave, accum };
    s = demoRoom();
    speed = 1;
    pan = zoom = accum = lastSave = 0;
    paused = false;
  }
  $('#brand').classList.toggle('demo', !!home);
  ctrl('exitDemo').hidden = !home;
  previous = 0;
  layout();
  controls();
  status();
  paint(ctx, s, ui);
}
function style() {
  const opts = (values, key) =>
    '<div class="row">' +
    Object.entries(values)
      .map(([v, color]) =>
        button(
          key + ':' + v,
          '<i class="swatch" style="--swatch:' + color + '"></i>' + v,
          'light',
          'aria-pressed="' + (s[key] === v) + '"',
        ),
      )
      .join('') +
    '</div>';
  show(
    'style',
    'Room style',
    '<h3>Desk finish</h3>' +
      opts({ teal: '#248c8c', oak: '#c36c31', charcoal: '#444054' }, 'finish') +
      '<p>Floor rug</p>' +
      opts({ bare: '#f8ca80', coral: '#af4651', lagoon: '#217875' }, 'rug') +
      '<p>Change the look any time for free.</p>',
  );
}
function ledger() {
  modal(
    'Day ' + day(s) + ' · ' + cash(s.cash),
    row('Visits', s.visits) +
      row('Today’s pass income', cash(s.today)) +
      row('Yesterday', cash(s.yesterday)) +
      '<p>Recent activity</p>' +
      (s.ledger
        .map((e) => row(e.time + ' · ' + e.title, (e.amount > 0 ? '+' : '') + cash(e.amount)))
        .join('') || '<p>No payments yet. Reuse the old door to start for free.</p>'),
  );
}
function menu() {
  const classic =
    location.protocol === 'file:'
      ? ''
      : '<div class="row"><a class="light" href="./classic.html">Original chapter</a></div>';
  modal(
    'Room controls',
    '<div class="row">' +
      (home ? button('demo', 'Return to my room') : button('demo', 'Try a busy room')) +
      '</div>' +
      '<p>' +
      (home
        ? 'You’re in a temporary demo. Exit to resume your room.'
        : 'The demo starts with a furnished room. Your own game stays paused.') +
      '</p>' +
      '<p>Tap the door and choose a green tile, or drag it. Tap rubble to salvage it, water to mop it and empty floor to send Alex there.</p>' +
      '<p>Guests choose seats and pay on their own. Tap portraits for food and energy. Low needs slow work. Tap the sofa for projects, or open Guests to hire staff.</p>' +
      '<p>Space pauses. Arrows and Enter select floor tiles. Drag empty floor to pan when zoomed. Esc cancels.</p>' +
      '<p>' +
      (home
        ? 'Demo progress is temporary.'
        : store.persistent
          ? 'Saved on this browser. The simulation stops while you’re away.'
          : 'Temporary session. Browser storage is disabled.') +
      '</p>' +
      '<div class="row">' +
      button('lite', ui.lite ? 'Show rain' : 'Hide rain', 'light') +
      (home ? '' : button('restart', 'New game', 'light')) +
      '</div>' +
      classic +
      '<div class="row">' +
      button('close', 'Resume') +
      '</div>',
  );
}
function customer(g) {
  if (!g) return;
  if (wantsCoffee(s, g)) return brew(g);
  if (['lounge', 'lunch'].includes(g.stage)) return inspect(g.name);
  if (g.stage === 'break') return tell(g.name + ' is enjoying a coffee.');
  if (!['seating', 'work', 'waiting'].includes(g.stage))
    return tell(
      g.name +
        ' · ' +
        (g.stage === 'arrive' || g.stage === 'enter' ? 'Walking in' : 'See you tomorrow!'),
    );
  choose('assign');
  ui.guest = g.id;
  tell(g.name + ' wants ' + profiles[g.name].want.toLowerCase() + '. Choose a free desk.');
}
function brew(g) {
  if (!g) return tell('No orders yet. Look for a coffee bubble.');
  cancel();
  brewTarget = g.id;
  brewStart = performance.now();
  show(
    'coffee',
    g.name + '’s coffee',
    '<p>Stop the pour in the green zone for a 35k tip. Any cup adds at least 15k to the pass.</p><div id="meter"><div id="needle"></div></div><div class="row">' +
      button('pour', 'Stop pour') +
      button('regular', 'Quick cup', 'light') +
      '</div>',
  );
}
const needle = (now) => 0.5 - 0.49 * Math.cos((now - brewStart) / 320);

async function checkpoint() {
  if (blocked || !store.persistent || home) return;
  if (saving) {
    pending = true;
    return;
  }
  saving = true;
  try {
    do {
      pending = false;
      const id = 'snapshot-' + rev;
      ({ revision: rev } = await store.commit(rev, home?.s || s, id));
    } while (pending);
  } catch (error) {
    blocked = true;
    paused = true;
    cancel();
    controls();
    modal(
      'Save interrupted',
      '<p>' +
        (error.code === 'STALE'
          ? 'A newer save exists in another tab.'
          : 'Your last checkpoint is safe. Browser storage could not be updated.') +
        '</p>' +
        button('reload', 'Reload saved room'),
    );
    dialog.querySelector('[data-action=close]').hidden = true;
  } finally {
    saving = false;
  }
}
function add(type, cell, dest = cell, kind = '') {
  const problem = order(s, type, cell, dest, kind);
  if (problem) return tell(problem);
  cancel();
  tone();
  checkpoint();
  if (paused) tell('Queued. Press play to start.');
}
function tap(pos, point) {
  if (ui.mode === 'assign') {
    const g = s.guests.find((a) => a.id === ui.guest);
    if (!g) {
      cancel();
      return;
    }
    const msg = assign(s, g, pos);
    if (msg) return tell(msg);
    cancel();
    checkpoint();
    return;
  }
  if (ui.mode === 'buy') return add('buy', pos, pos, ui.kind);
  if (ui.mode === 'move' || ui.mode === 'salvage') return add(ui.mode, ui.source, pos);
  const obj = at(s, pos);
  if (ui.mode === 'relocate') {
    if (!obj || ['door', 'rubble'].includes(obj.kind)) return tell('Pick a piece of furniture.');
    return choose('move', pos, obj.kind);
  }
  if (obj?.kind === 'door') return choose('salvage', pos, 'desk');
  if (obj?.kind === 'rubble') return add('clear', pos);
  if (obj?.kind === 'sofa') return people('Projects');
  if (obj?.kind === 'snacks') return people();
  if (obj?.kind === 'coffee')
    return brew(
      s.guests.find((g) => g.stage === 'break' && wantsCoffee(s, g)) ||
        s.guests.find((g) => wantsCoffee(s, g)),
    );
  if (wet(s, pos)) return add('mop', pos);
  if (point) {
    const near = (a) => Math.abs(a.x - point.x) < 42 && point.y < a.y + 15 && point.y > a.y - 119;
    if (s.host && near(s.host)) return inspect('An');
    if (near(s.cat)) {
      ui.catUntil = s.t + 1.8;
      tone();
      return;
    }
    const guest = s.guests.find(near);
    if (guest) return customer(guest);
  }
  if (occupant(s, pos)) return customer(occupant(s, pos));
  if (obj) return choose('move', pos, obj.kind);
  if (pos >= 0) return add('walk', pos);
}
function action(id, arg) {
  if (blocked && id !== 'reload') return;
  if (['build', 'style', 'people'].includes(id)) {
    const isOpen = ui.panel === id;
    cancel();
    if (!isOpen) ({ build, style, people })[id]();
    return;
  }
  switch (id) {
    case 'demo':
    case 'exitDemo':
      toggleDemo();
      break;
    case 'repair':
      repair();
      break;
    case 'inspect':
      inspect(arg);
      break;
    case 'tab':
      people(arg);
      break;
    case 'hire': {
      const error = hire(s);
      if (error) return tell(error);
      cancel();
      tone();
      checkpoint();
      break;
    }
    case 'intro': {
      const error = planMeeting(s, Number(arg));
      if (error) return tell(error);
      if (!s.chat || s.invite !== null) people('Projects');
      else cancel();
      tone();
      checkpoint();
      break;
    }
    case 'pause':
      paused = !paused;
      controls();
      checkpoint();
      break;
    case 'speed':
      speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
      controls();
      break;
    case 'zoomIn':
      setZoom(1);
      break;
    case 'zoomOut':
      setZoom(-1);
      break;
    case 'sound':
      audioToggle();
      break;
    case 'cancel':
    case 'close':
      cancel();
      break;
    case 'menu':
      cancel();
      menu();
      break;
    case 'lite':
      ui.lite = !ui.lite;
      cancel();
      break;
    case 'coins':
      cancel();
      ledger();
      break;
    case 'sell':
      if (ui.mode === 'move' && resale(s, ui.source)) add('sell', ui.source);
      break;
    case 'stop':
      cancelJobs(s);
      cancel();
      checkpoint();
      break;
    case 'move':
      if (ui.mode) cancel();
      else choose('relocate');
      break;
    case 'guest':
      customer(s.guests.find((a) => a.name === arg));
      break;
    case 'buy':
      if (arg === 'roof') return add('roof', 4);
      choose('buy', -1, arg);
      break;
    case 'finish':
    case 'rug':
      s[id] = arg;
      style();
      checkpoint();
      break;
    case 'restart':
      cancel();
      modal(
        'Start from zero?',
        '<p>This replaces the live room and its earnings. Your original chapter is separate.</p><div class="row">' +
          button('close', 'Cancel', 'light') +
          button('reset', 'Start over') +
          '</div>',
      );
      break;
    case 'reset':
      s = createWorld();
      paused = false;
      speed = 1;
      accum = 0;
      lastSave = 0;
      zoom = 0;
      pan = 0;
      layout();
      cancel();
      controls();
      checkpoint();
      break;
    case 'reload':
      location.reload();
      break;
    case 'pour':
    case 'regular': {
      const hit = id === 'pour' && Math.abs(needle(performance.now()) - 0.5) < 0.15;
      if (serveCoffee(s, brewTarget, hit)) {
        tone(true);
        checkpoint();
      } else tell('That guest has finished working.');
      cancel();
      break;
    }
  }
}

function coords(e) {
  const b = room.getBoundingClientRect();
  const x = ((e.clientX - b.left) / b.width) * 1536,
    y = ((e.clientY - b.top) / b.height) * 1024;
  return { x, y, pos: tile(x, y) };
}
function events() {
  document.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-action]');
    if (!hit) return;
    const [id, arg] = hit.dataset.action.split(':');
    action(id, arg);
    status();
  });
  dialog.addEventListener('cancel', (e) => {
    if (blocked) e.preventDefault();
    else cancel();
  });
  room.onpointerdown = (e) => {
    if (blocked || !e.isPrimary || e.button !== 0) return;
    const p = coords(e);
    if (ui.panel) {
      cancel();
      return;
    }
    drag = { ...p, startX: e.clientX, startY: e.clientY, pan, kind: at(s, p.pos)?.kind };
    room.setPointerCapture(e.pointerId);
  };
  room.onpointermove = (e) => {
    const p = coords(e);
    ui.hover = p.pos;
    if (!drag || !e.isPrimary) return;
    if (!drag.started && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 7) {
      drag.started = true;
      if (!ui.mode || ui.mode === 'relocate') {
        if (drag.kind && drag.kind !== 'rubble') {
          choose(
            drag.kind === 'door' ? 'salvage' : 'move',
            drag.pos,
            drag.kind === 'door' ? 'desk' : drag.kind,
          );
        } else drag.panning = true;
      }
    }
    if (drag.panning) {
      pan = drag.pan + e.clientX - drag.startX;
      layout();
    }
  };
  room.onpointerup = (e) => {
    if (!drag || !e.isPrimary) return;
    const p = coords(e);
    if (!drag.panning) tap(p.pos, p);
    drag = null;
    ui.hover = -1;
    status();
  };
  room.onpointerleave = () => {
    ui.hover = -1;
  };
  room.onpointercancel = () => {
    drag = null;
    ui.hover = -1;
  };
  document.addEventListener('keydown', (e) => {
    if (blocked || dialog.open) return;
    if (e.key === 'Escape') {
      cancel();
      return;
    }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      action('pause');
      return;
    }
    if (e.target !== room) return;
    const delta = { ArrowUp: -6, ArrowDown: 6, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (delta) {
      e.preventDefault();
      focusCell = Math.max(0, Math.min(17, focusCell + delta));
      ui.hover = focusCell;
      html('#events', label(focusCell) + ' ' + (at(s, focusCell)?.kind || 'open floor'));
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      tap(focusCell);
      status();
    }
  });
  document.addEventListener('visibilitychange', () => {
    previous = 0;
    accum = 0;
    if (document.hidden) {
      if (volume) volume.gain.value = 0;
      checkpoint();
    }
  });
  window.addEventListener('pagehide', checkpoint);
}
function frame(now) {
  const elapsed = previous ? Math.min((now - previous) / 1000, 0.2) : 0;
  previous = now;
  if (!paused && !blocked && !document.hidden && !dialog.open && ui.panel !== 'coffee') {
    accum += speed * elapsed;
    const balance = s.cash,
      jobs = s.jobs.length;
    while (accum >= STEP) {
      tick(s);
      accum -= STEP;
    }
    if (s.cash > balance && now - lastTone > 250) {
      tone(true);
      lastTone = now;
    }
    if (s.t - lastSave > 4 || s.cash !== balance || jobs !== s.jobs.length) {
      lastSave = s.t;
      checkpoint();
    }
  }
  if (ui.panel === 'coffee') {
    if (!s.guests.some((g) => g.id === brewTarget && wantsCoffee(s, g))) {
      cancel();
      tell('That guest finished work.');
    } else $('#needle').style.left = needle(now) * 98 + '%';
  }
  // Render at 30 fps even when time runs faster. Browser throttling never grants money.
  if (now - lastDraw > (paused || dialog.open ? 80 : 31)) {
    lastDraw = now;
    status();
    paint(ctx, s, ui);
  }
  requestAnimationFrame(frame);
}
async function start() {
  store = await openStore('evil-space-live-room', { snapshot: true });
  const previous = await store.load();
  rev = previous.revision;
  s = resumeRoom(previous.state);
  makeBadges($('#badges'));
  controls();
  layout();
  events();
  status();
  if (location.hash === '#demo') toggleDemo(false);
  requestAnimationFrame(frame);
}
start().catch((e) => {
  console.error(e);
  html('#objective', 'Cannot load room');
  html('#detail', 'Your save was preserved. Reload to try again.');
});
