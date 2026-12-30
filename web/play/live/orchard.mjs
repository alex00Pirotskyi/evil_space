// A trip starts with an empty basket. Eight fruit trees and the final step to
// the customer make a perfect delivery. There is no clock or cost for undo.
const SIZE = 5;
const STEPS = 9;
const names = ['Dragon fruit', 'Mango', 'Mangosteen'];
const clients = ['Nina', 'Minh', 'Sol'];
const col = (i) => i % SIZE;
const row = (i) => Math.floor(i / SIZE);
const distance = (a, b) => Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b));

function adjacent(cell) {
  return [cell - SIZE, cell + 1, cell + SIZE, cell - 1].filter(
    (i) => i >= 0 && i < SIZE * SIZE && distance(cell, i) === 1,
  );
}

// The board is small enough to enumerate the paths once when opening the
// puzzle. A lit tree always leaves a way to deliver, even a partial order.
function routes(start, goal) {
  const paths = [];
  const path = [start];
  function visit(cell) {
    if (cell === goal) paths.push(path.slice());
    else if (distance(cell, goal) <= STEPS + 1 - path.length) {
      for (const next of adjacent(cell)) {
        if (path.includes(next)) continue;
        path.push(next);
        visit(next);
        path.pop();
      }
    }
  }
  visit(start);
  return paths;
}

export function createOrchard(seed) {
  let s = (seed >>> 0) ^ 0x9e3779b9 || 1;
  function roll(n) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) % n;
  }
  const client = clients[roll(3)];
  const start = 21 + roll(3);
  // Odd distance leaves the option of using all nine moves.
  const goal = start % 2 === 0 ? 1 + roll(2) * 2 : roll(3) * 2;
  let paths = routes(start, goal);
  const full = paths.filter((p) => p.length === STEPS + 1);
  const route = full[roll(full.length)];
  const fruit = Array.from({ length: SIZE * SIZE }, () => roll(3));
  fruit[start] = fruit[goal] = null;
  // Two lily ponds break up the rows. Leave two opening choices, a shortcut
  // and enough long paths for a real decision near the end.
  const free = fruit.map((_, i) => i).filter((i) => !route.includes(i));
  const ponds = [];
  while (free.length && ponds.length < 2) {
    const pond = free.splice(roll(free.length), 1)[0];
    const open = paths.filter((p) => !p.includes(pond));
    if (
      new Set(open.map((p) => p[1])).size < 2 ||
      !open.some((p) => p.length <= STEPS) ||
      open.filter((p) => p.length === STEPS + 1).length < 8
    )
      continue;
    paths = open;
    ponds.push(pond);
    fruit[pond] = null;
  }
  // Plant a complete order along one route. Other solutions are welcome.
  const picks = [0, 1, 2, 0, 1, 2, roll(3), roll(3)];
  const order = [0, 0, 0];
  for (const tree of route.slice(1, -1)) {
    fruit[tree] = picks.splice(roll(picks.length), 1)[0];
    order[fruit[tree]]++;
  }
  return { client, start, goal, fruit, order, ponds, paths, path: [start] };
}

function collected(game, path) {
  const picked = [0, 0, 0];
  for (const cell of path) {
    const item = game.fruit[cell];
    if (item !== null && picked[item] < game.order[item]) picked[item]++;
  }
  return picked;
}
const sum = (amounts) => amounts[0] + amounts[1] + amounts[2];
const startsWith = (route, path) => path.every((cell, i) => route[i] === cell);

export function harvest(game) {
  const { path, paths, goal } = game;
  const picked = collected(game, path);
  const here = path.at(-1);
  const delivered = here === goal;
  const moves = new Set();
  if (!delivered)
    for (const route of paths) {
      if (startsWith(route, path)) moves.add(route[path.length]);
    }
  return {
    picked,
    here,
    delivered,
    moves,
    steps: STEPS + 1 - path.length,
    score: Math.round((100 * sum(picked)) / (STEPS - 1)),
  };
}

export function pickTree(game, cell) {
  if (!harvest(game).moves.has(cell)) return false;
  game.path.push(cell);
  return true;
}

export function undoPick(game) {
  if (game.path.length === 1) return false;
  game.path.pop();
  return true;
}

