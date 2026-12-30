// Keepsakes are keyed by their owners so display names can change independently.
export const rugs = {
  Linh: { title: 'Sunset', color: '#d25443' },
  Mai: { title: 'Circuit', color: '#14938b' },
  Max: { title: 'Lanterns', color: '#b62552' },
  Bao: { title: 'Echo', color: '#7447b8' },
  Vy: { title: 'Mixtape', color: '#dc437c' },
  Kai: { title: 'Voyage', color: '#128cc4' },
  Nina: { title: 'Prism', color: '#5068c9' },
  Minh: { title: 'Lotus', color: '#37844e' },
  Sol: { title: 'Origami', color: '#373672' },
};

const ink = '#211d3b',
  cloud = '#ffefc7',
  gold = '#ffbf58',
  mint = '#7fe2c9',
  pink = '#ff8081';

// One stitch is three world pixels. All geometry is scan-converted to whole
// stitches so tiny features survive the nearest-neighbor room zoom.
function loom(c) {
  function r(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function line(x, y, u, v, color, n = 1) {
    const steps = Math.max(1, Math.abs(u - x), Math.abs(v - y));
    for (let i = 0; i <= steps; i++)
      r(x + ((u - x) * i) / steps, y + ((v - y) * i) / steps, n, n, color);
  }
  function oval(x, y, rx, ry, color) {
    for (let j = -ry; j <= ry; j++) {
      const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.3)) ** 2));
      r(x - w, y + j, 2 * w + 1, 1, color);
    }
  }
  function diamond(x, y, w, h, color) {
    for (let j = -h; j <= h; j++) {
      const d = Math.round(w * (1 - Math.abs(j) / h));
      r(x - d, y + j, 2 * d + 1, 1, color);
    }
  }
  function poly(color, ...points) {
    const ys = points.map((p) => p[1]);
    const bottom = Math.max(...ys);
    for (let y = Math.min(...ys); y < bottom; y++) {
      const xs = [];
      for (let k = 0; k < points.length; k++) {
        const [x1, y1] = points[k],
          [x2, y2] = points[(k + 1) % points.length];
        if (y1 > y !== y2 > y) xs.push(Math.round(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) r(xs[i], y, xs[i + 1] - xs[i] + 1, 1, color);
    }
  }
  function star(x, y, color, size = 3) {
    r(x - size + 1, y, size * 2 - 1, 1, color);
    r(x, y - size, 1, size * 2 + 1, color);
    if (size >= 4) r(x - 1, y - 1, 3, 3, color);
  }
  return { r, line, oval, diamond, poly, star };
}

function sunset({ r, line, oval, poly }) {
  // Linh's watercolor of the bay at the end of a working day.
  const sky = ['#995387', '#c05172', '#e5615c', '#fa8155', '#ffa349', '#ffba59', '#ffcb71'];
  for (let i = 0; i < sky.length; i++) r(5, 5 + i * 4, 156, 4, sky[i]);
  oval(83, 29, 17, 17, '#ffb94b');
  oval(83, 29, 14, 14, '#ffe888');
  oval(83, 29, 11, 11, '#fff1a7');
  for (const [x, y, w] of [
    [20, 15, 25],
    [35, 18, 17],
    [127, 20, 12],
    [109, 17, 34],
    [52, 27, 23],
    [87, 30, 22],
  ]) {
    r(x, y, w, 1, '#ffcb79');
    r(x + 4, y - 1, Math.ceil(w * 0.45), 1, '#ffcb79');
  }
  poly('#ac4861', [5, 19], [21, 27], [29, 24], [51, 31], [61, 27], [71, 34], [5, 34]);
  poly('#ac4861', [94, 34], [109, 25], [124, 30], [146, 21], [163, 26], [163, 34]);
  r(5, 33, 156, 26, '#984462');
  r(5, 35, 156, 8, '#bd4a5d');
  r(5, 49, 156, 10, '#723e66');
  for (let j = 0; j < 12; j++) {
    const width = 22 - j + (j % 3) * 3;
    r(83 - width + 3 * Math.sin(5 * j), 33 + 2 * j, width * 2, 1, j < 7 ? '#ffbd5d' : '#ed8158');
    r(74 + ((j * 7) % 13), 33 + 2 * j, 9, 1, j < 5 ? cloud : gold);
  }
  for (let j = 0; j < 18; j++) r(8 + ((j * 43) % 142), 35 + ((j * 5) % 22), 2 + (j % 6), 1, '#f57854');
  for (const [x, sign] of [
    [5, 1],
    [160, -1],
  ]) {
    const ridge = [
      [0, 14],
      [9, 17],
      [13, 27],
      [19, 23],
      [23, 24],
      [28, 32],
      [39, 36],
      [0, 36],
    ];
    poly('#653454', ...ridge.map(([u, v]) => [x + u * sign, v + (sign === 1 ? 0 : 2)]));
    const shore = [
      [0, 23],
      [7, 30],
      [16, 31],
      [21, 37],
      [42, 40],
      [38, 42],
      [0, 43],
    ];
    poly('#382449', ...shore.map(([u, v]) => [x + u * sign, v]));
  }
  // A red-sailed fishing boat and gulls above the headland.
  poly(ink, [105, 44], [127, 44], [122, 48], [109, 48]);
  r(115, 26, 1, 20, ink);
  poly('#552844', [114, 27], [105, 42], [114, 42]);
  poly('#862b43', [117, 31], [117, 42], [125, 42]);
  r(113, 28, 1, 12, '#e45c47');
  for (const [x, y] of [
    [55, 19],
    [63, 15],
    [120, 23],
  ]) {
    line(x - 3, y - 2, x, y, ink);
    line(x, y, x + 3, y - 2, ink);
  }
}

function circuit({ r, line, diamond, star }) {
  // Mai's traces meet at a tiny hand-wired heart.
  for (let x = 12; x < 160; x += 6) for (let y = 11; y < 58; y += 6) r(x, y, 1, 1, '#216371');
  for (const sign of [-1, 1]) {
    const X = (u) => 82 + sign * u;
    for (const [i, path] of [
      [
        [8, 9],
        [14, 15],
        [33, 15],
        [37, 19],
        [53, 19],
        [58, 14],
        [68, 14],
      ],
      [
        [18, 24],
        [31, 24],
        [37, 30],
        [53, 30],
        [59, 24],
        [71, 24],
      ],
      [
        [24, 32],
        [27, 32],
        [32, 37],
        [45, 37],
        [53, 45],
        [64, 45],
        [70, 51],
      ],
      [
        [17, 40],
        [23, 40],
        [32, 49],
        [47, 49],
        [53, 55],
      ],
      [
        [9, 49],
        [14, 54],
        [22, 54],
      ],
    ].entries()) {
      const color = i % 2 ? mint : '#22b9aa';
      for (let k = 1; k < path.length; k++) {
        const [x, y] = path[k - 1],
          [u, v] = path[k];
        line(X(x), y, X(u), v, color, 2);
      }
      for (const [u, v] of [path[0], path.at(-1)]) {
        r(X(u) - 2, v - 2, 6, 6, color);
        r(X(u) - 1, v - 1, 4, 4, '#155161');
        r(X(u), v, 2, 2, gold);
      }
    }
    star(X(63), 34, cloud);
    star(X(28), 18, gold, 2);
  }
  const shape = [
    '001111000111100',
    '011111101111110',
    '111111111111111',
    '111111111111111',
    '111111111111111',
    '011111111111110',
    '001111111111100',
    '000111111111000',
    '000011111110000',
    '000001111100000',
    '000000111000000',
    '000000010000000',
  ];
  diamond(83, 33, 21, 21, '#243054');
  for (const [j, row] of shape.entries())
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '1')
        r(68 + i * 2, 20 + j * 2, 2, 2, j < 2 ? '#ffb595' : j < 7 ? '#fa5b65' : '#c7275d');
    }
  r(74, 24, 5, 2, cloud);
  r(72, 26, 3, 3, cloud);
}

