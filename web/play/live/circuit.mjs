// A wire has exactly two open ends. Bits run clockwise from north.
const N = 1,
  E = 2,
  S = 4,
  W = 8;
const exits = [N, E, S, W];
const directions = ['up', 'right', 'down', 'left'];
export const rotateWire = (wire) => ((wire << 1) & 15) | (wire >> 3);
const opposite = (end) => rotateWire(rotateWire(end));
function next(tile, end) {
  if (end === W) return tile % 3 === 0 ? -1 : tile - 1;
  if (end === E) return tile % 3 === 2 ? -1 : tile + 1;
  return tile + (end === N ? -3 : 3);
}

// Follow only the reciprocal connections from the battery. Record the
// incoming end so each animated pulse flows in the correct direction.
export function traceCircuit({ source, target, tiles }) {
  const live = new Map();
  let i = source,
    from = W;
  while (tiles[i] & from && !live.has(i)) {
    live.set(i, from);
    const to = tiles[i] ^ from;
    if (i === target && to === E) return { live, connected: true };
    i = next(i, to);
    from = opposite(to);
  }
  return { live, connected: false };
}

// Search simple paths, trying each distinct orientation of the next tile.
// This gives the cheapest current solution even after a detour by the player.
export function solveCircuit({ source, target, tiles }) {
  let best = null;
  function visit(i, from, seen, moves) {
    if (!tiles[i] || seen & (1 << i)) return;
    let wire = tiles[i];
    do {
      if (best && moves.length >= best.length) return;
      if (wire & from) {
        const to = wire ^ from;
        if (i === target && to === E) best = moves;
        else visit(next(i, to), opposite(to), seen | (1 << i), moves);
      }
      wire = rotateWire(wire);
      moves = moves.concat(i);
    } while (wire !== tiles[i]);
  }
  visit(source, W, 0, []);
  return best;
}

const routes = [
  [0, 1, 4, 7, 8],
  [0, 3, 4, 1, 2],
  [3, 0, 1, 4, 7, 8],
  [0, 1, 2, 5, 4, 3, 6, 7, 8],
  [3, 6, 7, 8, 5],
  [0, 3, 6, 7, 4, 5],
  [0, 1, 4, 3, 6, 7, 8],
  [3, 0, 1, 4, 7, 8, 5],
];
export function createCircuit(seed) {
  let state = Number(seed) >>> 0;
  const pick = (n) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state * n) / 4294967296);
  };
  for (let attempt = 0; attempt < 24; attempt++) {
    let route = routes[pick(routes.length)];
    if (pick(2)) route = route.map((i) => 6 - i + 2 * (i % 3));
    if (pick(2)) route = route.map((i) => i + 2 - 2 * (i % 3)).reverse();
    const source = route[0],
      target = route.at(-1);
    const tiles = Array.from({ length: 9 }, () => [N | S, E | W, N | E, E | S, S | W, W | N][pick(6)]);
    let from = W;
    for (const [index, i] of route.entries()) {
      const to = i === target ? E : exits.find((end) => next(i, end) === route[index + 1]);
      let wire = from | to;
      // The battery starts with at least one wire lit.
      if (i !== source) for (let j = pick(4); j > 0; j--) wire = rotateWire(wire);
      tiles[i] = wire;
      from = opposite(to);
    }
    const board = { source, target, tiles };
    board.par = solveCircuit(board).length;
    if (board.par >= 4 && board.par <= 8) return board;
  }
  // A deterministic fallback bounds generation even for unlucky seeds.
  const board = {
    source: 0,
    target: 8,
    tiles: [E | W, E | S, N | S, N | E, E | W, N | S, S | W, W | N, N | S],
  };
  return { ...board, par: solveCircuit(board).length };
}