// Recommend a single next move. If every remaining route falls short of 100%,
// tell the player how far to step back without changing their basket.
export function orchardHint(game) {
  let best = 0,
    next = null;
  for (const path of game.paths) {
    if (path.length !== STEPS + 1 || sum(collected(game, path)) !== STEPS - 1) continue;
    let same = 0;
    while (same < game.path.length && path[same] === game.path[same]) same++;
    if (same > best) {
      best = same;
      next = path[same] ?? null;
    }
  }
  const undo = game.path.length - best;
  return { undo, next: undo ? null : next };
}

// Each fruit has a distinct silhouette as well as a color. The same little
// sprites appear in the trees, in the basket and on the customer's ticket.
const palette = {
  '#': '#312036',
  g: '#397342',
  l: '#b5e858',
  f: '#fff1c6',
  w: '#fffce6',
  r: '#ac2456',
  p: '#ed376c',
  h: '#ff88a1',
  o: '#d55c31',
  b: '#ffad30',
  y: '#ffdc57',
  v: '#542561',
  m: '#8842a4',
  a: '#ca8dea',
};
const sprites = [
  [
    '.........##.....',
    '.....##.#l#.....',
    '....#l##lg#..##.',
    '....#glrpg###l#.',
    '....#lrhprglg#..',
    '.###rhhhpprg#...',
    '.#lgphwppppr#...',
    '..#grhwppppr##..',
    '..#prhhpgpprgl#.',
    '..#ppppglrpr##..',
    '.#gpppprgrpr#...',
    '.#lgrpprrrrg#...',
    '.###rrprrrgl#...',
    '....#grrrr##....',
    '....#l####......',
    '.....#..........',
  ],
  [
    '.....###........',
    '....#llg##..#...',
    '...#llgggg##g#..',
    '..#gg###g#gg#...',
    '..###.##yy##....',
    '.....#hyybyy#...',
    '.....#fwfyyb#...',
    '....#fywyyyb#...',
    '....#fyyyyyb#...',
    '...#byyyyybo#...',
    '...#byyyybb#....',
    '..#obyybbbo#....',
    '..#obbbbbo#.....',
    '..#oooooo#......',
    '...######.......',
    '................',
  ],
  [
    '........##......',
    '.......#g#......',
    '.....##gg###....',
    '....#llglgll#...',
    '...#lggglgggg#..',
    '...###lggl####..',
    '..#aa#g##g#mmv#.',
    '..#awwam##mmmv#.',
    '.#mawammmmmmmvv#',
    '.#mmammmmmmmvvv#',
    '.#mmmmmmmmmvvvv#',
    '..#mmmmmmvvvvv#.',
    '..#vmmmvvvfvfv#.',
    '...#vvvvvfrfv#..',
    '....##vvvvv##...',
    '......#####.....',
  ],
];
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function drawFruit(c, item, x = 0, y = 0) {
  sprites[item].forEach((line, j) => {
    for (let i = 0; i < line.length; i++)
      if (line[i] !== '.') box(c, x + i, y + j, 1, 1, palette[line[i]]);
  });
}

const TILE = 32;
const ink = '#28233d';
function tree(c, item, flipped) {
  c.save();
  if (flipped) {
    c.translate(TILE, 0);
    c.scale(-1, 1);
  }
  // Pot, branch and the three lobes of the canopy.
  box(c, 7, 27, 19, 2, '#426445');
  box(c, 10, 23, 12, 6, ink);
  box(c, 11, 24, 10, 4, '#a94c36');
  box(c, 11, 24, 7, 3, '#f48149');
  box(c, 9, 22, 14, 3, ink);
  box(c, 10, 23, 12, 1, '#ffc76a');
  box(c, 14, 19, 4, 4, ink);
  const dark = '#15504b';
  box(c, 9, 2, 12, 20, dark);
  box(c, 6, 5, 19, 18, dark);
  box(c, 3, 9, 23, 11, dark);
  box(c, 16, 11, 13, 10, dark);
  box(c, 11, 3, 10, 8, '#69be57');
  box(c, 7, 5, 15, 10, '#379956');
  box(c, 4, 9, 11, 9, '#2c9259');
  box(c, 18, 9, 8, 10, '#268050');
  box(c, 8, 16, 17, 5, '#197054');
  box(c, 7, 6, 6, 3, '#83cf56');
  box(c, 11, 4, 6, 2, '#bce95e');
  box(c, 4, 10, 5, 2, '#75bc48');
  box(c, 6, 13, 3, 3, '#4dab5a');
  box(c, 19, 6, 5, 5, '#6bc454');
  box(c, 23, 8, 3, 3, '#47aa51');
  box(c, 23, 12, 5, 3, '#329553');
  box(c, 24, 13, 3, 1, '#83cf56');
  box(c, 21, 17, 4, 2, '#44a259');
  box(c, 11, 20, 4, 1, '#4aa356');
  c.restore();
  drawFruit(c, item, 8, 7);
}

