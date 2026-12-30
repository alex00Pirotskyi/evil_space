// Original, front-facing furniture. Each art pixel covers two world pixels.
// All props share the same top-left light and low, warm contact shadow.
const ink = '#291d37',
  plum = '#49314a',
  bronze = '#a25731';
const gold = '#f5a537',
  sun = '#ffdb68',
  cream = '#fff5bb',
  ivory = '#fff9e0';
const walnut = ['#563044', '#995036', '#c37541', '#e69b59', '#ffce81'];
const teal = ['#194051', '#176468', '#238884', '#45b8a0', '#8be2ba'];
const oak = ['#6f3540', '#a34c35', '#d26f3c', '#eb9a51', '#ffd781'];
const charcoal = ['#242339', '#38364d', '#565971', '#797e8d', '#b4b5b1'];
const steel = ['#3a354e', '#53566d', '#757e91', '#acb5b5', '#f0e8d5'];
const red = ['#64283d', '#9d3746', '#cf4746', '#f5724b', '#ffa265'];

function brush(ctx) {
  const r = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const cut = (x, y, w, h, c, edge = 1) => {
    r(x + edge, y, w - edge * 2, edge, c);
    r(x, y + edge, w, h - edge * 2, c);
    r(x + edge, y + h - edge, w - edge * 2, edge, c);
  };
  // Stepped bevel, with one dark pixel of outline.
  const box = (x, y, w, h, p) => {
    cut(x, y, w, h, ink);
    r(x + 1, y + 1, w - 2, h - 2, p[1]);
    r(x + 1, y + 1, w - 3, h - 3, p[2]);
    r(x + 1, y + 1, 1, h - 3, p[3]);
    r(x + 1, y + 1, w - 3, 1, p[4]);
    r(x + 2, y + h - 2, w - 3, 1, p[0]);
  };
  const shadow = (x, y, w, h) => {
    cut(x + 2, y + 1, w, h, '#32143233', 2);
    cut(x + 1, y, w - 3, h - 2, '#32143245', 1);
  };
  return { r, cut, box, shadow };
}

function plate({ r, cut }, x, y) {
  cut(x, y, 16, 9, ink);
  r(x + 1, y + 1, 14, 7, bronze);
  r(x + 1, y + 1, 13, 6, sun);
  r(x + 1, y + 1, 13, 1, cream);
  r(x + 2, y + 4, 1, 1, bronze);
  r(x + 13, y + 4, 1, 1, bronze);
  r(x + 4, y + 2, 3, 5, plum);
  r(x + 5, y + 3, 1, 3, sun);
  r(x + 9, y + 3, 1, 1, plum);
  r(x + 10, y + 2, 1, 5, plum);
  r(x + 9, y + 6, 3, 1, plum);
}

function door(b) {
  const { r, cut, box, shadow } = b;
  shadow(1, 1, 72, 41);
  box(0, 0, 73, 41, teal);
  r(1, 36, 71, 1, teal[0]);
  r(2, 35, 69, 1, teal[4]);
  r(2, 2, 69, 33, teal[3]);
  for (let x of [3, 19, 35, 51, 66]) {
    r(x, 2, 1, 33, teal[2]);
    r(x + 1, 2, 1, 17, teal[4]);
  }
  // Faded wooden rails, recessed panels and dark nail heads.
  for (const [x, w] of [
    [6, 24],
    [35, 18],
    [58, 10],
  ]) {
    for (const y of [5, 21]) {
      r(x, y + 1, w, 12, teal[4]);
      cut(x, y, w, 12, teal[0]);
      r(x + 1, y + 1, w - 2, 10, teal[1]);
      r(x + 2, y + 2, w - 3, 8, teal[2]);
      r(x + 3, y + 3, w - 5, 7, teal[3]);
      r(x + 3, y + 3, w - 5, 1, teal[4]);
      r(x + 4, y + 6, w - 7, 1, teal[2]);
      r(x + 2, y + 10, w - 3, 1, teal[3]);
    }
  }
  for (const x of [8, 54]) {
    box(x, 34, 9, 6, walnut);
    r(x + 2, 35, 5, 2, gold);
    r(x + 3, 36, 1, 1, bronze);
    r(x + 5, 36, 1, 1, bronze);
  }
  for (const [x, y, n] of [
    [2, 3, 6],
    [39, 1, 4],
    [65, 3, 5],
    [29, 28, 3],
    [16, 29, 6],
    [4, 33, 3],
    [52, 34, 5],
    [42, 17, 6],
    [66, 27, 4],
    [20, 5, 3],
  ]) {
    r(x, y, n, 1, walnut[1]);
    r(x + 1, y + 1, n - 1, 1, walnut[4]);
    r(x - 1, y + 2, 1, 1, teal[0]);
  }
  plate(b, 11, 14);
  cut(33, 5, 7, 10, teal[0]);
  cut(31, 3, 8, 9, ink, 2);
  cut(32, 4, 6, 7, bronze);
  cut(32, 4, 6, 5, gold);
  cut(32, 4, 5, 4, sun);
  r(33, 5, 2, 2, ivory);
  r(35, 4, 1, 1, ivory);
}

function pot({ r, cut }, x, y) {
  cut(x, y, 9, 4, '#45253688');
  cut(x + 1, y - 4, 7, 7, ink);
  r(x + 2, y - 2, 5, 4, red[2]);
  r(x + 2, y - 2, 2, 4, red[4]);
  r(x, y - 5, 9, 4, ink);
  r(x + 1, y - 4, 7, 2, walnut[4]);
  cut(x + 2, y - 10, 4, 6, '#234348');
  cut(x, y - 8, 5, 4, '#234348');
  cut(x + 5, y - 9, 5, 5, '#234348');
  r(x + 3, y - 9, 2, 4, '#9cc952');
  r(x + 1, y - 7, 2, 2, '#d0e468');
  r(x + 6, y - 8, 2, 3, '#56a853');
}