const styles = `
.circuit .case{background:#24223b;border:3px solid var(--ink);border-radius:12px;padding:10px 6px 12px;box-shadow:inset 0 0 0 2px #655b80,inset 0 -6px #15142a}
.circuit .board{display:grid;grid-template-columns:2fr repeat(3,3fr) 2fr;grid-template-rows:repeat(3,1fr);aspect-ratio:13/9;background:radial-gradient(#56516b 1px,transparent 1.5px) 0 0/10px 10px}
.circuit .score{display:flex;justify-content:space-between;align-items:center;background:#16142b;border-radius:5px;padding:7px 11px;margin:0 5px 8px;color:#fff5d8;font:14px var(--font)}
.circuit .score b{font-weight:400;color:var(--gold)}
.circuit [data-tile]{min-height:0;min-width:0;position:relative;display:block;color:#abb6d2;background:#454264;box-shadow:inset 0 0 0 2px #242036,inset 0 0 0 4px #605f83,inset 0 -6px #302a4e;padding:0;border-radius:8px;overflow:hidden}
.circuit [data-tile]:focus-visible{z-index:1;outline-offset:-4px;outline-color:#fffbd7}
.circuit [data-tile].hot{background:#165352;box-shadow:inset 0 0 0 2px #171931,inset 0 0 0 4px #308979,inset 0 -6px #133c46;color:#49efc7}
.circuit [data-tile].hint{outline:3px solid var(--gold);outline-offset:-4px;z-index:1}
.circuit .board svg{width:100%;height:100%;display:block;shape-rendering:crispEdges}
.circuit [data-tile] svg{position:absolute;inset:0;transition:transform .13s ease-out}
.circuit .pulse{display:none;stroke:#effff6;stroke-width:3;stroke-dasharray:4 16}
.circuit .hot .pulse{display:block;animation:circuitPulse 1s linear infinite}
.circuit .hot.reverse .pulse{animation-direction:reverse}
.circuit .hot .core{fill:var(--gold)}
@keyframes circuitPulse{to{stroke-dashoffset:-20}}
@media (prefers-reduced-motion:reduce){.circuit [data-tile] svg{transition:none}.circuit .hot .pulse{animation:none}}
.circuit .tip{font-size:14px;margin:10px 0 0;text-align:center;color:#60402d}
.circuit .tools{display:flex;gap:10px;margin-top:10px}
.circuit .tools button{font:15px var(--font);flex:1}
.circuit .input{grid-column:1}
.circuit .output{grid-column:5;color:#d49c7f}
.circuit .output.hot{color:var(--mint)}
.circuit .case [data-tile]:disabled{opacity:1}
`;
const battery = `<svg viewBox="0 0 32 48" aria-hidden="true">
  <path fill="#11162b" d="M4 10h5V7h10v3h5v8h8v12h-8v8H4z"/>
  <path fill="#ffc52f" d="M6 12h16v24H6z"/><path fill="#fff198" d="M6 12h16v3H8v19H6z"/>
  <path fill="#d87c30" d="M6 34h16v2H6z"/>
  <path fill="#402847" d="M14 16h5l-4 7h4l-7 10 1-7H9z"/>
  <path fill="#9ec0c3" d="M11 8h6v3h-6z"/><path fill="#49efc7" d="M24 20h8v8h-8z"/>
  <path fill="#ffffd8" d="M24 23h8v2h-8z"/>
</svg>`;
const router = `<svg viewBox="0 0 32 48" aria-hidden="true">
  <path fill="#121328" d="M0 18h6v-4h3v9h17v-9h3v21H6v-5H0z"/>
  <path fill="currentColor" d="M0 20h7v8H0zM11 11h13v2H11zM9 13h2v2H9zM24 13h2v2h-2zM13 15h9v2h-9zM16 19h3v2h-3z"/>
  <path fill="#91adca" d="M8 25h19v8H8z"/><path fill="#fff5d9" d="M8 25h19v3H8z"/>
  <path fill="#2d3051" d="M10 29h8v2h-8z"/><path fill="currentColor" d="M21 29h4v2h-4z"/>
</svg>`;
const tileName = (i) => 'ABC'[i % 3] + (Math.floor(i / 3) + 1);
function wireArt(mask) {
  const endpoints = ['20 0', '40 20', '20 40', '0 20'].filter((_, d) => mask & exits[d]);
  const d = 'M' + endpoints[0] + 'L20 20L' + endpoints[1];
  return `<svg viewBox="0 0 40 40" aria-hidden="true" fill="none">
    <path d="${d}" stroke="#18182e" stroke-width="12"/>
    <path d="${d}" stroke="currentColor" stroke-width="8"/>
    <path d="${d}" class="pulse"/>
    <path fill="#171730" d="M14 14h12v12H14z"/><path fill="currentColor" d="M16 16h8v8h-8z"/>
    <path class="core" fill="#595571" d="M18 18h4v4h-4z"/>
  </svg>`;
}

