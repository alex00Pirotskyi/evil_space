// Shared by the whole building. One week is seven full simulation days from
// entering the cup. Everything that affects the race lives in the save.
export const CUP_PRIZE = 220;
const teams = ['Evil Space', 'Reef Room', 'Kite Loft'];
const places = ['1st', '2nd', '3rd'];
const focuses = {
  welcome: { title: 'Welcome', detail: '+1 per happy guest' },
  cafe: { title: 'Café', detail: '+1 per coffee or lunch' },
  private: { title: 'Privacy', detail: '+3 per booth pass' },
};

// Reef Room gets a breakfast rush early in the week. Kite Loft runs weekend
// retreats. The clubs alternate hosting the local meet-up on day four.
const fixtures = [
  [15, 20, 18, 17, 19, 16, 15],
  [17, 13, 15, 16, 17, 20, 22],
];
function bookRivals(league, floorCount) {
  const floors = Math.min(3, Math.max(1, Math.trunc(floorCount) || 1));
  const scale = 1 + (floors - 1) * 0.8;
  fixtures.forEach((days, i) => {
    const meetup = league.round === 4 && (league.week - 1) % 2 === i;
    const booked = days[league.round - 1] + 2 * league.level + (meetup ? 4 : 0);
    league.scores[i + 1] += Math.round(booked * scale);
  });
}

const newDay = () => ({ visits: 0, points: 0, bonuses: { welcome: 0, cafe: 0, private: 0 } });

export function createLeague(startDay = 1, floorCount = 1) {
  const league = {
    day: startDay,
    week: 1,
    round: 1,
    level: 0,
    scores: [0, 0, 0],
    focus: 'welcome',
    nextFocus: 'welcome',
    today: newDay(),
    yesterday: null,
    cups: 0,
    history: [],
  };
  bookRivals(league, floorCount);
  return league;
}

// Lock today's bonus on the first *settled* pass. The owner can still plan
// tomorrow, including at 4x speed when the first guest might pay at dawn.
export function chooseFocus(league, key) {
  if (!Object.hasOwn(focuses, key) || league.nextFocus === key) return false;
  if (!league.today.visits) league.focus = key;
  league.nextFocus = key;
  return true;
}

// Called by settlement only, never by animation, order preparation or reload.
// Coffee and lunch are either booleans or their respective amounts in k.
export function recordVisit(league, { happy, coffee, lunch, booth, amount }) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  // Retain the alternatives for tomorrow's planning cue. Only the selected
  // focus changes the score.
  const bonuses = {
    welcome: Number(Boolean(happy)),
    cafe: Number(coffee > 0) + Number(lunch > 0),
    private: booth ? 3 : 0,
  };
  const score = 1 + Number(Boolean(happy)) + Number(amount >= 80) + bonuses[league.focus];
  league.today.visits++;
  for (const key in bonuses) league.today.bonuses[key] += bonuses[key];
  league.today.points += score;
  league.scores[0] += score;
  return score;
}

function rank(scores, value) {
  return 1 + scores.filter((s) => s > value).length;
}

function finishWeek(l) {
  const place = rank(l.scores, l.scores[0]);
  if (place === 1) l.cups++;
  l.history.unshift({ week: l.week, place, scores: l.scores });
  l.history.length = Math.min(l.history.length, 6);
  // Adjust at the week boundary only. Never move a target mid-day.
  l.level = Math.max(0, Math.min(3, l.level + (place === 1 ? 1 : -1)));
  l.scores = [0, 0, 0];
  l.week++;
  l.round = 1;
  return place === 1 ? CUP_PRIZE : 0;
}

// One call at each building-wide dawn. A duplicated day or an older tick
// cannot grant another prize, including across a save and reload.
export function startDay(l, day, floorCount = 1) {
  if (!Number.isSafeInteger(day) || day <= l.day) return 0;
  let reward = 0;
  while (l.day < day) {
    l.yesterday = { ...l.today, focus: l.focus };
    l.today = newDay();
    l.day++;
    l.focus = l.nextFocus;
    if (l.round === 7) reward += finishWeek(l);
    else l.round++;
    bookRivals(l, floorCount);
  }
  return reward;
}