function desk(b, opts) {
  const { r, cut, box, shadow } = b;
  const p = opts.finish === 'oak' ? oak : opts.finish === 'charcoal' ? charcoal : teal;
  shadow(2, 31, 65, 7);
  for (const x of [7, 49]) {
    box(x + 2, 18, 7, 13, walnut);
    box(x, 23, 11, 7, walnut);
    for (let i = 0; i < 15; ++i) {
      const spread = Math.floor(i / 4);
      for (const col of [x - spread, x + 6 + spread]) {
        r(col, 23 + i, 5, 1, ink);
        if (i < 14) {
          r(col + 1, 23 + i, 3, 1, walnut[i < 3 || i > 11 ? 1 : 2]);
          r(col + 1, 23 + i, 1, 1, walnut[i < 3 ? 2 : 4]);
        }
      }
    }
    r(x + 2, 30, 7, 3, walnut[0]);
    r(x + 2, 30, 7, 1, walnut[3]);
    r(x, 30, 1, 1, walnut[0]);
    r(x + 10, 30, 1, 1, walnut[0]);
  }
  box(0, 0, 68, 24, p);
  for (const y of [1, 7, 13]) {
    r(1, y, 66, 5, p[3]);
    r(1, y, 66, 1, p[4]);
    r(3 + y * 2, y + 3, 12, 1, p[2]);
    r(58 - y, y + 2, 5, 1, p[2]);
    r(42 - y, y + 3, 4, 1, p[4]);
  }
  r(1, 18, 66, 1, p[0]);
  r(1, 19, 66, 1, p[4]);
  r(4, 21, 2, 1, p[0]);
  r(61, 21, 2, 1, p[0]);
  if (opts.first) plate(b, 26, 17);
  if (opts.occupied) {
    // A stickered laptop with a keyboard and a small page of notes.
    cut(22, 5, 29, 12, '#291d3777');
    box(21, -7, 25, 17, steel);
    r(23, -5, 21, 12, '#38315c');
    r(23, -5, 21, 2, '#8074be');
    r(24, -5, 1, 1, sun);
    r(26, -5, 1, 1, red[3]);
    for (let i = 0; i < 4; ++i) {
      r(25 + (i & 1) * 2, -2 + i * 2, [8, 12, 4, 7][i], 1, i & 1 ? teal[4] : sun);
    }
    r(41, 5, 2, 1, '#fd94ae');
    box(20, 8, 27, 8, steel);
    for (let x = 23; x <= 43; x += 3) {
      r(x, 10, 2, 1, steel[0]);
      r(x, 12, 2, 1, steel[0]);
    }
    r(30, 12, 7, 1, steel[0]);
    r(5, 4, 12, 12, p[0]);
    r(4, 3, 12, 12, ink);
    r(5, 4, 10, 10, ivory);
    for (let y = 5; y < 13; y += 2) {
      r(4, y, 3, 1, plum);
      r(8, y, 5, 1, y === 5 ? red[3] : steel[3]);
    }
    r(16, 6, 2, 7, bronze);
    r(16, 6, 1, 6, sun);
    pot(b, 54, 6);
  }
}

function rubble(b) {
  const { r, cut, box, shadow } = b;
  shadow(0, 30, 56, 10);
  function crate(x, y, w, h) {
    box(x, y, w, h, walnut);
    r(x + 1, y + 2, w - 2, 4, walnut[3]);
    r(x + 1, y + 6, w - 2, 1, walnut[0]);
    r(x + 7, y + 1, 4, 9, walnut[4]);
    r(x + 7, y + 6, 4, 1, bronze);
    r(x + w - 8, y + 10, 5, 5, cream);
    r(x + w - 7, y + 11, 3, 2, walnut[2]);
    r(x + w - 7, y + 14, 2, 1, plum);
  }
  crate(21, 1, 22, 18);
  crate(28, 16, 24, 18);
  for (let i = 0; i < 29; ++i) {
    const x = 6 + Math.floor(i * 0.73),
      y = 1 + i;
    r(x, y, 12, 1, ink);
    if (i === 0 || i === 28) continue;
    r(x + 1, y, 10, 1, walnut[1]);
    r(x + 1, y, 8, 1, walnut[3]);
    r(x + 1, y, 2, 1, walnut[4]);
    r(x + (i < 13 ? 6 : 4), y, 1, 1, walnut[2]);
    if (i === 4 || i === 5 || i === 16) r(x + 4, y, 2, 1, plum);
  }
  box(1, 18, 23, 7, walnut);
  box(5, 25, 32, 7, walnut);
  r(4, 21, 9, 1, walnut[3]);
  r(18, 21, 2, 1, plum);
  r(26, 28, 7, 1, walnut[1]);
  for (const [x, y] of [
    [0, 28],
    [12, 26],
    [22, 33],
    [7, 32],
    [43, 29],
  ]) {
    cut(x, y, 12, 8, ink);
    r(x + 1, y + 1, 10, 6, '#ab4d3b');
    r(x + 1, y + 1, 9, 3, '#ef8854');
    r(x + 1, y + 1, 9, 1, '#ffc079');
    r(x + 1, y + 4, 9, 1, '#d55b3c');
    r(x + 7, y + 5, 2, 1, '#743140');
  }
  for (const [x, y] of [
    [3, 37],
    [14, 22],
    [51, 25],
    [36, 35],
    [46, 37],
  ]) {
    cut(x, y, 5, 4, plum);
    r(x + 1, y + 1, 3, 1, steel[3]);
    r(x + 2, y + 2, 2, 1, steel[2]);
  }
}

function router({ r, cut, box, shadow }) {
  shadow(0, 28, 33, 6);
  for (const x of [2, 29]) {
    box(x, 12, 3, 13, charcoal);
    r(x + 1, 13, 1, 8, steel[2]);
  }
  box(0, 20, 34, 13, charcoal);
  r(2, 21, 30, 6, steel[3]);
  r(2, 21, 30, 1, ivory);
  for (let x = 7; x < 26; x += 2) r(x, 23, 1, 3, steel[2]);
  r(2, 27, 30, 1, ink);
  for (let x = 4; x < 17; x += 3) r(x, 29, 2, 1, x === 4 ? sun : '#75ffae');
  r(26, 29, 4, 1, steel[4]);
  for (let i = 0; i < 3; ++i) {
    const w = 8 - i * 3,
      y = 1 + i * 5;
    cut(16 - w, y, w * 2 + 2, 4, ink);
    r(17 - w, y + 1, 2 * w, 2, '#8bf4ff');
    for (const x of [14 - w, 16 + w]) {
      cut(x, y + 2, 4, 4, ink);
      r(x + 1, y + 3, 2, 2, '#75dedf');
    }
  }
  cut(15, 16, 4, 4, ink);
  r(16, 17, 2, 2, '#acfffe');
}