function pond(c) {
  box(c, 2, 3, 28, 26, '#365459');
  box(c, 3, 2, 26, 27, '#295f72');
  box(c, 3, 5, 26, 21, '#339cca');
  box(c, 5, 7, 22, 19, '#4bbfcf');
  box(c, 3, 26, 26, 1, '#a2eeeb');
  box(c, 8, 4, 7, 1, '#5ed9dd');
  box(c, 17, 11, 6, 1, '#a2eeeb');
  box(c, 6, 20, 6, 1, '#b1f8e6');
  box(c, 20, 23, 5, 1, '#65dae1');
  for (const [x, y] of [
    [18, 17],
    [11, 11],
  ]) {
    box(c, x - 4, y - 2, 9, 6, '#227569');
    box(c, x - 5, y - 1, 11, 3, '#25655a');
    box(c, x - 3, y - 3, 6, 6, '#52ae55');
    box(c, x - 4, y - 2, 8, 3, '#81cc60');
    box(c, x, y - 2, 4, 1, '#d5ef6d');
  }
  box(c, 16, 14, 5, 4, '#d64b87');
  box(c, 15, 13, 7, 3, '#ffafcd');
  box(c, 18, 12, 1, 3, '#fffbd8');
  box(c, 17, 15, 3, 1, '#ffeb7f');
}

function customer(c, client) {
  const i = clients.indexOf(client);
  const shirt = ['#f98157', '#b3ed5b', '#c0a7fa'][i];
  const hair = ['#442537', '#263552', '#873c3c'][i];
  const face = ['#ffbc88', '#e99263', '#ffcc99'][i];
  box(c, 5, 6, 22, 22, ink);
  box(c, 6, 7, 20, 20, '#aa5643');
  box(c, 7, 7, 18, 20, '#ffc685');
  box(c, 7, 8, 18, 17, '#385863');
  box(c, 10, 9, 12, 12, hair);
  box(c, 9, 11, 14, 10, hair);
  box(c, 11, 12, 10, 7, face);
  box(c, 12, 11, 4, 3, hair);
  box(c, 13, 14, 1, 2, ink);
  box(c, 18, 14, 1, 2, ink);
  box(c, 15, 17, 2, 1, '#b4474e');
  box(c, 10, 19, 12, 4, shirt);
  box(c, 8, 18, 3, 3, face);
  box(c, 21, 20, 3, 2, face);
  box(c, 4, 22, 24, 6, ink);
  box(c, 5, 23, 22, 2, '#ffb35b');
  box(c, 7, 25, 18, 2, '#c36643');
  box(c, 5, 2, 22, 6, ink);
  box(c, 3, 5, 26, 4, ink);
  for (let x = 4; x <= 24; x += 4) {
    const odd = x % 8 === 0;
    box(c, x, 5, 4, 3, odd ? '#fff0bd' : '#fd7467');
    box(c, x + 1, 3, 3, 2, odd ? '#ffffdf' : '#ff9886');
    box(c, x + 1, 8, 2, 1, odd ? '#f8ca7a' : '#ba4559');
  }
}

