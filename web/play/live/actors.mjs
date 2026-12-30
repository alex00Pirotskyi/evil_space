// Sprites use a 36-pixel baseline. Each pose is painted once at native resolution.
// A set of four shades covers outline-side shadow, base, sunlit fabric and trim.
const ink = '#211d36',
  white = '#fff6dd',
  gold = '#ffd54c';
const teal = ['#135461', '#148889', '#31c8b0', '#93f2cd'];
const pink = ['#883258', '#d65178', '#fc80a0', '#ffc1b5'];
const yellow = ['#a34434', '#e9832e', '#ffbd35', '#ffea84'];
const blue = ['#2b376b', '#3d60a4', '#6297df', '#a5daff'];
const lilac = ['#57306d', '#8251b2', '#ae85e7', '#f3b7f6'];
const oat = ['#8c443b', '#d77b46', '#ffd190', '#fff6d4'];
const poppy = ['#912341', '#d43349', '#ff6746', '#ffa56d'];
const cocoa = ['#372036', '#613042', '#985148'];
const black = ['#27233e', '#3f364f', '#675570'];
const copper = ['#612835', '#ad4938', '#ef8045'];
const tan = ['#b15745', '#ef945c', '#ffd194'];
const peach = ['#c3645e', '#ffaf79', '#ffdfad'];
const brown = ['#763444', '#b76043', '#e39160'];
const cast = {
  Alex: [teal, black, tan, 'hat'],
  An: [oat, cocoa, tan, 'barista'],
  Linh: [yellow, cocoa, peach, 'bun'],
  Mai: [pink, black, peach, 'glasses'],
  Max: [blue, copper, tan, 'phones'],
  Miso: [pink, black, tan, 'cat'],
};
const visitors = [
  [pink, copper, peach, 'bun'],
  [teal, cocoa, brown, 'short'],
  [lilac, black, tan, 'glasses'],
  [yellow, black, brown, 'bun'],
  [blue, cocoa, peach, 'short'],
];