function plant({ r, cut, box, shadow }) {
  const green = ['#183d40', '#1d6344', '#379553', '#7ac650', '#cee76c'];
  shadow(9, 42, 25, 7);
  cut(12, 31, 19, 17, ink, 2);
  r(13, 35, 17, 11, red[1]);
  r(14, 35, 13, 11, red[3]);
  r(15, 35, 3, 10, '#ffb56c');
  r(14, 38, 15, 1, '#ffe492');
  for (let x = 14; x < 28; x += 4) {
    r(x, 40, 3, 1, '#ffe492');
    r(x + 1, 41, 1, 1, '#ffe492');
  }
  box(10, 29, 23, 7, oak);
  r(12, 30, 19, 2, walnut[0]);

  // A palm frond traverses rows of pixels along a curved spine.
  function frond(x0, y0, dx, dy, width, shade) {
    const n = Math.max(Math.abs(dx), Math.abs(dy)) * 3;
    for (let outline = 1; outline >= 0; --outline) {
      for (let i = 0; i <= n; ++i) {
        const t = i / n;
        const x = Math.round(x0 + t * dx);
        const y = Math.round(y0 + t * dy - 14 * t * (1 - t));
        const w = Math.round(width * Math.sin(Math.PI * t));
        const radius = Math.max(w, 0) + outline;
        const column = Math.abs(dx) > Math.abs(dy);
        const color = outline ? green[0] : green[shade];
        if (column) {
          r(x - outline, y - radius, 1 + 2 * outline, radius * 2 + 1, color);
          if (!outline) r(x, y - radius, 1, radius + 1, green[shade + 1]);
        } else {
          r(x - radius, y - outline, radius * 2 + 1, 1 + 2 * outline, color);
          if (!outline) r(x - radius, y, radius + 1, 1, green[shade + 1]);
        }
        if (!outline && i < n - 2) r(x, y, 1, 1, green[shade + 2]);
      }
    }
  }
  for (const [x, y] of [
    [16, 16],
    [23, 11],
    [28, 19],
  ]) {
    for (let i = y; i <= 30; i++) {
      const col = x + Math.round(((21 - x) * (i - y)) / (30 - y));
      r(col - 1, i, 3, green[0]);
      r(col, i, 1, green[2]);
    }
    const h = y > 15 ? 11 : 9;
    frond(x, y, -6, -h, 2, 1);
    frond(x, y, 6, -h + 1, 3, 2);
    frond(x, y, -14, 6, 3, 2);
    frond(x, y, 13, 2, 3, 1);
    frond(x, y, -6, 11, 3, 1);
    frond(x, y, 7, 12, 2, 2);
  }
}

function coffee(b) {
  const { r, cut, box, shadow } = b;
  shadow(3, 44, 62, 8);
  // A slatted bar with a coffee bean enamel badge.
  box(3, 29, 62, 22, walnut);
  for (let x = 6; x < 62; x += 6) {
    r(x, 33, 1, 15, walnut[4]);
    r(x + 3, 33, 1, 15, walnut[1]);
    r(x + 4, 33, 1, 15, walnut[0]);
  }
  box(0, 17, 68, 17, walnut);
  r(1, 19, 66, 11, walnut[3]);
  r(1, 28, 66, 2, walnut[4]);
  r(1, 30, 66, 1, plum);
  cut(24, 32, 20, 16, ink, 3);
  cut(25, 33, 18, 14, sun, 3);
  cut(26, 34, 16, 12, teal[1], 3);
  cut(29, 35, 10, 10, cream, 2);
  for (let i = 0; i < 5; ++i) r(36 - i, 35 + 2 * i, 2, 2, teal[1]);

  function cup(x, y) {
    cut(x + 5, y, 5, 5, ink);
    r(x + 6, y + 1, 3, 3, ivory);
    cut(x, y - 1, 8, 8, ink);
    r(x + 1, y, 6, 5, steel[3]);
    r(x + 1, y, 5, 5, ivory);
    r(x + 1, y, 6, 1, walnut[1]);
    r(x + 2, y, 3, 1, walnut[4]);
  }
  // Espresso machine with warm cups above and chrome drip tray below.
  box(4, 5, 36, 22, red);
  for (const x of [9, 20]) cup(x, 1);
  box(4, 5, 36, 10, red);
  r(6, 7, 32, 1, red[3]);
  for (const x of [9, 16, 29]) {
    cut(x, 8, 5, 5, ink);
    r(x + 1, 9, 3, 3, x === 29 ? teal[4] : sun);
    r(x + 1, 9, 2, 1, ivory);
  }
  r(8, 15, 28, 8, plum);
  box(6, 22, 32, 5, steel);
  for (const x of [10, 22]) {
    r(x + 2, 15, 7, 3, ink);
    r(x + 3, 15, 5, 1, steel[3]);
    cup(x + 1, 18);
  }
  // Potted herbs and a steaming drink.
  pot(b, 56, 19);
  cut(42, 23, 13, 4, walnut[1]);
  cut(42, 22, 13, 4, ivory);
  cup(44, 18);
  for (const x of [46, 50]) {
    r(x, 13, 1, 3, ivory);
    r(x - 1, 11, 1, 2, ivory);
    r(x, 9, 1, 2, ivory);
  }
}

function snacks({ r, cut, box, shadow }) {
  const basil = ['#214743', '#537f31', '#8ec44b', '#d3e566', '#eff58a'];
  shadow(1, 43, 65, 7);
  for (const x of [4, 57]) {
    box(x, 8, 6, 41, walnut);
    r(x + 1, 12, 4, 7, walnut[1]);
  }
  box(3, 30, 61, 15, teal);
  box(0, 26, 68, 10, oak);
  r(1, 27, 66, 6, walnut[4]);
  // A checked picnic cloth draped over the near edge.
  r(7, 34, 53, 8, red[1]);
  for (let i = 0; i < 13; i++) {
    const x = i * 4 + 7;
    r(x, 34, 4, 4, i % 2 ? '#ffab83' : ivory);
    r(x, 38, 4, 3, i % 2 ? red[3] : '#ffab83');
  }
  // Split baguettes with cucumber, herbs and tomato.
  function roll(x, y) {
    cut(x, y + 3, 26, 9, ink, 2);
    cut(x + 1, y + 6, 24, 5, bronze);
    r(x + 2, y + 8, 22, 2, gold);
    r(x + 2, y + 8, 11, 1, cream);
    for (const offset of [1, 8, 16]) {
      cut(x + offset, y + 4, 8, 4, basil[2]);
      r(x + offset, y + 6, 3, 1, basil[4]);
      r(x + offset + 4, y + 6, 4, 2, red[3]);
    }
    cut(x, y, 26, 6, ink, 2);
    cut(x + 1, y + 1, 24, 4, gold);
    r(x + 3, y + 1, 19, 2, sun);
    for (const i of [6, 12, 18]) {
      r(x + i, y + 2, 3, 2, cream);
      r(x + i - 1, y + 3, 2, 1, cream);
    }
  }
  roll(9, 15);
  roll(5, 22);
  // Fresh fruit in a wicker basket.
  function fruit(x, y, colors) {
    cut(x, y, 10, 10, ink, 2);
    cut(x + 1, y + 1, 8, 8, colors[1], 2);
    cut(x + 1, y + 1, 7, 6, colors[3], 2);
    r(x + 2, y + 3, 2, 2, colors[4]);
    r(x + 5, y - 2, 1, 4, plum);
    r(x + 6, y - 2, 4, 2, basil[2]);
    r(x + 6, y - 1, 2, 2, basil[1]);
  }
  fruit(40, 18, red);
  fruit(48, 15, basil);
  fruit(54, 19, red);
  fruit(36, 22, basil);
  fruit(45, 21, [ink, bronze, gold, sun, ivory]);
  box(36, 28, 26, 6, walnut);
  r(35, 27, 28, 2, plum);
  for (let x = 36; x < 62; x += 4) {
    r(x, 27, 3, 1, sun);
    r(x + 1, 30, 2, 2, walnut[4]);
  }
  // Each alternating stripe ends in a scallop.
  r(4, 0, 63, 1, ink);
  r(3, 1, 65, 3, ink);
  r(2, 4, 65, 3, ink);
  for (let i = 0; i < 9; i++) {
    const x = 2 + 7 * i;
    const light = i % 2 ? ivory : red[4];
    const mid = i % 2 ? cream : red[3];
    const dark = i % 2 ? '#d4a278' : red[1];
    cut(x - 1, 6, 9, 9, ink, 2);
    cut(x, 7, 7, 7, dark, 2);
    r(x + 2, 1, 7, 3, light);
    r(x + 1, 4, 7, 3, mid);
    r(x, 7, 7, 3, mid);
    r(x, 8, 7, 1, light);
    r(x + 2, 10, 3, 2, mid);
  }
}

