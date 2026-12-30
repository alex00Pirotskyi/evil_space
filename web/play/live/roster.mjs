import { preferred } from './layout.mjs';
import { wishes, WISH_FEE, wishState } from './wishes.mjs';
import { planOf } from './finance.mjs';
// Portraits on the floor HUD and in the inspector use the same pixel art as the actors.
import { drawPerson } from './actors.mjs';
import { desks, label, comfort, GIFT_VISITS, profiles, wantsCoffee } from './sim.mjs';
import { projectsOf, PROJECT_BONUS, amenity, pairsReady } from './community.mjs';
import { account, levelOf, palettes } from './district.mjs';
import { weeklyWage, SHIFT } from './host.mjs';

const colors = { ...palettes, Linh: '#ffc552', Mai: '#a994ea', Max: '#6ecac4', An: '#fa907a' };
export const face = (n) =>
  '<canvas class="face" data-face="' +
  n +
  '" width="96" height="96" aria-hidden="true" style="background:' +
  colors[n] +
  '"></canvas>';
const member = (s, n) => s.guests.find((g) => g.name === n);
const tabs = ['Guests', 'Requests', 'Projects', 'Staff'];
export function faces(root) {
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
export function makeBadges(root, s) {
  const cfg = levelOf(s);
  root.innerHTML = [...cfg.locals, cfg.barista]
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
      h = n === levelOf(s).barista,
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
      h ? (Math.max(0, a.until - s.t) * 100) / (a.duration ?? SHIFT) : Math.min(a.food, a.energy),
    );
  }
}

