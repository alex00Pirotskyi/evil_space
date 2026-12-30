// Portraits on the floor HUD and in the inspector use the same pixel art as the actors.
import { drawPerson } from './actors.mjs';
import { desks, comfort, GIFT_VISITS, names, profiles, wantsCoffee } from './sim.mjs';
import { PROJECTS, PROJECT_BONUS, amenity, pairsReady } from './community.mjs';
import { WAGE, SHIFT } from './host.mjs';

const colors = { Linh: '#ffc552', Mai: '#a994ea', Max: '#6ecac4', An: '#fa907a' };
const face = (n) =>
  '<canvas class="face" data-face="' +
  n +
  '" width="96" height="96" aria-hidden="true" style="background:' +
  colors[n] +
  '"></canvas>';
const member = (s, n) => s.guests.find((g) => g.name === n);
const tabs = ['Guests', 'Projects', 'Staff'];
function faces(root) {
  for (const canvas of root.querySelectorAll('canvas[data-face]')) {
    const c = canvas.getContext('2d');
    c.translate(48, 145);
    c.scale(1.63, 1.63);
    drawPerson(c, { name: canvas.dataset.face, dir: 'down', x: 0, y: 0 }, 0);
  }
}
const set = (node, v) => {
  if (node.textContent !== v) node.textContent = v;
};
function level(el, n) {
  const value = Math.ceil(n);
  if (el.value !== value) el.value = value;
  el.dataset.low = String(n < 30);
}
const clockLabel = (seconds) => Math.max(0, Math.ceil(seconds)) + 's';
const status = (s, g) => {
  if (!g) return 'Out of office';
  if (wantsCoffee(s, g)) return 'Wants coffee';
  switch (g.stage) {
    case 'arrive':
    case 'enter':
      return 'On the way';
    case 'waiting':
      return 'Waiting for a desk';
    case 'work':
      return (
        comfort(s, g).problem ||
        (g.sip > 0 ? 'Drinking coffee' : g.food < 30 ? 'Hungry' : g.energy < 30 ? 'Tired' : 'Focused')
      );
    case 'seating':
      return 'Heading to desk';
    case 'lounge':
      return !g.arrived ? 'Off to the sofa' : s.chat ? 'Chatting' : 'Resting';
    case 'lunch':
      return 'Lunch break';
    case 'break':
      return 'Coffee break';
    default:
      return 'Heading out';
  }
};
export function makeBadges(root) {
  root.innerHTML = [...names, 'An']
    .map(
      (n) =>
        '<button class="dark" data-action="inspect:' +
        n +
        '" hidden>' +
        face(n) +
        '<progress max="100" value="100"></progress></button>',
    )
    .join('');
  faces(root);
}
export function updateBadges(root, s) {
  for (const b of root.children) {
    const n = b.firstElementChild.dataset.face,
      h = n === 'An',
      a = h ? s.host : member(s, n);
    b.hidden = !a || (!h && a.seat === null);
    if (b.hidden) continue;
    const title = n + ' · ' + (h ? a.activity : status(s, a));
    if (b.title !== title) {
      b.title = title;
      b.setAttribute('aria-label', title);
    }
    level(
      b.lastElementChild,
      h ? (Math.max(0, a.until - s.t) * 100) / SHIFT : Math.min(a.food, a.energy),
    );
  }
}

