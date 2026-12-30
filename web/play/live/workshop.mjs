import { drawProp } from './props.mjs';

// The three strips are cut from the actual door. A negative number denotes
// a half-turn. Each edge of the brass inlay ends on one of five levels.
const rails = [0, 3, 2, 3];
const starts = [
  [-2, 3, 1],
  [3, -1, -2],
  [2, -3, -1],
  [-3, 1, 2],
  [-1, 3, -2],
  [2, -1, -3],
];
export const createWorkshop = (seed) => starts[(seed >>> 0) % starts.length].slice();

function edges(p) {
  return p > 0 ? [rails[p - 1], rails[p]] : [4 - rails[-p], 4 - rails[-p - 1]];
}
export function workshopLinks(board) {
  const [a, b, c] = board.map(edges);
  return [rails[0] === a[0], a[1] === b[0], b[1] === c[0], c[1] === rails[3]];
}
export function workshopMove(board, a, b = a) {
  if (
    ![a, b].every((i) => Number.isInteger(i) && i >= 0 && i < 3) ||
    workshopLinks(board).every(Boolean)
  )
    return board;
  const next = board.slice();
  if (a === b) next[a] = -next[a];
  else [next[a], next[b]] = [next[b], next[a]];
  return next;
}
export function workshopHint(board) {
  const i = board.findIndex((p, n) => Math.abs(p) !== n + 1);
  if (i >= 0) return [i, board.findIndex((p) => Math.abs(p) === i + 1)];
  const turn = board.findIndex((p) => p < 0);
  return turn < 0 ? [] : [turn];
}

const ink = '#251832',
  brass = '#ffa637',
  shine = '#ffef9a';
const height = (lane) => 13 + 14 * lane;
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function strip(c, door, p) {
  c.clearRect(0, 0, 48, 82);
  c.save();
  if (p < 0) {
    c.translate(48, 82);
    c.rotate(Math.PI);
  }
  const index = Math.abs(p) - 1;
  c.drawImage(door, 1 + 48 * index, 0, 48, 82, 0, 0, 48, 82);
  const x = [10, 31, 24][index],
    a = height(rails[index]),
    b = height(rails[index + 1]);
  for (const [r, color] of [
    [5, ink],
    [3, brass],
    [1, shine],
  ]) {
    box(c, 0, a - r, x + r, 2 * r, color);
    box(c, x - r, Math.min(a, b) - r, 2 * r, Math.abs(a - b) + 2 * r, color);
    box(c, x - r, b - r, 48 - x + r, 2 * r, color);
  }
  c.restore();
}
function join(c, i, linked, board) {
  const w = c.canvas.width;
  c.clearRect(0, 0, w, 82);
  const y = height(i === 1 || i === 2 ? edges(board[i])[0] : rails[i]);
  if (linked || i === 0 || i === 3) {
    box(c, 0, y - 5, w, 10, ink);
    box(c, 0, y - 3, w, 6, brass);
    box(c, 0, y - 1, w, 2, shine);
  }
  if (i === 0 || i === 3) {
    box(c, 1, y - 8, 14, 16, ink);
    box(c, 0, y - 6, 16, 12, ink);
    box(c, 2, y - 6, 12, 12, linked ? '#67e5bd' : brass);
    box(c, 3, y - 6, 10, 2, shine);
    box(c, 6, y - 4, 4, 8, ink);
  }
}

function reveal(canvas) {
  const c = canvas.getContext('2d');
  box(c, 15, 70, 162, 13, '#674151');
  box(c, 22, 83, 148, 7, '#442f48');
  drawProp(c, 'desk', 96, 45, { first: true, finish: 'teal' });
  for (const [x, y] of [
    [15, 23],
    [23, 62],
    [171, 54],
    [157, 8],
    [177, 14],
  ]) {
    box(c, x - 2, y - 5, 4, 10, shine);
    box(c, x - 5, y - 2, 10, 4, brass);
    box(c, x - 2, y - 2, 4, 4, '#fffbe5');
  }
}