export function leagueSummary(l) {
  const [ours, reef, kite] = l.scores;
  const tied = ours === reef || ours === kite;
  return (tied ? 'Tied ' : '') + places[rank(l.scores, ours) - 1] + ' · ' + points(ours);
}

const points = (n) => n + (n === 1 ? ' pt' : ' pts');

function pixel(paths) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges">' + paths + '</svg>';
}
const trophy = pixel(`
  <path fill="#1c1733" d="M5 1h14v2h5v7h-2v2h-4v2h-2v2h-1v2h4v2h2v4H3v-4h2v-2h4v-2H8v-2H6v-2H2v-2H0V3h5Z"/>
  <path fill="#f5a526" d="M2 5h5v2H4v2h3v2H4V9H2zm15 0h5v4h-2v2h-3V9h3V7h-3zM6 3h12v8h-2v2h-2v2h-1v4h-2v-4h-1v-2H8v-2H6z"/>
  <path fill="#ffe057" d="M6 3h12v2h-2v5h-2v2H9v-2H7V5H6zm3 16h6v1H9z"/>
  <path fill="#fffbd2" d="M7 3h8v1H7zm1 2h2v4H8zm6 1h1v1h1v1h-1v1h-1V8h-1V7h1z"/>
  <path fill="#b36741" d="M6 20h12v1h1v2H5v-2h1z"/><path fill="#ffda55" d="M9 21h6v2H9z"/>`);
const badges = [
  pixel(`<path fill="#201934" d="M2 3h3v2h2v2h10V5h2V3h3v15h-2v2H4v-2H2z"/>
    <path fill="#ffd54e" d="M5 11h2v1h3v3H7v-1H5zm14 0h-2v1h-3v3h3v-1h2z"/>
    <path fill="#ff9986" d="M10 16h4v1h-1v1h-2v-1h-1z"/>`),
  pixel(`<path fill="#aa3e49" d="M1 5h2v2h2V4h2v6H5v3h2V9h10v4h2v-3h-2V4h2v3h2V5h2v6h-2v3h-3v2h3v2h2v2h-4v-2h-3v2h-2v-2h-4v2H8v-2H5v2H1v-2h2v-2h3v-2H3v-3H1z"/>
    <path fill="#ff7852" d="M1 5h2v3h3v1H1zm22 0h-2v3h-3v1h5zM7 10h10v6H7z"/>
    <path fill="#fff8d7" d="M8 7h3v6H8zm5 0h3v6h-3z"/><path fill="#24182d" d="M9 9h2v3H9zm4 0h2v3h-2z"/>`),
  pixel(`<path fill="#473477" d="M11 1h3v2h3v2h3v2h3v2h-2v2h-2v2h-2v2h-2v2h-2v3H9v3H5v-2h2v-3h4v-1H9v-2H7v-2H5v-2H3V9H1V7h3V5h3V3h4z"/>
    <path fill="#fbf5b2" d="M11 3h2v2h3v2h3v1H5V7h3V5h3z"/>
    <path fill="#6fbdf1" d="M5 9h6v6H9v-2H7v-2H5zm8-6v5h6V7h-3V5h-3z"/>
    <path fill="#ff84bc" d="M13 9h6v2h-2v2h-2v2h-2zM3 20h3v3H3z"/>`),
];

