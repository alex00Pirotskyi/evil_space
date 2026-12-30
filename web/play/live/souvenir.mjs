import { drawPerson } from './actors.mjs';
import { LEVELS } from './district.mjs';

// Horizon, headlands and water each get a separate ramp. Each of the nine
// regulars has a time of day, keeping the same bay across the whole album.
const skies = [
  ['#518ddd', '#fda5a0', '#ffdf90', '#aa82ac', '#665883', '#357a9b', '#58c7bc'],
  ['#248aca', '#66d8ed', '#fff3c1', '#7abacc', '#347f99', '#168f9e', '#59d9bd'],
  ['#8f79ce', '#ff9888', '#ffcd6c', '#ca7292', '#68476e', '#7b5898', '#efa086'],
  ['#27255c', '#6152ac', '#f293b5', '#795283', '#3b365e', '#353077', '#7f5fb9'],
  ['#403893', '#d477af', '#ffd087', '#a45c90', '#524378', '#4d4788', '#bb7cba'],
  ['#172048', '#384b95', '#708ecf', '#484889', '#282755', '#193665', '#26669a'],
  ['#3a87c4', '#f8a6b2', '#ffdb86', '#c4849e', '#725985', '#346e9e', '#5eaeb2'],
  ['#398ad0', '#6fdcd4', '#fbe796', '#71b5af', '#31798c', '#278f91', '#7bd4ae'],
  ['#383277', '#885ab8', '#f6a599', '#765887', '#403858', '#42457a', '#9384c4'],
];
const ink = '#28213c',
  cream = '#fff3d4',
  red = '#ec535d',
  mint = '#32b49e';

// Use actual text metrics so both two-word names and long notes fit.
function caption(c, name, note) {
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.fillStyle = ink;
  c.font = '58px Bay, monospace';
  c.fillText(name, 58, 661);
  c.fillStyle = '#a44b42';
  c.textAlign = 'right';
  c.font = '38px Bay, monospace';
  c.fillText('NHA TRANG BAY', 1146, 655);
  c.textAlign = 'left';
  c.fillStyle = ink;
  const text = String(note).trim();
  let lines;
  for (let size = 48; size >= 28; size -= 1) {
    c.font = '700 ' + size + 'px Nunito, sans-serif';
    lines = [''];
    for (const word of text.split(/\s+/)) {
      const next = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(next).width <= 1084) lines[lines.length - 1] = next;
      else if (lines.at(-1)) lines.push(word);
      else lines[0] = word;
    }
    if (lines.length <= 2) break;
  }
  lines.forEach((line, i) => c.fillText(line, 58, lines.length === 1 ? 752 : 724 + i * 55, 1084));
}