function sofa({ r, cut, box, shadow }) {
  const fabric = ['#252943', '#225069', '#217883', '#34a79d', '#72e1bd'];
  shadow(2, 35, 66, 8);
  for (const x of [5, 59]) {
    box(x, 32, 6, 10, walnut);
    r(x + 1, 39, 4, 2, gold);
  }
  cut(3, 0, 64, 34, ink, 3);
  cut(4, 1, 62, 31, fabric[1], 3);
  cut(5, 1, 60, 25, fabric[3], 2);
  r(7, 1, 55, 1, fabric[4]);
  for (const x of [7, 35]) {
    // Separate upholstered backs with indented button tufts.
    cut(x, 3, 28, 20, fabric[0], 2);
    cut(x + 1, 4, 26, 18, fabric[2], 2);
    cut(x + 1, 4, 25, 14, fabric[3], 2);
    r(x + 3, 4, 21, 1, fabric[4]);
    for (const pin of [x + 7, x + 19]) {
      r(pin - 1, 9, 1, 5, fabric[2]);
      r(pin + 2, 9, 1, 5, fabric[2]);
      r(pin, 10, 2, 2, fabric[1]);
      r(pin, 12, 2, 1, fabric[4]);
    }
    cut(x, 19, 28, 14, ink, 2);
    cut(x + 1, 20, 26, 12, fabric[2], 2);
    cut(x + 1, 20, 26, 8, fabric[3], 2);
    r(x + 2, 27, 23, 2, fabric[4]);
    r(x + 2, 21, 10, 1, fabric[4]);
  }
  // Contrasting throw pillows with a woven diamond motif.
  for (const [x, colors] of [
    [7, [ink, bronze, gold, sun, cream]],
    [49, red],
  ]) {
    cut(x, 11, 14, 14, ink, 2);
    cut(x + 1, 12, 12, 12, colors[1], 2);
    cut(x + 1, 12, 11, 10, colors[3], 2);
    r(x + 2, 12, 9, 1, colors[4]);
    for (let dy = -3; dy <= 3; dy++) {
      const d = 3 - Math.abs(dy);
      r(x + 6 - d, 17 + dy, d * 2 + 2, 1, cream);
    }
    r(x + 6, 16, 2, 3, colors[2]);
  }
  box(3, 32, 64, 6, walnut);
  r(6, 33, 58, 1, sun);
  for (const x of [0, 60]) {
    cut(x, 15, 10, 21, ink, 2);
    cut(x + 1, 16, 8, 19, fabric[1], 2);
    cut(x + 1, 16, 7, 16, fabric[2], 2);
    cut(x + 1, 16, 8, 11, fabric[3], 2);
    r(x + 3, 16, 4, 1, fabric[4]);
    r(x + 2, 18, 1, 6, fabric[4]);
    r(x + 2, 26, 6, 1, fabric[4]);
  }
}

function booth({ r, cut, box, shadow }) {
  shadow(1, 48, 39, 7);
  box(1, 3, 39, 51, teal);
  box(0, 0, 41, 12, teal);
  r(2, 2, 37, 2, teal[3]);
  r(3, 3, 34, 1, teal[4]);
  cut(11, 3, 19, 7, teal[0]);
  r(13, 4, 15, 4, teal[1]);
  for (const [i, h] of [1, 3, 5, 1, 3, 1].entries()) {
    r(15 + 2 * i, 6 - (h - 1) / 2, 1, h, sun);
  }
  box(5, 11, 31, 40, walnut);
  box(7, 13, 27, 30, teal);
  r(9, 15, 23, 26, '#327783');
  r(9, 15, 23, 18, '#68bac0');
  r(9, 15, 23, 1, '#c7eddf');
  // Padded bench, suspended lamp, slim shelf and glass reflections.
  r(19, 15, 2, 4, plum);
  cut(16, 18, 8, 3, sun);
  r(17, 20, 6, 1, cream);
  cut(10, 31, 9, 9, teal[0]);
  r(11, 31, 6, 4, teal[2]);
  r(21, 32, 11, 3, '#305260');
  r(21, 32, 11, 1, '#e1af73');
  r(29, 35, 2, 6, teal[0]);
  for (let i = 0; i < 11; ++i) {
    r(19 - i, 16 + i, 2, 1, '#e7ffeb9c');
    r(28 - i, 17 + i, 3, 1, '#e7ffeb70');
    r(31 - i, 20 + i, 1, 1, '#e7ffeb70');
  }
  cut(30, 30, 5, 10, ink);
  r(31, 31, 3, 8, gold);
  r(31, 31, 1, 8, cream);
  r(8, 45, 25, 1, walnut[0]);
  r(8, 46, 25, 1, walnut[3]);
  r(1, 50, 39, 1, ink);
}

