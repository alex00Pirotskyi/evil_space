import { levelOf } from './district.mjs';

const tubes = { mint: '#65ffe0', gold: '#ffdc68', pink: '#ff87ad', blue: '#74d7ff' };
const cache = new Map();

function plate(text, color) {
  const p = document.createElement('canvas');
  p.width = 274;
  p.height = 76;
  const c = p.getContext('2d');
  c.fillStyle = '#170f2d';
  c.fillRect(8, 11, 258, 57);
  c.fillRect(13, 6, 248, 67);
  c.fillStyle = '#49374d';
  c.fillRect(13, 11, 248, 57);
  c.fillStyle = '#241c37';
  c.fillRect(16, 14, 242, 51);
  for (const x of [20, 248])
    for (const y of [18, 55]) {
      c.fillStyle = '#b09e9f';
      c.fillRect(x, y, 5, 5);
    }
  c.shadowColor = color;
  c.shadowBlur = 6;
  c.fillStyle = color;
  c.fillRect(31, 17, 212, 2);
  c.fillRect(31, 58, 212, 2);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '25px Bay,Nunito,sans-serif';
  c.fillText(text, 137, 40, 214);
  return p;
}
export function drawSign(c, s) {
  if (!s.sign?.text) return;
  const { text, tint } = s.sign;
  const color = tubes[tint] ?? tubes.mint;
  const key = JSON.stringify([text, color, document.fonts.status]);
  let panel = cache.get(key);
  if (!panel) {
    panel = plate(text, color);
    if (cache.size >= 6) cache.delete(cache.keys().next().value);
    cache.set(key, panel);
  }
  c.drawImage(panel, 918, 744);
}
// Never use a player-supplied string as HTML or as a selector.
export function mountSign(container, s, done) {
  let tint = s.sign?.tint ?? 'mint';
  container.innerHTML =
    '<form class="signShop"><div class="dark"><canvas width="274" height="76"></canvas></div>' +
    '<label>Sign text<input type="text" autocomplete="off" maxlength="16" name="sign"></label>' +
    '<div class="shades">' +
    Object.entries(tubes)
      .map(
        ([key, color]) =>
          '<button type="button" aria-label="' +
          key +
          '" data-tint="' +
          key +
          '" style="--tube:' +
          color +
          '"></button>',
      )
      .join('') +
    '</div>' +
    '<p>Up to 16 characters. Each floor has its own sign.</p>' +
    '<div class="row"><button class="light" data-remove type="button">Remove</button><button class="gold" type="submit">Install free</button></div></form>';
  const form = container.querySelector('form'),
    input = form.querySelector('input'),
    preview = form.querySelector('canvas').getContext('2d');
  const buttons = form.querySelectorAll('[data-tint]');
  input.value = s.sign?.text ?? levelOf(s).name;
  const text = () => input.value.trim().replace(/\s+/g, ' ');
  const refresh = () => {
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(button.dataset.tint === tint));
    preview.clearRect(0, 0, 274, 76);
    preview.drawImage(plate(text(), tubes[tint]), 0, 0);
    form.querySelector('[type=submit]').disabled = !text();
  };
  for (const button of buttons)
    button.onclick = () => {
      tint = button.dataset.tint;
      refresh();
    };
  form.querySelector('[data-remove]').disabled = !s.sign;
  form.querySelector('[data-remove]').onclick = () => done(null);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (text()) done({ text: text(), tint });
  };
  input.oninput = refresh;
  refresh();
}
