// Bay Run. Rows have arrival times, so collision detection is independent of
// display refresh rate and the scenery can scroll faster on the home stretch.
const DURATION = 24;
const limit = (lane) => Math.max(0, Math.min(2, lane));

export function createRun(seed) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rows = [];
  let lane = 1;
  for (let i = 0; i < 20; i++) {
    // Lead with a free coin. Every next coin is at most one move away.
    if (i === 1 || (i > 1 && (lane === rows[i - 2].lane || random() > 0.22)))
      lane = lane === 1 ? (random() < 0.5 ? 0 : 2) : 1;
    const first = (lane + (random() < 0.5 ? 1 : 2)) % 3;
    const lanes = [null, null, null];
    lanes[lane] = 'coin';
    lanes[first] = i % 2 ? 'puddle' : 'cone';
    if (i > 4 && random() < i / 20) lanes[3 - lane - first] = i % 2 ? 'cone' : 'puddle';
    rows.push({ at: 1.85 + 1.34 * i - 0.012 * i * i, lane, lanes });
  }
  return { rows, time: 0, lane: 1, target: 1, next: 0, score: 0, streak: 0, last: null };
}

export function steer(run, step) {
  if (run.time < DURATION) run.target = limit(run.target + Math.sign(step));
}

export function advanceRun(run, dt) {
  if (!(dt > 0) || run.time >= DURATION) return;
  const until = Math.min(run.time + dt, DURATION);
  function move(to) {
    const travel = (to - run.time) * 6;
    run.lane += Math.max(-travel, Math.min(travel, run.target - run.lane));
    run.time = to;
  }
  while (run.next < run.rows.length && run.rows[run.next].at <= until) {
    const { at, lanes } = run.rows[run.next++];
    move(at);
    const lane = Math.round(run.lane);
    const item = lanes[lane];
    const delta = item === 'coin' ? 5 : item ? -3 : 0;
    run.streak = item === 'coin' ? run.streak + 1 : 0;
    run.score = Math.max(0, run.score + delta);
    run.last = { item, at, lane };
  }
  move(until);
}

const W = 188,
  H = 166,
  LOOP = 512,
  Y = 119;
const xAt = (lane) => Math.round(W / 2 + (lane - 1) * 34);
const distance = (t) => 62 * t + 1.9 * t * t;
const ink = '#231b36',
  milk = '#fff7d0',
  gold = '#ffd855',
  teal = '#4cf4ce',
  coral = '#ff6754';