export function mountCircuit(element, seed, onWin) {
  const original = createCircuit(seed);
  const board = { ...original, tiles: original.tiles.slice() };
  const { source, target, tiles, par } = board;
  const turns = tiles.map(() => 0);
  let moves = 0,
    won = false,
    hint = null;
  element.innerHTML = `<div class="circuit"><style>${styles}</style>
    <p>Tap tiles to turn them clockwise. Connect the battery to the router.</p>
    <div class="case">
      <div class="score"><span>Moves <output>0</output></span><b>Target ${par}</b></div>
      <div class="board" role="group" aria-label="Battery left of ${tileName(source)}. Router right of ${tileName(target)}.">
        <span class="input" style="grid-row:${Math.floor(source / 3) + 1}">${battery}</span>
        ${tiles.map((wire, i) => `<button type="button" data-tile="${i}" style="grid-column:${2 + (i % 3)};grid-row:${1 + Math.floor(i / 3)}">${wireArt(wire)}</button>`).join('')}
        <span class="output" style="grid-row:${Math.floor(target / 3) + 1}">${router}</span>
      </div>
    </div>
    <div class="tip" role="status"></div>
    <div class="tools">
      <button type="button" class="light" data-reset>Reset</button>
      <button type="button" class="gold" data-hint>Hint</button>
    </div>
  </div>`;
  const root = element.querySelector('.circuit');
  const buttons = [...root.querySelectorAll('[data-tile]')];
  const tip = root.querySelector('.tip');
  function highlight() {
    buttons[hint.tile].classList.add('hint');
    tip.textContent = 'Turn the gold tile ' + ['', 'once', 'twice', 'three times'][hint.left] + '.';
  }
  function draw() {
    const { live, connected } = traceCircuit(board);
    won = connected;
    root.querySelector('output').textContent = moves;
    root.querySelector('.output').classList.toggle('hot', connected);
    tip.textContent = connected
      ? 'Power restored!'
      : moves >= par
        ? 'Keep going. No move limit.'
        : 'The green wires have power.';
    buttons.forEach((button, i) => {
      let first = exits.find((end) => original.tiles[i] & end);
      for (let n = turns[i] % 4; n > 0; n--) first = rotateWire(first);
      button.classList.remove('hint');
      button.classList.toggle('hot', live.has(i));
      button.classList.toggle('reverse', live.has(i) && first !== live.get(i));
      button.querySelector('svg').style.transform = 'rotate(' + turns[i] * 90 + 'deg)';
      const ends = directions.filter((_, d) => tiles[i] & exits[d]);
      button.setAttribute(
        'aria-label',
        tileName(i) + ', ' + ends.join(' and ') + (live.has(i) ? ', powered' : '') + '. Turn clockwise',
      );
      button.disabled = connected;
    });
    if (hint && !connected) highlight();
    if (connected) {
      for (const button of root.querySelectorAll('button')) button.disabled = true;
      onWin({ moves, par });
    }
  }
  buttons.forEach((button, i) =>
    button.addEventListener('click', () => {
      if (won) return;
      if (hint && (hint.tile !== i || --hint.left === 0)) hint = null;
      turns[i]++;
      moves++;
      tiles[i] = rotateWire(tiles[i]);
      draw();
    }),
  );
  root.querySelector('[data-hint]').addEventListener('click', () => {
    if (won) return;
    const plan = solveCircuit(board);
    hint = { tile: plan[0], left: plan.filter((index) => index === plan[0]).length };
    highlight();
    buttons[hint.tile].focus({ preventScroll: true });
  });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    if (won) return;
    moves = 0;
    hint = null;
    turns.fill(0);
    tiles.splice(0, tiles.length, ...original.tiles);
    draw();
  });
  draw();
}