function bucket({ r, cut, box, shadow }) {
  shadow(1, 18, 23, 6);
  cut(3, 4, 19, 19, ink, 2);
  r(4, 8, 17, 13, steel[1]);
  r(5, 10, 13, 11, steel[2]);
  r(7, 10, 2, 11, steel[3]);
  box(1, 3, 23, 8, steel);
  cut(3, 4, 19, 5, ink);
  r(4, 5, 17, 3, '#4e9ac0');
  r(6, 6, 6, 1, '#bcfaed');
  r(15, 7, 3, 1, '#bcfaed');
  for (const x of [1, 22]) {
    r(x, 10, 2, 5, plum);
    r(x, 10, 1, 1, ivory);
    r(x < 10 ? 3 : 20, 14, 2, 2, plum);
  }
  r(5, 16, 15, 1, plum);
  box(9, 15, 7, 3, walnut);
}

function chair({ r, cut, box, shadow }) {
  const yellow = ['#983f36', '#d5782e', '#efa636', '#ffce4a', '#ffea91'];
  shadow(1, 22, 28, 6);
  box(12, 16, 6, 9, charcoal);
  box(5, 23, 20, 4, charcoal);
  for (const x of [4, 13, 22]) {
    cut(x, 24, 4, 4, ink);
    r(x + 1, 25, 1, 1, steel[3]);
  }
  box(3, 12, 24, 9, yellow);
  r(5, 14, 20, 2, sun);
  for (const x of [0, 25]) box(x, 10, 5, 8, charcoal);
  cut(4, 0, 22, 15, ink, 2);
  cut(5, 1, 20, 13, yellow[1], 2);
  cut(5, 1, 19, 11, yellow[3], 2);
  r(7, 1, 15, 2, yellow[4]);
  r(7, 10, 15, 2, yellow[2]);
  for (const x of [10, 14, 18]) {
    r(x, 5, 1, 3, yellow[2]);
    r(x + 1, 5, 1, 3, yellow[4]);
  }
}

function toolbox({ r, cut, box, shadow }) {
  shadow(0, 19, 34, 6);
  box(1, 10, 33, 15, red);
  box(0, 5, 35, 12, red);
  r(2, 7, 31, 4, red[3]);
  r(2, 11, 31, 1, red[4]);
  for (const x of [10, 22]) box(x, 1, 3, 8, steel);
  box(10, 0, 15, 5, charcoal);
  r(2, 16, 31, 1, ink);
  for (const x of [5, 25]) {
    box(x, 13, 5, 7, steel);
    r(x + 1, 15, 3, 2, sun);
  }
  r(14, 18, 7, 3, plum);
  r(15, 18, 5, 2, cream);
}

// Sound booth desk. Lamps, faders and signal display share the same four beats.
function studio({ r, cut, box, shadow }, _, beat) {
  const shell = ['#281d40', '#43305a', '#63508a', '#9880bf', '#d9bde8'];
  const aqua = '#91ffe3',
    ice = '#dcffea',
    carmine = '#ff4164';
  shadow(3, 47, 66, 7);
  for (const x of [5, 57]) box(x, 42, 10, 11, charcoal);
  box(3, 28, 66, 22, shell);
  box(5, 39, 62, 10, walnut);
  // Acoustic slots on the front cabinet.
  for (const x of [8, 11, 14, 17, 20, 51, 54, 57, 60, 63]) {
    r(x, 41, 2, 5, walnut[0]);
    r(x, 41, 1, 4, ink);
    r(x, 46, 2, 1, walnut[4]);
  }
  box(0, 21, 72, 18, shell);
  r(2, 23, 68, 11, charcoal[1]);
  r(2, 35, 68, 1, shell[4]);
  for (const x of [0, 68]) box(x, 21, 4, 17, walnut);

  // Recessed enamel ON AIR lamp in a brass bezel.
  cut(22, 38, 28, 12, ink, 2);
  cut(23, 39, 26, 10, gold);
  r(24, 40, 24, 8, '#992541');
  r(24, 40, 24, 7, carmine);
  const letters = [
    '111010001000100010110',
    '101011001001010010101',
    '101010101001110010110',
    '101010011001010010101',
    '111010001001010010101',
  ];
  for (const [dy, line] of letters.entries()) {
    for (let x = 0; x < line.length; x++) if (line[x] === '1') r(25 + x, 41 + dy, 1, 1, ivory);
  }

  // Shock-mounted brass microphone.
  cut(5, 23, 14, 4, ink);
  r(7, 24, 9, 1, steel[3]);
  box(10, 15, 5, 10, steel);
  for (const x of [3, 19]) box(x, 9, 3, 9, steel);
  cut(4, 16, 17, 4, ink);
  r(5, 17, 14, 1, steel[3]);
  cut(5, 0, 15, 17, ink, 3);
  cut(6, 1, 13, 15, bronze, 3);
  cut(6, 1, 12, 13, gold, 3);
  cut(7, 1, 10, 10, sun, 2);
  r(9, 2, 6, 1, cream);
  for (let j = 4; j <= 10; j += 2) {
    r(7, j, 4, 1, plum);
    r(14, j, 4, 1, bronze);
  }
  r(11, 4, 1, 7, ivory);
  r(7, 12, 11, 1, bronze);
  r(10, 13, 5, 1, cream);

  // CRT monitor with a rolling voice waveform and a thin level strip.
  box(22, 3, 31, 22, shell);
  cut(24, 5, 27, 16, '#152539');
  r(25, 6, 25, 1, '#285467');
  r(25, 13, 25, 1, '#308581');
  r(26, 7, 4, 1, '#3f7683');
  for (let n = 0; n < 12; n++) {
    const h = [1, 2, 4, 1, 2, 5, 3, 2, 1, 0, 2, 0][(n + beat * 3) % 12];
    r(26 + n * 2, 13 - h, 1, h * 2 + 1, aqua);
    r(26 + n * 2, 13 - h, 1, 1, ice);
  }
  r(26, 22, 21, 1, ink);
  r(26, 22, [13, 21, 8, 16][beat], 1, teal[4]);
  r(49, 22, 2, 1, beat === 1 ? carmine : sun);

  // Studio monitor with a gold cone and tweeter.
  box(54, 5, 15, 21, charcoal);
  r(56, 7, 11, 17, steel[0]);
  cut(59, 8, 5, 5, ink);
  cut(60, 9, 3, 3, steel[3]);
  cut(56, 13, 11, 11, ink, 3);
  cut(57, 14, 9, 9, gold, 2);
  cut(58, 14, 7, 7, sun, 2);
  cut(59, 16, 5, 5, ink);
  r(59, 15, 3, 1, cream);
  r(60, 17, 2, 1, steel[3]);

  // Console faders, backlit channel buttons and VU meters.
  for (let n = 0; n < 7; n++) {
    const x = 7 + n * 5,
      y = 28 + [1, 3, 0, 4, 1, 2, 0][n];
    r(x, 28, 2, 6, ink);
    r(x + 1, 28, 1, 6, steel[2]);
    cut(x - 1, y, 4, 3, ink);
    r(x, y + 1, 2, 1, n === 3 ? carmine : ivory);
  }
  for (let i = 0; i < 5; i++) {
    const h = 1 + ((i * 3 + beat * 2) % 6);
    r(42 + i * 2, 27, 2, 7, ink);
    r(42 + i * 2, 34 - h, 1, h, aqua);
    r(42 + i * 2, 34 - h, 1, 1, h === 6 ? carmine : sun);
  }
  for (let n = 0; n < 6; n++) {
    const x = 54 + (n % 3) * 4,
      y = n < 3 ? 27 : 31;
    r(x, y, 3, 3, ink);
    r(x, y, 2, 2, [aqua, carmine, sun][(n + beat) % 3]);
  }
}

