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
const mint = ['#1c5360', '#18a599', '#5adabd', '#d1ffad'];
const leaf = ['#30413c', '#558635', '#9fc84c', '#e1ed88'];
const violet = ['#443778', '#644ab6', '#aa81fc', '#d5d4fd'];
const marine = ['#212543', '#2c4165', '#547899'];
const plum = ['#542445', '#a73256', '#e8686c'];
const wheat = ['#9f4a3d', '#e79052', '#ffcf72'];
const pearl = ['#dfa372', '#ffd59b', '#fff4d0'];
const smoke = ['#59627e', '#9ba4be', '#e0e2ea'];

// Shirt, hair/fur, skin, silhouette and optional accessory colors.
const cast = {
  Alex: [teal, black, tan, 'hat'],
  An: [oat, cocoa, tan, 'barista'],
  Linh: [yellow, cocoa, peach, 'bun'],
  Mai: [pink, black, peach, 'glasses'],
  Max: [blue, copper, tan, 'phones'],
  Miso: [pink, black, tan, 'cat'],
  Bao: [violet, marine, tan, 'sound'],
  Vy: [oat, plum, peach, 'shades'],
  Kai: [poppy, copper, brown, 'vlog'],
  Lan: [mint, black, peach, 'barista', mint],
  Jo: [poppy, cocoa, brown, 'hat', oat],
  Tofu: [teal, pearl, peach, 'cat'],
  Nina: [blue, cocoa, brown, 'camera'],
  Minh: [leaf, black, tan, 'straw'],
  Sol: [lilac, marine, peach, 'writer'],
  Rio: [yellow, copper, tan, 'barista', blue],
  June: [yellow, plum, peach, 'hat', mint],
  Pepper: [lilac, smoke, tan, 'cat'],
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

function portrait(b, palette, dir, blink, phase, frame) {
  const { rect, round, box } = b;
  const [, hair, skin, style, trim] = palette;
  const side = dir === 'right',
    back = dir === 'up';
  const x = side ? 3 : 0;
  const bob = style === 'glasses' || style === 'writer';
  if (style === 'shades' || style === 'camera' || trim === mint) {
    // Swept ponytail or short braids, visible from behind and from the side.
    const pony = style === 'shades';
    const ends = side ? [-10] : pony ? [back ? 0 : -10] : [-9, 5];
    for (const u of ends) {
      const top = pony ? 2 : 11;
      box(hair[0], u - 1, top, 7, 11);
      round(hair[1], u, top + 1, 4, 7);
      rect(hair[2], u + 1, top + 2, 2, 3);
      rect(gold, u, top + (pony ? 2 : 7), 4);
    }
  }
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
    if ((phase === 'talk' && frame % 2 === 1) || phase === 'cheer') {
      round(ink, x - 2, 16, 4, 3);
      rect(pink[2], x - 1, 17, 2);
      if (phase === 'cheer') for (const u of [-4, 2]) rect(pink[2], u, 15, 2);
    } else if (phase === 'eat' || phase === 'rest') {
      rect(cocoa[1], x - 1, 16, phase === 'rest' || frame === 1 ? 2 : 3, 2);
      rect(pink[2], x - 1, 17, 2);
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
    const hardhat = trim || yellow;
    box(hardhat[1], -9, 4, 18, 6);
    box(hardhat[2], -7, 2, 14, 6);
    rect(hardhat[2], -7, 4, 13, 4);
    rect(hardhat[3], -5, 3, 4);
    rect(white, -7, 5, 2);
    rect(hardhat[1], x - 2, 3, 4, 5);
    rect(hardhat[3], x - 1, 2, 2, 5);
    const brim = side ? -8 : -10;
    box(hardhat[1], brim, 7, 20, 4);
    rect(hardhat[2], brim + 1, 8, 18);
    rect(hardhat[3], brim + 2, 8, 8);
    if (!back) {
      rect(ink, x - 2, 5, 4, 4);
      rect(white, x - 1, 6, 2, 2);
    }
  }
  if (style === 'barista') {
    const cloth = trim || poppy;
    // A bright, dotted kerchief with knotted tails at the nape.
    box(cloth[1], -10, 4, 20, 6);
    box(cloth[2], -8, 2, 16, 5);
    rect(cloth[2], -8, 4, 16, 4);
    rect(cloth[3], -6, 3, 8);
    rect(cloth[0], -8, 8, 16);
    for (const i of [-7, -3, 1, 5]) rect(white, i, 6, 2);
    for (const i of [-5, 3]) rect(white, i, 4);
    const knot = back ? 0 : side ? -9 : -10;
    for (const sign of [-1, 1]) {
      const end = knot + sign * 3 - (back || side ? 0 : 2);
      b.line(ink, knot - 1, 8, end - 1, 12, 4);
      b.line(cloth[1], knot, 9, end, 13, 2);
      rect(cloth[2], end, 13);
    }
    box(cloth[2], knot - 2, 6, 5, 5);
    rect(cloth[3], knot - 1, 7, 2);
  }
  if (style === 'barista' && trim === mint) {
    const u = back ? 6 : -6;
    round(white, u - 3, 4, 7, 3);
    round(white, u - 1, 2, 3, 7);
    rect(gold, u - 1, 5, 3, 2);
  }
  if (style === 'barista' && trim === blue && !back) {
    // Copper stubble under the smile.
    rect(hair[0], x - 3, 17, 6, 2);
    rect(hair[2], x - 2, 18, 2);
    rect(hair[0], x - 3, 15, 2, 2);
    rect(hair[0], x + 1, 15, 2, 2);
  }
  if (style === 'sound') {
    // Thick padded headband with a shallow arch and turquoise ear pads.
    box('#433561', -7, 1, 14, 5);
    rect(mint[3], -5, 2, 10);
    rect(hair[1], -6, 5, 12, 2);
    for (const ear of side ? [-6] : [-11, 6]) {
      const u = ear + (ear < 0 ? 1 : 0);
      box(violet[1], u, 4, 5, 9);
      rect(violet[3], u + 1, 6, 2, 4);
      box(mint[0], ear, 9, 6, 9);
      round(mint[2], ear + 1, 10, 4, 6);
      rect(mint[3], ear + 2, 11, 2);
      rect(ink, ear + 2, 13, 2, 2);
    }
    if (!back) {
      rect(hair[0], x - 4, 7, 2, 3);
      rect(mint[2], x - 3, 6, 2, 2);
    }
  }
  if (style === 'shades') {
    box(hair[1], back ? -3 : -8, 0, 9, 6);
    rect(hair[2], back ? -1 : -6, 1, 4);
    rect(gold, back ? -2 : -7, 5, 7);
    if (!back) {
      rect(ink, side ? -4 : -8, 11, side ? 12 : 16, 2);
      for (const u of side ? [2] : [-7, 1]) {
        round(ink, u, 11, 7, 5);
        rect(marine[2], u + 1, 12, 5, 2);
        rect('#a4fded', u + 1, 12, 2);
        rect(white, u + 2, 13);
      }
      rect(poppy[2], x - 1, 16, 3);
      rect(gold, side ? -4 : -8, 15, 1, 3);
      rect(gold, side ? -5 : -9, 17, 3);
    }
  }
  if (style === 'vlog') {
    // Backwards swim-blue visor and little action camera.
    box(blue[1], -9, 3, 18, 6);
    box(blue[2], -7, 1, 14, 6);
    rect(blue[3], -5, 2, 7);
    rect(blue[2], -6, 5, 12, 3);
    if (back || side) {
      const u = side ? -13 : -9;
      box(blue[0], u, 7, side ? 10 : 18, 4);
      rect(blue[2], u + 1, 8, side ? 8 : 16);
    }
    if (!back) {
      const u = side ? 3 : -4;
      box(marine[1], u, 3, 8, 6);
      rect('#7ce0f8', u + 4, 4, 3, 3);
      rect(marine[0], u + 5, 5);
      rect(poppy[2], u + 1, 5, 2, 2);
    }
  }
  if (style === 'camera') {
    // A scarlet beret with a brass pin.
    box(poppy[0], -10, 3, 19, 6);
    round(poppy[1], -9, 3, 17, 5);
    box(poppy[2], -9, 1, 13, 6);
    rect(poppy[2], -8, 4, 13, 3);
    rect(poppy[3], -7, 2, 7);
    rect(ink, -4, 0, 2);
    rect(gold, -7, 5, 3, 2);
    rect(white, -6, 5);
  }
  if (style === 'straw') {
    box(wheat[1], -8, 2, 16, 7);
    rect(wheat[2], -6, 3, 12, 2);
    rect(leaf[1], -7, 6, 14, 2);
    box(wheat[1], -12, 7, 24, 4);
    rect('#ffea98', -10, 8, 20);
    for (let i = -9; i < 10; i += 3) rect(wheat[0], i, 9);
    // A leaf tucked into the hatband.
    round(leaf[0], -11, 1, 5, 5);
    rect(leaf[2], -10, 2, 3, 2);
    rect(leaf[1], -8, 4, 2, 3);
    round(leaf[2], -6, 2, 4, 3);
    rect(leaf[3], -5, 2, 2);
  }
  if (style === 'writer') {
    // Windblown fringe, with a pencil behind the ear.
    box(hair[0], -6, 2, 10, 5);
    rect(hair[1], -5, 3, 8, 4);
    rect(hair[2], -5, 3, 6);
    rect(hair[1], -7, 1, 5, 2);
    b.line(ink, -9, 5, -7, 13, 3);
    b.line(gold, -8, 6, -6, 14, 1);
    rect(poppy[2], -9, 5, 3, 2);
    if (!back) for (const eye of side ? [4] : [-4, 2]) rect(gold, eye - 1, 15, 4);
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
  const [shirt, , , style, trim] = palette;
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
  if (style === 'sound') {
    round(shirt[1], -5, 19, 10, 5);
    rect(shirt[2], -4, 19, 8, 3);
    if (dir === 'down') {
      for (const u of [-3, 2]) rect(white, u, 20, 1, 4);
      rect(shirt[3], -3, 25, 6);
    }
  }
  if (style === 'camera' && !side && dir !== 'up') {
    for (const sign of [-1, 1]) b.line(ink, sign * 4, 19, sign * 2, 23);
    box(marine[0], -5, 22, 10, 7);
    rect(blue[3], -4, 23, 8, 2);
    rect(white, -4, 23, 2);
    box(teal[1], -2, 23, 5, 5);
    rect(mint[3], -1, 24, 2, 2);
  }
  if (style === 'straw') {
    box(blue[0], l, 24, width, 5);
    if (dir === 'down') {
      rect(blue[1], -4, 20, 8, 7);
      for (const u of [-4, 2]) rect(gold, u, 21, 2, 2);
      rect(blue[3], -2, 24, 4);
    }
  }
  if (style === 'vlog') {
    b.line(ink, l + 2, 19, -l - 3, 26, 2);
    if (dir === 'down') {
      box(blue[1], 0, 23, 7, 6);
      rect(gold, 2, 25, 3);
    }
  }
  if (palette[3] === 'barista') {
    const apron = trim === mint ? '#594269' : trim === blue ? teal[0] : '#743c38';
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

// The lunch counter serves bánh mì. Hold the bread with both hands and let
// a couple of crumbs fall as the guest takes a bite.
function lunch({ rect, box, round }, frame) {
  const y = [21, 17, 19, 22][frame];
  box('#c36a35', -7, y, 14, 7);
  round('#ffbf52', -6, y + 1, 12, 5);
  for (const x of [-4, 0, 4]) rect(oat[3], x, y + 1, 2, 2);
  rect('#478544', -6, y + 3, 13);
  rect('#a7ce54', -4, y + 4, 8);
  rect('#e74a40', -6, y + 4, 4);
  rect('#e74a40', 2, y + 4, 3);
  if (frame === 2) {
    rect(gold, 7, 22, 2);
    rect(white, 9, 24);
  }
}

function cup({ box, rect }, x, y, frame) {
  box(white, x, y - 5, 5, 5);
  box(white, x - 6, y - 6, 9, 7);
  rect('#904139', x - 5, y - 5, 7, 2);
  rect(oat[2], x - 3, y - 5, 3);
  rect('#9ed7d5', x - 5, y - 1, 6);
  if (frame === 0 || frame === 3) {
    rect(white, x + 1, y - 9, 1, 2);
    rect(white, x + 2, y - 11);
  }
}

function sleeves(b, palette, dir, phase, frame, stride, umbrella) {
  const { box, line, rect } = b;
  const [shirt, , skin] = palette;
  const side = dir === 'right';
  const passing = phase === 'carry';
  for (const sign of [-1, 1]) {
    if (side && sign < 0) continue;
    const start = side ? -2 : 6 * sign;
    let x = side ? -stride : sign * 8;
    let y = 26 + Math.min(0, -stride * sign);
    if (sign === 1 && umbrella) {
      x = 9;
      y = 23;
      rect(ink, x - 1, 0, 2, 27);
      rect('#8d7390', x - 1, 7, 1, 19);
    } else if (phase === 'work') {
      // Reach over the rim of the laptop. Each hand taps a different beat.
      const tap = frame % 2 === (sign + 1) / 2;
      x = sign * (tap ? 8 : 10);
      y = tap ? 24 : 22;
    } else if (phase === 'ponder') {
      const headset = palette[3] === 'phones' || palette[3] === 'sound';
      x = sign > 0 ? (headset ? 9 : 5) : -8;
      y = sign > 0 ? (headset ? 13 : 17) + (frame % 2) : 23;
    } else if (sign === 1 && phase === 'build') {
      if (palette[3] === 'barista') {
        x = [10, 12, 14, 12][frame];
        y = [25, 24, 23, 24][frame];
      } else [x, y] = tool(b, frame);
    } else if (sign === 1 && (phase === 'drink' || phase === 'sip')) {
      x = [10, 6, 4, 8][frame] + (side ? 5 : 0);
      y = [25, 23, 22, 24][frame];
    } else if (phase === 'eat') {
      x = sign * 6;
      y = [24, 20, 22, 25][frame];
    } else if (phase === 'rest') {
      x = sign * 3;
      y = 24 + (sign === 1 ? 1 : 0);
    } else if (phase === 'talk' || phase === 'listen' || phase === 'cheer' || phase === 'wave') {
      // The person on the right of the sofa is mirrored. The inner palms
      // meet above the cushion when a conversation ends in a high five.
      x = sign * 5;
      y = 24;
      if (sign === 1 && phase === 'cheer') {
        x = [8, 10, 10, 8][frame];
        y = [19, 11, 11, 17][frame];
      } else if (sign === -1 && phase === 'talk') {
        x = [-8, -12, -11, -9][frame];
        y = [22, 17, 19, 21][frame];
      } else if (sign === -1 && phase === 'wave') {
        x = frame % 2 ? -13 : -11;
        y = 13;
      }
    } else if (sign === 1 && phase === 'brim') {
      x = [10, 9, 8, 9][frame];
      y = [18, 11, 10, 16][frame];
    } else if (sign === 1 && phase === 'polish') {
      x = side ? 10 : 7;
      y = 23;
    } else if (sign === 1 && phase === 'phone') {
      x = side ? 9 : 7;
      y = 22 + (frame % 2);
    } else if (sign === 1 && passing) {
      x = side ? 11 : 8;
      y = 24;
    }
    line(ink, start - 3, 18, x - 3, y - 3, 6);
    line(shirt[1], start - 2, 19, x - 2, y - 2, 4);
    line(shirt[2], start - 2, 19, x - 2, y - 3, 2);
    rect(shirt[3], start - 2, 19, 3);
    box(skin[1], x - 2, y - 1, 5, 5);
    rect(skin[2], x - 1, y, 2, 2);
    if (sign !== 1 || umbrella) continue;
    if (phase === 'build' && palette[3] === 'barista') serve(b, x, y, frame);
    if (phase === 'drink' || phase === 'sip') cup(b, x, y, frame);
    if (phase === 'polish') {
      cup(b, x, y, 1);
      const u = x - 2 + (frame % 2),
        v = y - 3 + Math.floor(frame / 2);
      box(mint[2], u, v, 6, 8);
      rect(mint[3], u + 1, v + 1, 3, 3);
      rect(mint[1], u + 2, v + 5, 3);
      if (frame === 1) {
        rect(white, x + 5, y - 9, 1, 5);
        rect(gold, x + 3, y - 7, 5);
      }
    }
    if (phase === 'phone') {
      box(marine[1], x - 1, y - 6, 6, 9);
      rect(mint[2], x, y - 5, 4, 5);
      rect(white, x + 1, y - 4, 2);
      rect(white, x + 1, y + 1, 2);
      if (frame === 1) rect(white, x, y - 2, 3);
    }
    if (passing) {
      // A stack of takeaway cups in a cardboard carrier.
      for (const u of [x - 4, x + 2]) {
        box(white, u, y - 7, 6, 8);
        rect(ink, u - 1, y - 7, 8, 2);
        rect(teal[1], u + 1, y - 3, 4, 2);
      }
      box('#b1653c', x - 6, y, 15, 6);
      rect(oat[2], x - 5, y + 1, 13, 2);
      rect(oat[1], x - 4, y + 3, 11);
    }
  }
  if (phase === 'eat') lunch(b, frame);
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

function cat(b, palette, dir, phase, frame, blink) {
  const { rect, box, line, round } = b;
  const [collar, fur] = palette;
  const side = dir === 'right';
  const sleep = phase === 'sleep';
  const stretch = phase === 'stretch';
  const purr = phase === 'purr';
  const walking = phase === 'walk' || phase === 'trot';
  const tip = [0, 1, 2, 1][frame];
  if (sleep) {
    box(fur[1], -11, 25 + (frame === 2 ? 1 : 0), 17, 10);
    rect(fur[2], -8, 27, 5, 2);
    round(fur[0], -9, 29, 12, 6);
    box(fur[2], 4, 32, 7, 4);
    round(collar[2], -2, 26, 7, 6);
    // The tail curls around tucked paws.
    line(ink, -11, 29, -8, 32, 4);
    line(ink, -8, 32, -1 + tip, 32, 4);
    line(fur[1], -10, 30, -7, 33, 2);
    line(fur[1], -7, 33, tip, 33, 2);
    rect(fur[2], tip, 33, 2, 2);
  } else if (stretch) {
    line(ink, -10, 27, -13, 18 + tip, 4);
    line(ink, -13, 18 + tip, -10, 16 + tip, 4);
    line(fur[1], -9, 28, -12, 19 + tip, 2);
    line(fur[1], -12, 19 + tip, -9, 17 + tip, 2);
    rect(fur[2], -9, 17 + tip, 2);
    box(fur[1], -10, 22, 12, 13);
    rect(fur[2], -8, 24, 4, 2);
    line(ink, -4, 23, 5, 27, 8);
    line(fur[0], -3, 24, 5, 28, 6);
    box(fur[1], -10, 31, 6, 5);
    box(fur[2], 2, 32, 12 + tip, 4);
    round(collar[2], 1, 27, 7, 5);
  } else {
    line(ink, -5, 32, -11, 31 - tip, 3);
    line(ink, -11, 31 - tip, -12 + tip, 26, 3);
    line(fur[0], -4, 33, -10, 32 - tip);
    line(fur[0], -10, 32 - tip, -11 + tip, 27);
    rect(fur[2], -11 + tip, 27);
    for (const sign of [-1, 1]) {
      const step = walking ? sign * [0, 2, 0, -2][frame] : 0;
      box(fur[1], (side ? step : 0) + sign * 3 - 3, 30, 5, 6 + Math.min(step, 0));
    }
    box(fur[1], side ? -8 : -6, 25, side ? 15 : 12, 9);
    rect(collar[0], -5, 27, 10, 3);
    rect(collar[2], -5, 27, 9, 2);
    rect(collar[1], -4, 29, 3, 3);
    rect(gold, 0, 29, 2, 2);
    if (purr) {
      const paw = 23 + tip;
      line(ink, 3, 29, 8, paw, 5);
      line(fur[1], 4, 30, 9, paw + 1, 3);
      box(fur[2], 7, paw - 2, 7, 7);
      rect(pink[2], 9, paw + 1, 3, 2);
      rect(pink[2], 9, paw - 1);
      rect(pink[2], 11, paw - 1);
    }
  }
  const x = stretch ? 7 : sleep ? 5 : side ? 3 : purr ? tip - 1 : 0;
  const y = sleep ? 23 : stretch ? 21 + tip : 18 + (walking ? frame % 2 : 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const twitch = sleep && s === 1 && frame === 2 && i < 3 ? 1 : 0;
      rect(ink, x + (s < 0 ? -6 : 5 - i) + twitch, y - 3 + i, 1 + i);
      if (i >= 2) rect(dir === 'up' ? fur[1] : '#d36379', x + (s < 0 ? -5 : 6 - i), y - 3 + i, i - 1);
    }
  }
  box(fur[1], x - 7, y + 1, 14, 10);
  round(fur[0], x - 6, y + 4, 12, 6);
  rect(fur[2], x - 3, y + 2, 3);
  if (fur === smoke) for (const u of [-3, 0, 3]) rect(black[1], x + u, y + 2, 1, 3 - Math.abs(u) / 3);
  if (fur === pearl) round(wheat[1], x + 1, y + 2, 5, 4);
  if (dir === 'up') return;
  for (const a of side ? [2] : [-4, 2]) {
    const closed = fur === black ? '#f8ab67' : ink;
    if (purr || phase === 'trot') {
      rect(closed, x + a - 1, y + 7, 3);
      rect(closed, x + a, y + 6);
    } else if (blink || sleep || stretch) rect(closed, x + a, y + 7, 2);
    else {
      rect(fur === black ? gold : ink, x + a, y + 5, 2, 3);
      rect(white, x + a, y + 5);
    }
  }
  if (fur !== black) round(white, x + (side ? 2 : -3), y + 8, 6, 2);
  rect(fur === black ? '#fcb18e' : poppy[1], x + (side ? 4 : -1), y + 8, 2);
  if (purr) rect(pink[2], x - 1, y + 9, 2, 2);
}

// Pick an animation from simulation state without adding save data or changing
// any clocks. Timed reactions on the sofa follow the speech bubbles.
function behavior(actor, palette, t) {
  if (palette[3] === 'cat') {
    if (actor.petting) return actor.walking ? 'trot' : 'purr';
    if (actor.walking) return 'walk';
    if (actor.phase === 'sleep') return 'sleep';
    if (actor.wait > 1.7 && actor.wait < 2.65) return 'stretch';
    return 'idle';
  }
  if (actor.walking) {
    const carrying = palette[3] === 'barista' && actor.stage === 'inside' && actor.station != null;
    const delivery = actor.name === 'Visitor' && actor.variant === 2;
    return (carrying || delivery) && !actor.umbrella && actor.dir !== 'up' ? 'carry' : 'walk';
  }
  if (actor.stage === 'lounge' && actor.arrived) {
    if (!actor.slot) return 'rest';
    const elapsed = actor.chatSeconds ?? actor.stay;
    if (!(elapsed > 0)) return 'wave';
    if (elapsed >= 3.35) return 'cheer';
    return elapsed < 1.65 === actor.slot < 0 ? 'talk' : 'listen';
  }
  if (actor.stage === 'lunch' && actor.arrived) return 'eat';
  if (actor.stage === 'break') return actor.sip > 0 ? 'sip' : 'phone';
  if (actor.stage === 'waiting') return 'phone';
  if (
    palette[3] === 'barista' &&
    actor.stage === 'inside' &&
    actor.station != null &&
    actor.phase === 'idle' &&
    t % 6 < 2.2
  )
    return 'polish';
  if (
    palette[3] === 'hat' &&
    actor.wait > 0.1 &&
    actor.wait < 1 &&
    actor.dir !== 'up' &&
    actor.phase === 'idle'
  )
    return 'brim';
  if (actor.stage === 'work' && actor.phase === 'work' && t % 4.75 < 0.9) return 'ponder';
  return actor.phase || 'idle';
}

const poses = new Map();
const scale = 2.5;
const seatedPoses = new Set(['work', 'ponder', 'drink', 'cheer', 'talk', 'listen', 'wave', 'rest']);
const fps = {
  walk: 9,
  trot: 9,
  polish: 3,
  carry: 9,
  work: 6,
  build: 7,
  sleep: 1.4,
  stretch: 4,
  purr: 4,
  cheer: 3.5,
  talk: 4,
  listen: 3,
  rest: 1.5,
  wave: 4,
  eat: 4,
  phone: 1.5,
};

// Reuse a single tiny scratch surface only when tilting a newly baked head.
// Nearest-neighbor sampling keeps the hard edges of hair and eyebrows.
let head;
function leanPortrait(ctx, angle, palette, dir, blink, phase, frame) {
  if (!head) {
    const canvas = document.createElement('canvas');
    canvas.width = 42;
    canvas.height = 26;
    head = canvas.getContext('2d');
    head.translate(21, 1);
  }
  head.clearRect(-21, -1, 42, 26);
  portrait(brushes(head), palette, dir, blink, phase, frame);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(0, 18);
  ctx.rotate(angle);
  ctx.drawImage(head.canvas, -21, -19);
}

function makePose(palette, dir, phase, frame, blink, umbrella) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 52;
  const ctx = surface.getContext('2d');
  ctx.translate(26, 16);
  const b = brushes(ctx);
  if (palette[3] === 'cat') {
    cat(b, palette, dir, phase, frame, blink);
    return surface;
  }
  const seated = seatedPoses.has(phase);
  const walking = phase === 'walk' || phase === 'carry';
  const stride = walking ? [0, 4, 0, -4][frame] : 0;
  const bob = walking ? Math.abs(stride) / 4 : frame === 2 ? 1 : 0;
  if (seated) ctx.translate(0, 3);
  outfit(b, palette, dir, seated, stride);
  // Keep the shoulders anchored. A slight head tilt, a nod, then a return
  // to neutral all happen on integer pixels.
  let lean = 0,
    rise = seated ? 1 : bob;
  if (phase === 'work') rise = frame === 2 ? 2 : 1;
  if (phase === 'ponder') {
    lean = 1;
    rise = 0;
  }
  if (phase === 'talk' || phase === 'listen') {
    lean = phase === 'talk' ? 1 : 0;
    rise = phase === 'talk' ? 1 - bob : 1 + bob;
  }
  if (phase === 'rest') {
    lean = -2;
    rise = 2 + bob;
  }
  if (phase === 'cheer') rise = frame === 1 || frame === 2 ? -1 : 1;
  if (phase === 'phone') {
    lean = 1;
    rise = 2;
  }
  if (phase === 'drink' || phase === 'sip') rise = frame === 2 ? 0 : 1;
  ctx.save();
  ctx.translate(lean, rise);
  if (lean !== 0) leanPortrait(ctx, lean * 0.065, palette, dir, blink, phase, frame);
  else portrait(b, palette, dir, blink, phase, frame);
  ctx.restore();
  if (!seated) ctx.translate(0, bob);
  sleeves(b, palette, dir, phase, frame, stride, umbrella);
  if (umbrella) canopy(b, palette[0]);
  return surface;
}

export function drawPerson(ctx, actor, time = 0) {
  const name = actor.name || 'Visitor';
  const known = Object.hasOwn(cast, name);
  const variant = known ? 0 : Math.abs(actor.variant | 0) % visitors.length;
  const palette = known ? cast[name] : visitors[variant];
  const seed =
    (name.charCodeAt(0) + name.charCodeAt(name.length - 1) * 7 + variant * 19 + (actor.id | 0) * 11) %
    43;
  const t = time + seed * 0.12;
  const phase = behavior(actor, palette, t);
  const front =
    seatedPoses.has(phase) ||
    phase === 'sleep' ||
    phase === 'stretch' ||
    phase === 'purr' ||
    phase === 'eat' ||
    phase === 'phone';
  const facing = front ? 'down' : actor.dir || 'down';
  const dir = facing === 'left' ? 'right' : facing;
  const mirror = facing === 'left' || (actor.stage === 'lounge' && actor.arrived && actor.slot > 0);
  let frame = Math.floor(t * (fps[phase] || 2)) % 4;
  if (phase === 'cheer')
    frame = Math.min(3, Math.floor(((actor.chatSeconds ?? actor.stay) - 3.35) * 3.5));
  if ((phase === 'drink' || phase === 'sip') && actor.sip > 0)
    frame = Math.min(3, Math.floor((2 - actor.sip) * 2));
  if (phase === 'eat') frame = Math.floor((actor.stay || 0) * 4) % 4;
  if (phase === 'brim') frame = Math.floor((1 - actor.wait) * 4);
  if (phase === 'stretch') frame = Math.floor((2.65 - actor.wait) * 4);
  frame &= 3;
  const blink =
    phase === 'rest' ||
    phase === 'cheer' ||
    ((phase === 'drink' || phase === 'sip' || phase === 'eat') && frame === 2) ||
    (time > 0 && t % (3.2 + seed * 0.033) < 0.14);
  const key = [known ? name : variant, dir, phase, frame, blink, !!actor.umbrella].join('/');
  if (!poses.has(key)) {
    // Keep even a fully staffed three-floor tower below 5.3 MiB of RGBA
    // pose pixels. No time values or guest IDs become cache keys.
    if (poses.size >= 512) poses.delete(poses.keys().next().value);
    poses.set(key, makePose(palette, dir, phase, frame, blink, actor.umbrella));
  }
  ctx.save();
  ctx.translate(Math.round(actor.x), Math.round(actor.y));
  ctx.fillStyle = '#341a4252';
  ctx.beginPath();
  const small = palette[3] === 'cat';
  ctx.ellipse(
    0,
    -2,
    small && phase !== 'sleep' && phase !== 'stretch' ? 18 : 23,
    small ? 5 : 7,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  if (mirror) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(poses.get(key), -26 * scale, -52 * scale, 52 * scale, 52 * scale);
  ctx.restore();
}
