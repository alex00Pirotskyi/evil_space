import { drawPerson } from './actors.mjs';
import { drawSign } from './sign.mjs';
import { fireworks } from './ambience.mjs';
import { LEVELS } from './district.mjs';
import { loadBay, background } from './world.mjs';

// A staged photo. The furniture, work queue and guest reservations in the
// real garden remain exactly as they were when the party started.
const gathering = [
  ['Linh', 'I still have the sketch I drew on that first desk.'],
  ['Mai', 'My first app went live at this table.'],
  ['Max', 'We met as strangers. Now we work together.'],
  ['Bao', 'I can still hear our first take over the waves.'],
  ['Vy', 'Our little radio show made it across the bay.'],
  ['Kai', 'Everyone in the frame. Don’t move!'],
  ['Nina', 'The lights are perfect. One more photo?'],
  ['Minh', 'The first dragon fruit came from a tiny cutting.'],
  ['Sol', 'I think I finally know how the story ends.'],
].map(([name, line], i) => ({
  name,
  line,
  x: i < 5 ? 354 + i * 207 : 417 + (i - 5) * 234,
  y: i < 5 ? 492 : 690,
}));
const colors = ['#ff9d39', '#79ffdb', '#ff688b', '#b991ff', '#ffcc5b'];
function lantern(c, x, y, size, color) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(size, size);
  const box = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const glow = c.createRadialGradient(0, 0, 2, 0, 0, 81);
  glow.addColorStop(0, color + 'ac');
  glow.addColorStop(1, color + '00');
  box(-81, -81, 162, 162, glow);
  box(-16, -35, 32, 69, '#602332');
  box(-22, -29, 44, 55, '#58203c');
  box(-20, -26, 40, 49, color);
  box(-15, -30, 30, 57, color);
  box(-13, -27, 26, 46, '#fff493');
  box(-8, -17, 16, 39, '#fffacb');
  box(-15, 23, 30, 4, '#b35727');
  box(-4, 29, 8, 7, '#fff4b4');
  c.restore();
}
function person(c, name, x, y, scale, phase, t) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  drawPerson(c, { name, x: 0, y: 0, dir: 'down', phase, chatSeconds: 3.35 + ((t + 1) % 1.12) }, t);
  c.restore();
}
export function partyPhoto(c, s, t = 1.2, starts = null) {
  const img = background.night;
  if (!img?.naturalWidth) return;
  c.drawImage(img, 0, 0, 1536, 1024);
  fireworks(c, t + 1.05);
  drawSign(c, s);
  for (const [i, { x, y, name }] of gathering.entries()) {
    const since = starts ? t - starts[i] : 2.1 + i * 0.12;
    const flying = Number.isFinite(since) && since >= 0;
    const wave = flying && since < 4.3;
    const hop = wave ? Math.max(0, Math.sin(6.2 * t + 2 * i)) * 15 : 0;
    person(c, name, x, y - hop, 1.46, wave ? 'cheer' : 'idle', t + i * 0.3);
    const age = flying ? Math.min(4, since) : 0;
    const amplitude = flying ? 26 : 3;
    lantern(
      c,
      x + 67 + amplitude * Math.sin(t + i * 4),
      y - 107 - (age * (y - 174)) / 4 + 7 * Math.sin(t * 1.8 + i),
      1.01 - age * 0.108,
      colors[i % 5],
    );
  }
  for (const [i, cfg] of LEVELS.entries()) {
    const x = 480 + 161 * i;
    person(c, cfg.builder, x, 837, 1.28, 'wave', t + i * 0.2);
    person(c, cfg.pet, x + 66, 837, 1.5, 'idle', t);
  }
  if (!starts || starts.every(Number.isFinite))
    for (let i = 0; i < 88; i++) {
      const y = (t * (64 + (i % 3) * 23) + i * 119) % 800;
      const x = 286 + ((i * 157) % 967) + 23 * Math.sin(t * 3 + i);
      c.fillStyle = colors[i % colors.length];
      c.fillRect(Math.round(x), Math.round(y), i % 2 ? 6 : 9, i % 2 ? 12 : 5);
    }
}
export function mountParty(root, s, photo, tone, lite) {
  loadBay('night');
  root.innerHTML =
    '<section class="party"><div class="gather"><canvas width="1536" height="1024" aria-label="The nine regulars gathered at Sky Garden"></canvas>' +
    gathering
      .map(
        ({ name, x, y }, i) =>
          '<button type="button" aria-label="Light ' +
          name +
          '’s lantern" data-light="' +
          i +
          '" style="--x:' +
          (100 * (x + 26)) / 1536 +
          '%;--y:' +
          (100 * (y - 75)) / 1024 +
          '%"></button>',
      )
      .join('') +
    '</div><p role="status">Tap a regular to light their lantern and hear a memory.</p><div class="row"><button class="light" data-all>Light all</button><button class="gold" data-photo>Group photo</button></div></section>';
  const c = root.querySelector('canvas').getContext('2d');
  const note = root.querySelector('p');
  const all = root.querySelector('[data-all]');
  const btns = [...root.querySelectorAll('[data-light]')];
  const starts = gathering.map(() => NaN);
  let t = 0,
    raf,
    prev = 0,
    disposed = false;
  function render(now) {
    if (disposed) return;
    if (!document.hidden && now - prev >= 40) {
      t += Math.min(0.1, (now - prev) / 1000);
      if (lite) t = 0;
      prev = now;
      partyPhoto(c, s, t, starts);
    }
    if (!lite) raf = requestAnimationFrame(render);
  }
  function update() {
    const count = starts.filter(Number.isFinite).length;
    all.textContent = count === starts.length ? 'Light again' : 'Light all · ' + count + '/9';
    if (lite) render(performance.now() + 50);
  }
  for (const [i, b] of btns.entries())
    b.onclick = () => {
      const guest = gathering[i];
      starts[i] = lite ? -3 : t;
      tone(true);
      note.textContent = guest.name + ' · “' + guest.line + '”';
      update();
    };
  all.onclick = () => {
    starts.forEach((_, i) => (starts[i] = lite ? -3 : t + i * 0.13));
    tone(true);
    note.textContent = 'From one salvaged door to three floors. Everyone made it.';
    update();
  };
  root.querySelector('[data-photo]').onclick = photo;
  background.night
    .decode()
    .then(() => {
      if (!disposed) raf = requestAnimationFrame(render);
    })
    .catch(() => {
      note.textContent = 'The garden could not load. Close the party and try again.';
    });
  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
  };
}
