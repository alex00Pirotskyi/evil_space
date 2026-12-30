import { partyPhoto } from './festival.mjs';
import { background, loadBay, paint } from './world.mjs';
import { drawPerson } from './actors.mjs';
import { levelOf } from './district.mjs';
import { day } from './sim.mjs';
import { total } from './tower.mjs';

const ink = '#241e38',
  cream = '#fff0ce',
  coral = '#e15451',
  sea = '#167b87';

// The border is printed over the edge of the scene. Every room gets its own
// perforated stamp with a portrait of the resident cat.
function frame(c, s, caption) {
  const box = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const type = (str, x, y, size, color, width = 1536) => {
    c.fillStyle = color;
    c.font = size + 'px Bay, Nunito, monospace';
    c.fillText(str, x, y, width);
  };
  c.save();
  box(0, 0, 1536, 24, cream);
  box(0, 0, 24, 1024, cream);
  box(1512, 0, 24, 1024, cream);
  box(0, 896, 1536, 128, cream);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.strokeRect(22, 22, 1492, 876);
  for (let i = 0; i < 1536; i += 48) {
    const color = i % 96 ? coral : sea;
    for (let j = 0; j < 3; j++) {
      for (const y of [4, 1008]) box(i + 16 - j * 4, y + j * 4, 24, 4, color);
      if (i < 960) for (const x of [4, 1520]) box(x + j * 4, i + 36 - j * 4, 4, 24, color);
    }
  }
  c.textAlign = 'left';
  type('NHA TRANG', 48, 984, 76, '#ffb574');
  type('NHA TRANG', 48, 978, 76, ink);
  c.textAlign = 'center';
  const venue = levelOf(s).name;
  // Bay's pixel alphabet has no accented e. Paint the acute in the same grid.
  const title = venue.replace('é', 'e');
  type(title, 830, 950, 46, ink);
  if (venue.endsWith('é')) {
    const x = 830 + Math.round(c.measureText(title).width / 2) - 14;
    box(x - 3, 918, 7, 4, ink);
    box(x + 1, 914, 7, 4, ink);
  }
  type(caption, 830, 990, 32, sea, 410);
  // Ripple-shaped postmark and a little starburst.
  for (let i = 0; i < 60; i++)
    for (let j = 0; j < 3; j++)
      box(1110 + i * 4, 926 + j * 20 + Math.round(2 * Math.sin(i / 4)) * 4, 4, 5, '#64727c');
  for (const [x, y, size, color] of [
    [563, 950, 10, coral],
    [599, 928, 5, sea],
    [599, 971, 4, ink],
  ]) {
    for (let i = -2; i <= 2; i++) {
      const radius = (2 - Math.abs(i)) * size;
      box(x - radius, y + i * size, 2 * radius + size, size, color);
    }
  }
  c.translate(1412, 884);
  for (const [offset, color] of [
    [5, ink],
    [0, cream],
  ]) {
    box(-76 + offset, -84 + offset, 152, 168, color);
    for (let i = -72; i < 72; i += 16) {
      for (const y of [-90, 84]) box(i + offset, y + offset, 10, 6, color);
      for (const x of [-82, 76]) box(x + offset, i + offset, 6, 10, color);
    }
  }
  const accent = [coral, '#8264c1', sea][s.level];
  box(-68, -76, 136, 152, ink);
  box(-64, -72, 128, 112, accent);
  for (const [x, y] of [
    [-48, -54],
    [44, -38],
    [32, -62],
  ]) {
    box(x - 6, y - 2, 12, 4, cream);
    box(x - 2, y - 6, 4, 12, cream);
  }
  c.save();
  c.scale(1.85, 1.85);
  drawPerson(c, { name: s.cat.name, x: 0, y: 19, dir: 'down', phase: 'idle' });
  c.restore();
  type(s.cat.name.toUpperCase(), 0, 68, 25, cream);
  c.restore();
}

export function mountPostcard(element, s, tower, party = false) {
  const art = party || (s.level === 2 && s.night) ? 'night' : s.roof ? levelOf(s).art : 'rain';
  const passes = total(tower, 'visits');
  const caption =
    'Day ' + day(s) + ' · ' + passes.toLocaleString('en-US') + (passes === 1 ? ' pass' : ' passes');
  const description = levelOf(s).name + ' in Nha Trang. ' + caption;
  element.innerHTML = `<section class="postcard">
    <canvas width="1536" height="1024" role="img" aria-label="${description}"></canvas>
    <div class="post-tools">
      <button class="light" type="button" data-frame aria-pressed="true" disabled>Frame</button>
      <a class="gold" data-download aria-disabled="true">
        <svg width="16" height="16" aria-hidden="true" viewBox="0 0 16 16">
          <path fill="currentColor" d="M6 0h4v6h4l-6 6-6-6h4ZM0 11h3v2h10v-2h3v5H0Z"/>
        </svg>Download PNG</a>
    </div>
    <p role="status" hidden></p>
  </section>`;
  const canvas = element.querySelector('canvas');
  const toggle = element.querySelector('[data-frame]');
  const link = element.querySelector('[data-download]');
  const status = element.querySelector('p');
  const c = canvas.getContext('2d');
  const controller = new AbortController();
  const { signal } = controller;
  let framed = true,
    url = '',
    revision = 0;
  function cleanup() {
    controller.abort();
    link.removeAttribute('href');
    if (url) URL.revokeObjectURL(url);
    url = '';
  }
  function failed() {
    if (signal.aborted) return;
    toggle.disabled = true;
    status.hidden = false;
    status.textContent = 'Could not prepare this photo. Close the camera and try again.';
  }
  function render() {
    if (signal.aborted || !canvas.isConnected) return cleanup();
    const ticket = ++revision;
    c.save();
    c.imageSmoothingEnabled = false;
    if (party) partyPhoto(c, s);
    else paint(c, s, { mode: '', hover: -1, lite: false, catUntil: 0, photo: true });
    c.restore();
    if (framed) frame(c, s, caption);
    toggle.setAttribute('aria-pressed', String(framed));
    toggle.disabled = false;
    link.removeAttribute('href');
    link.setAttribute('aria-disabled', 'true');
    canvas.toBlob((blob) => {
      if (signal.aborted || ticket !== revision) return;
      if (!blob) return failed();
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      link.download =
        'nha-trang-floor-' + (s.level + 1) + '-day-' + day(s) + (framed ? '-postcard' : '') + '.png';
      link.href = url;
      link.removeAttribute('aria-disabled');
      status.hidden = true;
    }, 'image/png');
  }
  toggle.addEventListener(
    'click',
    () => {
      framed = !framed;
      render();
    },
    { signal },
  );
  const dialog = element.closest('dialog');
  dialog?.addEventListener(
    'close',
    () => {
      if (!dialog.open) cleanup();
    },
    { signal },
  );
  loadBay(art);
  Promise.all([background[art].decode(), document.fonts.ready]).then(render).catch(failed);
  return cleanup;
}
