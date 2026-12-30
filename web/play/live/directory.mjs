// The building menu is rendered from a paused snapshot. Spending requires
// opening a floor's details, so a floor shortcut never spends money.
import { renderAlbum } from './album.mjs';
import { LEVELS, ACTIVITY } from './district.mjs';
import { drawProp } from './props.mjs';
import { background, loadBay } from './world.mjs';
import { amenity } from './community.mjs';
import { day, desks } from './sim.mjs';
import { FESTIVAL_COST, requirements, festivalGoals } from './tower.mjs';
import { leagueSummary, renderLeague } from './league.mjs';

const money = (n) => n.toLocaleString('en-US') + 'k';
const tabs = { floors: 'Floors', play: 'Games', cup: 'Cup', album: 'Album', festival: 'Festival' };
const badge = (art, alt = '') => '<img data-art="' + art + '" alt="' + alt + '">';
const action = (id, txt, disabled = false) =>
  '<button class="gold" data-action="' +
  id +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  txt +
  '</button>';
const goals = (list) =>
  '<ul class="unlock">' +
  list
    .map(([text, n, target]) => {
      const ok = n >= target,
        units = text === 'Cash' ? money : (x) => x;
      return (
        '<li class="' +
        (ok ? 'met' : '') +
        '"><span>' +
        text +
        '</span><b>' +
        units(Math.min(n, target)) +
        ' / ' +
        units(target) +
        '</b></li>'
      );
    })
    .join('') +
  '</ul>';