const foliage = ['#173a42', '#16604b', '#289352', '#75c553', '#cbe864'];
function blossom(r, x, y) {
  r(x - 1, y - 2, 3, 5, ivory);
  r(x - 2, y - 1, 5, 3, cream);
  r(x - 1, y - 1, 2, 2, red[4]);
  r(x, y, 1, 1, gold);
}

// A flowering dragon fruit vine growing from a glazed, painted ceramic pot.
function garden({ r, cut, box, shadow }, _, beat) {
  const porcelain = ['#2d3156', '#3d5091', '#4f85bd', '#91daed', '#e2faf3'];
  shadow(8, 47, 41, 7);
  for (const x of [15, 36]) box(x, 46, 5, 7, porcelain);
  // Tapered vessel with a row of little gold diamonds.
  for (let dy = 0; dy < 12; dy++) {
    const inset = Math.floor(dy / 3);
    const x = 10 + inset,
      y = 39 + dy,
      w = 56 - 2 * x;
    r(x, y, w, 1, ink);
    if (dy === 11) break;
    r(x + 1, y, w - 2, 1, porcelain[1]);
    r(x + 2, y, w - 6, 1, porcelain[2]);
    r(x + 3, y, 4, 1, porcelain[3]);
    if (dy === 2 || dy === 9) r(x + 1, y, w - 2, 1, ivory);
  }
  for (let x = 16; x <= 40; x += 6) {
    for (let i = -2; i <= 2; i++) {
      const h = 2 - Math.abs(i);
      r(x + i, 45 - h, 1, h * 2 + 1, i < 0 ? ivory : cream);
    }
    r(x - 1, 44, 3, 3, bronze);
    r(x - 1, 44, 2, 2, sun);
  }
  box(7, 35, 42, 6, porcelain);
  r(9, 39, 37, 1, gold);
  cut(10, 35, 36, 4, walnut[0]);
  r(13, 36, 28, 1, walnut[2]);
  // Winged cactus stems spill over a central trellis. Draw the silhouette
  // first, then the lighter rib at the top left of every segment.
  box(24, 11, 8, 26, walnut);
  box(10, 11, 36, 5, walnut);
  function arm(points, shade) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1],
          [u, v] = points[i];
        const n = Math.max(Math.abs(u - x), Math.abs(v - y));
        for (let j = 0; j <= n; j++) {
          const a = x + Math.round((j * (u - x)) / n),
            b = y + Math.round((j * (v - y)) / n);
          const z = 2 + (j % 4 === 2 ? 1 : 0);
          if (!pass) cut(a - z - 1, b - z - 1, z * 2 + 3, z * 2 + 3, foliage[0], 2);
          else {
            cut(a - z, b - z, z * 2 + 1, z * 2 + 1, foliage[shade]);
            r(a - z + 1, b - z + 1, 2, 2, foliage[shade + 1]);
            if (j % 5 === 2) r(a - z, b - 1, 1, 1, foliage[4]);
          }
        }
      }
    }
  }
  arm(
    [
      [22, 34],
      [20, 25],
      [25, 12],
    ],
    1,
  );
  arm(
    [
      [31, 34],
      [32, 24],
      [29, 13],
    ],
    2,
  );
  for (const x of [21, 31]) {
    r(x - 3, 29, 7, 2, walnut[0]);
    r(x - 3, 29, 7, 1, walnut[4]);
  }
  arm(
    [
      [27, 14],
      [18, 6],
      [8, 10],
      [4, 18],
    ],
    1,
  );
  arm(
    [
      [25, 15],
      [37, 6],
      [46, 10],
      [50, 21],
    ],
    2,
  );
  arm(
    [
      [28, 13],
      [24, 4],
      [16, 4],
      [11, 9],
    ],
    2,
  );
  arm(
    [
      [26, 14],
      [38, 12],
      [41, 21],
    ],
    1,
  );
  arm(
    [
      [28, 14],
      [20, 10],
      [15, 19],
    ],
    2,
  );
  arm(
    [
      [27, 12],
      [31, 4],
      [36, 5],
    ],
    2,
  );
  arm(
    [
      [26, 10],
      [28, 19],
      [26, 22],
    ],
    1,
  );

  function pitaya(x, y) {
    cut(x - 5, y - 4, 11, 11, ink, 3);
    cut(x - 4, y - 4, 9, 10, '#b12356', 3);
    cut(x - 4, y - 4, 8, 8, '#ff3972', 2);
    r(x - 2, y - 3, 3, 2, '#ffab97');
    // Green scales and the leaflike tips at the base of each fruit.
    for (const side of [-1, 1]) {
      r(x + side * 4 - 1, y - 5, 3, 2, foliage[0]);
      r(x + side * 4, y - 5, 1, 3, foliage[4]);
      r(x + side * 3, y - 3, 1, 2, foliage[3]);
      r(x + side * 4 - 1, y + 1, 3, 2, foliage[0]);
      r(x + side * 4, y + 1, 2, 1, foliage[4]);
      r(x + side * 3, y + 2, 1, 2, foliage[3]);
    }
    r(x - 1, y + 2, 2, 1, '#ffe772');
    r(x, y + 3, 1, 1, foliage[4]);
    r(x - 1, y + 5, 3, 2, foliage[2]);
    r(x, y + 6, 2, 2, foliage[4]);
  }
  for (const [x, y] of [
    [10, 13],
    [39, 8],
    [14, 23],
    [25, 19],
    [43, 24],
  ])
    pitaya(x, y);
  for (const [x, y] of [
    [4, 21],
    [19, 5],
    [32, 11],
    [33, 22],
    [49, 15],
  ]) {
    cut(x - 3, y - 3, 7, 7, foliage[0], 2);
    r(x - 3, y - 1, 7, 3, ivory);
    r(x - 1, y - 3, 3, 7, ivory);
    blossom(r, x, y);
  }
  for (const x of [14, 33, 39]) {
    cut(x, 33, 7, 5, foliage[0]);
    cut(x + 1, 33, 4, 3, foliage[3]);
    r(x + 2, 33, 2, 1, foliage[4]);
  }
  const [x, y] = [
    [10, 10],
    [39, 5],
    [25, 17],
    [44, 22],
  ][beat];
  r(x - 2, y, 5, 1, cream);
  r(x, y - 2, 1, 5, ivory);
}

