// Lightweight animated details for the upper floors. Everything is computed
// from the simulation clock, including the reflections on the water.
const ink = '#271c3c',
  gold = '#ffcf54',
  pink = '#ff798e',
  mint = '#68efd6';
function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function glow(c, x, y, r, color) {
  const light = c.createRadialGradient(x, y, 1, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, '#fff0');
  rect(c, x - r, y - r, 2 * r, 2 * r, light);
}
function record(c, x, y, color, film) {
  rect(c, x - 38, y - 38, 76, 76, ink);
  rect(c, x - 35, y - 35, 70, 70, color);
  rect(c, x - 31, y - 31, 62, 62, ink);
  for (let i = 0; i < 13; i++) {
    const half = Math.round(Math.sqrt(42 - (i * i) / 4)) * 4;
    rect(c, x - half, y - 26 + i * 4, half * 2, 4, color);
  }
  if (film)
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      rect(c, x + Math.cos(a) * 15 - 5, y + Math.sin(a) * 15 - 5, 10, 10, ink);
    }
  rect(c, x - 8, y - 8, 16, 16, ink);
  rect(c, x - 3, y - 3, 6, 6, '#fff');
}
function studio(c, s, t) {
  if (s.stamps.Bao >= 3) record(c, 763, 276, gold, false);
  if (s.stamps.Kai >= 3) record(c, 1016, 276, '#d8d9eb', true);
  if (s.stamps.Vy >= 3) {
    for (let i = 0; i < 18; i++) {
      const n = 1 + Math.round(2 + 2 * Math.sin(i * 1.9 + t * 3));
      for (let j = 0; j < n; j++) rect(c, 421 + i * 14, 336 - j * 8, 10, 5, j < 3 ? mint : pink);
    }
  }
  glow(c, 1122, 281, 85, '#ff525f62');
  for (const x of [303, 1224]) {
    const r = Math.round(14 + 2 * Math.sin(t * 6));
    rect(c, x - r, 302, 2 * r, 2, '#ffac8d45');
    glow(c, x, 306, 64, '#fe714151');
  }
}
function rooftop(c, s, t) {
  if (s.stamps.Minh >= 3) {
    for (let i = 0; i < 42; i++) {
      const x = 316 + 22 * i,
        y = 338 + 18 * Math.sin((Math.PI * (i % 14)) / 14);
      rect(c, x - 10, y, 22, 4, '#314e46');
      rect(c, x - 5, y - 6, 10, 15, i % 2 ? pink : '#fff8f1');
      rect(c, x - 9, y - 2, 18, 7, i % 2 ? pink : '#fff8f1');
      rect(c, x - 3, y - 2, 6, 6, gold);
    }
  }
  if (s.stamps.Nina >= 3) {
    for (let i = 0; i < 3; i++) {
      const x = 453 + i * 31,
        y = 235 + 16 * (i % 2);
      rect(c, x, 171, 3, y - 171, ink);
      for (let k = -3; k <= 3; k++)
        rect(c, x - 12 + 3 * Math.abs(k), y + 4 * k, 24 - 6 * Math.abs(k), 4, [pink, gold, mint][i]);
      glow(c, x, y, 16, '#fff9');
    }
  }
  if (s.stamps.Sol >= 3)
    for (const x of [962, 1011, 1060]) {
      const y = 242 + Math.round(8 * Math.sin(x + t));
      rect(c, x, 174, 2, y - 174, ink);
      for (let j = 0; j < 5; j++)
        rect(c, x - 16 + j * 3, y + j * 3, 33 - j * 6, 4, j < 2 ? '#fff' : '#ffbc83');
      rect(c, x + 9, y - 8, 4, 12, '#fff');
      rect(c, x + 12, y - 8, 8, 4, pink);
    }
  for (let i = 0; i < 8; i++) {
    const x = ((i * 619 + 28 * t) % 1450) + 40;
    const y = 213 + 43 * Math.sin(i * 9 + 0.52 * t);
    const flap = Math.round(2 * Math.sin(t * 6 + i));
    for (const dir of [-1, 1])
      for (let k = 0; k < 3; k++) rect(c, x + dir * (1 + k * 3), y + flap * k, 4, 3, '#fffcdd');
  }
}
export function upperDetails(c, s, lite) {
  const loft = s.level === 1,
    t = lite ? 0 : s.t;
  if (loft) studio(c, s, t);
  else {
    rooftop(c, s, t);
    if (s.night && !lite) fireworks(c, t);
  }
  for (let i = 0; i < 80; i++) {
    const x = 350 + ((i * 107) % 742),
      y = (loft ? 97 : 293) + (i % 29);
    const fade = 0.48 + 0.47 * Math.cos(i + t * 2.6);
    c.globalAlpha = fade;
    rect(c, x + 3 * Math.sin(i + t), y, 3 + (i % 13), 2, loft ? '#ffaf88' : '#fffcda');
  }
  c.globalAlpha = 1;
  for (const x of [198, 1320]) glow(c, x, 790, 88, loft ? '#8148ef6e' : '#fcce794d');
}
export const finishes = {
  original: ['#e5a872', null],
  jade: ['#369783', '#298e76'],
  lilac: ['#9877ca', '#9b77d2'],
  berry: ['#cb565f', '#dc5163'],
};
// Painted panels follow the back skirting and both sides of the front wall.
// They never cover the clock, earned wall decorations or walkable area.
export function paneling(c, s) {
  const shade = finishes[s.paint]?.[1];
  if (!shade) return;
  function board(x, y, w, h) {
    rect(c, x, y, w, h, ink);
    rect(c, x + 3, y + 3, w - 6, h - 6, shade);
    for (let d = 7; d < w - 6; d += 13) {
      rect(c, x + d, y + 6, 2, h - 12, '#170f3944');
      rect(c, x + d + 2, y + 6, 2, h - 12, '#fff3');
    }
    rect(c, x + 3, y + 3, w - 6, 3, '#fff6');
    rect(c, x + 3, y + h - 7, w - 6, 4, '#160f334a');
  }
  if (s.level === 2) board(322, 369, 892, 29);
  else board(282, 354, 971, 47);
  if (s.level) {
    board(278, 755, 338, 60);
    board(918, 755, 338, 60);
  } else {
    board(441, 756, 192, 54);
    board(898, 756, 188, 54);
  }
}
export function cupDisplay(c, s) {
  if (!s.account?.league?.cups) return;
  const x = 600,
    y = 754;
  rect(c, x - 17, y + 35, 34, 10, ink);
  rect(c, x - 14, y + 35, 28, 4, gold);
  rect(c, x - 4, y + 21, 8, 15, gold);
  rect(c, x - 24, y, 48, 18, gold);
  rect(c, x - 20, y + 4, 40, 10, ink);
  rect(c, x - 15, y - 3, 30, 24, gold);
  rect(c, x - 10, y + 21, 20, 4, '#f9a132');
  rect(c, x - 10, y, 4, 14, '#fff9d2');
}