function guestCards() {
  return names
    .map(
      (n) =>
        '<article class="regular" data-name="' +
        n +
        '"><div class="person">' +
        face(n) +
        '<div><h3>' +
        n +
        ' <small>' +
        profiles[n].job +
        '</small></h3><span id="g' +
        n +
        '"></span></div>' +
        '<button class="gold" data-action="guest:' +
        n +
        '" data-person="' +
        n +
        '">Seat</button></div>' +
        '<div class="needs"><label>Energy <progress max="100"></progress></label><label>Food <progress max="100"></progress></label></div>' +
        '<p>' +
        profiles[n].tip +
        '</p><div class="reward" id="g' +
        n +
        'Gift"></div></article>',
    )
    .join('');
}
function projects() {
  return (
    '<p id="socialNote"></p>' +
    PROJECTS.map(
      ({ pair, title }, i) =>
        '<article class="regular project" data-project="' +
        i +
        '"><div class="person">' +
        '<div class="pair">' +
        pair.map(face).join('') +
        '</div><div><h3>' +
        title +
        '</h3><span>' +
        pair.join(' + ') +
        '</span></div></div>' +
        '<div class="bond"><div class="hearts">' +
        [0, 1, 2].map(() => '<i></i>').join('') +
        '</div><button class="gold" data-action="intro:' +
        i +
        '">Introduce</button></div></article>',
    ).join('') +
    '<p>Each chat adds a heart. At three hearts, the pair launches their project and pays ' +
    PROJECT_BONUS +
    'k. Friends keep meeting to recharge.</p>'
  );
}
function staff() {
  return (
    '<article class="regular crew"><div class="person">' +
    face('An') +
    '<div><h3>An <small>Barista</small></h3><span id="anActivity"></span></div></div>' +
    '<progress id="shiftLeft" max="' +
    SHIFT +
    '"></progress><p id="shiftText"></p><button class="gold" data-action="hire">Hire for ' +
    WAGE +
    'k</button></article>' +
    '<p>One prepaid shift lasts ' +
    SHIFT +
    ' game seconds. An walks to the bar and makes coffee automatically. Five paid cups at 15k each cover the wage.</p><p>You can still take an order and aim for a perfect 35k pour. Shifts never renew automatically.</p>'
  );
}
export function roster(root, show, tab, focus) {
  const nav =
    '<nav class="crewNav" aria-label="People and projects">' +
    tabs
      .map(
        (t) =>
          '<button class="light" data-action="tab:' +
          t +
          '" aria-pressed="' +
          (tab === t) +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</nav>';
  show(
    'people',
    'Community',
    nav +
      (tab === 'Staff'
        ? staff()
        : tab === 'Projects'
          ? projects()
          : guestCards() +
            '<p>Low food or energy slows work. Coffee, lunch and time on the sofa help guests finish sooner.</p>'),
  );
  root.dataset.tab = tab;
  faces(root);
  if (names.includes(focus)) {
    const card = root.querySelector('[data-name="' + focus + '"]');
    card.classList.add('selected');
    card.parentNode.insertBefore(card, root.querySelector('article'));
  }
}
export function refreshRoster(panel, s) {
  const $ = (q) => panel.querySelector(q);
  switch (panel.dataset.tab) {
    case 'Guests':
      for (const n of names) {
        const g = member(s, n);
        const count = s.stamps[n];
        set(
          $('#g' + n),
          status(s, g) + ' · ' + count + (count === 1 ? ' happy visit' : ' happy visits'),
        );
        set(
          $('#g' + n + 'Gift'),
          profiles[n].gift +
            (count >= GIFT_VISITS ? ' · Gift received' : ' · ' + count + '/' + GIFT_VISITS),
        );
        const el = $('[data-person="' + n + '"]');
        const brew = g && wantsCoffee(s, g);
        el.disabled = !g || (!brew && !['waiting', 'seating', 'work'].includes(g.stage));
        set(el, brew ? 'Brew' : 'Seat');
        const needs = $('[data-name="' + n + '"] .needs');
        needs.hidden = !g || ['gone', 'leaving', 'exit'].includes(g.stage);
        if (!needs.hidden) {
          const [energy, food] = needs.querySelectorAll('progress');
          level(energy, g.energy);
          level(food, g.food);
        }
      }
      break;
    case 'Projects': {
      const free = pairsReady(s);
      const built = amenity(s, 'sofa');
      const busy = s.guests.some((g) => g.stage === 'lounge');
      const enough = desks(s).length >= 2;
      set(
        $('#socialNote'),
        !built
          ? 'Build a sofa to bring people together.'
          : !enough
            ? 'Add a second seat so people can work together.'
            : s.invite !== null
              ? 'Next up · ' +
                PROJECTS[s.invite].pair.join(' and ') +
                '. Plan another pair to replace this invitation.'
              : busy
                ? 'The sofa is in use. Plan the next meetup now.'
                : 'Pick a pair to meet when both are at work, or let guests strike up a conversation.',
      );
      for (const [i, n] of s.bonds.entries()) {
        const el = $('[data-project="' + i + '"]');
        el.querySelectorAll('.hearts i').forEach((e, j) => e.classList.toggle('on', j < n));
        const b = el.querySelector('button');
        b.disabled = !built || !enough || s.chat?.pair === i;
        set(
          b,
          s.chat?.pair === i
            ? 'Meeting'
            : s.invite === i
              ? 'Cancel'
              : busy || !free.includes(i)
                ? 'Plan meetup'
                : n === 3
                  ? 'Reunite'
                  : 'Introduce',
        );
        const done = s.projects.find((p) => p.pair === i);
        if (done && !el.querySelector('.reward')) {
          const p = document.createElement('div');
          p.className = 'reward';
          p.textContent = 'Launched on day ' + done.day + ' · +' + PROJECT_BONUS + 'k';
          el.append(p);
        }
      }
      break;
    }
    case 'Staff': {
      const h = s.host,
        bar = amenity(s, 'coffee'),
        b = $('[data-action=hire]');
      b.hidden = !!h;
      b.disabled = !bar || s.cash < WAGE;
      set($('#anActivity'), h ? h.activity + ' · ' + h.cups + ' served' : 'Available for one shift');
      const left = $('#shiftLeft');
      left.hidden = !h;
      if (h) left.value = Math.max(0, h.until - s.t);
      set(
        $('#shiftText'),
        h
          ? h.until <= s.t
            ? 'Heading home'
            : clockLabel(h.until - s.t) + ' left on shift'
          : !bar
            ? 'Build a coffee bar before hiring An.'
            : s.cash < WAGE
              ? 'Save another ' + (WAGE - s.cash) + 'k to hire An.'
              : 'Your coffee bar is ready.',
      );
      break;
    }
  }
}
