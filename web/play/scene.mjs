import { icon } from './art/icons.mjs';

// Atlas coordinates use the original pixel grid. A smaller WebP can be shipped
// without coupling the composition or hit regions to the compressed resolution.
const atlas = {
  door: [20, 55, 399, 316],
  desk: [430, 7, 405, 377],
  cat: [900, 12, 313, 357],
  Linh: [12, 379, 399, 426],
  Mai: [418, 390, 413, 400],
  Max: [842, 382, 410, 414],
  junk: [10, 852, 411, 382],
  booth: [479, 792, 284, 454],
  palm: [839, 801, 409, 446],
};
const bitmaps = {};
const world = document.querySelector('#world');
const scene = document.querySelector('#scene');
const ctx = scene.getContext('2d');
const points = document.querySelector('#points');
const names = ['Linh', 'Mai', 'Max'];
const zooms = [0.85, 1, 1.19, 1.39];
let zoom = 1;
let state;
const portrait = matchMedia('(max-aspect-ratio: 10/11)');
portrait.addEventListener('change', () => state && drawWorld(state));

function load(name) {
  if (bitmaps[name]) return;
  const image = new Image();
  bitmaps[name] = image;
  image.onload = () => state && drawWorld(state);
  image.onerror = () => {
    document.querySelector('#notice').hidden = false;
    document.querySelector('#notice').textContent = 'Art unavailable · Use the task controls';
  };
  image.src = './art/' + name + '.webp';
}

// One transformation for the bitmap and its HTML hit regions.
function resize() {
  const viewport = document.querySelector('#game');
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const trayTop = document.querySelector('#tray').offsetTop;
  const head = document.querySelector('header').offsetHeight;
  const tall = portrait.matches;
  const base = tall ? Math.max(w * 1.8, Math.min(w * 2.4, trayTop * 1.58)) : Math.max(w, h * 1.5);
  const width = Math.max(w, base * zooms[zoom]);
  const height = tall ? Math.max(width / 1.5, trayTop + 60) : width / 1.5;
  const focus = (head + trayTop) / 2 + Math.max(0, trayTop - head) * 0.09;
  const y = tall ? 0 : Math.min(0, (h - height) * 0.42);
  const top = tall
    ? Math.min(0, focus - height * 0.54)
    : Math.min(head, Math.max(trayTop - height, Math.min(y, focus - height * 0.565)));
  world.style.height = height + 'px';
  world.style.width = width + 'px';
  world.style.top = top + 'px';
  document.querySelector('[data-do=plus]').disabled = zoom === zooms.length - 1;
  document.querySelector('[data-do=minus]').disabled = zoom === 0 || (zoom === 1 && w >= base);
}
export function zoomBy(n) {
  zoom = n === 0 ? 1 : Math.min(zooms.length - 1, Math.max(0, zoom + n));
  resize();
}
const observer = new ResizeObserver(resize);
for (const selector of ['#game', '#tray', 'header']) observer.observe(document.querySelector(selector));