export function rail(root, t) {
  root.hidden = t.floors.length === 1 && !t.floors[0].visits;
  root.innerHTML = LEVELS.slice()
    .reverse()
    .map(
      ({ id, name }) =>
        '<button data-action="lift:' +
        id +
        '" aria-pressed="' +
        (t.active === id) +
        '" aria-label="' +
        (id + 1) +
        ' · ' +
        name +
        (t.floors[id] ? '' : ' · Locked') +
        '" title="' +
        name +
        ' (' +
        (id + 1) +
        ')">' +
        (id + 1) +
        '<i></i></button>',
    )
    .join('');
}
export function updateRail(root, t) {
  root.hidden = t.floors.length === 1 && !t.floors[0].visits;
  if (root.hidden) return;
  for (const b of root.children) {
    const id = Number(b.dataset.action.slice(-1)),
      s = t.floors[id];
    const tag = s
      ? s.jobs.length
        ? 'busy'
        : 'open'
      : id === t.floors.length && requirements(t, id).every(([, n, m]) => n >= m)
        ? 'ready'
        : 'locked';
    if (b.dataset.state !== tag) b.dataset.state = tag;
  }
}
function floors(t) {
  return (
    '<section class="towerList">' +
    LEVELS.map(({ id, name, cost, art }) => {
      const s = t.floors[id];
      const here = id === t.active;
      const sold = s?.visits;
      const sub = s
        ? sold +
          ' pass' +
          (sold === 1 ? '' : 'es') +
          ' · ' +
          desks(s).length +
          ' seat' +
          (desks(s).length === 1 ? '' : 's') +
          (s.jobs.length ? ' · Building' : '')
        : 'Unlock for ' + money(cost);
      const stamp = s
        ? here
          ? 'Here'
          : 'Visit'
        : requirements(t, id).every(([, n, m]) => n >= m)
          ? 'Ready'
          : 'Goals';
      return (
        '<button class="venue" data-action="lift:' +
        id +
        '" aria-current="' +
        here +
        '">' +
        badge(s?.night ? 'night' : id === 0 && !s.roof ? 'rain' : art) +
        '<span><b>' +
        (id + 1) +
        ' · ' +
        name +
        '</b><small>' +
        sub +
        '</small></span><strong>' +
        stamp +
        '</strong></button>'
      );
    }).join('') +
    '</section>' +
    '<button class="rankLine dark" data-action="tower:cup">Neighborhood cup <b>' +
    leagueSummary(t.account.league) +
    '</b></button>' +
    '<p>All floors share one wallet and keep working while you visit another floor.</p><div class="row">' +
    action('finance:rates', 'Set passes') +
    action('finance:report', 'Cash flow') +
    '</div>'
  );
}
function details(t, id) {
  const cfg = LEVELS[id],
    list = requirements(t, id);
  return (
    '<section class="proposal">' +
    badge(cfg.art) +
    '<h3>' +
    cfg.name +
    '</h3><p>' +
    cfg.specialty +
    ' Includes a desk and ' +
    (id === 1 ? 'a mixer' : 'an orchard') +
    '.</p>' +
    goals(list) +
    action(
      'expand:' + id,
      'Open for ' + money(cfg.cost),
      list.some(([, n, target]) => n < target),
    ) +
    '</section>'
  );
}
function games(t) {
  let result = '<section class="activityList">';
  for (const [id, meta] of Object.entries(ACTIVITY)) {
    const venues = t.floors.filter((s) => amenity(s, id));
    const missing =
      id === 'arcade' ? 'Build an arcade on any floor.' : 'Open ' + LEVELS[meta.level].name + ' first.';
    result +=
      '<article><div><canvas width="170" height="124" data-icon="' +
      id +
      '" aria-hidden="true"></canvas><span><h3>' +
      meta.title +
      '</h3><p>' +
      meta.info +
      '</p></span></div>';
    if (!venues.length) result += '<small>' + missing + '</small>';
    for (const s of venues) {
      const best = s.games[id]?.best;
      const mode = s.games[id]?.day === day(s) ? 'Practice' : meta.action;
      result +=
        '<div class="activityRow"><b>' +
        LEVELS[s.level].label +
        (best != null ? ' · Best ' + best : '') +
        '</b>' +
        action('game:' + s.level + '-' + id, mode) +
        '</div>';
    }
    result += '</article>';
  }
  const ready = t.floors[0].items.some((o) => o.first);
  const restored = t.floors[0].inlay;
  const project =
    '<article><div><canvas width="170" height="124" data-icon="door" aria-hidden="true"></canvas><span><h3>Brass inlay</h3><p>Restore the original door trim on Desk 01.</p></span></div>' +
    (ready
      ? '<div class="activityRow"><b>' +
        (restored ? 'Restored · Day ' + restored.day : 'One time · +35k') +
        '</b>' +
        action('workshop', restored ? 'Practice' : 'Restore') +
        '</div>'
      : '<small>Build Desk 01 first.</small>') +
    '</article>';
  return (
    result +
    project +
    '</section><p>The first three games pay once per station each day. Practice can raise your best score. The clock pauses while you play.</p>'
  );
}
function festival(t, demo) {
  const completed = t.account.festival,
    list = festivalGoals(t);
  const text = completed
    ? 'You lit up the bay on day ' +
      completed.day +
      '! Switch between the sunlit terrace and the lanterns whenever you like.'
    : 'Bring all three communities together. Light up the bay with fireworks and unlock the lanterns for Sky Garden.';
  return (
    '<section class="proposal">' +
    badge('night') +
    '<h3>Lantern festival</h3><p>' +
    text +
    '</p>' +
    (completed
      ? ''
      : goals(list) +
        action(
          'festival',
          'Host for ' + money(FESTIVAL_COST),
          list.some(([, n, m]) => n < m),
        )) +
    (completed || (demo && t.floors[2])
      ? action('party', 'Gather everyone') +
        action(
          'lights',
          t.floors[2].night
            ? 'Return to daylight'
            : completed
              ? 'Light the lanterns'
              : 'Preview lanterns',
        )
      : '') +
    '</section>'
  );
}

export function directory(root, t, tab = 'floors', onChange, demo = false, detail = 0) {
  root.innerHTML =
    '<nav class="crewNav" aria-label="Tower directory">' +
    Object.keys(tabs)
      .map(
        (key) =>
          '<button class="light" data-action="tower:' +
          key +
          '" aria-pressed="' +
          (tab === key) +
          '">' +
          tabs[key] +
          '</button>',
      )
      .join('') +
    '</nav><div class="directory"></div>';
  const body = root.querySelector('.directory');
  switch (tab) {
    case 'cup':
      renderLeague(body, t.account.league, onChange);
      break;
    case 'album':
      renderAlbum(body, t, demo);
      break;
    case 'festival':
      body.innerHTML = festival(t, demo);
      break;
    case 'play':
      body.innerHTML = games(t);
      break;
    default:
      body.innerHTML = detail ? details(t, detail) : floors(t);
  }
  for (const img of body.querySelectorAll('[data-art]')) {
    loadBay(img.dataset.art);
    img.src = background[img.dataset.art].src;
  }
  for (const canvas of body.querySelectorAll('[data-icon]')) {
    drawProp(canvas.getContext('2d'), canvas.dataset.icon, 85, 73, { time: 1 });
  }
}