function basket(c, picked) {
  c.clearRect(0, 0, TILE, TILE);
  box(c, 5, 24, 22, 3, '#673c3d');
  box(c, 9, 5, 14, 11, ink);
  c.clearRect(12, 8, 8, 8);
  box(c, 11, 6, 10, 1, '#ffcf5f');
  box(c, 10, 7, 1, 8, '#ffd770');
  box(c, 21, 7, 1, 8, '#fb9a40');
  box(c, 5, 13, 22, 8, ink);
  const n = sum(picked);
  // Fruit peeks over the edge of the hamper as the order fills.
  picked.forEach((amount, i) => {
    if (!amount) return;
    const x = 6 + 7 * i;
    box(c, x, 10, 6, 6, ink);
    box(c, x + 1, 9, 4, 6, ['#ff6386', '#ffd051', '#cc87ef'][i]);
    box(c, x + 1, 10, 2, 1, '#fff5cf');
    box(c, x + 3, 8, 2, 2, '#90d447');
  });
  box(c, 4, 14, 24, 5, ink);
  box(c, 6, 17, 20, 6, ink);
  box(c, 7, 19, 18, 6, ink);
  box(c, 5, 15, 22, 2, '#ffcf57');
  box(c, 7, 18, 18, 4, '#cd6b38');
  box(c, 8, 19, 16, 5, '#ffb63c');
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 4; i++) box(c, 8 + i * 4 + j, 19 + j * 2, 2, 1, '#aa5937');
  box(c, 13, 17, 6, 6, ink);
  box(c, 14, 18, 4, 4, n === 8 ? '#96fcaa' : '#ffe17e');
  box(c, 14, 18, 2, 1, '#ffffcf');
}

function paint(c, game, state) {
  const { fruit, goal, path, client } = game;
  for (let i = 0; i < fruit.length; i++) {
    c.save();
    c.translate(col(i) * TILE, row(i) * TILE);
    const lit = state.moves.has(i),
      visited = path.includes(i);
    const tile = lit ? '#ffdc6a' : visited ? '#8c5b3f' : i % 2 ? '#5da45a' : '#6db858';
    box(c, 0, 0, TILE, TILE, tile);
    if (visited) {
      box(c, 1, 2, 30, 28, '#bc7848');
      box(c, 3, 7, 3, 2, '#e99959');
      box(c, 21, 24, 4, 2, '#d88a52');
    } else {
      box(c, 1, 1, 30, 29, lit ? '#c2ed75' : i % 2 ? '#80bc65' : '#92c964');
      box(c, 3, 23, 2, 2, '#5da45a');
      box(c, 5, 21, 1, 3, '#5da45a');
      box(c, 26, 5, 3, 2, '#bbdd65');
      if (fruit[i] !== null) tree(c, fruit[i], (row(i) + i) % 3 === 0);
      else if (i !== goal) pond(c);
    }
    if (i === goal) customer(c, client);
    if (lit) {
      for (let n = 0; n < 4; n++) {
        box(c, 0, 0, 8, 2, ink);
        box(c, 0, 0, 2, 8, ink);
        box(c, 2, 2, 6, 2, '#ffffc6');
        box(c, 2, 2, 2, 6, '#ffffc6');
        c.translate(32, 0);
        c.rotate(Math.PI / 2);
      }
    }
    c.restore();
  }
  // The golden track connects the cells in the order they were picked.
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1],
      to = path[i];
    const dx = col(to) - col(from),
      dy = row(to) - row(from);
    for (let j = 0; j < TILE; j += 8) {
      box(c, col(from) * TILE + dx * j + 14, row(from) * TILE + dy * j + 14, 4, 4, '#85483b');
      box(c, col(from) * TILE + dx * j + 14, row(from) * TILE + dy * j + 13, 4, 4, '#ffdc75');
    }
  }
}

function stepSound() {
  let audio;
  return {
    play(back) {
      try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') audio.resume().catch(() => {});
        const t = audio.currentTime;
        const source = audio.createOscillator();
        const gain = audio.createGain();
        source.type = 'sine';
        source.frequency.setValueAtTime(back ? 320 : 720, t);
        source.frequency.exponentialRampToValueAtTime(90, t + 0.085);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        source.connect(gain).connect(audio.destination);
        source.start(t);
        source.stop(t + 0.11);
      } catch {
        /* Audio may be disabled by the browser. */
      }
    },
    close() {
      audio?.close().catch(() => {});
    },
  };
}