function brush(ctx) {
  function r(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function cut(x, y, w, h, color, corner = 1) {
    r(x + corner, y, w - 2 * corner, h, color);
    r(x, y + corner, w, h - 2 * corner, color);
  }
  function line(x, y, u, v, color, w = 1) {
    const steps = Math.max(1, Math.abs(u - x), Math.abs(v - y));
    for (let i = 0; i <= steps; i++)
      r(Math.round(x + ((u - x) * i) / steps), Math.round(y + ((v - y) * i) / steps), w, w, color);
  }
  return { r, cut, line };
}

// A single repeating strip keeps the beach and fish market off the hot path.
function shoreline() {
  const strip = document.createElement('canvas');
  strip.width = W;
  strip.height = LOOP;
  const { r, cut, line } = brush(strip.getContext('2d'));
  r(0, 0, W, LOOP, '#5d5675');
  // Foam, sand, and the promenade.
  r(0, 0, 38, LOOP, '#1da7bb');
  r(152, 0, 36, LOOP, '#d99263');
  for (let y = 0; y < LOOP; y++) {
    const wave = Math.round(3 * Math.cos((y * Math.PI) / 32) + Math.sin((y * Math.PI) / 8));
    r(9 + wave, y, 10, 1, '#35c9c3');
    r(17 + wave, y, 5, 1, '#84e8cd');
    r(21 + wave, y, 2, 1, '#fff8d9');
    r(23 + wave, y, 6, 1, '#ffbb67');
    r(26 + wave, y, 12 - wave, 1, '#ffe094');
    if (y % 9 === 0) r(y % 17, y, 4, 1, '#adf5d8');
    if (y % 13 === 0) r(28 + (y % 9), y, 2, 1, '#efad5d');
    if (y % 8 === 0) r(152, y, 36, 1, '#ecb26f');
    if (y % 8 === 1) r(154 + (y % 16), y, 1, 7, '#bc725e');
  }
  // Sun-faded lane dividers and alternating curb stones.
  for (const x of [38, 145]) {
    r(x, 0, 5, LOOP, ink);
    r(x - 1, 0, 1, LOOP, '#613754');
    for (let y = 0; y < LOOP; y += 8) {
      r(x + 1, y, 3, 8, y % 16 ? '#e06b53' : '#f3c582');
      r(x + 1, y, 3, 1, y % 16 ? '#ff9f6a' : milk);
    }
  }
  for (const x of [44, 142]) r(x, 0, 2, LOOP, '#f3be7c');
  for (const x of [77, 111]) for (let y = 0; y < LOOP; y += 32) r(x - 1, y, 2, 15, '#cdb599');
  for (let i = 0; i < 140; i++)
    r(47 + ((i * 43) % 93), (i * 47) % LOOP, 1 + (i % 3), 1, i % 2 ? '#534d6b' : '#6c617d');
  for (let y = 0; y < LOOP; y += 256)
    for (let lane = 0; lane < 3; lane++) {
      const x = xAt(lane);
      for (let k = 0; k < 2; k++)
        for (let i = -6; i <= 6; i++) r(x + i, y + k * 7 + Math.floor(Math.abs(i) / 2), 1, 3, '#786b83');
    }

  function palm(x, y) {
    cut(x - 9, y + 25, 22, 5, '#43203f55', 2);
    line(x - 2, y + 8, x + 2, y + 23, ink, 5);
    line(x - 1, y + 9, x + 3, y + 23, '#a85f42', 3);
    for (let i = 0; i < 4; i++) r(x + i, y + 13 + i * 4, 2, 2, '#ffb25d');
    for (const outline of [true, false])
      for (const [dx, dy] of [
        [-8, 13],
        [9, 11],
        [-14, 5],
        [13, 3],
        [-10, -4],
        [9, -6],
        [1, -8],
      ]) {
        for (let i = 0; i <= 10; i++) {
          const u = x + Math.round((dx * i) / 10),
            v = y + Math.round((dy * i) / 10 - (i * (10 - i)) / 5);
          const n = i < 8 ? 4 : 11 - i;
          if (outline) {
            r(u - 2, v - 1, n + 2, n + 2, '#1c4747');
            continue;
          }
          r(u - 1, v, n, n, dy > 9 ? '#248768' : '#50b859');
          r(u - 1, v, 1, n - 1, dy > 9 ? '#94dc56' : '#cbeb6d');
        }
      }
    cut(x - 3, y + 1, 5, 5, '#764138');
    r(x - 2, y + 2, 2, 2, '#f29148');
  }
  function parasol(x, y, color) {
    cut(x - 6, y + 4, 19, 14, '#a0444566', 4);
    cut(x - 10, y - 10, 21, 21, ink, 5);
    cut(x - 11, y - 7, 23, 15, ink, 3);
    for (let j = -9; j <= 9; j++)
      for (let i = -10; i <= 10; i++) {
        if (i * i + j * j > 106) continue;
        const edge = Math.abs(i) > Math.abs(j);
        const light = i > 0 === j > 0;
        r(x + i, y + j, 1, 1, edge === light ? color : milk);
      }
    cut(x - 2, y - 2, 5, 5, '#ad4853');
    r(x - 1, y - 1, 2, 2, gold);
  }
  function market(y, color, shadow) {
    // Sloping roof over striped awnings, produce on the outdoor counter.
    cut(154, y + 2, 36, 86, '#6d3f54', 2);
    r(155, y, 34, 77, ink);
    r(156, y + 2, 33, 72, shadow);
    for (let i = 0; i < 8; i++) {
      r(157 + 4 * i, y + 2, 3, 51, color);
      r(157 + 4 * i, y + 3, 1, 50, '#fff0a75c');
    }
    r(155, y + 48, 33, 5, ink);
    r(156, y + 49, 32, 2, '#ffa464');
    for (let i = 0; i < 7; i++) {
      const x = 153 + 5 * i;
      r(x, y + 54, 5, 16, ink);
      r(x, y + 55, 5, 10, i % 2 ? color : milk);
      cut(x, y + 64, 5, 5, i % 2 ? shadow : '#efb773');
      r(x, y + 55, 5, 1, i % 2 ? '#ffb87d' : '#fff');
    }
    r(157, y + 73, 31, 10, ink);
    for (let i = 0; i < 3; i++) {
      r(158 + i * 10, y + 74, 9, 8, '#99533b');
      for (let k = 0; k < 4; k++) {
        const u = 158 + i * 10 + (k % 2) * 4,
          v = y + 74 + Math.floor(k / 2) * 3;
        cut(u, v, 4, 4, [coral, '#a7e564', gold][i]);
        r(u + 1, v, 1, 1, milk);
      }
      r(158 + i * 10, y + 81, 9, 1, '#e1974f');
    }
    // Small skylight.
    cut(163, y + 15, 19, 19, ink);
    r(164, y + 16, 17, 16, '#246587');
    r(165, y + 17, 15, 12, '#52c2cd');
    for (let i = 0; i < 3; i++) line(165 + i * 4, y + 23, 171 + i * 4, y + 17, '#93f5dc');
    r(172, y + 16, 2, 16, ink);
    r(164, y + 24, 17, 2, ink);
  }
  function jetty(y) {
    // Wooden jetty, mooring piles and a small canoe.
    cut(4, y + 32, 31, 19, '#23335777', 2);
    cut(3, y + 28, 32, 19, ink, 2);
    for (let x = 4; x < 35; x += 4) {
      r(x, y + 29, 3, 17, '#c16543');
      r(x, y + 30, 2, 14, '#f5a655');
    }
    for (const x of [4, 24])
      for (const v of [y + 26, y + 43]) {
        cut(x, v, 6, 7, ink);
        cut(x + 1, v + 1, 4, 4, '#ffca79');
      }
    line(7, y + 31, 10, y + 7, ink);
    for (let j = 0; j < 26; j++) {
      const w = Math.min(6, 1 + Math.floor(j / 2), Math.ceil((26 - j) / 2));
      r(11 - w, y + j, w * 2 + 1, 1, '#223356');
      if (w > 1) r(12 - w, y + j, w * 2 - 1, 1, milk);
      if (w > 2) r(13 - w, y + j, w * 2 - 3, 1, '#c46041');
      if (w > 3 && j % 6 < 2) r(13 - w, y + j, w * 2 - 3, 1, '#ffc673');
    }
    line(16, y + 9, 6, y + 20, ink, 2);
    line(16, y + 9, 6, y + 20, gold);
    cut(4, y + 19, 4, 4, coral);
  }
  function garden(y) {
    // Café terrace with flower boxes.
    for (let i = 0; i < 2; i++) {
      const v = y + 51 * i;
      cut(154, v, 31, 15, ink);
      r(155, v + 1, 29, 8, '#21715c');
      r(155, v + 9, 29, 4, '#c46543');
      r(155, v + 9, 29, 1, '#ffb054');
      for (let k = 0; k < 6; k++) {
        const x = 156 + k * 5,
          j = v + 2 * (k % 2);
        cut(x - 1, j - 2, 6, 8, '#79b746');
        cut(x, j, 5, 5, k % 3 === 0 ? milk : '#ff6585');
        r(x + 2, j + 2, 1, 1, gold);
      }
    }
    parasol(170, y + 32, '#f16e5b');
    for (const u of [155, 181]) {
      cut(u, y + 28, 6, 9, ink);
      r(u + 1, y + 29, 4, 6, '#bd5c47');
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = i * 128;
    palm(21, y + 14);
    if (i === 2) garden(y + 8);
    else palm(168, y + (i === 0 ? 102 : 12));
    const c = [coral, '#19a3a0', '#ca63a3', '#6b80c9'][i];
    if (i === 2) palm(168, y + 95);
    else market(y + (i === 0 ? 7 : 40), c, ['#b54147', '#1d6072', '#7b396a', '#424573'][i]);
    if (i % 2 === 1) {
      jetty(y + 54);
      continue;
    }
    parasol(23, y + 83, c);
    // A striped towel and a drifting life ring.
    r(27, y + 91, 8, 16, milk);
    for (let k = 1; k < 16; k += 4) r(27, y + 91 + k, 8, 2, c);
    cut(4, y + 51, 10, 10, '#176b89', 2);
    cut(4, y + 49, 10, 10, milk, 2);
    r(7, y + 49, 4, 10, coral);
    r(4, y + 52, 10, 4, coral);
    cut(6, y + 51, 6, 6, '#167396');
    cut(7, y + 52, 4, 4, '#35c9c3');
  }
  return strip;
}

// Lanterns and a headlight come on at dusk in the last half of the ride.
function lanterns(ctx, { r, cut }, scroll, t, x) {
  const dusk = Math.min(1, Math.max(0, (t - 11) / 8));
  ctx.globalAlpha = dusk;
  r(0, 0, W, H, '#291a6191');
  for (let y = 0; y < 31; y++)
    r(
      x - 4 - Math.floor(y * 0.24),
      Y - 11 - y,
      9 + 2 * Math.floor(y * 0.24),
      1,
      y < 20 ? '#fff79445' : '#fff79425',
    );
  ctx.globalAlpha = 1;
  for (let y = (scroll % 128) - 128; y < H + 25; y += 128) {
    for (const u of [35, 153]) {
      const v = u === 35 ? y : y + 40;
      if (v < -20 || v > H + 20) continue;
      cut(u - 2, v + 12, 6, 4, ink);
      r(u - 1, v, 3, 14, ink);
      r(u, v + 2, 1, 11, '#ae574f');
      r(u - 4, v - 5, 9, 2, ink);
      cut(u - 4, v - 4, 9, 9, ink, 2);
      cut(u - 3, v - 3, 7, 7, '#ea494f');
      r(u - 1, v - 3, 3, 7, dusk > 0.5 ? milk : '#ffaf55');
      ctx.globalAlpha = dusk;
      cut(u - 15, v - 15, 31, 31, '#ffa6462b', 6);
      cut(u - 9, v - 9, 19, 19, '#ffcb453f', 4);
      r(u - 2, v - 2, 5, 5, '#fff9c6bd');
      ctx.globalAlpha = 1;
    }
  }
}

function traffic({ r, cut }, kind, x, y, frame) {
  cut(x - 8, y + 5, 18, 4, '#372b48', 2);
  if (kind === 'coin') {
    const half = [6, 5, 3, 5][frame];
    cut(x - half - 1, y - 8, half * 2 + 3, 15, '#583247', half > 3 ? 3 : 2);
    cut(x - half, y - 7, half * 2 + 1, 12, '#e4832d', 2);
    cut(x - half, y - 7, half * 2, 10, gold, 2);
    if (half > 3) {
      cut(x - half + 2, y - 5, half * 2 - 4, 7, '#ea942c');
      r(x - 1, y - 4, 2, 5, milk);
      r(x - 2, y - 7, 4, 1, milk);
      r(x - half, y - 5, 1, 4, milk);
    }
    if (!frame) {
      r(x + 4, y - 10, 1, 5, milk);
      r(x + 2, y - 8, 5, 1, milk);
    }
  } else if (kind === 'cone') {
    cut(x - 9, y + 1, 18, 7, ink);
    r(x - 7, y + 3, 14, 3, '#bc3850');
    r(x - 7, y + 2, 14, 2, '#f6793e');
    for (let i = 0; i < 14; i++) {
      const w = 2 + Math.floor(i / 3);
      r(x - w, y - 10 + i, w * 2 + 1, 1, ink);
      if (i) {
        const stripe = i === 4 || i === 5 || i === 9 || i === 10;
        r(x - w + 1, y - 10 + i, w * 2 - 1, 1, stripe ? milk : '#ff6031');
        r(x - w + 1, y - 10 + i, 1, 1, stripe ? '#fff' : '#ffb553');
        r(x + w - 1, y - 10 + i, 1, 1, stripe ? '#efbd88' : '#c93541');
      }
    }
  } else {
    cut(x - 12, y - 5, 24, 11, ink, 3);
    cut(x - 10, y - 7, 16, 14, ink, 3);
    cut(x - 11, y - 4, 22, 9, '#2458ac', 3);
    cut(x - 9, y - 6, 14, 12, '#3c77d4', 2);
    cut(x - 7, y - 4, 17, 7, '#4aacea', 2);
    r(x - 7 + frame, y - 3, 7, 1, milk);
    r(x - 8, y + 1, 3, 1, teal);
    r(x + 4 - frame, y + 2, 5, 1, '#acf7ef');
    r(x + 9, y - 6, 2, 2, '#93e5ff');
    r(x - 12, y + 5, 2, 2, '#93e5ff');
  }
}

// Scooter seen from above. Lean the helmet into a turn and stream the scarf
// away from it. The delivery bag carries a miniature Miso patch.
function scooter({ r, cut, line }, x, y, frame, turn, streak, hurt) {
  cut(x - 10, y - 4, 22, 22, '#37274586', 4);
  const bump = frame % 2;
  if (streak >= 4) {
    for (const s of [-1, 1]) {
      r(x + s * 7, y + 12, 2, 6 + bump * 3, streak >= 8 ? gold : teal);
      r(x + s * 7, y + 21 + bump * 3, 1, 3, milk);
    }
  }
  cut(x - 3, y + 10, 7, 9, ink);
  r(x - 1, y + 15 + bump, 2, 2, '#69627b');
  for (const s of [-1, 1]) {
    const u = x + s * 8;
    line(u, y - 4, x + s * 10, y - 10, ink, 2);
    cut(x + s * 10 - 2, y - 13, 5, 5, ink);
    r(x + s * 10 - 1, y - 12, 3, 2, '#94ddff');
    cut(u - 2, y - 6, 5, 6, ink);
    r(u - 1, y - 5, 3, 3, '#ffa85d');
    cut(u - 2, y - 1, 5, 10, ink);
    r(u - 1, y + 3, 3, 3, '#405086');
    r(u - 1, y + 6, 3, 1, milk);
  }
  cut(x - 8, y - 3, 17, 19, ink, 3);
  cut(x - 7, y - 2, 15, 17, '#af2848', 3);
  cut(x - 7, y + 4, 15, 9, hurt ? '#ffa355' : coral, 2);
  r(x - 6, y + 8, 2, 2, gold);
  r(x + 5, y + 8, 2, 2, gold);
  cut(x - 4, y + 9, 9, 5, ink);
  r(x - 3, y + 10, 7, 2, bump ? '#f84b50' : '#ffcb6e');
  r(x - 2, y + 13, 5, 1, milk);
  cut(x - 7, y - 7, 15, 15, ink, 3);
  cut(x - 6, y - 6, 13, 13, '#22998e', 2);
  r(x - 5, y - 4, 11, 8, '#65e1bd');
  // Cat ears and glowing eyes.
  cut(x - 4, y + 1, 9, 5, ink);
  r(x - 4, y - 1, 2, 3, ink);
  r(x + 3, y - 1, 2, 3, ink);
  r(x - 2, y + 3, 1, 1, gold);
  r(x + 2, y + 3, 1, 1, gold);
  const tip = x + 9 + (frame % 3) - turn * 2;
  line(x + 3, y - 6, tip, y + 2, ink, 4);
  line(x + 4, y - 6, tip + 1, y + 2, '#bd66ed', 2);
  r(tip + 1, y + 1, 2, 1, milk);
  const h = x + turn * 2,
    top = y - 18 + bump;
  cut(h - 8, top, 17, 15, ink, 4);
  cut(h - 7, top + 1, 15, 13, '#de8262', 3);
  cut(h - 7, top + 1, 14, 11, milk, 3);
  r(h - 2, top + 1, 5, 12, coral);
  r(h, top + 1, 1, 12, '#ffbc5a');
  r(h - 5, top + 3, 2, 2, '#fff');
  r(h + 5, top + 8, 2, 2, '#ba5548');
  r(h - 6, top + 8, 2, 2, '#ba5548');
}

function flag({ r }, y) {
  if (y < -10 || y >= H) return;
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 2; j++) r(46 + i * 4, y + j * 4, 4, 4, (i + j) % 2 ? milk : ink);
}

function render(canvas, run, reducedMotion) {
  const ctx = canvas.getContext('2d');
  const art = brush(ctx);
  const strip = shoreline();
  const { r, cut } = art;
  ctx.imageSmoothingEnabled = false;
  return function paint(ready = false) {
    const t = run.time,
      frame = reducedMotion ? 0 : Math.floor(t * 8) % 4;
    const scroll = Math.round(distance(t));
    const offset = scroll % LOOP;
    ctx.drawImage(strip, 0, offset - LOOP);
    ctx.drawImage(strip, 0, offset);
    lanterns(ctx, art, scroll, t, xAt(run.lane));
    if (!reducedMotion)
      for (let i = 0; i < 7; i++) {
        const x = 3 + ((5 * i + frame) % 10),
          y = (19 + 27 * i + Math.floor(t * 10)) % (H + 9);
        r(x - 2, y, 5, 1, milk);
        if (i % 3 === 0) r(x, y - 1, 1, 3, milk);
      }
    flag(art, scroll + 94);
    flag(art, scroll + Y - Math.round(distance(DURATION - 0.35)));
    if (ready) {
      traffic(art, 'cone', xAt(0), 68, frame);
      traffic(art, 'coin', xAt(1), 62, frame);
      traffic(art, 'puddle', xAt(2), 67, frame);
      traffic(art, 'coin', xAt(0), 21, frame);
      traffic(art, 'cone', xAt(2), 17, frame);
    } else {
      for (const row of run.rows) {
        const y = Y + scroll - Math.round(distance(row.at));
        if (y < -12) break;
        if (y > H + 12) continue;
        row.lanes.forEach((kind, lane) => {
          if (kind && !(run.last?.at === row.at && run.last.lane === lane))
            traffic(art, kind, xAt(lane), y, frame);
        });
      }
    }
    const age = run.last ? t - run.last.at : 1;
    const bonus = run.last?.item === 'coin';
    const hurt = age < 0.32 && run.last.item && !bonus;
    const x = xAt(run.lane),
      y = Y + 6;
    if (t > 0 && !reducedMotion)
      for (let i = 0; i < 3; i++) {
        const v = (frame + i * 3) % 5;
        cut(x - 2 + i * (i - 1) - v, y + 19 + v * 4, 3 + v, 4, '#ffd9b454');
      }
    scooter(
      art,
      x,
      y + (hurt && !reducedMotion ? (frame % 2) * 2 : 0),
      frame,
      Math.sign(run.target - run.lane),
      run.streak,
      hurt,
    );
    if (t > DURATION - 0.48 && !reducedMotion) {
      for (let i = 0; i < 42; i++) {
        const py = Math.round((t - DURATION + 0.48) * 260) + ((i * 17) % 96) - 70;
        r((i * 51 + frame) % W, py, 1 + (i % 2), 3, [coral, teal, milk, gold][i % 4]);
      }
    }
    if (age < 0.48 && run.last.item) {
      const color = bonus ? gold : run.last.item === 'puddle' ? '#6de0ff' : coral;
      const u = xAt(run.last.lane);
      if (!reducedMotion)
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5;
          const px = u + Math.round(Math.sin(a) * (11 + age * 30));
          const py = y + Math.round(Math.cos(a) * (15 + age * 25) - age * 8);
          r(px - 1, py, 3, 1, color);
          r(px, py - 1, 1, 3, milk);
        }
      const py = y - 28 - Math.round(age * (reducedMotion ? 0 : 23));
      cut(u - 10, py - 7, 21, 13, ink, 2);
      // Tiny pixel digits stay crisp when the canvas is scaled to a phone.
      const digits = bonus
        ? ['0000111', '0100100', '1110111', '0100001', '0000111']
        : ['0000111', '0000001', '1110111', '0000001', '0000111'];
      digits.forEach((row, j) => {
        for (let i = 0; i < 7; i++) if (row[i] === '1') r(u - 7 + 2 * i, py - 6 + 2 * j, 2, 2, color);
      });
    }
  };
}