function divider({ r, box, cut, shadow }) {
  shadow(0, 43, 68, 7);
  // Three panels. Short feet and metal hinges keep each fold legible at a distance.
  function pane(x, y, w, h) {
    box(x, y, w, h, walnut);
    r(x + 2, y + 2, w - 4, h - 8, walnut[0]);
    r(x + 3, y + 3, w - 6, h - 10, '#5b9098');
    r(x + 4, y + 4, w - 8, h - 13, '#b3d8c9');
    r(x + 4, y + 4, w - 8, 1, '#e6ffdf');
    for (let u = 0; u < w - 9; u++) {
      r(x + w - u - 6, y + 6 + u, 2, 2, '#e7fae2');
      r(x + w - u - 6, y + 10 + u, 2, 1, '#e7fae2');
    }
    r(x + 4, y + h - 13, w - 8, 4, '#8cbdb8');
    r(x + 2, y + 12, w - 4, 2, walnut[1]);
    r(x + 2, y + 12, w - 4, 1, walnut[4]);
    r(x + 3, y + h - 6, w - 6, 3, walnut[1]);
    r(x + 5, y + h - 5, w - 10, 1, walnut[3]);
  }
  for (const [x, y] of [
    [0, 39],
    [15, 41],
    [43, 41],
    [56, 39],
  ]) {
    box(x + 3, y, 6, 8, walnut);
    box(x, y + 5, 12, 4, walnut);
  }
  pane(2, 6, 19, 36);
  pane(47, 6, 19, 36);
  pane(19, 3, 30, 41);
  for (const x of [18, 47])
    for (const y of [13, 31]) {
      cut(x, y, 4, 6, ink);
      r(x + 1, y + 1, 2, 4, gold);
      r(x + 1, y + 2, 1, 2, cream);
    }
  // Pothos trails from the top rail and catches the window light.
  for (const [x, y, n] of [
    [6, 4, 4],
    [14, 5, 2],
    [22, 2, 5],
    [30, 2, 2],
    [38, 2, 1],
    [44, 3, 2],
    [54, 5, 3],
    [62, 5, 1],
  ]) {
    r(x, y, 2, n * 4, foliage[0]);
    for (let i = 0; i < n; i++) {
      const left = x - (i % 2 ? 4 : 1),
        top = y + 4 * i;
      cut(left, top, 7, 6, foliage[0], 2);
      cut(left + 1, top, 5, 5, foliage[i % 2 ? 2 : 1]);
      r(left + 2, top + 1, 3, 2, foliage[i === 0 ? 4 : 3]);
      r(left + 3, top + 3, 1, 2, foliage[2]);
    }
  }
  for (const x of [10, 25, 50]) blossom(r, x, x === 25 ? 3 : 7);
}

// A tabletop arcade cabinet. A tiny courier glides over a moonlit skyline.
function arcade({ r, box, cut, shadow }, _, beat) {
  const berry = ['#471850', '#7f205e', '#ca3266', '#fa7486', '#ffce92'];
  const aqua = '#65ffe1',
    neon = '#f6fe90';
  shadow(2, 49, 42, 6);
  box(3, 6, 40, 48, berry);
  box(5, 6, 36, 46, charcoal);
  r(6, 7, 34, 43, '#36265b');
  for (const x of [4, 41]) r(x, 9, 1, 32, aqua);
  // Starburst marquee with a central lightning bolt and illuminated edge.
  box(0, 0, 46, 12, berry);
  r(2, 2, 42, 7, ink);
  r(4, 3, 38, 5, '#653385');
  for (const x of [7, 14, 31, 38]) {
    r(x - 2, 5, 5, 1, aqua);
    r(x, 3, 1, 5, aqua);
    r(x, 5, 1, 1, ivory);
  }
  for (let i = 0; i < 4; i++) {
    r(22 - i, 2 + i, 6, 1, sun);
    r(21 - i, 5 + i, 6, 1, neon);
  }
  r(2, 10, 41, 1, berry[0]);
  cut(6, 12, 34, 21, ink, 2);
  cut(8, 13, 30, 17, '#282f75');
  r(9, 22, 28, 6, '#5c3b98');
  r(9, 24, 28, 4, '#de578c');
  cut(26, 15, 9, 8, sun, 2);
  r(26, 19, 9, 1, '#ffa941');
  r(27, 21, 8, 1, '#f38867');
  for (const [x, h] of [
    [9, 4],
    [12, 6],
    [15, 2],
    [18, 4],
    [21, 7],
    [24, 4],
    [27, 2],
    [30, 3],
    [33, 5],
    [36, 3],
  ]) {
    r(x, 29 - h, x === 36 ? 1 : 3, h, ink);
    r(x, 30 - h, 1, 1, beat % 2 ? berry[3] : aqua);
  }
  for (const n of [0, 1, 2, 3, 4]) {
    r(10 + ((n * 8 + 24 - beat * 2) % 25), 14 + ((n * 3) % 5), 1, 1, ivory);
  }
  // Bay Run's scooter and helmeted rider, with a moving road stripe.
  r(10, 27, 26, 2, steel[1]);
  for (const u of [11, 22]) r(u + (((3 - beat) * 3) % 11), 28, 3, 1, cream);
  for (const u of [13, 21]) {
    cut(u, 24, 4, 4, ink);
    r(u + 1, 25, 2, 2, steel[2]);
  }
  const y = beat % 2;
  r(12, 22, 9, 3, ink);
  r(13, 22, 12, 2, '#f45266');
  r(14, 23, 4, 1, '#ffb065');
  r(21, 20, 3, 4, '#ff7168');
  r(24, 21, 2, 1, ivory);
  cut(14, 18 + y, 6, 5, ink);
  r(15, 19 + y, 3, 3, aqua);
  r(18, 20 + y, 4, 1, aqua);
  cut(13, 14 + y, 7, 6, ink);
  r(14, 15 + y, 5, 3, aqua);
  r(17, 17 + y, 3, 2, cream);
  r(9, 13, 9, 1, '#7c8bdd');
  r(10, 30, 26, 1, aqua);
  // Two large buttons and a red ball stick.
  box(0, 32, 46, 10, berry);
  r(2, 33, 42, 6, steel[1]);
  r(2, 37, 42, 2, steel[0]);
  box(7, 35, 11, 4, charcoal);
  r(11, 30, 3, 7, ink);
  r(12, 32, 1, 5, steel[3]);
  cut(8, 28, 9, 7, ink, 2);
  cut(9, 29, 7, 5, red[2], 2);
  r(10, 29, 4, 3, red[3]);
  r(11, 29, 2, 1, ivory);
  for (const [x, c] of [
    [24, teal],
    [33, red],
  ]) {
    cut(x, 32, 7, 6, ink);
    cut(x + 1, 33, 5, 4, c[1]);
    r(x + 1, 33, 5, 2, c[3]);
    r(x + 2, 33, 3, 1, c[4]);
  }
  // Coin acceptor and kick plate.
  box(15, 41, 16, 10, charcoal);
  r(18, 43, 10, 4, berry[2]);
  r(19, 44, 8, 2, ink);
  r(22, 48, 3, 1, beat === 1 ? neon : gold);
  for (const x of [7, 34]) {
    r(x, 44, 5, 1, berry[3]);
    r(x, 46, 5, 1, berry[2]);
    r(x, 48, 5, 1, berry[1]);
  }
  r(5, 52, 36, 1, ink);
}