function shadow(x, y, rx, ry) {
  ctx.fillStyle = '#44203248';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSprite(c, name, x, y, w, finish = 'teal') {
  const sheet = bitmaps.studio;
  if (!sheet?.naturalWidth) return;
  const f = sheet.naturalWidth / 1254;
  const [left, top, sw, sh] = atlas[name];
  const h = (w * sh) / sw;
  c.save();
  c.translate(x - w / 2, y - h);
  if (finish === 'oak') c.filter = 'sepia(.96) saturate(1.75) brightness(1.1)';
  if (finish === 'charcoal') c.filter = 'grayscale(.93) brightness(.75)';
  c.drawImage(sheet, left * f, top * f, sw * f, sh * f, 0, 0, w, h);
  c.restore();
}

function object(name, x, y, w, finish) {
  shadow(x, y - w * 0.085, w * 0.45, w * 0.105);
  drawSprite(ctx, name, x, y, w, finish);
}

function target(action, label, x, y, w, h, content = '', style = '') {
  const button = document.createElement('button');
  button.className = 'object ' + style;
  button.style.cssText =
    'left:' + x / 15.36 + '%;top:' + y / 10.24 + '%;width:' + w / 15.36 + '%;height:' + h / 10.24 + '%';
  button.dataset.do = action;
  button.setAttribute('aria-label', label);
  button.innerHTML = content;
  points.append(button);
}

function sparkle(x, y, delay) {
  const dot = document.createElement('i');
  dot.className = 'spark';
  dot.style.cssText = 'left:' + x / 15.36 + '%;top:' + y / 10.24 + '%;animation-delay:' + delay + 's';
  points.append(dot);
}

// Each decoration is a separate layer. A player can repaint the original
// desk or change the rug without rerolling the guest puzzle or any bookings.
const wood = { teal: '#287775', oak: '#b76433', charcoal: '#484254' };
function rug(color) {
  ctx.save();
  ctx.translate(769, 687);
  ctx.transform(1, -0.44, 1, 0.44, 0, 0);
  ctx.fillStyle = '#471b3266';
  ctx.fillRect(-199, -123, 398, 250);
  ctx.fillStyle = color === 'lagoon' ? '#237f84' : '#bb4650';
  ctx.fillRect(-196, -120, 392, 240);
  ctx.strokeStyle = '#ffd998';
  ctx.lineWidth = 4;
  ctx.strokeRect(-184, -108, 368, 216);
  ctx.lineWidth = 2;
  ctx.strokeRect(-177, -101, 354, 202);
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.translate(i * 63, 0);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-19, -19, 38, 38);
    ctx.fillStyle = '#ffdda5';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
  ctx.restore();
}
function brassPlate(x, y, width, finish) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 250, width / 250);
  ctx.transform(1, -0.33, 0, 1, 0, 0);
  ctx.fillStyle = '#44253a';
  ctx.fillRect(-43, -7, 90, 22);
  ctx.fillStyle = wood[finish];
  ctx.fillRect(-41, -5, 86, 18);
  ctx.fillStyle = '#ffce62';
  ctx.fillRect(-16, -4, 32, 16);
  ctx.font = '13px Bay, monospace';
  ctx.fillStyle = '#693624';
  ctx.fillText('01', -8, 9);
  ctx.restore();
}
function drawRoom(s) {
  const narrow = portrait.matches;
  if (s.rug && s.rug !== 'bare') rug(s.rug);
  if (s.plant) object('palm', narrow ? 551 : 425, 562, 118);
  const start = s.step === 'wreck';
  if (!s.roof) {
    object('junk', 451, 649, 200);
    object('junk', 1084, 605, 127);
  }
  if (start) {
    ctx.save();
    ctx.shadowBlur = 17;
    ctx.shadowColor = '#fff575';
    ctx.shadowOffsetY = 3;
    drawSprite(ctx, 'door', 762, 762, 365);
    ctx.restore();
    target(
      'salvage',
      'Salvage the teal door',
      763,
      615,
      373,
      279,
      '<span class="pin">' + icon('pin') + '</span>',
      'salvage',
    );
    sparkle(633, 581, -0.3);
    sparkle(942, 560, -1.3);
    sparkle(802, 735, -0.95);
    sparkle(614, 684, -0.7);
  } else if (s.step === 'place') {
    for (const [a, label, x, y] of [
      ['A1', 'Window', narrow ? 622 : 608, 614],
      ['E2', 'Entrance', narrow ? 914 : 985, 646],
    ]) {
      ctx.globalAlpha = 0.72;
      object('desk', x, y, 230, s.finish);
      ctx.globalAlpha = 1;
      target('place:' + a, label, x, y - 80, 240, 180, '<span>' + label + '</span>', 'destination');
    }
  } else if (s.anchor) {
    if (s.investment && s.layout) {
      // Desk anchors are a perspective projection of the two rows of the room.
      const xs = narrow
        ? { A: 572, B: 673, C: 770, D: 869, E: 963 }
        : { A: 448, B: 607, C: 770, D: 928, E: 1087 };
      const actors = s.layout
        .map((p, i) => ({
          sprite: i === 2 && s.investment === 'booth' ? 'booth' : names[i],
          x: p[1] === '1' ? xs[p[0]] : 768 + (xs[p[0]] - 768) * 0.54,
          y:
            p[1] === '1' ? 550 + Math.abs(xs[p[0]] - 768) * 0.36 : 771 - Math.abs(xs[p[0]] - 768) * 0.14,
        }))
        .sort((a, b) => a.y - b.y);
      for (const { sprite, x, y } of actors) {
        const size = (sprite === 'booth' ? 151 : 202) * (narrow ? 0.84 : 1);
        object(sprite, x, y, size);
        if (sprite === s.firstGuest) brassPlate(x + size * 0.02, y - size * 0.259, size, s.finish);
      }
    } else {
      const guest = s.window || s.firstGuest;
      const left = s.window || s.anchor === 'A1';
      const firstX = left ? 603 : 935;
      if (s.roof) object('desk', left ? 937 : 593, 625, 232, s.finish);
      object(guest, firstX, 681, 281);
      brassPlate(firstX + 6, 607, 281, s.finish);
      target('journal', 'View guest projects', firstX, 561, 255, 245);
    }
    if (s.router) {
      ctx.fillStyle = '#2a2541';
      ctx.fillRect(851, 406, 66, 24);
      ctx.fillRect(856, 379, 5, 28);
      ctx.fillRect(905, 379, 5, 28);
      ctx.fillStyle = '#ddd3bc';
      ctx.fillRect(854, 409, 60, 14);
      ctx.fillStyle = '#138768';
      for (let i = 0; i < 3; i++) ctx.fillRect(860 + 8 * i, 414, 4, 5);
    }
    if (s.stamps.Linh === 3 && bitmaps.wreck.naturalWidth) {
      ctx.fillStyle = '#633b39';
      ctx.fillRect(829, 262, 110, 86);
      ctx.fillStyle = '#ffefc3';
      ctx.fillRect(834, 267, 100, 76);
      ctx.drawImage(bitmaps.wreck, 300, 34, 168, 118, 841, 274, 86, 62);
    }
  } else {
    object(s.step === 'finish' ? 'desk' : 'door', 765, 734, 326, s.finish);
  }
  const catX = s.investment ? (narrow ? 988 : 1004) : s.step === 'place' ? 768 : 973;
  const catY = s.investment || s.step === 'place' ? 762 : 722;
  object('cat', catX, catY, s.investment ? 86 : 112);
  target('cat', 'Pet the cat', catX, catY - 52, 128, 118, '', 'cat');
}

export function drawWorld(s) {
  state = s;
  load('studio');
  load('wreck');
  if (s.roof) load('restored');
  const bg = s.roof && bitmaps.restored?.naturalWidth ? bitmaps.restored : bitmaps.wreck;
  ctx.clearRect(0, 0, 1536, 1024);
  if (bg.naturalWidth) ctx.drawImage(bg, 0, 0, 1536, 1024);
  points.replaceChildren();
  drawRoom(s);
  for (const canvas of document.querySelectorAll('[data-sprite]')) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    drawSprite(
      c,
      canvas.dataset.sprite,
      canvas.width / 2,
      canvas.height,
      canvas.width,
      canvas.dataset.finish,
    );
  }
  resize();
}