function markup(game) {
  return `<section class="orchard" aria-label="Rooftop orchard">
    <div class="orchard-ticket dark">
      <div class="orchard-order"><span>${game.client}’s order</span><span class="orchard-steps"></span></div>
      <div class="orchard-target">${names
        .map(
          (name) => `
        <div><canvas width="16" height="16" aria-hidden="true"></canvas>
          <span>${name}</span><b></b>
        </div>`,
        )
        .join('')}
      </div>
    </div>
    <div class="orchard-rim">
      <div class="orchard-map" role="group" aria-label="Move the basket with the arrow keys or tap lit trees">
        <canvas class="orchard-tiles" width="160" height="160" aria-hidden="true"></canvas>
        <canvas class="orchard-basket" width="32" height="32" aria-hidden="true"></canvas>
        ${game.fruit.map((_, i) => `<button type="button" data-tree="${i}"></button>`).join('')}
      </div>
    </div>
    <div class="orchard-info" role="status"></div>
    <div class="orchard-controls">
      <button type="button" class="dark" data-undo aria-keyshortcuts="Backspace">Undo</button>
      <button type="button" class="dark" data-hint>Hint</button>
      <button type="button" class="gold" data-serve>Serve</button>
    </div>
  </section>`;
}

function direction(from, to) {
  return { [-SIZE]: 'up', [SIZE]: 'down', 1: 'right', '-1': 'left' }[to - from];
}