function lanterns({ r, line, oval, star }) {
  // Five silk lanterns share a single scalloped thread.
  for (let i = 0; i < 46; i++) r(9 + ((i * 47) % 148), 11 + ((i * 13) % 42), 1, 1, '#ee795b');
  for (let x = 5; x < 162; x++) {
    const y = 8 + Math.round(4 * Math.cos(((x - 23) * Math.PI) / 30));
    r(x, y, 1, 1, gold);
  }
  for (const [i, x] of [23, 53, 83, 113, 143].entries()) {
    const y = i % 2 ? 24 : 31;
    const rx = i === 2 ? 14 : i % 2 ? 9 : 10;
    const ry = i === 2 ? 14 : 11;
    r(x, 6, 1, y, cloud);
    for (const v of [y - ry - 2, y + ry - 1]) {
      r(x - 4, v, 9, 4, ink);
      r(x - 3, v + 1, 7, 1, gold);
    }
    const amber = i % 2 === 0;
    oval(x, y, rx, ry, ink);
    oval(x, y, rx - 1, ry - 1, amber ? '#e45330' : '#ed4362');
    oval(x, y, rx - 4, ry - 1, amber ? '#ff9945' : '#ff7673');
    oval(x, y, 3, ry - 1, amber ? '#ffd465' : '#ffb16f');
    r(x - 1, y - ry + 2, 3, ry * 2 - 3, amber ? cloud : '#ffe2a1');
    r(x - 1, y + ry + 2, 3, 4, gold);
    for (let k = -2; k <= 2; k += 2) r(x + k, y + ry + 5, 1, 5 - Math.abs(k), '#ff9872');
  }
  for (const x of [38, 68, 98, 128]) {
    star(x, 45, gold, 3);
    star(x, 17, cloud, 2);
  }
}