// Coordinates are relative to the centerline. Avoid antialiasing on the
// stepped silhouettes, even for diagonals such as the hammer handle.
function brushes(ctx) {
  function rect(color, x, y, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function round(color, x, y, w, h) {
    rect(color, x + 1, y, w - 2, h);
    if (h > 2) rect(color, x, y + 1, w, h - 2);
  }
  function box(color, x, y, w, h) {
    round(ink, x, y, w, h);
    round(color, x + 1, y + 1, w - 2, h - 2);
  }
  function line(color, x, y, u, v, w = 1) {
    const steps = Math.max(1, Math.abs(x - u), Math.abs(y - v));
    for (let i = 0; i <= steps; i++) {
      rect(color, Math.round(x + ((u - x) * i) / steps), Math.round(y + ((v - y) * i) / steps), w, w);
    }
  }
  return { rect, round, box, line };
}

function portrait(b, palette, dir, blink) {
  const { rect, round, box } = b;
  const [, hair, skin, style] = palette;
  const side = dir === 'right',
    back = dir === 'up';
  const x = side ? 3 : 0;
  const bob = style === 'glasses';
  box(hair[0], -9, 6, 18, bob ? 15 : 12);
  box(hair[1], -8, 4, 16, 10);
  box(hair[1], -6, 3, 12, 8);
  round(hair[1], -7, 5, 14, 7);
  rect(hair[2], -5, 5, 4, 1);
  rect(hair[2], -6, 6, 2, 1);
  if (bob) {
    rect(hair[1], -8, 10, 2, 8);
    rect(hair[2], -8, 11, 1, 3);
    rect(hair[1], 6, 10, 2, 9);
  }
  if (style === 'bun') {
    const t = side ? -9 : -6;
    box(hair[1], t, 0, 9, 6);
    rect(hair[2], t + 2, 1, 3);
    rect(hair[0], t + 1, 4, 5);
    rect('#fe6b55', t + 2, 4, 5);
    rect(gold, t + 2, 4, 2);
  }
  if (back) {
    round(hair[0], -8, 10, 16, 8);
    rect(hair[1], -6, 9, 2, 4);
    rect(hair[1], -3, 11, 4, 3);
    rect(hair[1], 4, 10, 3, 2);
  } else {
    const left = side ? -3 : -7;
    const width = side ? 12 : 14;
    box(skin[0], left, 9, width, 10);
    round(ink, left + 2, 15, width - 4, 5);
    round(skin[1], left + 3, 15, width - 6, 4);
    round(skin[2], left + 1, 10, width - 2, 7);
    rect(skin[1], left + 2, 17, width - 4);
    rect(skin[1], left + 1, 10, width - 3);
    box(skin[1], left - 2, 12, 5, 5);
    rect(skin[0], left, 14);
    if (!side) {
      rect(ink, 7, 12, 2, 4);
      rect(skin[1], 6, 13, 2, 2);
    }
    if (style === 'phones') {
      round(ink, left + 1, 16, width - 2, 5);
      round(hair[0], left + 1, 15, width - 2, 5);
      rect(hair[1], left + 2, 15, 2, 3);
      rect(hair[1], left + width - 4, 15, 2, 3);
      rect(hair[1], x - 3, 16, 6);
      rect(hair[2], x - 2, 18, 2);
      rect(skin[1], x - 1, 17, 3);
    } else {
      rect(skin[0], x - 1, 16, 2);
      rect('#e98664', left + 2, 15, 2);
      rect('#ee8b65', left + width - 4, 15, 2);
    }
    if (bob) rect(ink, x - 2, 13, 5);
    for (const eye of side ? [4] : [-4, 2]) {
      if (bob) {
        box('#ddfbff', eye - 2, 11, 6, 6);
        rect('#87c6d8', eye - 1, 15, 4);
      }
      if (blink) rect(ink, eye, 14, 2);
      else {
        rect(ink, eye, 12, 2, 3);
        rect(white, eye, 12);
      }
      if (!bob) rect(hair[0], eye, 10, 2);
    }
    // Sideburns and a few uneven locks break the face's silhouette.
    rect(hair[0], left, 8, 2, 5);
    rect(hair[1], left - 1, 8, 2, 3);
    rect(hair[0], left + 2, 8, 1, 2);
    if (style !== 'hat') {
      rect(hair[1], left + 2, 7, 5, 2);
      rect(hair[0], x - 2, 8, 2, 2);
      rect(hair[1], x + 1, 8, 3, 2);
      if (style === 'bun') {
        rect(hair[0], left + 1, 10, 1, 5);
        rect(gold, left, 16, 1, 2);
      }
    }
  }
  if (style === 'hat') {
    box(yellow[1], -9, 4, 18, 6);
    box(yellow[2], -7, 2, 14, 6);
    rect(yellow[2], -7, 4, 13, 4);
    rect(yellow[3], -5, 3, 4);
    rect(white, -7, 5, 2);
    rect(yellow[1], x - 2, 3, 4, 5);
    rect(yellow[3], x - 1, 2, 2, 5);
    const brim = side ? -8 : -10;
    box(yellow[1], brim, 7, 20, 4);
    rect(yellow[2], brim + 1, 8, 18);
    rect(yellow[3], brim + 2, 8, 8);
    if (!back) {
      rect(ink, x - 2, 5, 4, 4);
      rect(white, x - 1, 6, 2, 2);
    }
  }
  if (style === 'barista') {
    // A bright, dotted kerchief with knotted tails at the nape.
    box(poppy[1], -10, 4, 20, 6);
    box(poppy[2], -8, 2, 16, 5);
    rect(poppy[2], -8, 4, 16, 4);
    rect(poppy[3], -6, 3, 8);
    rect(poppy[0], -8, 8, 16);
    for (const i of [-7, -3, 1, 5]) rect(white, i, 6, 2);
    for (const i of [-5, 3]) rect(white, i, 4);
    const knot = back ? 0 : side ? -9 : -10;
    for (const sign of [-1, 1]) {
      const end = knot + sign * 3 - (back || side ? 0 : 2);
      b.line(ink, knot - 1, 8, end - 1, 12, 4);
      b.line(poppy[1], knot, 9, end, 13, 2);
      rect(poppy[2], end, 13);
    }
    box(poppy[2], knot - 2, 6, 5, 5);
    rect(poppy[3], knot - 1, 7, 2);
  }
  if (style === 'phones') {
    rect(ink, -6, 2, 12, 2);
    rect(blue[2], -5, 2, 9);
    for (const ear of side ? [-5] : [-10, 6]) {
      rect(ink, ear + 1, 5, 2, 8);
      box(blue[0], ear, 10, 5, 7);
      rect(blue[2], ear + 1, 11, 2, 4);
      rect(blue[3], ear + 1, 11, 2);
    }
  }
}

function outfit(b, palette, dir, seated, stride) {
  const { rect, round, box } = b;
  const [shirt] = palette;
  const side = dir === 'right';
  const width = side ? 10 : 14;
  for (const sign of [-1, 1]) {
    const step = sign * stride;
    const x = side ? step - 3 : sign * 3 - 3;
    const y = seated ? 32 : 36 + Math.min(0, step);
    box('#384465', x, 25, 6, y - 25);
    rect('#617295', x + 1, 28, 3, 2);
    box('#352744', x - (side ? 0 : 1), y - 5, 8, 5);
    rect('#866073', x + 1, y - 4, 3);
    rect('#ebbb87', x + (side ? 1 : 0), y - 2, 5);
  }
  const l = -width / 2;
  box(shirt[0], l, 17, width, 11);
  round(shirt[1], l + 1, 18, width - 2, 8);
  rect(shirt[2], l + 2, 19, width - 5, 6);
  if (dir === 'down') {
    rect(shirt[3], l + 2, 20, 3);
    if (palette[3] === 'hat') {
      rect(shirt[0], -1, 19, 2, 7);
      rect(shirt[3], 0, 19, 1, 7);
      rect(white, 2, 22, 3, 2);
      rect(gold, 2, 23, 3);
    } else if (palette[3] === 'glasses') {
      rect(shirt[0], -3, 20, 6);
      rect(white, -2, 21, 1, 3);
      rect(white, 1, 21, 1, 2);
      rect(shirt[1], -3, 24, 6);
    } else if (palette[3] === 'bun') {
      rect(white, -2, 20, 4);
      rect(white, -3, 23, 6);
      rect(white, -3, 25, 6);
    } else {
      rect(shirt[1], -2, 21, 4, 4);
      rect(shirt[3], -1, 22, 3, 2);
    }
  } else if (dir === 'up') {
    round(shirt[0], -4, 18, 8, 4);
    rect(shirt[2], -3, 19, 6);
    rect(shirt[3], -2, 20, 4);
  }
  if (palette[3] === 'barista') {
    const apron = '#743c38';
    box(apron, l, 24, width, 6);
    rect('#cb7548', l + 1, 27, width - 2);
    if (dir === 'up') {
      for (const sign of [-1, 1]) {
        b.line(apron, 3 * sign, 19, -4 * sign, 24, 2);
        rect(gold, 2 * sign - 1, 25, 2);
      }
    } else {
      const u = side ? 3 : 0;
      rect(apron, u - 4, 19, side ? 5 : 8, 8);
      rect(gold, u - 4, 20, 2);
      if (!side) {
        rect(gold, 2, 20, 2);
        rect(white, -2, 22, 4, 3);
        rect(white, 2, 23);
        rect(gold, -3, 25, 6);
      }
    }
  }
}

function tool(b, frame) {
  const { box, line, rect } = b;
  const [x, y, u, v] = [
    [10, 23, 12, 14],
    [11, 24, 17, 17],
    [11, 26, 20, 26],
    [11, 25, 19, 23],
  ][frame];
  line(ink, x - 2, y - 2, u - 2, v - 2, 4);
  line('#da8441', x - 1, y - 1, u - 1, v - 1, 2);
  const vertical = frame >= 2;
  const w = vertical ? 6 : 10,
    h = vertical ? 10 : 6;
  box('#636685', u - w / 2, v - h / 2, w, h);
  rect('#aec1ce', u - w / 2 + 1, v - h / 2 + 1, w - 2, h - 4);
  rect(white, u - w / 2 + 1, v - h / 2 + 1, w - 3);
  if (frame === 2) {
    rect(gold, 23, 31, 1, 2);
    rect(white, 22, 32, 3);
    rect(gold, 18, 33, 2);
  }
  return [x, y];
}

function serve({ rect, box }, x, y, frame) {
  box(teal[2], x - 7, y - 2, 15, 4);
  rect(teal[3], x - 5, y - 1, 10);
  box(white, x + 2, y - 7, 5, 5);
  box(white, x - 4, y - 8, 9, 7);
  rect(cocoa[1], x - 3, y - 7, 7, 2);
  rect(oat[2], x - 1, y - 7, 3);
  rect('#ecc593', x - 2, y - 3, 5);
  for (const i of [-2, 1]) {
    rect(white, x + i, y - 11, 1, 2);
    rect(white, x + i + (frame % 2 ? 1 : -1), y - 13, 1, 2);
  }
}

function sleeves(b, palette, dir, phase, frame, stride, umbrella) {
  const { box, line, rect } = b;
  const [shirt, , skin] = palette;
  for (const sign of [-1, 1]) {
    if (dir === 'right' && sign < 0) continue;
    const start = dir === 'right' ? -2 : 6 * sign;
    let x = dir === 'right' ? -stride : sign * 8;
    let y = 26 + Math.min(0, -stride * sign);
    if (phase === 'work') {
      x = sign * 5;
      y = frame % 2 === (sign + 1) / 2 ? 26 : 24;
    } else if (sign === 1 && umbrella) {
      x = 9;
      y = 23;
      rect(ink, x - 1, 0, 2, 27);
      rect('#8d7390', x - 1, 7, 1, 19);
    } else if (sign === 1 && phase === 'build') {
      if (palette === cast.An) {
        x = [10, 12, 14, 12][frame];
        y = [25, 24, 23, 24][frame];
      } else [x, y] = tool(b, frame);
    } else if (sign === 1 && phase === 'drink') {
      x = frame < 2 ? 7 : 5;
      y = frame < 2 ? 24 : 21;
    }
    line(ink, start - 3, 18, x - 3, y - 3, 6);
    line(shirt[1], start - 2, 19, x - 2, y - 2, 4);
    line(shirt[2], start - 2, 19, x - 2, y - 3, 2);
    rect(shirt[3], start - 2, 19, 3);
    box(skin[1], x - 2, y - 1, 5, 5);
    rect(skin[2], x - 1, y, 2, 2);
    if (sign === 1 && phase === 'build' && palette === cast.An && !umbrella) serve(b, x, y, frame);
    if (sign === 1 && phase === 'drink' && !umbrella) {
      box(white, x - 5, y - 5, 7, 7);
      rect('#75403b', x - 4, y - 4, 5);
      rect('#b4d4cf', x - 4, y, 4);
    }
  }
}

function canopy(b, colors) {
  const { rect } = b;
  const [dark, mid, bright, light] = colors;
  rect(ink, -1, -11, 3, 5);
  rect(white, -1, -10);
  for (let x = -18; x < 18; x++) {
    const distance = Math.abs(x + 0.5);
    const y = -Math.floor(11 * Math.sqrt(1 - (distance / 18) ** 2)) + 1;
    const edge = 5 + Math.round(2 * Math.cos(((x + 0.5) * Math.PI) / 6));
    rect(ink, x, y, 1, edge - y);
    if (distance > 17) continue;
    rect(dark, x, y + 1, 1, edge - y - 2);
    const stripe = distance < 6 ? bright : x < 0 ? mid : bright;
    rect(stripe, x, y + 1, 1, edge - y - 4);
    if (x < 0) rect(light, x, y + 1, 1, 2);
    if (distance > 6 && distance < 8) rect(dark, x, y + 1, 1, edge - y - 2);
  }
}

function cat(b, dir, phase, frame, blink) {
  const { rect, box, line, round } = b;
  const side = dir === 'right';
  const sleep = phase === 'sleep';
  const rise = sleep ? 4 : phase === 'walk' ? frame % 2 : 0;
  const tip = [0, 1, 2, 1][frame];
  line(ink, -5, 32, -11, 31 - tip, 3);
  line(ink, -11, 31 - tip, -12 + tip, 26, 3);
  rect(black[2], -11 + tip, 27);
  for (const sign of [-1, 1]) {
    const step = phase === 'walk' ? sign * [0, 2, 0, -2][frame] : 0;
    box(black[1], (side ? step : 0) + sign * 3 - 3, 30, 5, 6 + Math.min(step, 0));
  }
  box(black[1], side || sleep ? -8 : -6, sleep ? 29 : 25, side || sleep ? 15 : 12, sleep ? 7 : 9);
  if (sleep) round('#ef4552', 0, 29, 7, 6);
  else {
    rect('#a62743', -5, 27, 10, 3);
    rect('#fa5251', -5, 27, 9, 2);
    rect('#fb4d48', -4, 29, 3, 3);
    rect(gold, 0, 29, 2, 2);
  }
  const x = side || sleep ? 3 : 0;
  const y = 18 + rise;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      rect(ink, x + (s < 0 ? -6 : 5 - i), y - 3 + i, 1 + i);
      if (i >= 2) rect(dir === 'up' ? black[1] : '#d36379', x + (s < 0 ? -5 : 6 - i), y - 3 + i, i - 1);
    }
  }
  box(black[1], x - 7, y + 1, 14, 10);
  round(black[0], x - 6, y + 4, 12, 6);
  rect(black[2], x - 3, y + 2, 3);
  if (dir === 'up') return;
  for (const a of side ? [2] : [-4, 2]) {
    if (blink || sleep) rect('#f8ab67', x + a, y + 7, 2);
    else {
      rect(gold, x + a, y + 5, 2, 3);
      rect(white, x + a, y + 5);
    }
  }
  rect('#fcb18e', x + (side ? 4 : -1), y + 8, 2);
}

