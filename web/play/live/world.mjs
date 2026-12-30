import { drawSign } from './sign.mjs';
import { drawRug, rugs } from './rugs.mjs';
import { planning } from './layout.mjs';
import { workload } from './finance.mjs';
import { levelOf, ACTIVITY } from './district.mjs';
import { upperDetails, paneling, cupDisplay } from './ambience.mjs';
import { projectsOf } from './community.mjs';
import { BREW } from './host.mjs';
import { drawPerson } from './actors.mjs';
import { drawProp } from './props.mjs';
import { drawStreet, drawRain, drawLeak } from './weather.mjs';
import {
  GIFT_VISITS,
  cells,
  center,
  at,
  occupant,
  wet,
  leaks,
  weather,
  DAY,
  comfort,
  placementError,
  wantsCoffee,
} from './sim.mjs';

const ink = '#221c36',
  cream = '#fff1c6',
  gold = '#ffce49',
  mint = '#70efd1';
export const background = {};
export function loadBay(name) {
  if (background[name]) return;
  const img = new Image();
  // The optional offline pack stores each image in a non-executable data block.
  img.src = document.getElementById('bay-' + name)?.textContent || './art/bay-' + name + '.webp';
  background[name] = img;
}
const box = (c, x, y, w, h, fill) => {
  c.fillStyle = fill;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
function bar(c, x, y, n, color) {
  box(c, x - 44, y, 88, 13, ink);
  box(c, x - 41, y + 3, 82, 7, '#665572');
  box(c, x - 41, y + 3, 82 * Math.min(1, n), 7, color);
}
function bubble(c, x, y, text, bg = cream, f = 20) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.font = f + 'px Bay, monospace';
  const w = Math.ceil(c.measureText(text).width / 2) + 12;
  box(c, -w, -35, 2 * w, 35, ink);
  box(c, -w - 3, -32, 2 * w + 6, 29, ink);
  box(c, -w, -32, 2 * w, 29, bg);
  box(c, -6, -2, 12, 6, ink);
  box(c, -3, 3, 6, 4, ink);
  box(c, -4, -4, 8, 6, bg);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.fillText(text, 0, -11);
  c.restore();
}
function mark(c, x, y, t) {
  c.save();
  c.translate(x, y + Math.round(6 * Math.sin(t * 4)));
  for (const [r, color] of [
    [24, ink],
    [19, '#f39924'],
    [14, gold],
  ]) {
    for (let z = 0; z < r; z += 4) box(c, -r + z, z - r / 2, r * 2 - z * 2, 5, color);
  }
  box(c, -15, -8, 30, 4, '#fff9a5');
  c.restore();
}
function clock(c, t) {
  const minutes = 420 + (t % DAY) * 7;
  c.save();
  c.translate(932, 261);
  c.fillStyle = '#f0c58c';
  c.beginPath();
  c.arc(0, 0, 27, 0, 2 * Math.PI);
  c.fill();
  for (const [amount, len] of [
    [minutes / 60, 24],
    [minutes / 720, 17],
  ]) {
    c.save();
    c.rotate(amount * Math.PI * 2);
    box(c, -2, -len, 4, len, ink);
    c.restore();
  }
  box(c, -4, -4, 8, 8, '#763b32');
  c.restore();
}
// Each of the three regulars leaves a permanent gift on their third happy visit.
function gifts(c, s) {
  if (s.stamps.Linh >= GIFT_VISITS) {
    c.save();
    c.translate(1010, 241);
    box(c, 4, 5, 110, 89, '#461f3580');
    box(c, 0, 0, 110, 88, ink);
    box(c, 3, 3, 104, 82, '#bb743f');
    box(c, 6, 6, 98, 76, cream);
    box(c, 11, 11, 88, 66, '#ff9a77');
    box(c, 11, 11, 88, 9, '#c5819c');
    box(c, 55, 24, 16, 22, '#ffe083');
    box(c, 52, 27, 22, 16, '#fff5a2');
    box(c, 11, 46, 88, 31, '#229baf');
    for (let i = 0; i < 7; i++) {
      box(c, 11 + i * 4, 29 + i * 3, 4, 23 - i * 3, '#28525f');
      box(c, 95 - i * 4, 23 + i * 4, 4, 29 - i * 4, '#28496b');
      box(c, 54 + (i % 2) * 6, 47 + i * 4, 21 - i * 2, 3, '#ffe79a');
    }
    box(c, 23, 60, 19, 4, ink);
    box(c, 26, 64, 13, 3, ink);
    for (let i = 0; i < 4; i++) box(c, 33 - i * 3, 46 + i * 3, i * 3 + 3, 3, cream);
    c.restore();
  }
  if (s.stamps.Mai >= GIFT_VISITS) {
    c.save();
    c.translate(327, 284);
    box(c, -45, -25, 90, 49, ink);
    box(c, -41, -21, 82, 41, '#ea8493');
    box(c, -38, -18, 76, 35, '#3e264c');
    c.fillStyle = mint;
    c.font = '24px Bay,monospace';
    c.textAlign = 'center';
    c.shadowColor = '#6dfff5';
    c.shadowBlur = 9;
    c.fillText('OPEN', 0, 8);
    c.restore();
  }
  if (s.stamps.Max >= GIFT_VISITS) {
    for (const x of [832, 1178]) {
      c.save();
      c.translate(x, 196);
      const y = 77 + Math.round(3 * Math.sin(s.t * 2.2 + x));
      box(c, -2, 0, 4, y, ink);
      box(c, -14, y - 33, 28, 62, ink);
      box(c, -20, y - 22, 40, 43, '#953d34');
      box(c, -17, y - 19, 34, 37, '#ff7539');
      box(c, -12, y - 22, 24, 43, gold);
      box(c, -7, y - 21, 14, 40, '#fffca9');
      box(c, -3, y + 29, 6, 14, '#be393e');
      const glow = c.createRadialGradient(0, y, 6, 0, y, 73);
      glow.addColorStop(0, '#ffc647b0');
      glow.addColorStop(1, '#ffaa3200');
      box(c, -73, y - 73, 146, 146, glow);
      c.restore();
    }
  }
}
function guide(c, x, y, color, fill) {
  box(c, x - 75, y - 50, 150, 100, fill);
  for (const k of [-1, 1])
    for (const d of [-1, 1]) {
      box(c, x + k * 74, y + d * 49, -k * 19, -d * 4, color);
      box(c, x + k * 74, y + d * 49, -k * 4, -d * 18, color);
    }
}
function floor(c, s, ui) {
  if (Object.hasOwn(rugs, s.rug)) drawRug(c, s.rug);
  else if (s.rug && s.rug !== 'bare') {
    const color = s.rug === 'coral' ? '#af4450' : '#1b7878';
    for (const [n, clr] of [
      [0, '#753a37'],
      [3, color],
      [12, '#ffdb91'],
      [15, color],
    ])
      box(c, 519 + n, 498 + n, 498 - 2 * n, 191 - 2 * n, clr);
    for (let n = 0; n < 12; n++)
      for (const side of [502, 1017]) box(c, side, 504 + 15 * n, 17, 5, '#efc589');
    for (const x of [607, 768, 929]) {
      c.save();
      c.translate(x, 592);
      c.rotate(Math.PI / 4);
      box(c, -38, -38, 76, 76, '#f7ca87');
      box(c, -33, -33, 66, 66, color);
      box(c, -14, -14, 28, 28, '#f7ca87');
      c.restore();
    }
  }
  if (!s.roof && weather(s) > 0.1)
    for (const i of leaks) {
      const { x, y } = center(i);
      drawLeak(c, x, y + 19, s.t, wet(s, i));
    }
  if (!s.roof) drawProp(c, 'bucket', center(4).x + 42, center(4).y - 10);
  const placing = ['buy', 'salvage', 'move'].includes(ui.mode);
  if (placing || ui.mode === 'assign' || ui.mode === 'relocate') {
    for (const i of cells) {
      const { x, y } = center(i),
        item = at(s, i);
      let ok = !placementError(s, i, ui.source);
      if (ui.mode === 'assign') ok = ['desk', 'booth'].includes(item?.kind) && !occupant(s, i);
      if (ui.mode === 'relocate') ok = item && !['rubble', 'door'].includes(item.kind);
      if (ok) guide(c, x, y, '#abffcc', '#5cf0b04a');
      else if (!item && placing) guide(c, x, y, '#d97459aa', '#62213855');
    }
  }
  if (ui.hover >= 0) {
    const { x, y } = center(ui.hover);
    const blocked = placing && placementError(s, ui.hover, ui.source);
    guide(c, x, y, blocked ? '#fc7c7c' : cream, blocked ? '#ed393a44' : '#fff5ae33');
  }
  if (!ui.photo && s.jobs.length) {
    c.save();
    c.setLineDash([5, 9]);
    c.lineWidth = 4;
    c.strokeStyle = '#fff3a9d9';
    c.beginPath();
    c.moveTo(s.hero.x, s.hero.y);
    for (const pos of [
      ...s.hero.route,
      ...s.jobs.flatMap((j) => (j.collecting ? [j.cell, j.dest] : [j.dest])),
    ]) {
      const p = center(pos);
      c.lineTo(p.x, p.y);
    }
    c.stroke();
    c.restore();
  }
}
function drawItem(c, s, o) {
  const { x, y } = center(o.cell),
    guest = occupant(s, o.cell);
  if (o.kind === 'desk') {
    drawProp(c, 'chair', x, y - 37);
    if (guest?.stage === 'work') drawPerson(c, { ...guest, x, y: y - 15 }, s.t);
    drawProp(c, 'desk', x, y + 13, {
      occupied: guest?.stage === 'work',
      finish: o.finish || s.finish,
      first: o.first,
    });
    if (s.inlay && o.first) {
      box(c, x - 63, y + 21, 126, 5, ink);
      box(c, x - 62, y + 22, 124, 3, gold);
      for (const dx of [-50, 0, 50]) {
        box(c, x + dx - 5, y + 18, 11, 11, ink);
        box(c, x + dx - 3, y + 20, 7, 7, gold);
        box(c, x + dx - 1, y + 21, 3, 3, '#ffffc9');
      }
    }
  } else if (o.kind === 'booth') {
    drawProp(c, 'booth', x, y);
    if (guest?.stage === 'work') {
      c.save();
      c.beginPath();
      c.rect(x - 27, y - 29, 54, 53);
      c.clip();
      drawPerson(c, { ...guest, x, y: y + 43 }, s.t);
      c.restore();
    }
  } else {
    drawProp(c, o.kind, x, y, { time: s.t });
    if (ACTIVITY[o.kind] && s.games?.[o.kind]?.day !== 1 + Math.floor(s.t / DAY)) {
      const a = (s.t % 2) * Math.PI;
      const size = Math.round(4 + 2 * Math.sin(a));
      for (const [px, py] of [
        [x - 50, y - 36],
        [x + 47, y - 48],
      ]) {
        box(c, px - size, py - 1, 2 * size, 3, '#ffffa8');
        box(c, px - 1, py - size, 3, 2 * size, '#ffffa8');
      }
    }
    if (o.kind === 'sofa') {
      for (const g of s.guests) {
        if (g.stage === 'lounge' && g.arrived && g.destination === o.cell) {
          drawPerson(c, { ...g, phase: 'drink', chatSeconds: s.chat?.seconds }, s.t);
        }
      }
    }
    if (o.kind === 'coffee') {
      for (let i = 0; i < 3; i++) {
        const a = (s.t * 0.67 + i / 3) % 1;
        box(
          c,
          x + 32 + 4 * Math.sin(a * 6),
          y - 21 - a * 46,
          6,
          7,
          'rgba(255,250,231,' + (0.88 - a * 0.83) + ')',
        );
      }
    }
  }
}
function chatBubble(c, s) {
  const guests = s.guests.filter((g) => g.stage === 'lounge' && g.arrived);
  if (!guests.length) return;
  const { x, y } = center(guests[0].destination);
  if (!s.chat) {
    bubble(c, x, y - 60, 'Zzz', mint);
    return;
  }
  if (guests.length === 1) {
    bubble(c, x, y - 60, 'Over here!', cream, 17);
    return;
  }
  const t = s.chat.seconds;
  if (t < 3.35) {
    const turn = t < 1.65 ? 0 : 1;
    bubble(
      c,
      x + (turn ? 28 : -28),
      y - 66,
      projectsOf(s)[s.chat.pair].lines[s.bonds[s.chat.pair]][turn],
      turn ? '#bfebff' : cream,
      18,
    );
  } else {
    for (const i of [-2, -1, 0, 1, 2]) {
      const px = x + 29 * i,
        py = y - 65 - Math.round(44 * (t - 3.35)) + 9 * Math.sin(t * 5 + 2 * i);
      for (const [j, line] of [
        '0110110',
        '1111111',
        '1111111',
        '0111110',
        '0011100',
        '0001000',
      ].entries())
        for (let k = 0; k < 7; k++)
          if (line[k] === '1') box(c, px + 3 * k - 9, py + 3 * j, 3, 3, j === 0 ? '#ffb6b3' : '#f55973');
    }
  }
}
function popups(c, s, ui) {
  chatBubble(c, s);
  const h = s.host;
  if (h) {
    if (h.phase === 'build') bar(c, h.x, h.y - 101, h.progress / (h.brew ?? BREW), gold);
    else if (
      !['exit', 'gone'].includes(h.stage) &&
      !s.guests.some((g) => g.stage === 'break' && Math.abs(g.x - h.x) < 115 && Math.abs(g.y - h.y) < 58)
    )
      bubble(c, h.x, h.y - (h.y > 792 ? 126 : 94), h.name, mint, 17);
  }
  const door = s.items.find((o) => o.kind === 'door');
  if (door && !s.jobs.some((j) => j.type === 'salvage') && !ui.mode) {
    const { x, y } = center(door.cell);
    mark(c, x, y - 77, s.t);
    for (let i = 0; i < 4; i++) {
      const k = 2.4 + Math.sin(s.t * 5 + i * 2) * 2,
        xx = x + (i % 2 ? -1 : 1) * 72,
        yy = y + (i < 2 ? -36 : 37);
      box(c, xx - 2 * k, yy - 1.5, 4 * k, 3, '#fffbc0');
      box(c, xx - 1.5, yy - 2 * k, 3, 4 * k, '#fffbc0');
    }
  }
  for (const g of s.guests) {
    if (g.name === s.wish && g.seat != null && g.stage === 'work') {
      const x = g.x - 57,
        y = g.y - 104;
      for (let i = -2; i <= 2; i++) {
        const d = (2 - Math.abs(i)) * 4;
        box(c, x - d - 2, y + 4 * i, d * 2 + 4, 4, gold);
      }
    }
    if (g.stage === 'work') {
      bar(c, g.x, g.y - 107, g.progress / workload(s, g), mint);
      const issue = comfort(s, g).problem;
      if (wantsCoffee(s, g)) bubble(c, g.x, g.y - 116, 'Coffee?', gold, 17);
      else if (g.food < 30) bubble(c, g.x, g.y - 116, 'Hungry', gold, 17);
      else if (g.energy < 30) bubble(c, g.x, g.y - 116, 'Tired', gold, 17);
      else if (issue) bubble(c, g.x, g.y - 116, issue, '#ffd8af', 17);
    }
    if (g.feedback && s.t - g.checkout > 1.65 && s.t - g.checkout < 3.6 && g.stage === 'leaving')
      bubble(c, g.x, g.y - 94, g.feedback, cream, 16);
    if (g.stage === 'lunch') bubble(c, g.x, g.y - 95, g.arrived ? 'Yum!' : 'Lunch!', cream, 17);
    if (g.stage === 'break') bubble(c, g.x, g.y - 94, g.coffee ? 'Thanks!' : 'Coffee?', gold, 18);
    if (g.stage === 'waiting') {
      bubble(c, g.x, g.y - 95, door ? 'A desk?' : 'Any seats?', cream, 17);
      if (!door) bar(c, g.x, g.y + 7, g.patience / 21, '#ffab6d');
    }
    if (g.stage === 'enter' || g.stage === 'arrive')
      bubble(c, g.x, g.y - (g.y > 788 ? 124 : 95), g.name, cream, 18);
  }
  if (!ui.mode) {
    const h = s.hero;
    if (h.phase !== 'build') {
      c.strokeStyle = mint;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(h.x, h.y - 2, 33, 11, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
  for (const [i, j] of s.jobs.entries()) {
    const p = center(j.dest);
    if (i === 0 && j.progress > 0) bar(c, p.x, p.y - 56, j.progress / j.duration, gold);
    else bubble(c, p.x, p.y - 49, String(i + 1), gold);
  }
  for (const e of s.events) {
    const { x, y } = center(e.cell);
    const a = s.t - e.born;
    c.globalAlpha = Math.min(1, (2.25 - a) * 2.75);
    bubble(c, x, y - 77 - a * 32, e.text, e.tone === 'warn' ? '#ffb7a3' : mint);
    c.globalAlpha = 1;
  }
  if (ui.catUntil > s.t) bubble(c, s.cat.x, s.cat.y - 57, 'Purr!', '#ffc9cc');
  if (['buy', 'move', 'salvage'].includes(ui.mode) && ui.hover >= 0) {
    const { x, y } = center(ui.hover);
    c.globalAlpha = 0.75;
    drawProp(c, ui.kind, x, y, { first: ui.mode === 'salvage', finish: s.finish });
    c.globalAlpha = 1;
  }
}
const walkers = [
  [-1, 101, 64, 863],
  [1, 197, 98, 886],
  [-1, 956, 94, 894],
  [1, 1005, 69, 856],
];
export function paint(c, s, ui) {
  const t = s.t,
    rain = weather(s);
  const art = s.level === 2 && s.night ? 'night' : s.roof ? levelOf(s).art : 'rain';
  loadBay(art);
  const bg = background[art];
  if (bg?.naturalWidth) c.drawImage(bg, 0, 0, 1536, 1024);
  else box(c, 0, 0, 1536, 1024, '#725973');
  if (s.level !== 2) clock(c, t);
  const dusk = Math.pow(Math.abs(Math.cos(((t % DAY) / DAY) * Math.PI)), 8);
  box(c, 0, 0, 1536, 1024, 'rgba(21,26,83,' + (0.13 * rain + 0.17 * dusk) + ')');
  const light = c.createRadialGradient(768, 533, 41, 768, 551, 562);
  light.addColorStop(0, '#ffca6f20');
  light.addColorStop(1, '#ffcc7400');
  box(c, 260, 365, 1016, 365, light);
  paneling(c, s);
  cupDisplay(c, s);
  drawSign(c, s);
  if (s.level) upperDetails(c, s, ui.lite);
  else {
    gifts(c, s);
    drawStreet(c, t, rain);
  }
  floor(c, s, ui);
  const current = s.jobs[0];
  const carried = current?.carrying ? at(s, current.cell) : null;
  const objects = s.items
    .filter((o) => o !== carried)
    .map((o) => ({ depth: center(o.cell).y + 38, item: o }));
  if (current?.progress > 0 && ['salvage', 'move', 'buy'].includes(current.type)) {
    const { x, y } = center(current.dest);
    drawProp(c, carried?.kind || 'toolbox', x, y, { finish: s.finish, first: carried?.first });
    // Blinking chips from hammer strokes.
    for (let i = 0; i < 7; i++) {
      const a = (t * 2 + i / 7) % 1;
      box(c, x + 64 * Math.sin(i * 7) * a, y - 95 * a * (1 - a) * 3, 7, 6, i % 2 ? gold : cream);
    }
  }
  const people = [
    s.hero,
    s.cat,
    ...s.guests.filter((g) => g.stage !== 'work' && !(g.stage === 'lounge' && g.arrived)),
  ];
  if (s.host) people.push(s.host);
  for (let i = 0; i < (s.level ? 0 : walkers.length); i++) {
    const [direction, offset, speed, y] = walkers[i];
    const dx = ((offset + t * speed) % 1696) - 80;
    people.push({
      name: 'Visitor',
      x: direction === 1 ? dx : 1536 - dx,
      y,
      dir: direction === 1 ? 'right' : 'left',
      walking: true,
      variant: i + 1,
    });
  }
  for (const a of people) objects.push({ depth: a.y, actor: a });
  for (const o of objects.sort((a, b) => a.depth - b.depth)) {
    if (o.item) drawItem(c, s, o.item);
    else {
      drawPerson(
        c,
        {
          ...o.actor,
          petting: o.actor === s.cat && ui.catUntil > t,
          umbrella: !s.level && o.actor.y > 792 && rain > 0.15,
        },
        t,
      );
      if (carried && o.actor === s.hero && current.progress === 0) {
        c.save();
        c.translate(s.hero.x, s.hero.y - 31 + Math.round(2 * Math.sin(12 * t)));
        c.scale(0.59, 0.59);
        drawProp(c, carried.kind, 0, 0, { finish: s.finish, first: carried.first });
        c.restore();
      }
    }
  }
  if (s.power || s.gridDown) {
    // Grid failure leaves the street lit and a little battery light on each laptop.
    box(c, 274, 193, 986, 553, '#171b4a65');
    for (const g of s.guests) {
      if (g.stage !== 'work') continue;
      const halo = c.createRadialGradient(g.x, g.y - 30, 4, g.x, g.y - 30, 105);
      halo.addColorStop(0, '#83efffa1');
      halo.addColorStop(1, '#4ce2ff00');
      box(c, g.x - 105, g.y - 135, 210, 210, halo);
    }
    if (!ui.lite && s.power?.left > 44.74)
      box(c, 0, 0, 1536, 1024, 'rgba(203,230,255,' + (s.power.left - 44.74) + ')');
  }
  if (!ui.lite) drawRain(c, t, rain);
  if (!ui.photo) {
    popups(c, s, ui);
    if (ui.mode) planning(c, s, ui);
  }
}