function books(b) {
  const { r, box, cut, shadow } = b;
  const colors = [
    teal,
    red,
    steel,
    [ink, '#805a40', gold, sun, ivory],
    ['#352139', '#512f67', '#785492', '#c686bb', '#ffb7be'],
  ];
  shadow(0, 47, 57, 6);
  for (const x of [3, 47]) box(x, 44, 7, 8, walnut);
  box(1, 8, 55, 41, walnut);
  r(4, 10, 49, 36, walnut[0]);
  for (const y of [10, 23, 36]) {
    r(5, y, 47, 8, '#663644');
    r(5, y + 5, 47, 4, '#864336');
    r(4, y, 49, 2, '#41263c');
    r(4, y + 10, 49, 2, walnut[2]);
    r(4, y + 10, 49, 1, walnut[4]);
  }
  // Clothbound spines with gold rules and paper title plates.
  function volumes(left, y, order) {
    let x = left;
    for (const [i, index] of order.entries()) {
      const c = colors[index],
        w = i % 3 === 0 ? 5 : 4,
        h = 10 - ((i * 2 + index) % 4);
      r(x, y - h, w, h, ink);
      r(x + 1, y - h + 1, w - 1, h - 1, c[2]);
      r(x + 1, y - h + 1, 1, h - 2, c[3]);
      r(x + 1, y - h + 2, w - 2, 1, c[4]);
      if (h > 7) r(x + 1, y - 2, w - 2, 1, sun);
      x += w;
    }
  }
  function stack(x, y, n) {
    for (let i = 0; i < n; i++) {
      const left = x + (i % 2 ? 1 : -1),
        top = y - i * 3 - 3;
      const c = colors[(i * 2 + 1) % colors.length];
      r(left - 1, top, 15, 3, ink);
      r(left, top, 13, 1, c[3]);
      r(left, top + 1, 13, 1, c[1]);
      r(left + 3, top + 1, 9, 1, cream);
    }
  }
  volumes(5, 20, [0, 1, 3, 2, 0, 4, 3]);
  stack(38, 20, 3);
  stack(7, 33, 2);
  volumes(23, 33, [4, 2, 1, 1, 0, 3]);
  volumes(5, 46, [3, 1, 0]);
  volumes(35, 46, [2, 4, 1, 0]);
  // A tiny hilly seascape in a frame.
  box(19, 35, 15, 11, oak);
  r(21, 37, 11, 7, '#ffad74');
  r(21, 41, 11, 3, teal[2]);
  r(21, 39, 3, 4, teal[0]);
  r(24, 40, 2, 3, teal[0]);
  cut(26, 37, 5, 4, cream);
  r(27, 42, 4, 1, sun);
  box(0, 7, 57, 5, walnut);
  r(1, 8, 54, 2, walnut[3]);
  r(3, 8, 50, 1, walnut[4]);
  pot(b, 6, 6);
  stack(20, 9, 2);
  // Tiny frosted globe on a brass base.
  cut(38, 6, 13, 4, ink);
  r(40, 7, 9, 2, gold);
  cut(39, -3, 11, 11, ink, 3);
  cut(40, -2, 9, 9, '#ffad5e', 3);
  cut(40, -2, 8, 8, sun, 2);
  cut(41, -1, 5, 5, ivory);
}

const recipes = {
  studio: [72, 54, studio, 6],
  garden: [56, 54, garden, 2],
  divider: [68, 50, divider],
  arcade: [46, 55, arcade, 4],
  books: [57, 53, books],
  door: [73, 41, door],
  desk: [68, 38, desk],
  rubble: [57, 41, rubble],
  router: [34, 34, router],
  plant: [43, 49, plant],
  snacks: [68, 50, snacks],
  sofa: [70, 43, sofa],
  coffee: [68, 52, coffee],
  booth: [41, 55, booth],
  bucket: [25, 24, bucket],
  chair: [30, 28, chair],
  toolbox: [35, 26, toolbox],
};
const cache = new Map();

// Bake once per appearance. Margin includes cast shadows and the open laptop.
export function drawProp(ctx, kind, x, y, opts = {}) {
  if (!Object.hasOwn(recipes, kind)) return;
  const [w, h, paint, fps] = recipes[kind];
  // A fixed four-frame loop bounds the sprite cache even on long-running floors.
  const frame = fps ? Math.floor((opts.time || 0) * fps) & 3 : 0;
  const key =
    kind === 'desk'
      ? [kind, opts.finish || 'teal', !!opts.occupied, !!opts.first].join('/')
      : fps
        ? kind + '/' + frame
        : kind;
  let image = cache.get(key);
  if (!image) {
    image = document.createElement('canvas');
    image.width = w + 4;
    image.height = h + 12;
    const art = image.getContext('2d');
    art.translate(1, 8);
    paint(brush(art), opts, frame);
    cache.set(key, image);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, Math.round(x) - w - 2, Math.round(y) - h - 16, image.width * 2, image.height * 2);
  ctx.restore();
}