const markup = `<section class="workshop">
  <div class="work-build dark">
    <div class="work-count" aria-live="polite">Brass trim <span></span></div>
    <div class="work-bench" role="group" aria-label="Join the left bolt at level 1 to the right bolt at level 4. Press Enter to turn a panel or the left and right arrow keys to swap panels.">
      ${[0, 1, 2, 3]
        .map(
          (i) =>
            `<canvas class="work-join" width="${i === 0 || i === 3 ? 16 : 8}" height="82" aria-hidden="true"></canvas>` +
            (i === 3
              ? ''
              : `<button type="button" aria-keyshortcuts="ArrowLeft ArrowRight Enter" data-panel="${i + 1}"><canvas width="48" height="82" aria-hidden="true"></canvas></button>`),
        )
        .join('')}
    </div>
    <canvas class="work-done" width="192" height="94" aria-label="The restored teal desk with its original number plate" hidden></canvas>
  </div>
  <div class="work-tip" role="status"></div>
  <div class="work-tools">
    <button type="button" data-swap class="gold">Swap</button>
    <button type="button" data-back class="dark">Undo</button>
    <button type="button" data-clue class="dark">Hint</button>
  </div>
  <button type="button" data-collect class="gold" hidden>Collect +35k</button>
</section>`;

// Short wooden click, only after a player gesture when sound is enabled.
function click(audio) {
  const b = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.06), audio.sampleRate);
  const samples = b.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / audio.sampleRate;
    samples[i] = Math.exp(-96 * t) * (0.16 * Math.sin(2800 * t) + 0.09 * (Math.random() - 0.5));
  }
  const source = audio.createBufferSource();
  source.buffer = b;
  source.connect(audio.destination);
  source.start();
}