const poses = new Map();
const scale = 2.5;
function makePose(palette, dir, phase, frame, blink, umbrella) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 52;
  const ctx = surface.getContext('2d');
  ctx.translate(26, 16);
  const b = brushes(ctx);
  if (palette === cast.Miso) {
    cat(b, dir, phase, frame, blink);
    return surface;
  }
  const seated = phase === 'work' || phase === 'drink';
  const stride = phase === 'walk' ? [0, 4, 0, -4][frame] : 0;
  if (seated) ctx.translate(0, 3);
  outfit(b, palette, dir, seated, stride);
  const bob = seated ? 1 : phase === 'walk' ? Math.abs(stride) / 4 : frame === 2 ? 1 : 0;
  ctx.translate(0, bob);
  portrait(b, palette, dir, blink);
  if (seated) ctx.translate(0, -1);
  sleeves(b, palette, dir, phase, frame, stride, umbrella);
  if (umbrella) canopy(b, palette[0]);
  return surface;
}

export function drawPerson(ctx, actor, time = 0) {
  const variant = cast[actor.name] ? 0 : Math.abs(actor.variant | 0) % visitors.length;
  const palette = cast[actor.name] || visitors[variant];
  const phase = actor.walking ? 'walk' : actor.phase || 'idle';
  const facing =
    phase === 'work' || phase === 'drink' || phase === 'sleep' ? 'down' : actor.dir || 'down';
  const dir = facing === 'left' ? 'right' : facing;
  const t = time + variant * 0.49 + actor.name.length * 0.29;
  const speed = { walk: 9, idle: 2, work: 5, build: 7, drink: 2, sleep: 1 }[phase] || 2;
  const frame = Math.floor(t * speed) % 4;
  const blink = phase === 'sleep' || t % 4 < 0.16;
  const key = [actor.name, variant, dir, phase, frame, blink, !!actor.umbrella].join('/');
  if (!poses.has(key)) poses.set(key, makePose(palette, dir, phase, frame, blink, actor.umbrella));
  ctx.save();
  ctx.translate(Math.round(actor.x), Math.round(actor.y));
  ctx.fillStyle = '#341a4252';
  ctx.beginPath();
  ctx.ellipse(0, -2, palette === cast.Miso ? 18 : 23, palette === cast.Miso ? 5 : 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (facing === 'left') ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(poses.get(key), -26 * scale, -52 * scale, 52 * scale, 52 * scale);
  ctx.restore();
}