function echo({ r, oval, star }) {
  for (let j = 0; j < 15; j++)
    for (const s of [-1, 1]) {
      const x = 82 + s * (24 + 3.5 * j);
      const height = [4, 7, 14, 6, 3, 11, 19, 13, 5, 3, 6, 13, 7, 4, 2][j];
      for (let i = -height; i <= height; i += 2) {
        r(x, 32 + i, 2, 2, Math.abs(i) > 12 ? pink : Math.abs(i) > 6 ? '#a390ff' : mint);
      }
    }
  for (let j = 0; j < 3; j++) {
    const size = 21 - j * 3;
    oval(83, 32, size, size, j === 0 ? mint : '#8675c6');
    oval(83, 32, size - 1, size - 1, ink);
  }
  // Needle-light on the grooves, in two opposing wedges.
  for (let i = -16; i < 17; i++)
    for (let j = -16; j < 17; j++) {
      const d = Math.sqrt(i * i + j * j);
      if (d > 9 && d < 19 && Math.abs(i + j) < d * 0.3)
        r(83 + i, 32 + j, 1, 1, Math.floor(d) % 3 ? '#534786' : '#957bd4');
    }
  oval(83, 32, 9, 9, '#cf425f');
  oval(83, 32, 8, 8, '#ff9766');
  oval(83, 32, 6, 6, gold);
  oval(83, 32, 3, 3, ink);
  r(82, 31, 2, 2, cloud);
  for (const [x, y] of [
    [23, 15],
    [143, 49],
    [51, 49],
    [115, 15],
  ])
    star(x, y, cloud, 3);
}