export function mountOrchard(element, seed, onFinish, { sound = false } = {}) {
  const game = createOrchard(seed);
  element.innerHTML = markup(game);
  const root = element.querySelector('.orchard');
  const query = (s) => root.querySelector(s);
  const map = query('.orchard-map');
  const board = query('.orchard-tiles').getContext('2d');
  const bag = query('.orchard-basket');
  const cards = [...root.querySelectorAll('.orchard-target div')];
  const cells = [...map.querySelectorAll('[data-tree]')];
  const info = query('.orchard-info');
  const undo = query('[data-undo]');
  const hint = query('[data-hint]');
  const serve = query('[data-serve]');
  const controller = new AbortController();
  const { signal } = controller;
  const effects = sound ? stepSound() : null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const intro = 'Tap lit trees or drag the basket. Bring 8 fruit to ' + game.client + '’s stall.';
  let state = harvest(game);
  let drag = null;
  cards.forEach((card, i) => drawFruit(card.querySelector('canvas').getContext('2d'), i));

  function cleanup() {
    if (signal.aborted) return;
    controller.abort();
    effects?.close();
    for (const el of root.querySelectorAll('.orchard-flight')) el.remove();
  }
  function render(message) {
    state = harvest(game);
    const { here, steps, moves, delivered, score, picked } = state;
    paint(board, game, state);
    query('.orchard-steps').textContent = steps + (steps === 1 ? ' step left' : ' steps left');
    cards.forEach((card, i) => {
      card.querySelector('b').textContent = picked[i] + '/' + game.order[i];
      card.classList.toggle('full', picked[i] === game.order[i]);
    });
    const legal = [...moves]
      .map((i) => direction(here, i) + ' to ' + (i === game.goal ? 'the stall' : names[game.fruit[i]]))
      .join(', ');
    cells.forEach((b, i) => {
      const name = game.fruit[i] === null ? game.client + '’s stall' : names[game.fruit[i]];
      const tile = game.path.includes(i) ? 'Picked' : game.ponds.includes(i) ? 'Lily pond' : name;
      const label = i === here ? 'Basket' : tile;
      const suffix = i === here && legal ? '. Go ' + legal : moves.has(i) ? ', reachable' : '';
      b.setAttribute(
        'aria-label',
        label + ', row ' + (row(i) + 1) + ', column ' + (col(i) + 1) + suffix,
      );
      b.tabIndex = i === here ? 0 : -1;
      b.classList.toggle('lit', moves.has(i));
      b.classList.remove('suggested');
    });
    bag.style.transform =
      'translate(' +
      100 * col(here) +
      '%,' +
      100 * row(here) +
      '%)' +
      (delivered ? ' translateY(27%) scale(.55)' : '');
    basket(bag.getContext('2d'), picked);
    undo.disabled = game.path.length <= 1;
    hint.disabled = delivered && score === 100;
    serve.disabled = !delivered;
    serve.textContent = 'Serve · ' + score + '%';
    serve.style.setProperty('--fill', score + '%');
    info.textContent = delivered
      ? score === 100
        ? 'Perfect basket! Serve ' + game.client + ' for full points.'
        : 'At the stall. Serve now or undo to improve your order.'
      : message || intro;
  }

  function pickup(cell, kind) {
    if (reduced || !root.animate) return;
    const sprite = cards[kind].querySelector('canvas');
    const flight = sprite.cloneNode();
    flight.className = 'orchard-flight';
    drawFruit(flight.getContext('2d'), kind);
    const origin = root.getBoundingClientRect();
    const center = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left - origin.left + (r.width - 32) / 2, r.top - origin.top + (r.height - 32) / 2];
    };
    const [x, y] = center(cells[cell]);
    const [dx, dy] = center(sprite);
    root.append(flight);
    flight.animate(
      [
        { transform: `translate(${x}px,${y}px)` },
        { transform: `translate(${x}px,${y - 24}px) scale(1.25)`, offset: 0.27 },
        { transform: `translate(${dx}px,${dy}px) scale(.75)` },
      ],
      { duration: 320, easing: 'ease-out' },
    ).onfinish = () => flight.remove();
  }

  function back() {
    if (!undoPick(game)) return;
    effects?.play(true);
    render();
  }
  function move(cell, dragging = false) {
    if (cell === game.path.at(-2)) {
      back();
      return;
    }
    const continuing = state.delivered;
    if (!pickTree(game, cell)) {
      if (!dragging && !continuing)
        info.textContent = 'Pick a lit neighbor. Leave enough steps to reach the stall.';
      return;
    }
    const fruit = game.fruit[cell];
    effects?.play(false);
    const excess = fruit !== null && state.picked[fruit] >= game.order[fruit];
    if (fruit !== null && !excess) pickup(cell, fruit);
    render(
      excess
        ? 'Extra fruit earns no points. Undo to try another tree.'
        : 'Follow the lit trees to the stall. Tap Undo to retrace a step.',
    );
    if (!state.delivered && state.steps === 1)
      info.textContent = 'Last step! Tap the stall to deliver the basket.';
  }
  function suggest() {
    const { undo: count, next } = orchardHint(game);
    if (count) {
      info.textContent =
        'Undo ' + count + (count === 1 ? ' step' : ' steps') + ' to get back on a perfect route.';
    } else if (next !== null) {
      cells[next].classList.add('suggested');
      const target =
        next === game.goal ? 'reach the stall' : 'pick ' + names[game.fruit[next]].toLowerCase();
      info.textContent = 'Move ' + direction(state.here, next) + ' to ' + target + '.';
    }
  }
  function submit() {
    if (!state.delivered || signal.aborted || !element.contains(root)) return;
    cleanup();
    onFinish({ score: state.score });
  }

  undo.addEventListener('click', back, { signal });
  hint.addEventListener('click', suggest, { signal });
  serve.addEventListener('click', submit, { signal });
  map.addEventListener(
    'click',
    (e) => {
      const cell = e.target.closest('[data-tree]');
      if (cell && Number(cell.dataset.tree) !== state.here) move(Number(cell.dataset.tree));
    },
    { signal },
  );

  // A single tap moves one square. Dragging the basket lets you draw a route
  // and sliding it back over the trail undoes the last pickup.
  map.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || drag !== null || Number(e.target.dataset.tree) !== state.here) return;
      map.setPointerCapture(e.pointerId);
      drag = e.pointerId;
    },
    { signal },
  );
  map.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== drag) return;
      const r = map.getBoundingClientRect();
      const x = Math.floor((SIZE * (e.clientX - r.left)) / r.width);
      const y = Math.floor((SIZE * (e.clientY - r.top)) / r.height);
      if (x >= 0 && x < SIZE && y >= 0 && y < SIZE && x + y * SIZE !== state.here)
        move(x + y * SIZE, true);
    },
    { signal },
  );
  map.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.pointerId === drag) drag = null;
    },
    { signal },
  );
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const d = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d && e.key !== 'Backspace') return;
      e.preventDefault();
      if (e.key === 'Backspace') back();
      else move(state.here + d);
      cells[state.here].focus({ preventScroll: true });
    },
    { signal },
  );
  render();
  return cleanup;
}
