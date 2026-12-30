// World coordinates match the 1536 × 1024 seafront. Every animation is a
// function of simulation time so pausing never banks rain or moves traffic.
const snap = (v) => Math.round(v / 2) * 2;
const cycle = (v) => v - Math.floor(v);

function halo(ctx, x, y, size, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, size);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  ctx.fillStyle = light;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

const lamps = [
  [152, 380],
  [1378, 297],
  [1469, 499],
];
const reflections = [150, 345, 495, 770, 1228, 1404];

// Precompute a repeatable scatter without touching the game's booking RNG.
let seed = 8417;
function random() {
  seed = Math.imul(seed, 16807) >>> 0;
  return seed / 4294967296;
}

const glints = Array.from({ length: 116 }, (_, i) => {
  const x = i < 61 ? 848 + (random() - random()) * 100 : 400 + random() * 797;
  return {
    x: snap(x),
    y: snap(90 + random() * 35),
    width: 4 + random() * 22,
    rate: 0.38 + random() * 0.54,
  };
});

function shimmer(ctx, t, rain) {
  for (const { x, y, width, rate } of glints) {
    const phase = cycle(t * rate + x * 0.473);
    if (phase > 0.48) continue;
    const pulse = Math.sin(phase * 6.54);
    const w = snap(width * pulse);
    ctx.fillStyle = Math.abs(x - 848) < 85 ? '#fff8ad' : '#97f6ff';
    ctx.globalAlpha = pulse * (0.8 - rain * 0.26);
    ctx.fillRect(x - w / 2 + snap(phase * 18), y, w, 2);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of lamps) {
    ctx.globalAlpha = (0.7 + rain * 0.24) * (0.94 + 0.06 * Math.sin(t * 3 + x));
    halo(ctx, x, y, 76, '#ff891979');
    halo(ctx, x, y, 31, '#ffc044ac');
  }
  for (const x of reflections) {
    ctx.fillStyle = '#ffb84d';
    for (let i = 0; i < 9; i++) {
      const pulse = Math.sin(i * 37 + x + t * 3);
      ctx.globalAlpha = (0.11 + 0.08 * pulse) * (0.57 + rain * 0.43);
      ctx.fillRect(x - 14 + snap(9 * Math.sin(i * 7 + t)), 932 + 10 * i, snap(30 + 17 * pulse), 2);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

const colors = [
  ['#a42c43', '#ff6551', '#ffc46e', '#2c607c', '#4ebaae'],
  ['#136579', '#34c7bf', '#b6fff0', '#b5482e', '#f1ab34'],
  ['#cc5f28', '#ffb526', '#fff2a9', '#644186', '#ae84da'],
];

// Draw at a three-pixel pitch. The local origin is the ground between tires.
function scooter(ctx, t, x, y, direction, paint, rain) {
  ctx.save();
  ctx.translate(snap(x), y);
  ctx.scale(direction, 1);
  const [dark, shell, edge, jacket, cloth] = paint;
  const ink = '#17182f';
  ctx.fillStyle = '#0e102aa6';
  ctx.fillRect(-39, -2, 80, 6);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.54 + rain * 0.35;
  const beam = ctx.createLinearGradient(26, 0, 172, 0);
  beam.addColorStop(0, '#ffea91af');
  beam.addColorStop(1, '#ffb43c00');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(28, -45);
  ctx.lineTo(177, -25);
  ctx.lineTo(177, 10);
  ctx.lineTo(28, -37);
  ctx.fill();
  halo(ctx, -34, -22, 24, '#ff3f2980');
  ctx.fillStyle = '#ff795577';
  ctx.fillRect(-60, 3, 23, 2);
  ctx.fillStyle = '#ffdd8555';
  ctx.fillRect(55, 4, 58, 2);
  ctx.fillRect(80, 9, 21, 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.scale(3, 3);
  function box(color, left, top, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(left, top, w, h);
  }
  // Tires and spinning spokes.
  for (const hub of [-8, 9]) {
    box(ink, hub - 4, -6, 8, 4);
    box(ink, hub - 3, -7, 6, 6);
    box(ink, hub - 2, -8, 4, 8);
    box('#777f9b', hub - 2, -6, 4, 4);
    box('#dee7e0', hub - 1, -5, 2, 2);
    box(ink, hub - 1 + Math.round(Math.sin(t * 20)), -5 + Math.round(Math.cos(t * 20)), 1, 1);
  }
  // Curved rear body, chrome footboard and front fork.
  box(ink, -14, -10, 14, 6);
  box(ink, -12, -12, 11, 3);
  box(ink, -3, -7, 12, 4);
  box(ink, 5, -15, 4, 10);
  box(ink, 8, -10, 4, 6);
  box(ink, 11, -9, 2, 3);
  box(dark, -13, -9, 12, 4);
  box(shell, -12, -10, 10, 4);
  box(edge, -11, -10, 7, 1);
  box('#ff4c4b', -14, -9, 2, 2);
  box('#ffb665', -14, -9, 2, 1);
  box('#a6b4cc', -6, -5, 11, 1);
  box(dark, 5, -9, 2, 5);
  box(shell, 6, -13, 2, 7);
  box(shell, 7, -9, 4, 2);
  box(edge, 8, -9, 3, 1);
  box(ink, 3, -16, 8, 4);
  box(shell, 6, -15, 3, 2);
  box('#fff7b2', 9, -15, 2, 2);
  box(ink, 5, -18, 1, 3);
  box('#aed2e0', 4, -18, 2, 1);
  // Rider, flowing scarf, bent knee, visor and helmet.
  ctx.translate(0, Math.sin(t * 15) > 0.76 ? -1 : 0);
  box(ink, -7, -18, 8, 7);
  box(ink, -5, -13, 8, 3);
  box(ink, 0, -12, 3, 6);
  box('#555278', -4, -12, 6, 2);
  box('#ffdaa4', 1, -7, 3, 1);
  box(jacket, -6, -17, 6, 5);
  box(cloth, -5, -18, 5, 5);
  box(ink, -2, -16, 7, 3);
  box(cloth, -2, -16, 4, 2);
  box('#ffb773', 2, -15, 2, 1);
  box('#ff7244', -8, -19, 7, 2);
  box('#ffb24b', -12, Math.sin(t * 12) > 0 ? -20 : -18, 5, 2);
  box(ink, -6, -25, 10, 6);
  box(ink, -5, -26, 8, 8);
  box(ink, -4, -27, 6, 1);
  box('#e98a60', -2, -22, 5, 4);
  box('#ffd695', 0, -22, 3, 3);
  box(ink, 1, -22, 1, 2);
  box(dark, -5, -24, 4, 5);
  box(shell, -5, -25, 8, 3);
  box(shell, -4, -26, 6, 1);
  box(edge, -3, -26, 4, 1);
  box(edge, -4, -25, 2, 1);
  box(ink, 1, -23, 4, 1);
  ctx.globalCompositeOperation = 'lighter';
  halo(ctx, 10, -14, 8, '#ffce48ad');
  ctx.restore();
}

export function drawStreet(ctx, t, rain) {
  ctx.save();
  shimmer(ctx, t, rain);
  // Unequal headways keep the two lanes from repeatedly meeting at the door.
  const far = t / 7.8 + 0.21;
  const near = t / 6.3 + 0.16;
  const left = 1720 - cycle(far) * 2530;
  const right = cycle(near) * 2320 - 180;
  if (left > -60) scooter(ctx, t, left, 958, -1, colors[Math.floor(far) % 3], rain);
  if (right < 1596) scooter(ctx, t, right, 1012, 1, colors[(1 + Math.floor(near)) % 3], rain);
  ctx.restore();
}

const showers = [0, 1, 2].map((layer) =>
  Array.from({ length: [360, 240, 100][layer] }, () => ({
    x: random() * 1580,
    y: random() * 1070,
    speed: 415 + 198 * layer + random() * 142,
  })),
);

const splashes = Array.from({ length: 185 }, (_, i) => {
  if (i < 110) return [snap(random() * 1536), snap(830 + random() * 192), random()];
  if (i < 138) return [snap(330 + random() * 850), snap(132 + random() * 56), random()];
  const y = snap(428 + random() * 396);
  const side = snap(191 - (y - 430) * 0.085 + random() * 50 - 25);
  return [i % 2 ? side : 1536 - side, y, random()];
});

// The flanking alleys narrow toward the front wall. Reject a streak's
// footprint here to avoid a full-screen clip mask on every animation frame.
function sheltered(x, y, width, height) {
  if (y >= 822 || y + height <= 196) return false;
  const offset = (y + height - 196) * 0.064;
  return x + width > 241 - offset && x < 1294 + offset;
}

export function drawRain(ctx, t, rain) {
  if (rain <= 0) return;
  rain = Math.min(rain, 1);
  ctx.save();
  const wind = 27 * Math.sin(t * 1.27) + 9 * Math.sin(t * 2.47);
  ctx.fillStyle = '#c6edff';
  for (let layer = 0; layer < showers.length; layer++) {
    const drops = showers[layer];
    const count = Math.ceil(drops.length * rain);
    const h = 4 + layer * 3;
    ctx.globalAlpha = (0.36 + layer * 0.15) * Math.min(1, 4 * rain);
    for (let i = 0; i < count; i++) {
      const p = drops[i];
      const distance = p.speed * t;
      const x = snap(1580 * cycle((p.x - distance * 0.24 + wind) / 1580)) - 14;
      const y = snap((p.y + distance) % 1070) - 37;
      if (sheltered(x - 6, y, 9, h * 3)) continue;
      for (let j = 0; j < 3; j++) ctx.fillRect(x - j * (layer + 1), y + h * j, layer + 1, h);
    }
  }
  ctx.fillStyle = '#dcf8ff';
  for (let i = 0; i < splashes.length * rain; i++) {
    const [x, y, phase] = splashes[i];
    const u = cycle(t * (0.9 + phase) + phase * 19);
    if (u > 0.24 || sheltered(x - 9, y - 6, 18, 8)) continue;
    ctx.globalAlpha = (0.75 - u * 2.9) * Math.min(1, 5 * rain);
    const spread = snap(u * 28);
    const lift = snap(5 * Math.sin(u * 13));
    ctx.fillRect(x - spread, y, spread * 2, 2);
    ctx.fillRect(x + spread, y - lift, 2, 2);
    ctx.fillRect(x - spread - 2, y - lift, 2, 2);
  }
  ctx.restore();
}

// A stepped silhouette keeps the irregular puddle legible against plank seams.
const water = [
  [-21, 4],
  [-29, 33],
  [-27, 41],
  [-48, 39],
  [-56, 49],
  [-54, 57],
  [-43, 55],
  [-48, 45],
  [-43, 48],
  [-24, 40],
  [-13, 22],
  [-8, 15],
];

function ripple(ctx, u) {
  const w = snap(4 + u * 35);
  const h = snap(w * 0.41);
  const edge = snap(0.79 * w);
  ctx.globalAlpha = 1 - u;
  ctx.fillStyle = '#dbfffa';
  for (const d of [-1, 1]) {
    ctx.fillRect(-w / 2, h * d, w, 2);
    ctx.fillRect(-edge, d * (h - 2), edge - w / 2, 2);
    ctx.fillRect(w / 2, d * (h - 2), edge - w / 2, 2);
    ctx.fillRect(-w, d * (h - 4), w - edge, 2);
    ctx.fillRect(edge, d * (h - 4), w - edge, 2);
    ctx.fillRect(w * d, -h + 4, 2, 2 * h - 6);
  }
}

export function drawLeak(ctx, x, y, t, wet) {
  ctx.save();
  ctx.translate(snap(x), snap(y));
  const clock = t + x * 0.017 + y * 0.091;
  if (wet) {
    ctx.fillStyle = '#352f5eb5';
    for (let i = 0; i < water.length; i++) {
      const [a, b] = water[i];
      ctx.fillRect(a - 2, i * 4 - 24, b - a + 4, 7);
    }
    for (let i = 0; i < water.length; i++) {
      const [a, b] = water[i];
      ctx.fillStyle = i < 3 ? '#226991' : i < 8 ? '#3baac1' : '#82d7d4';
      ctx.fillRect(a, i * 4 - 24, b - a, 4);
    }
    ctx.fillStyle = '#84d8e4';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(-21 + i * 7 + snap(5 * Math.sin(clock * 4 + i)), i * 4 - 19, 15, 3);
    }
    ctx.fillStyle = '#e0ffff';
    ctx.fillRect(-42, -11, 18, 3);
    ctx.fillRect(-50, -7, 9, 3);
    ctx.fillRect(20, 11, 16, 3);
    ctx.fillRect(16, 15, 8, 2);
    ctx.fillStyle = '#206887';
    ctx.fillRect(34, -5, 11, 3);
    ctx.fillRect(-32, 6, 10, 3);
    ctx.fillRect(-42, 19, 10, 5);
    ctx.fillRect(42, -22, 8, 4);
    ctx.fillStyle = '#99ece1';
    ctx.fillRect(-40, 19, 6, 3);
    ctx.fillRect(44, -22, 4, 2);
  }
  const phase = cycle(clock * (wet ? 1.12 : 0.63));
  if (phase < 0.42) {
    const dy = snap(-178 * (1 - (phase / 0.42) ** 2));
    const size = wet ? 3 : 2;
    ctx.fillStyle = '#285989';
    ctx.fillRect(-size, dy - 5 * size, size * 2, size * 5);
    ctx.fillRect(-size * 2, dy - 3 * size, size * 4, size * 3);
    ctx.fillStyle = '#51dafa';
    ctx.fillRect(-size, dy - size * 4, size * 2, size * 4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, dy - size * 3, size, size);
  } else {
    const u = (phase - 0.42) / 0.58;
    if (wet) ripple(ctx, u);
    if (u < 0.45) {
      ctx.globalAlpha = 1 - u * 2;
      ctx.fillStyle = wet ? '#e5ffff' : '#4daed0';
      const spread = snap(49 * u);
      const height = snap(17 * Math.sin(u * 7));
      ctx.fillRect(-spread, -height, 4, 4);
      ctx.fillRect(spread, -height + 3, 4, 4);
    }
  }
  ctx.restore();
}