function mixtape({ r, oval, poly, star }) {
  // A translucent strawberry cassette over offset speed stripes.
  for (const sign of [-1, 1]) {
    for (const [i, color] of ['#f04070', '#ffa761', gold, cloud, '#57d7c2'].entries()) {
      const x = sign < 0 ? 6 : 109;
      const y = sign < 0 ? 38 : 12;
      r(x, y + i * 3, 52, 3, color);
    }
    const bolt = [
      [55, 13],
      [40, 13],
      [20, 33],
      [32, 33],
      [17, 52],
      [50, 27],
      [37, 27],
    ];
    for (const offset of [3, 0])
      poly(
        offset ? ink : gold,
        ...bolt.map(([x, y]) => [83 + Math.round((x * 0.8 + 19 + offset * 0.7) * sign), y + offset]),
      );
    star(83 + sign * 65, sign < 0 ? 16 : 46, cloud, 4);
    star(83 + sign * 38, sign > 0 ? 11 : 50, pink);
  }
  r(54, 13, 61, 41, ink);
  r(53, 11, 61, 41, ink);
  r(55, 13, 57, 37, '#cb3a68');
  r(56, 14, 54, 32, '#ff8382');
  r(58, 17, 50, 23, cloud);
  r(58, 23, 50, 16, gold);
  r(58, 26, 50, 12, '#ef5963');
  r(58, 30, 50, 8, '#923f78');
  r(62, 24, 42, 13, ink);
  r(76, 27, 14, 7, '#714259');
  r(79, 27, 8, 7, '#c69287');
  for (const x of [69, 97]) {
    oval(x, 30, 5, 5, cloud);
    oval(x, 30, 3, 3, ink);
    r(x - 1, 27, 2, 2, '#b47472');
  }
  poly(ink, [62, 51], [66, 43], [100, 43], [104, 51]);
  poly('#a95670', [65, 50], [67, 45], [99, 45], [101, 50]);
  for (const x of [71, 93]) r(x, 46, 3, 3, ink);
  for (const x of [56, 109]) for (const y of [14, 48]) r(x, y, 2, 2, ink);
  r(63, 19, 25, 1, '#92515e');
  r(91, 19, 8, 1, '#92515e');
}
function voyage({ r, line, poly, oval, diamond }) {
  const sand = '#f8c46a',
    green = '#46aa73';
  for (let x = 8; x < 161; x += 14)
    for (let y = 8; y < 59; y += 14) {
      r(x, y, 1, 13, '#2589a2');
      r(x, y, 13, 1, '#2589a2');
    }
  for (const [x, y, rx, ry] of [
    [15, 11, 19, 15],
    [31, 18, 7, 5],
    [53, 52, 13, 6],
    [142, 41, 12, 8],
    [154, 46, 14, 11],
    [121, 17, 11, 5],
  ]) {
    oval(x, y, rx + 2, ry + 2, '#42bfc3');
    oval(x, y, rx, ry, sand);
    oval(x - 1, y - 1, rx - 2, ry - 2, green);
  }
  for (const x of [15, 24, 47, 120, 147, 153]) {
    const y = x < 36 ? 19 : x < 100 ? 54 : x < 140 ? 20 : 48;
    poly('#29705c', [x - 4, y], [x, y - 7], [x + 4, y]);
    poly(mint, [x - 2, y - 4], [x, y - 7], [x + 2, y - 4]);
  }
  for (let i = 0; i < 35; i++) {
    const x = 17 + 4 * i;
    const y = 33 + Math.round(9 * Math.cos((x - 25) * 0.111));
    r(x, y, 2, 2, cloud);
  }
  poly(ink, [10, 40], [26, 40], [22, 44], [13, 44]);
  poly(gold, [17, 29], [17, 38], [10, 38]);
  poly(cloud, [19, 27], [19, 38], [26, 38]);
  line(132, 25, 143, 36, ink, 3);
  line(132, 36, 143, 25, ink, 3);
  line(132, 24, 143, 35, pink, 3);
  line(132, 35, 143, 24, pink, 3);
  // A brass compass rose with a coral north point.
  oval(82, 32, 20, 20, ink);
  oval(82, 32, 19, 19, sand);
  oval(82, 32, 17, 17, '#195478');
  for (const u of [-1, 1]) for (const v of [-1, 1]) line(82, 32, 82 + u * 11, 32 + v * 11, mint, 2);
  diamond(82, 32, 22, 6, cloud);
  diamond(82, 32, 6, 22, cloud);
  poly('#de4648', [76, 32], [82, 10], [82, 32]);
  poly('#f59d52', [82, 32], [88, 32], [82, 10]);
  poly('#edb75f', [82, 32], [88, 32], [82, 54]);
  poly('#da865a', [60, 32], [82, 32], [82, 38]);
  poly('#edb75f', [82, 32], [104, 32], [82, 26]);
  oval(82, 32, 4, 4, ink);
  oval(82, 32, 2, 2, gold);
}

function prism({ r, oval, poly, star }) {
  // Nina's contact sheet. A sunrise, the lens aperture, and a night exposure.
  for (let x = 8; x < 158; x += 8) for (const y of [7, 54]) r(x, y, 4, 3, '#b7b2da');
  for (const x of [10, 115]) {
    r(x, 12, 42, 39, x === 10 ? '#f5666a' : '#504eac');
    r(x, 22, 42, 28, x === 10 ? '#ff985e' : '#696bc5');
    oval(x + 27, 28, 8, 8, x === 10 ? '#ffe983' : cloud);
    if (x === 115) oval(x + 30, 25, 7, 7, '#696bc5');
    poly(
      x === 10 ? '#be435c' : '#3b387b',
      [x, 43],
      [x + 12, 23],
      [x + 17, 30],
      [x + 20, 28],
      [x + 32, 41],
    );
    poly(
      x === 10 ? '#702f54' : '#22254b',
      [x, 33],
      [x + 7, 36],
      [x + 16, 33],
      [x + 24, 35],
      [x + 39, 27],
      [x + 41, 27],
      [x + 41, 46],
      [x, 46],
    );
    r(x, 39, 42, 12, x === 10 ? '#465891' : '#32629b');
    for (let i = 0; i < 4; i++)
      r(x + 13 + (i % 3) * 4, 40 + 3 * i, 12 - 2 * i, 1, x === 10 ? gold : mint);
  }
  star(124, 17, cloud, 2);
  star(135, 19, cloud, 2);
  oval(83, 31, 20, 20, cloud);
  oval(83, 31, 19, 19, ink);
  for (const [i, color] of [gold, '#ff775a', '#dc4277', '#8754bd', '#5082d0', mint].entries()) {
    function point(step, d) {
      const a = ((i + step) * Math.PI) / 3;
      return [83 + Math.round(d * Math.cos(a)), 31 + Math.round(d * Math.sin(a))];
    }
    poly(color, point(0, 18), point(0.5, 18), point(1, 18), point(1.65, 8), point(0.65, 8));
  }
  oval(83, 31, 7, 7, ink);
  star(80, 28, cloud, 3);
  r(85, 34, 2, 2, mint);
}