// Sky rockets follow a short ballistic arc. Keep the bursts behind the
// play area and use the simulation clock so pausing freezes the display.
export function fireworks(c, t) {
  const colors = [gold, pink, mint, '#fe9d70', '#b4b6ff'];
  for (let i = 0; i < 4; i++) {
    const cycle = (t + i * 1.14) / 4.64,
      age = (cycle % 1) * 4.64;
    if (age > 2.2) continue;
    const color = colors[(Math.floor(cycle) + i) % colors.length];
    const x = 435 + i * 212 + Math.sin(Math.floor(cycle) * 43 + i) * 55;
    const y = 88 + 37 * Math.cos(i + 2 * Math.floor(cycle));
    if (age < 0.8) {
      for (let j = 0; j < 11; j++) {
        const u = age - j * 0.02;
        if (u < 0) break;
        c.globalAlpha = (1 - j / 11) ** 2;
        rect(c, x + 34 * (u - 0.8), y + 326 * (0.8 - u) ** 1.4, 4, 7, j ? color : '#fff6d4');
      }
    } else {
      const u = age - 0.8;
      c.globalAlpha = Math.max(0, 1 - 1.4 * u);
      glow(c, x, y, 85, color + '8a');
      c.globalAlpha = Math.min(1, (1.4 - u) * 1.6);
      for (let k = 0; k < 30; k++) {
        const a = (k * Math.PI) / 15;
        const r = (k % 3 ? 99 : 66) * (1 - Math.exp(-2.4 * u));
        const dx = Math.cos(a) * r,
          dy = Math.sin(a) * r;
        rect(c, x + dx, y + dy + 41 * u * u, 5, 5, k % 4 ? color : '#fffad7');
        rect(c, x + dx * 0.91, y + dy * 0.91 + 35 * u * u, 3, 3, color);
      }
    }
    c.globalAlpha = 1;
  }
}