function board(l) {
  const [ours, reef, kite] = l.scores;
  const top = Math.max(...l.scores);
  const gap = Math.max(reef, kite) - ours;
  const lead = gap > 0 ? points(gap) + ' to tie' : gap === 0 ? 'Tied for first' : 'Ahead by ' + -gap;
  const order = [0, 1, 2].sort((a, b) => l.scores[b] - l.scores[a]);
  const rows = order
    .map((i) => {
      const pts = l.scores[i];
      return `<li data-team="${i}"><span class="cup-place">${rank(l.scores, pts)}</span>
      <span class="cup-icon">${badges[i]}</span>
      <span class="cup-team">${teams[i]}<i style="--fill:${Math.round((pts / top) * 100)}%"></i></span>
      <span class="cup-score">${pts} <small>${pts === 1 ? 'pt' : 'pts'}</small></span></li>`;
    })
    .join('');
  return `<section class="cup-board dark"><div class="cup-label">
    ${trophy}<span>Week ${l.week}<small>Day ${l.round} of 7</small></span>
    <strong>1st +${CUP_PRIZE}k</strong></div>
    <ol aria-label="Weekly points">${rows}</ol>
    <div class="cup-lead"><span>${lead}</span><span>Today +${l.today.points}</span></div></section>`;
}

function recap(y) {
  if (!y) return '';
  if (!y.visits) return '<div class="cup-day">Yesterday · No sales</div>';
  const best = Object.keys(focuses).reduce((a, b) => (y.bonuses[b] > y.bonuses[a] ? b : a), y.focus);
  const hint =
    best === y.focus ? '' : ' ' + focuses[best].title + ' would have added ' + y.bonuses[best] + '.';
  return `<div class="cup-day">Yesterday · ${y.visits} ${y.visits === 1 ? 'pass' : 'passes'} · ${points(y.points)}
    <small>${focuses[y.focus].title} added ${points(y.bonuses[y.focus])}.${hint}</small></div>`;
}

function archives(l) {
  const history = l.history
    .map(({ week, place, scores }) => {
      const winner = teams[scores.indexOf(Math.max(...scores))];
      return `<div class="cup-result"><span>Week ${week} · ${places[place - 1]}</span>
      <span>${points(scores[0])}</span><strong>${place === 1 ? '+' + CUP_PRIZE + 'k' : winner + ' won'}</strong></div>`;
    })
    .join('');
  return !history
    ? ''
    : `<details><summary>Trophy shelf · ${l.cups} ${l.cups === 1 ? 'cup' : 'cups'}</summary>${history}</details>`;
}

export function renderLeague(element, l, onChange = () => {}) {
  const locked = l.today.visits > 0;
  const day = l.day;
  const choices = Object.entries(focuses)
    .map(
      ([key, f]) =>
        `<button type="button" data-focus="${key}"><i aria-hidden="true"></i><b>${f.title}</b><span>${f.detail}</span></button>`,
    )
    .join('');
  element.innerHTML = `<div class="cup">${board(l)}
    <p>Rivals book at dawn. +1 per pass, +1 per happy guest, +1 for an 80k+ bill.</p>
    <h3>${locked ? 'Tomorrow’s' : 'Today’s'} focus</h3>
    <div role="group" aria-label="Extra points for one focus" class="cup-focus">${choices}</div>
    <p class="cup-note">${locked ? 'Today’s bonus · ' + focuses[l.focus].title + ' +' + points(l.today.bonuses[l.focus]) : 'You can switch until the first checkout.'}</p>
    ${recap(l.yesterday)}${archives(l)}
    <details><summary>Cup rules</summary>
      <p>All floors compete as one club. Rivals bring more bookings the morning after a new floor opens.</p>
      <p>Reef Room packs out early in the week. Kite Loft draws weekend crowds. The clubs take turns hosting a Nha Trang meetup on day four.</p>
      <p>Your focus carries over until you change it. Café counts coffee and lunch separately.</p>
      <p>Finish first or share first after day seven to win ${CUP_PRIZE}k automatically. A win brings tougher rivals next week. Placing lower eases the challenge.</p>
    </details></div>`;
  const buttons = element.querySelectorAll('[data-focus]');
  function select() {
    for (const b of buttons) b.setAttribute('aria-pressed', String(l.nextFocus === b.dataset.focus));
  }
  select();
  for (const b of buttons) {
    b.addEventListener('click', () => {
      if (l.day !== day || !element.contains(b) || !chooseFocus(l, b.dataset.focus)) return;
      select();
      onChange();
    });
  }
}