function lotus({ r, line, oval, poly, star }) {
  for (let j = 0; j < 24; j++)
    r(9 + ((j * 41) % 138), 8 + ((j * 19) % 49), 4 + (j % 9), 1, j % 3 ? '#368475' : '#72a96d');
  function flower(x, y, size, a, b) {
    const p = (u, v) => [x + Math.round(u * size), y + Math.round(v * size)];
    function petal(color, ...points) {
      poly(color, ...points.map(([u, v]) => p(u, v)));
    }
    const leafSize = Math.round(20 * size);
    oval(x, y + 3, leafSize, 4, '#175148');
    oval(x, y + 1, leafSize, 4, '#8eba4e');
    for (const s of [-1, 1]) {
      petal('#bc4173', [0, 0], [8 * s, -20], [13 * s, -15], [11 * s, -6], [5 * s, 0]);
      petal(b, [0, 0], [5 * s, -14], [19 * s, -17], [15 * s, -6], [6 * s, 0]);
      petal(a, [0, 0], [2 * s, -11], [17 * s, -15], [11 * s, -6]);
    }
    petal(b, [0, 0], [-7, -10], [-7, -17], [0, -27], [7, -17], [7, -10]);
    petal(a, [0, 0], [-5, -12], [0, -24], [5, -12]);
    for (const s of [-1, 1]) {
      petal(b, [0, 0], [10 * s, -9], [24 * s, -9], [15 * s, -2], [7 * s, 1]);
      petal(a, [0, 0], [13 * s, -7], [22 * s, -8], [10 * s, -1]);
    }
    petal(gold, [-4, 0], [-6, -5], [-2, -8], [0, -5], [3, -8], [6, -5], [4, 0]);
  }
  for (const s of [-1, 1]) {
    const x = 83 + s * 32;
    line(x, 46, x + s * 8, 20, '#8ac560', 2);
    poly('#5dac56', [x + s * 4, 35], [x + s * 7, 21], [x + s * 16, 14], [x + s * 17, 26]);
    poly('#9bd657', [x + s * 4, 34], [x + s * 7, 22], [x + s * 14, 18]);
    poly('#88ba45', [x, 42], [x - s * 9, 32], [x - s * 9, 18], [x - s * 2, 26]);
    star(x - s * 1, 12, cloud);
  }
  flower(30, 39, 0.74, cloud, '#ff997f');
  flower(136, 39, 0.74, cloud, '#ff997f');
  flower(83, 43, 1.18, '#ffa7af', '#f44479');
  for (const x of [19, 55, 98, 140]) star(x, 51, mint, 2);
}