function guestCards(names) {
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
        '</p><div class="guestFoot"><div class="reward" id="g' +
        n +
        'Gift"></div><button class="light" data-action="pin:' +
        n +
        '">Pin desk</button></div></article>',
    )
    .join('');
}
function requests(s) {
  return (
    '<p>Take one request on this floor. Meet both wishes in a single visit for a custom rug and ' +
    WISH_FEE +
    'k. Your guest will keep coming back until you do.</p>' +
    levelOf(s)
      .locals.map((name) => {
        const w = wishes[name];
        const done = s.account.designs?.[name];
        const selected = s.wish === name;
        return (
          '<article class="regular request" data-wish="' +
          name +
          '"><div class="person">' +
          face(name) +
          '<div><h3>' +
          w.title +
          '</h3><small>' +
          name +
          '</small></div></div>' +
          '<p>“' +
          w.line +
          '”</p><div class="wishList"><span>' +
          w.seat +
          '</span><span>' +
          w.extra +
          '</span></div>' +
          '<button class="' +
          (done || selected ? 'light' : 'gold') +
          '" data-action="reserve:' +
          name +
          '"></button></article>'
        );
      })
      .join('') +
    '<p>Switch requests any time. Best scores in the Games tab count, even in practice. A leaking seat never qualifies.</p>'
  );
}
function refreshRequests(panel, s) {
  for (const card of panel.querySelectorAll('[data-wish]')) {
    const name = card.dataset.wish,
      done = s.account.designs?.[name],
      selected = s.wish === name;
    const g = member(s, name);
    const goals = wishState(s, name, g, g?.seat != null ? comfort(s, g) : null);
    card
      .querySelectorAll('.wishList span')
      .forEach((el, i) => el.classList.toggle('met', !!done || goals[i]));
    const b = card.querySelector('button');
    if (done) {
      b.dataset.action = 'wear:' + name;
      b.className = 'light';
      set(b, s.rug === name ? 'Using this rug' : 'Use ' + name + '’s rug');
    } else set(b, selected ? 'Cancel request' : s.wish ? 'Switch to ' + name : 'Accept request');
    card.classList.toggle('selected', selected);
  }
}
function projects(s) {
  return (
    '<p id="socialNote"></p>' +
    projectsOf(s)
      .map(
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
      )
      .join('') +
    '<p>Each chat adds a heart. At three hearts, the pair launches their project and pays ' +
    PROJECT_BONUS +
    'k. Friends keep meeting to recharge.</p>'
  );
}
function staff(s) {
  const info = levelOf(s);
  return (
    '<article class="regular crew"><div class="person">' +
    face(info.barista) +
    '<div><h3>' +
    info.barista +
    ' <small>' +
    info.trait +
    '</small></h3><span id="anActivity"></span></div></div>' +
    '<progress id="shiftLeft" max="' +
    SHIFT +
    '"></progress><p id="shiftText"></p><button class="gold" data-action="hire">Hire for ' +
    info.wage +
    'k</button><button class="light" data-action="contract">7 shifts · ' +
    weeklyWage(s) +
    'k</button><p class="terms"></p></article>' +
    '<p>' +
    info.pitch +
    '</p><p>Each prepaid shift lasts ' +
    SHIFT +
    ' game seconds. You can still aim for a perfect 35k manual pour. Shifts never renew automatically.</p>'
  );
}
export function roster(root, show, tab, focus, s) {
  const names = levelOf(s).locals;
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
      (tab === 'Requests'
        ? requests(s)
        : tab === 'Staff'
          ? staff(s)
          : tab === 'Projects'
            ? projects(s)
            : guestCards(names) +
              '<p>A pin gives a regular first choice on future visits. Other guests can use that seat if it’s the only one left. Food, coffee and sofa breaks speed up work.</p>'),
  );
  root.dataset.tab = tab;
  faces(root);
  if (names.includes(focus)) {
    const selector =
      tab === 'Projects'
        ? '[data-project="' +
          projectsOf(s).findIndex((p, i) => p.pair.includes(focus) && s.bonds[i] < 3) +
          '"]'
        : '[data-' + (tab === 'Requests' ? 'wish' : 'name') + '="' + focus + '"]';
    const card = root.querySelector(selector);
    if (!card) return;
    card.classList.add('selected');
    card.parentNode.insertBefore(card, root.querySelector('article'));
  }
}
export function refreshRoster(panel, s) {
  const $ = (q) => panel.querySelector(q);
  switch (panel.dataset.tab) {
    case 'Guests':
      for (const n of levelOf(s).locals) {
        const g = member(s, n);
        const count = s.stamps[n];
        set(
          $('#g' + n),
          status(s, g) +
            (g && g.pass && g.pass !== 'day' ? ' · ' + planOf(g).name : '') +
            ' · ' +
            count +
            (count === 1 ? ' happy visit' : ' happy visits'),
        );
        set(
          $('#g' + n + 'Gift'),
          profiles[n].gift +
            (count >= GIFT_VISITS ? ' · Gift received' : ' · ' + count + '/' + GIFT_VISITS),
        );
        const pin = $('[data-action="pin:' + n + '"]');
        const seat = preferred(s, n);
        pin.disabled = !desks(s).length;
        set(pin, seat ? 'Unpin ' + label(seat.cell) : 'Pin desk');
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
    case 'Requests':
      return refreshRequests(panel, s);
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
                projectsOf(s)[s.invite].pair.join(' and ') +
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
      const { barista, wage } = levelOf(s),
        balance = account(s).cash;
      const h = s.host,
        bar = amenity(s, 'coffee'),
        b = $('[data-action=hire]');
      const weekly = $('[data-action=contract]');
      weekly.hidden = !!h;
      weekly.disabled = !s.projects.length || !bar || balance < weeklyWage(s);
      const terms = $('.terms');
      terms.hidden = !!h;
      set(
        terms,
        s.projects.length
          ? 'Pay for six shifts and get a seventh free.'
          : 'Launch a project here to unlock a weekly contract.',
      );
      b.hidden = !!h;
      b.disabled = !bar || balance < wage;
      set($('#anActivity'), h ? h.activity + ' · ' + h.cups + ' served' : 'Available');
      const left = $('#shiftLeft');
      left.hidden = !h;
      if (h) {
        left.max = h.duration ?? SHIFT;
        left.value = Math.max(0, h.until - s.t);
      }
      set(
        $('#shiftText'),
        h
          ? h.until <= s.t
            ? 'Heading home'
            : clockLabel(h.until - s.t) + (h.duration > SHIFT ? ' left this week' : ' left on shift')
          : !bar
            ? 'Build a coffee bar before hiring ' + barista + '.'
            : balance < wage
              ? 'Save another ' + (wage - balance) + 'k to hire ' + barista + '.'
              : 'Your coffee bar is ready.',
      );
      break;
    }
  }
}