export function mountArcade(element, seed, onFinish, { sound } = {}) {
  const run = createRun(seed);
  const listener = new AbortController();
  const options = { signal: listener.signal };
  element.innerHTML = `
    <div class="bay-run">
      <div class="bay-cabinet">
        <div class="bay-hud">
          <span>Score <b class="bay-score" aria-live="polite">000</b></span>
          <span>Streak <b class="bay-chain">0</b></span>
          <span>Time <b class="bay-clock">24</b></span>
        </div>
        <div class="bay-road">
          <canvas width="${W}" height="${H}" aria-label="Bay Run. Use the arrow keys or tap a lane to steer."></canvas>
          <strong hidden>Ride paused</strong>
        </div>
      </div>
      <div class="bay-deck">
        <div class="bay-instructions">Collect coins (+5). Dodge cones and puddles (−3).</div>
        <button class="gold bay-start" type="button">Start ride</button>
        <div class="bay-controls" hidden>
          <button class="gold bay-left" type="button" aria-label="Move left" aria-keyshortcuts="ArrowLeft A">
            <svg viewBox="0 0 18 12" aria-hidden="true"><path fill="currentColor" d="M6 0H8V4H18V8H8V12H6V10H4V8H2V7H0V5H2V4H4V2H6Z"/></svg>
          </button>
          <button class="dark bay-pause" type="button" aria-keyshortcuts="P">Pause</button>
          <button class="gold bay-right" type="button" aria-label="Move right" aria-keyshortcuts="ArrowRight D">
            <svg viewBox="0 0 18 12" aria-hidden="true"><path fill="currentColor" d="M6 0H8V4H18V8H8V12H6V10H4V8H2V7H0V5H2V4H4V2H6Z"/></svg>
          </button>
        </div>
      </div>
    </div>`;
  const el = (selector) => element.querySelector(selector);
  const canvas = el('canvas');
  const cabinet = el('.bay-run');
  const start = el('.bay-start');
  const pause = el('.bay-pause');
  const clock = el('.bay-clock');
  const score = el('.bay-score');
  const chain = el('.bay-chain');
  const paint = render(canvas, run, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let raf = 0,
    last = null,
    playing = false;
  function cleanup() {
    playing = false;
    cancelAnimationFrame(raf);
    listener.abort();
  }
  function frame(now) {
    if (!playing) return;
    if (!cabinet.isConnected) return cleanup();
    // A background tab or a slow frame must not consume the whole ride.
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    const previous = run.next;
    const seconds = Math.ceil(DURATION - run.time);
    advanceRun(run, dt);
    if (previous !== run.next) {
      if (run.last.item && typeof sound === 'function') sound(run.last.item === 'coin');
      score.textContent = String(run.score).padStart(3, '0');
      chain.textContent = run.streak;
    }
    if (seconds !== Math.ceil(DURATION - run.time)) {
      clock.textContent = Math.ceil(DURATION - run.time);
      clock.classList.toggle('bay-low', DURATION - run.time <= 5);
    }
    paint();
    if (run.time >= DURATION) {
      cleanup();
      onFinish({ score: run.score });
    } else raf = requestAnimationFrame(frame);
  }
  function toggle() {
    playing = !playing;
    el('.bay-road strong').hidden = playing;
    pause.textContent = playing ? 'Pause' : 'Resume';
    el('.bay-left').disabled = el('.bay-right').disabled = !playing;
    if (playing) {
      last = null;
      raf = requestAnimationFrame(frame);
    } else cancelAnimationFrame(raf);
  }
  function drive(e) {
    if (!playing) return;
    const { left, width } = canvas.getBoundingClientRect();
    const x = ((e.clientX - left) * W) / width;
    run.target = limit(1 + Math.round((x - W / 2) / 34));
  }
  start.addEventListener(
    'click',
    () => {
      start.hidden = true;
      el('.bay-controls').hidden = false;
      el('.bay-instructions').textContent = 'Steer with the arrow keys or tap a lane.';
      toggle();
    },
    { ...options, once: true },
  );
  pause.addEventListener('click', toggle, options);
  el('.bay-left').addEventListener('click', () => steer(run, -1), options);
  el('.bay-right').addEventListener('click', () => steer(run, 1), options);
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!playing || !e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drive(e);
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) drive(e);
    },
    options,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (!start.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const step = key === 'arrowleft' || key === 'a' ? -1 : key === 'arrowright' || key === 'd' ? 1 : 0;
      if (key !== 'p' && !step) return;
      e.preventDefault();
      if (e.repeat) return;
      if (key === 'p') toggle();
      else if (playing) steer(run, step);
    },
    options,
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && playing) toggle();
    },
    options,
  );
  // The tower can close and reuse the same dialog in a single event.
  // Its earlier queued close event must not cancel the newly mounted ride.
  const dialog = element.closest('dialog');
  dialog?.addEventListener(
    'close',
    () => {
      if (!dialog.open) cleanup();
    },
    options,
  );
  paint(true);
  start.focus({ preventScroll: true });
  return cleanup;
}