function origami({ r, poly, oval, star }) {
  for (let j = 0; j < 64; j++) r(7 + ((j * 29) % 152), 9 + ((j * 17) % 45), 1, 1, '#8984cb');
  for (const [x, y] of [
    [19, 17],
    [49, 48],
    [67, 13],
    [116, 20],
    [144, 39],
    [99, 47],
  ])
    star(x, y, cloud, 3);
  oval(85, 31, 19, 19, '#7156a4');
  oval(85, 31, 16, 16, '#bb71a7');
  oval(85, 31, 14, 14, '#ffca83');
  function crane(x, y, size, front, back) {
    function fold(color, ...points) {
      poly(color, ...points.map(([u, v]) => [x + Math.round(u * size), y + Math.round(v * size)]));
    }
    fold('#72639f', [-8, 0], [14, -21], [9, 0]);
    fold(back, [-4, 0], [14, -21], [6, 1]);
    fold(front, [-10, 2], [-4, -2], [-29, -9]);
    fold(back, [-10, 2], [-29, -9], [-4, 6]);
    fold(front, [-11, 3], [19, -13], [11, 1], [3, 8]);
    fold(back, [4, 7], [17, -10], [20, -14], [11, 2]);
    fold(front, [17, -11], [20, -14], [26, -8]);
    fold(front, [-14, -22], [-8, 1], [3, 8], [1, -6]);
    fold(back, [-14, -22], [1, -6], [3, 8]);
    fold('#985b8e', [-9, 3], [3, 8], [9, 3]);
  }
  crane(29, 39, 0.58, mint, '#4994ae');
  crane(134, 28, 0.62, pink, '#ce5e94');
  crane(82, 39, 1.27, cloud, '#e79494');
  for (const [x, y, w] of [
    [15, 49, 22],
    [92, 14, 14],
    [113, 43, 18],
    [41, 17, 10],
    [62, 51, 28],
  ]) {
    r(x, y, w, 1, '#747bb9');
    r(x + 5, y + 2, w - 5, 1, '#747bb9');
  }
}

const patterns = {
  Linh: [sunset, '#68304d', '#ffca73', 0],
  Mai: [circuit, '#153f56', mint, 1],
  Max: [lanterns, '#772445', gold, 2],
  Bao: [echo, '#462c82', '#b9a2ff', 1],
  Vy: [mixtape, '#a73566', '#ffaf85', 0],
  Kai: [voyage, '#1d7195', '#ffdd8a', 2],
  Nina: [prism, '#252445', '#a5ceef', 1],
  Minh: [lotus, '#175d55', '#b4db72', 2],
  Sol: [origami, '#282754', '#fec39b', 0],
};
const swatches = new Map();
function weave(name) {
  const [pattern, field, trim, border] = patterns[name];
  const { color } = rugs[name];
  const image = document.createElement('canvas');
  image.width = 178;
  image.height = 64;
  const c = image.getContext('2d');
  c.translate(6, 0);
  const b = loom(c),
    { r, line, diamond } = b;
  // Bound selvedge, two lines of contrasting thread and knotted fringe.
  for (const x of [-6, 166])
    for (let j = 0; j < 12; j++) {
      const y = 2 + 5 * j;
      r(x, y, 6, 3, '#9d5d48');
      r(x, y, 6, 2, j % 3 ? cloud : trim);
      r(x + (x < 0 ? 4 : 1), y, 1, 2, color);
    }
  r(0, 0, 166, 64, '#53293b');
  r(1, 1, 164, 62, color);
  r(2, 2, 162, 60, field);
  r(3, 3, 160, 58, color);
  r(5, 5, 156, 54, trim);
  r(6, 6, 154, 52, field);
  c.save();
  c.beginPath();
  c.rect(6, 6, 154, 52);
  c.clip();
  pattern(b);
  c.restore();
  for (let x = 10; x < 160; x += 8)
    for (const y of [3, 60]) {
      if (border === 0) diamond(x, y, 2, 1, trim);
      if (border === 1) r(x - 1, y, 4, 1, trim);
      if (border === 2) {
        line(x - 2, y - 1, x, y + 1, trim);
        line(x, y + 1, x + 2, y - 1, trim);
      }
    }
  for (const x of [5, 160])
    for (const y of [5, 58]) {
      diamond(x, y, 4, 4, field);
      diamond(x, y, 3, 3, trim);
      diamond(x, y, 1, 1, color);
    }
  // Staggered highlights break up large areas of flat yarn.
  for (let y = 1; y < 63; y += 2) {
    r(1, y, 164, 1, '#33193810');
    for (let x = 1 + (y % 6); x < 165; x += 7) r(x, y, 1, 1, '#ffefc719');
  }
  return image;
}

export function drawRug(c, name) {
  if (!Object.hasOwn(rugs, name)) return;
  if (!swatches.has(name)) swatches.set(name, weave(name));
  c.save();
  c.imageSmoothingEnabled = false;
  // Field x519–1017, y498–689. Six-stitch tassels extend past either end.
  c.drawImage(swatches.get(name), 501, 498, 534, 191);
  c.restore();
}