export function mountWorkshop(element, seed, onFinish, { sound = false, practice = false } = {}) {
  element.innerHTML = markup;
  const root = element.querySelector('.workshop');
  const get = (s) => root.querySelector(s);
  const panels = [...root.querySelectorAll('[data-panel]')];
  const gaps = [...root.querySelectorAll('.work-join')];
  const tip = get('.work-tip'),
    swap = get('[data-swap]'),
    undo = get('[data-back]'),
    collect = get('[data-collect]');
  const door = document.createElement('canvas');
  door.width = 146;
  door.height = 82;
  drawProp(door.getContext('2d'), 'door', 73, 41);
  const abort = new AbortController();
  const { signal } = abort;
  const history = [];
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let board = createWorkshop(seed),
    mode = false,
    first = null,
    drag = null,
    suppress = false,
    audio = null,
    suggestion = [];
  if (practice) collect.textContent = 'Finish';
  function cleanup() {
    if (signal.aborted) return;
    abort.abort();
    audio?.close().catch(() => {});
  }
  function render(hint = []) {
    suggestion = hint;
    const links = workshopLinks(board);
    const n = links.filter(Boolean).length;
    if (n === 4) {
      get('.work-bench').hidden = true;
      get('.work-tools').hidden = true;
      get('.work-count').innerHTML = 'Desk 01 <span>Restored!</span>';
      reveal(get('.work-done'));
      get('.work-done').hidden = false;
      tip.textContent = 'Every piece fits. The old door makes a fine desktop.';
      collect.hidden = false;
      collect.focus({ preventScroll: true });
      return;
    }
    get('.work-count span').textContent = n + ' / 4 joined';
    swap.setAttribute('aria-pressed', String(mode));
    swap.textContent = mode ? 'Cancel' : 'Swap';
    undo.disabled = !history.length;
    panels.forEach((btn, i) => {
      const p = board[i],
        [a, b] = edges(p);
      strip(btn.firstElementChild.getContext('2d'), door, p);
      btn.classList.toggle('chosen', first === i);
      btn.classList.toggle('hinted', hint.includes(i));
      btn.setAttribute(
        'aria-label',
        'Panel ' +
          (i + 1) +
          '. Left level ' +
          (a + 1) +
          ', right level ' +
          (b + 1) +
          '. ' +
          (mode ? 'Select to swap' : 'Turn'),
      );
    });
    gaps.forEach((el, i) => join(el.getContext('2d'), i, links[i], board));
    if (first !== null && hint.includes(first))
      tip.textContent = 'Now tap panel ' + (hint.find((i) => i !== first) + 1) + ' to swap.';
    else if (hint.length)
      tip.textContent =
        hint.length === 1
          ? 'Turn panel ' + (hint[0] + 1) + ' with one tap.'
          : 'Swap panels ' + (hint[0] + 1) + ' and ' + (hint[1] + 1) + '. Tap each in turn.';
    else if (mode)
      tip.textContent =
        first === null
          ? 'Tap two panels to swap their places.'
          : 'Panel ' + (first + 1) + ' selected. Tap another panel.';
    else tip.textContent = 'Link the bolts with brass. Tap to turn, drag to swap.';
  }
  function reset() {
    first = null;
    mode = false;
    render();
  }
  function move(a, b = a) {
    const next = workshopMove(board, a, b);
    if (next === board) return;
    if (sound) {
      try {
        audio ??= new AudioContext();
        click(audio);
      } catch {
        /* Audio is optional. */
      }
    }
    history.push(board);
    board = next;
    reset();
    if (!motion || !collect.hidden) return;
    if (a === b)
      panels[a].firstElementChild.animate?.(
        [{ transform: 'rotate(-180deg)' }, { transform: 'rotate(0deg)' }],
        { duration: 180, easing: 'ease-out' },
      );
    else
      for (const i of [a, b]) {
        const dx = panels[i === a ? b : a].offsetLeft - panels[i].offsetLeft;
        panels[i].firstElementChild.animate?.(
          [{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }],
          { duration: 140, easing: 'ease-out' },
        );
      }
  }
  swap.addEventListener(
    'click',
    () => {
      mode = !mode;
      first = null;
      render();
    },
    { signal },
  );
  undo.addEventListener(
    'click',
    () => {
      if (history.length) {
        board = history.pop();
        reset();
      }
    },
    { signal },
  );
  get('[data-clue]').addEventListener(
    'click',
    () => {
      const hint = workshopHint(board);
      mode = hint.length === 2;
      first = null;
      render(hint);
    },
    { signal },
  );
  collect.addEventListener(
    'click',
    () => {
      if (signal.aborted || !element.contains(root) || !workshopLinks(board).every(Boolean)) return;
      cleanup();
      onFinish({ score: 100 });
    },
    { signal },
  );

  panels.forEach((button, i) => {
    button.addEventListener(
      'click',
      (e) => {
        if (suppress && e.detail) return;
        if (!mode) move(i);
        else if (first !== null && first !== i) move(first, i);
        else {
          first = first === i ? null : i;
          render(suggestion.includes(i) ? suggestion : []);
        }
      },
      { signal },
    );
    button.addEventListener(
      'keydown',
      (e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        const j = i + (e.key === 'ArrowLeft' ? -1 : 1);
        if (panels[j] && !e.repeat) {
          move(i, j);
          if (collect.hidden) panels[j].focus({ preventScroll: true });
        }
      },
      { signal },
    );
    button.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || drag) return;
        suppress = false;
        button.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, x: e.clientX };
      },
      { signal },
    );
    button.addEventListener(
      'pointermove',
      (e) => {
        if (drag?.id !== e.pointerId) return;
        const delta = e.clientX - drag.x;
        if (Math.abs(delta) < 6 && !suppress) return;
        suppress = true;
        button.classList.add('moving');
        button.firstElementChild.style.transform = 'translate(' + delta + 'px,-5px)';
      },
      { signal },
    );
    function drop(e) {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      button.classList.remove('moving');
      button.firstElementChild.style.transform = '';
      if (!suppress || e.type !== 'pointerup') return;
      const j = panels.findIndex((el) => {
        const r = el.getBoundingClientRect();
        return (
          e.clientX >= r.left - 4 &&
          e.clientX <= r.right + 4 &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        );
      });
      if (j >= 0 && i !== j) move(i, j);
    }
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(ev, drop, { signal });
  });
  render();
  return cleanup;
}