export function drawSouvenir(canvas, name, note) {
  canvas.width = 1200;
  canvas.height = 840;
  const c = canvas.getContext('2d');
  const venue = LEVELS.find((v) => v.locals.includes(name)) || LEVELS[0];
  const friends = venue.locals.filter((n) => n !== name);
  const slot = Math.max(0, venue.locals.indexOf(name)),
    id = 3 * venue.id + slot;
  const [top, middle, haze, ridge, rock, sea, tide] = skies[id];
  const night = [3, 5, 8].includes(id);
  let seed = 8789 + id * 927;
  const random = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed * n) / 4294967296);
  };
  c.imageSmoothingEnabled = false;
  c.save();
  c.scale(6, 6);
  function r(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function line(x, y, u, v, s, color) {
    const n = Math.max(1, Math.abs(u - x), Math.abs(v - y));
    for (let i = 0; i <= n; i++) r(x + ((u - x) * i) / n, y + ((v - y) * i) / n, s, s, color);
  }
  function disk(x, y, radius, color) {
    for (let j = -radius; j <= radius; j++) {
      const a = Math.floor(Math.sqrt(radius * radius - j * j));
      r(x - a, y + j, 2 * a + 1, 1, color);
    }
  }
  const glint = (x, y, col) => {
    r(x - 1, y, 3, 1, col);
    r(x, y - 1, 1, 3, col);
  };
  r(0, 0, 200, 140, cream);
  for (let x = -2; x < 200; x += 9)
    for (let j = 0; j < 2; j++) {
      const color = ((x + 2) / 9) % 2 ? red : mint;
      r(x - j, j, 5, 1, color);
      r(x - j, 138 + j, 5, 1, color);
    }
  r(4, 4, 192, 94, ink);
  c.save();
  c.beginPath();
  c.rect(5, 5, 190, 92);
  c.clip();
  const air = c.createLinearGradient(0, 5, 0, 53);
  air.addColorStop(0, top);
  air.addColorStop(0.58, middle);
  air.addColorStop(1, haze);
  r(5, 5, 190, 51, air);
  if (night)
    for (let j = 0; j < 58; j++) {
      const x = 6 + random(188),
        y = 6 + random(33);
      if (j % 8 === 0) glint(x, y, cream);
      else r(x, y, 1, 1, '#f6e0c9bb');
    }
  const sun = slot === 1 ? 53 : 148;
  const sunY = [30, 27, 32][slot];
  disk(sun, sunY, 14, '#fff0af33');
  disk(sun, sunY, 11, '#fff1c244');
  disk(sun, sunY, 9, night ? '#fff7cb' : '#fff4ac');
  if (night)
    for (const [x, y] of [
      [-4, 0],
      [0, -5],
      [3, 4],
    ])
      disk(sun + x, sunY + y, 1, '#efd894');
  function cloud(x, y, w) {
    for (let j = 0; j < 6; j++) disk(x + j * 4, y - random(w), 2 + random(4), '#fff3d7');
    r(x - 6, y, 35, 2, '#fff3d7');
    r(x + 2, y + 2, 18, 1, '#ffcdbe');
    r(x + 28, y + 3, 7, 1, '#fff3d7');
  }
  c.globalAlpha = night ? 0.16 : 0.62;
  cloud(sun === 53 ? 120 : 34, 25, 5);
  cloud(sun === 53 ? 167 : 6, 36, 4);
  cloud(sun - 23, sunY + 6, 1);
  c.globalAlpha = 1;
  // Long islands, cut into two-pixel terraces. A low gap opens onto the sea.
  for (let layer = 0; layer < 2; layer++) {
    for (let x = 5; x < 195; x += 2) {
      const edge = Math.abs((x - 99) / 100);
      const wave = Math.sin(x * 0.115 + id + layer) * 4 + Math.cos(x * 0.29 + layer) * 2;
      const y = Math.round(51 + layer * 6 - edge * 19 + wave + random(2));
      if (y < 55) {
        r(x, y, 2, 55 - y, layer ? rock : ridge);
        if (layer && random(2)) r(x, y, 2, 2, '#ffc89b4a');
      }
    }
  }
  const water = c.createLinearGradient(0, 54, 0, 80);
  water.addColorStop(0, tide);
  water.addColorStop(1, sea);
  r(5, 54, 190, 26, water);
  for (let i = 0; i < 123; i++)
    r(5 + random(190), 54 + random(24), 1 + random(7), 1, i % 2 ? '#ffeeca70' : '#24255133');
  for (let i = 0; i < 24; i++) r(sun + random(24) - 13, 54 + random(17), random(7) + 2, 1, '#fff5b9af');
  // A pair of gulls and a fishing sail.
  for (const [x, y] of [
    [77, 20],
    [83, 17],
    [116, 23],
  ]) {
    line(x - 3, y, x, y + 2, 1, night ? cream : rock);
    line(x, y + 2, x + 3, y, 1, night ? cream : rock);
  }
  const boat = slot === 1 ? 165 : 22;
  r(boat, 60, 12, 1, ink);
  r(boat + 2, 61, 8, 1, red);
  r(boat + 6, 49, 1, 11, rock);
  for (let i = 0; i < 9; i++) {
    const w = 1 + Math.floor(i * 0.54);
    r(boat + 6 - w, 50 + i, w, 1, cream);
    if (i >= 3) r(boat + 7, 50 + i, w - 1, 1, '#ffb459');
  }
  r(boat + 1, 63, 8, 1, '#ffe7c988');
  if (venue.id === 1) {
    for (const base of [6, 151])
      for (let i = 0; i < 6; i++) {
        const x = base + i * 8,
          y = 42 + random(20);
        r(x, y, 9, 21, rock);
        r(x, y, 2, 21, '#1f244e99');
        for (let j = 0; j < 5; j++)
          for (let k = 0; k < 2; k++)
            if (random(3)) r(x + 2 + 3 * k, y + 2 + j * 4, 2, 2, random(2) ? '#ffc061' : '#f8969c');
      }
  }
  // Timber promenade and painted rail.
  r(5, 76, 190, 21, '#ac5d51');
  for (let y = 77; y < 97; y += 5) {
    r(5, y, 190, 4, night ? '#835160' : '#dc8f61');
    r(5, y, 190, 1, night ? '#b46d72' : '#f7ba70');
    for (let j = 0; j < 16; j++) r(random(195), y + 1 + random(3), 2 + random(9), 1, '#522f4344');
  }
  for (let x = 9; x < 195; x += 21) {
    r(x, 66, 4, 14, ink);
    r(x + 1, 64, 2, 14, '#ac5b4a');
  }
  r(5, 66, 190, 4, ink);
  r(5, 66, 190, 1, '#ffd684');
  r(5, 67, 190, 1, '#b46151');
  if (venue.id === 0) {
    // Café veranda, framing the morning sky.
    for (let x = 5; x < 195; x += 10) {
      const end = x < 46 || x > 154;
      const y = end ? 14 : 8;
      const pale = ((x - 5) / 10) % 2;
      r(x, 5, 10, y - 4, ink);
      r(x + 1, y, 8, 3, ink);
      r(x, 5, 10, y - 5, pale ? '#fff1ba' : '#ff795a');
      r(x + 1, y - 1, 8, 3, pale ? '#e4a564' : '#bb4559');
    }
  } else {
    for (let x = 5; x < 195; x++) {
      const y = 5 + Math.round(9 * Math.sin(((x - 5) * Math.PI) / 95) ** 2);
      r(x, y, 1, 1, ink);
      if ((x - 10) % 13 === 0) {
        r(x, y, 1, 4, ink);
        disk(x, y + 5, 4, '#ffbe542d');
        r(x - 2, y + 3, 5, 5, venue.id === 1 ? '#ff7647' : '#ffb631');
        r(x - 1, y + 3, 3, 5, cream);
      }
    }
  }
  function palm(flip) {
    c.save();
    if (flip) {
      c.translate(200, 0);
      c.scale(-1, 1);
    }
    for (let y = 0; y < 55; y++) {
      const x = 20 - y * 0.22;
      r(x, 26 + y, 6, 1, ink);
      r(x + 1, 26 + y, 3, 1, y % 6 ? '#935047' : '#e58c51');
    }
    for (const [dx, dy] of [
      [-23, 6],
      [-16, 17],
      [-16, -8],
      [11, -10],
      [24, 2],
      [18, 16],
      [3, 20],
    ]) {
      for (let j = 0; j < 18; j++) {
        const t = j / 17,
          x = 22 + t * dx,
          y = 26 + t * dy - 6 * Math.sin(Math.PI * t);
        const k = 2 + Math.round(4 * Math.sin(Math.PI * t));
        r(x, y, k, k + (j % 3 === 0 ? 2 : 0), '#163d46');
        r(x, y, k, 2, night ? '#28715e' : '#3a966b');
      }
    }
    c.restore();
  }
  if (venue.id !== 1) palm(slot === 1);
  if (venue.id === 0) palm(slot !== 1);
  if (venue.id === 2) {
    // Glazed planters and climbing bougainvillea on the rooftop.
    for (const x of [23, 177]) {
      r(x - 6, 67, 13, 15, ink);
      r(x - 5, 68, 11, 13, '#b84854');
      r(x - 4, 69, 9, 9, '#e77756');
      r(x - 8, 66, 17, 4, ink);
      r(x - 7, 67, 15, 2, '#ffc670');
      for (let j = -1; j <= 1; j++) {
        const y = 47 + random(8);
        line(x, 65, x + 4 * j, y, 3, '#1f5d56');
        for (let k = 0; k < 7; k++) {
          const u = x + 4 * j + random(9) - 4,
            v = y + random(10);
          disk(u, v, 3, '#16715a');
          r(u - 2, v - 2, 4, 2, '#83c64e');
        }
        disk(x + 4 * j, y, 3, '#d74775');
        disk(x + 4 * j + 2, y - 2, 2, '#ff829b');
        r(x + 4 * j, y - 1, 2, 2, '#ffe079');
      }
    }
  }
  function person(actor, x, y, size, phase) {
    c.save();
    c.translate(x, y);
    c.scale(size / 15, size / 15);
    drawPerson(c, { name: actor, x: 0, y: 0, dir: 'down', phase, stay: 3.8 });
    c.restore();
  }
  person(friends[0], 55, 86, 8, slot === 1 ? 'wave' : 'idle');
  person(friends[1], 146, 86, 8, slot === 2 ? 'cheer' : 'idle');
  person(name, 100, 93, slot === 1 ? 10 : 11, slot === 1 ? 'idle' : 'wave');
  person(venue.pet, 126, 95, 7, 'idle');
  // Printed heart and small sun flecks above the guest of honour.
  const heart = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
  heart.forEach((s, y) =>
    [...s].forEach((b, x) => {
      if (b === '1') r(93 + x * 2, 20 + y * 2, 2, 2, ink);
    }),
  );
  heart.forEach((s, y) =>
    [...s].forEach((b, x) => {
      if (b === '1') r(93 + x * 2, 19 + y * 2, 2, 2, '#ff5265');
    }),
  );
  r(95, 21, 2, 2, '#fff1cf');
  glint(89, 27, cream);
  glint(111, 22, cream);
  // Flower boxes along the bottom corners.
  for (let j = 0; j < 2; j++) {
    const width = venue.id === 2 ? 44 : 34;
    for (let x = 0; x < width; x += 3) {
      const px = j ? 195 - x : 5 + x,
        y = 78 + Math.floor((20 * x) / width) + random(7) - 3;
      r(px - 2, y, 6, 24, '#1f4d4b');
      disk(px, y, 3, '#268361');
      r(px - 2, y - 2, 4, 2, '#8abb50');
      if (random(3) !== 0) {
        disk(px, y - 2, 2, venue.id === 2 ? '#ff6485' : slot === 0 ? '#ffc84c' : '#fe8366');
        r(px - 1, y - 3, 2, 2, cream);
      }
    }
  }
  c.restore();
  for (let i = 0; i < 55; i++) r(9 + i * 3.35, 113, 2, 1, '#dfbb8d');
  c.restore();
  caption(c, name, note);
}
