import { drawPerson } from './actors.mjs';

// Eight three-second phrases. Sample gain at a fixed rate so a slow paint
// loop never changes how heavily a phrase contributes to the result.
const HZ = 60;
const PHRASE = 3 * HZ;
export const DURATION = 8 * PHRASE;
const GRACE = Math.round(0.75 * HZ);
const SPREAD = 12;
const speakers = ['Bao', 'Vy'];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function createTake(seed) {
  let value = seed >>> 0;
  const roll = (n) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return Math.floor((value / 4294967296) * n);
  };
  const voices = [1, 2, 1, 2, 3, 1, 2, 3];
  if (roll(2)) [voices[2], voices[3]] = [2, 1];
  if (roll(2)) [voices[5], voices[6]] = [2, 1];
  const last = [1, 1];
  const cues = voices.map((mask, i) =>
    last.map((zone, mic) => {
      if (!(mask & (1 << mic))) return null;
      // A whisper needs more gain than a laugh. Keep successive
      // targets far enough apart to require a move, even on a phone.
      const next = (zone + 1 + roll(2)) % 3;
      last[mic] = next;
      return {
        gain: 18 + next * 32 + roll(5) - 2,
        phase: (roll(360) * Math.PI) / 180,
        drift: i < 2 ? 0 : i < 5 ? 3 : 5,
      };
    }),
  );
  return {
    frame: 0,
    points: 0,
    levels: [50, 50],
    cues,
    traffic: [2, 5].map((i) => ({ start: i * PHRASE + 25 + roll(32), cut: false })),
  };
}

export function studioCue(take) {
  const t = take.frame % PHRASE;
  const cue = take.cues[Math.min(7, Math.floor(take.frame / PHRASE))];
  const targets = cue.map((m) =>
    m ? clamp(Math.round(m.gain + m.drift * Math.sin(m.phase + t * 0.03)), SPREAD, 100 - SPREAD) : null,
  );
  const noise = take.traffic.find(
    (event) => take.frame >= event.start && take.frame < event.start + 2 * HZ,
  );
  return { targets, noise };
}

export function cutNoise(take) {
  const { noise } = studioCue(take);
  if (!noise || noise.cut) return false;
  noise.cut = true;
  take.points += 10;
  return true;
}

export function advanceTake(take, frame) {
  const goal = clamp(Math.floor(frame), 0, DURATION);
  for (; take.frame < goal; take.frame++) {
    if (take.frame % PHRASE < GRACE) continue;
    const { targets } = studioCue(take);
    const speakersOn = targets.filter((t) => t !== null).length;
    for (let i = 0; i < 2; i++) {
      if (targets[i] === null) continue;
      const miss = Math.abs(targets[i] - take.levels[i]) - SPREAD;
      const quality = clamp(1 - miss / 12, 0, 1);
      take.points += (10 * quality) / ((PHRASE - GRACE) * speakersOn);
    }
  }
  return Math.round(take.points);
}

// All artwork is drawn on a tiny pixel grid. Each actor is the actual
// sprite from the floor, with the studio props drawn over the seated pose.
const ink = '#18172d',
  cream = '#ffefcb',
  mint = '#68f2be',
  amber = '#ffd057',
  rose = '#ff6579';
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function line(c, x, y, u, v, width, color) {
  const n = Math.max(Math.abs(u - x), Math.abs(v - y));
  for (let i = 0; i <= n; i++) box(c, x + ((u - x) * i) / n, y + ((v - y) * i) / n, width, width, color);
}

function booth(c) {
  box(c, 0, 0, 240, 80, ink);
  // Walnut acoustic slats and brass trim.
  for (let x = 0; x < 240; x += 8) {
    box(c, x, 0, 6, 61, '#57354a');
    box(c, x, 0, 2, 61, '#7c4650');
    box(c, x, 0, 6, 3, '#3a263d');
  }
  for (const x of [6, 191]) {
    box(c, x, 5, 43, 49, ink);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 7; j++) {
        const a = x + 1 + i * 7,
          b = 6 + j * 7;
        box(c, a, b, 6, 6, '#373153');
        box(c, a, b, 6, 2, '#55456c');
        box(c, a, b, 2, 5, '#453e60');
        box(c, a + 4, b + 2, 2, 4, '#292743');
      }
  }
  for (const x of [15, 224]) {
    box(c, x - 1, 0, 2, 14, ink);
    for (let i = 0; i < 6; i++) box(c, x - 3 - i, 13 + i, 6 + i * 2, 1, '#202337');
    box(c, x - 7, 19, 14, 2, '#ff9963');
    box(c, x - 4, 20, 8, 2, cream);
    const glow = c.createRadialGradient(x, 24, 2, x, 24, 19);
    glow.addColorStop(0, '#ffd07460');
    glow.addColorStop(1, '#ffd07400');
    box(c, x - 19, 5, 38, 38, glow);
  }
  // The bay seen through the control room window.
  box(c, 84, 3, 72, 58, ink);
  box(c, 86, 5, 68, 54, '#bf744d');
  for (const [i, color] of [
    '#684479',
    '#a45782',
    '#cc667c',
    '#ee8974',
    '#ffac75',
    '#ffd188',
  ].entries()) {
    box(c, 88, 7 + 4 * i, 64, 4, color);
  }
  for (const [x, y, w] of [
    [94, 20, 10],
    [98, 17, 8],
    [104, 19, 10],
    [130, 14, 14],
    [135, 12, 5],
  ])
    box(c, x, y, w, 2, '#ffb081');
  box(c, 118, 21, 9, 10, '#ffed93');
  box(c, 116, 23, 13, 8, '#fff4b6');
  box(c, 88, 31, 64, 27, '#337999');
  for (const [x, y, w] of [
    [88, 21, 5],
    [91, 24, 6],
    [97, 26, 5],
    [101, 29, 6],
    [132, 28, 8],
    [136, 25, 6],
    [141, 19, 7],
    [147, 22, 5],
  ]) {
    box(c, x, y, w, 33 - y, '#40426a');
    box(c, x, y, 2, 33 - y, '#5d5373');
  }
  for (let j = 0; j < 7; j++)
    box(c, 116 + (j % 3) * 2, 31 + j * 2, 10 - j, 1, j % 2 ? '#ffc080' : '#fdd38f');
  box(c, 88, 46, 64, 2, '#d68663');
  box(c, 88, 48, 64, 9, '#35324a');
  for (let x = 92; x < 152; x += 12) box(c, x, 52, 7, 1, '#96818a');
  box(c, 88, 57, 64, 2, '#e4a063');
  box(c, 84, 59, 72, 2, ink);
  // Mixer desk and trim.
  box(c, 0, 62, 240, 18, ink);
  box(c, 0, 64, 240, 12, '#c47447');
  box(c, 0, 64, 240, 2, '#ffa55b');
  box(c, 0, 72, 240, 4, '#96503a');
  box(c, 0, 77, 240, 3, '#543040');
  for (const x of [5, 25, 58, 127, 159, 210]) box(c, x, 68, 17, 1, '#a4593f');
  for (const x of [99, 121]) {
    box(c, x, 61, 20, 11, ink);
    box(c, x + 1, 62, 18, 8, '#605477');
    for (let i = 0; i < 4; i++) box(c, x + 2 + i * 4, 63, 3, 6, '#28283e');
  }
}
function speaker(c, name, time, level, bob) {
  c.save();
  c.scale(0.8, 0.8);
  drawPerson(c, { name, x: 0, y: (76 - bob) / 0.8, phase: 'work', dir: 'down' }, time);
  c.restore();
  c.translate(0, -bob);
  if (name === 'Vy') {
    box(c, -13, 15, 26, 5, ink);
    box(c, -11, 16, 22, 2, '#786994');
    for (const sign of [-1, 1]) {
      box(c, sign < 0 ? -17 : 13, 18, 4, 16, ink);
      box(c, sign < 0 ? -19 : 15, 21, 4, 14, ink);
      const x = sign < 0 ? -22 : 13;
      box(c, x, 31, 10, 15, ink);
      box(c, x + 2, 32, 6, 12, '#9d5a48');
      box(c, x + 2, 32, 5, 9, amber);
      box(c, x + 2, 33, 2, 5, cream);
    }
  }
  if (level > 0.45) {
    box(c, -3, 44, 6, level > 0.7 ? 5 : 3, ink);
    if (level > 0.7) box(c, -2, 47, 4, 2, '#ea7360');
  }
}
function mic(c, lit) {
  line(c, 3, 65, 16, 37, 5, ink);
  line(c, 5, 65, 18, 37, 1, '#766e92');
  line(c, 16, 37, 40, 49, 5, ink);
  line(c, 18, 38, 42, 50, 1, '#766e92');
  box(c, 14, 36, 8, 7, ink);
  box(c, 16, 38, 4, 3, '#b9adc6');
  box(c, 1, 65, 14, 4, ink);
  box(c, 3, 65, 10, 2, '#676080');
  box(c, 35, 45, 16, 13, ink);
  box(c, 37, 46, 12, 9, '#4b455d');
  box(c, 38, 46, 11, 2, '#80799a');
  for (let x = 44; x < 49; x += 2) box(c, x, 48, 1, 6, ink);
  box(c, 38, 51, 3, 2, lit ? mint : '#29263e');
}
function scooter(c, t, cut) {
  const x = 90 + t * 59;
  c.save();
  c.translate(Math.round(x), 0);
  for (const i of [-5, 4]) {
    box(c, i - 2, 49, 5, 5, ink);
    box(c, i, 50, 1, 2, '#c3c3d8');
  }
  box(c, -7, 46, 13, 4, cut ? '#3ea98e' : rose);
  box(c, -8, 46, 2, 2, amber);
  box(c, 3, 44, 4, 4, cream);
  box(c, -4, 41, 5, 5, ink);
  box(c, -2, 42, 4, 3, amber);
  box(c, -4, 36, 6, 5, ink);
  box(c, -3, 37, 5, 3, '#f8b374');
  box(c, -4, 36, 6, 2, '#69bdd3');
  c.restore();
}
function paint(c, background, levels, noise, t, reduced) {
  c.imageSmoothingEnabled = false;
  c.drawImage(background, 0, 0);
  const time = reduced ? 0 : t;
  for (let i = 0; i < 12; i++)
    box(
      c,
      90 + ((i * 7) % 57),
      34 + ((i * 5) % 10),
      2 + Math.round(1 + Math.sin(time * 4 + i)),
      1,
      '#87bdce',
    );
  if (noise) scooter(c, reduced ? 0.5 : (t - noise.start / HZ) / 2, noise.cut);
  for (let i = 0; i < 2; i++) {
    const x = i ? 180 : 60,
      active = levels[i] > 0;
    const wave = active
      ? clamp(0.55 + 0.27 * Math.sin(17 * time + 5 * i) + 0.17 * Math.sin(37 * time), 0, 1)
      : 0;
    c.save();
    c.translate(x, 0);
    speaker(c, speakers[i], time, wave, !reduced && wave > 0.6 ? 2 : 0);
    c.restore();
    c.save();
    if (i) {
      c.translate(240, 0);
      c.scale(-1, 1);
    }
    mic(c, active);
    c.restore();
    for (let j = 0; j < 4; j++) {
      const f = i ? 123 : 101;
      box(c, f + 4 * j, 63 + Math.round((1 - wave) * 3) + (j % 2), 3, 2, active ? mint : '#ac9caf');
    }
    // Level LEDs on the wooden console.
    box(c, x - 20, 66, 41, 7, ink);
    for (let j = 0; j < 10; j++)
      box(
        c,
        x - 19 + j * 4,
        67,
        3,
        4,
        j < Math.round(levels[i] * (0.8 + 0.3 * wave) * 10)
          ? j > 7
            ? rose
            : j > 5
              ? amber
              : mint
          : '#3b3c53',
      );
  }
}

// Quiet bursts of filtered static suggest the two open mics and passing
// traffic. Playback is opt-in and never requests a microphone or a stream.
function monitor() {
  let audio;
  try {
    audio = new AudioContext();
    const source = audio.createBufferSource();
    const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
    source.buffer = noise;
    source.loop = true;
    function bus(frequency) {
      const tone = audio.createBiquadFilter();
      const gain = audio.createGain();
      tone.type = 'bandpass';
      tone.frequency.value = frequency;
      tone.Q.value = 2;
      gain.gain.value = 0;
      source.connect(tone).connect(gain).connect(audio.destination);
      return gain.gain;
    }
    const feeds = [bus(1250), bus(730)],
      engine = bus(260);
    source.start();
    audio.resume().catch(() => {});
    return {
      play(levels, traffic, t) {
        feeds.forEach((gain, i) => {
          const envelope = Math.max(0, Math.sin(15 * t + 2 * i) + 0.48 * Math.cos(29 * t));
          gain.setTargetAtTime(levels[i] * envelope * 0.075, audio.currentTime, 0.025);
        });
        engine.setTargetAtTime(traffic ? 0.4 : 0, audio.currentTime, 0.09);
      },
      close() {
        source.stop();
        audio.close().catch(() => {});
      },
    };
  } catch {
    audio?.close().catch(() => {});
    return null;
  }
}

const markup = `
<section class="studio" aria-label="Podcast mixer">
 <div class="booth">
  <canvas width="240" height="80" aria-hidden="true"></canvas>
  <div class="readout">
   <span class="mode">Sound check</span><span class="timer">24s</span><span class="points">0 / 100</span>
  </div>
  <div class="tape" aria-hidden="true"><i></i></div>
 </div>
 <div class="deck">
  <div class="channels">
   ${speakers
     .map(
       (name, i) => `
     <label class="channel">
       <span class="micName">${name}<span class="guide"></span></span>
       <span class="signal"><i></i></span>
       <span class="slot"><span class="track"><i></i></span>
       <input type="range" min="0" max="100" value="50" step="1" data-mic="${i}" aria-label="${name} mic gain" aria-keyshortcuts="${i ? 'J L' : 'A D'}"></span>
     </label>`,
     )
     .join('')}
  </div>
  <div class="keys"><span>A / D</span><span>J / L</span></div>
 </div>
 <div class="transport">
   <span class="announcement" role="status"></span>
   <div class="advice">Slide each live mic into green. Tap Cut noise when a scooter passes.</div>
   <button class="gold" data-record type="button">Record · 24s</button>
   <button class="dark" data-cut hidden type="button" aria-keyshortcuts="Space">Cut noise</button>
 </div>
</section>`;
export function mountStudio(element, seed, onFinish, { sound = false } = {}) {
  const take = createTake(seed);
  element.innerHTML = markup;
  const root = element.querySelector('.studio');
  const canvas = root.querySelector('canvas'),
    c = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  booth(backdrop.getContext('2d'));
  const abort = new AbortController();
  const { signal } = abort;
  const query = (sel) => root.querySelector(sel);
  const [go, cut, advice, mode, clock, points, tape, announcement] = [
    '[data-record]',
    '[data-cut]',
    '.advice',
    '.mode',
    '.timer',
    '.points',
    '.tape i',
    '.announcement',
  ].map(query);
  const channels = [...root.querySelectorAll('.channel')].map((el) => ({
    el,
    slider: el.querySelector('input'),
    guide: el.querySelector('.guide'),
    meter: el.querySelector('.signal i'),
    target: el.querySelector('.track i'),
  }));
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let recording = false,
    audio = null,
    request = 0,
    previous = 0,
    elapsed = 0,
    lastRender = -Infinity,
    announced = -1;
  const text = (el, t) => {
    if (el.textContent !== t) el.textContent = t;
  };
  function cleanup() {
    if (signal.aborted) return;
    abort.abort();
    cancelAnimationFrame(request);
    audio?.close();
  }
  function render(now) {
    const { targets, noise } = studioCue(take);
    const t = recording ? take.frame / HZ : now / 1000;
    if (!recording) targets[1] = take.cues[1][1].gain;
    const levels = channels.map(({ el, slider, guide, meter, target }, i) => {
      const active = targets[i] !== null;
      const diff = take.levels[i] - targets[i];
      const centered = Math.abs(diff) <= SPREAD;
      const message = !active ? 'Idle' : centered ? 'Clear' : diff < 0 ? 'Right >' : '< Left';
      text(guide, message);
      el.dataset.state = !active ? 'idle' : centered ? 'clear' : diff < 0 ? 'quiet' : 'hot';
      const level = active ? clamp(0.64 + diff / 71, 0.1, 1) : 0;
      const flutter = reduced ? 0 : 0.045 * Math.sin(t * 19 + i) + 0.04 * Math.cos(t * 28 + i);
      meter.style.width = Math.min(100, Math.round((level + (active ? flutter : 0)) * 100)) + '%';
      if (active) target.style.left = targets[i] - SPREAD + '%';
      const value = take.levels[i] + (active ? ', target ' + targets[i] : ', idle');
      if (slider.getAttribute('aria-valuetext') !== value) slider.setAttribute('aria-valuetext', value);
      return level;
    });
    paint(c, backdrop, levels, noise, t, reduced);
    if (!recording) return;
    const passing = !!noise && !noise.cut;
    audio?.play(levels, passing, t);
    text(points, Math.round(take.points) + ' / 100');
    text(clock, Math.ceil((DURATION - take.frame) / HZ) + 's');
    tape.style.width = (take.frame * 100) / DURATION + '%';
    const line =
      targets[0] === null
        ? speakers[1] + ' is live.'
        : targets[1] === null
          ? speakers[0] + ' is live.'
          : 'Both mics are live.';
    text(
      advice,
      noise
        ? passing
          ? 'Scooter outside! Cut noise now.'
          : '+10 · Clean recording!'
        : line + ' Aim for green.',
    );
    // Announce each new target once, without narrating tiny drift each frame.
    const phrase = Math.floor(take.frame / PHRASE);
    if (announced !== phrase) {
      announced = phrase;
      text(
        announcement,
        targets
          .map((v, i) => (v === null ? '' : speakers[i] + ' ' + v))
          .filter(Boolean)
          .join(', '),
      );
    } else if (noise) {
      text(announcement, passing ? 'Cut noise now. Press space.' : 'Noise cut, plus ten.');
    }
    cut.dataset.passing = String(passing);
    cut.setAttribute('aria-disabled', String(!passing));
    text(cut, passing ? 'Cut noise +10' : noise ? 'Noise cut' : 'Cut noise');
  }
  // Accumulate time only while visible, and score up to each input using
  // the previous gain. Rapid scrubbing cannot retroactively improve a take.
  function step(now) {
    if (!recording || signal.aborted || document.hidden) return;
    elapsed += Math.max(0, now - previous);
    previous = Math.max(previous, now);
    const score = advanceTake(take, (elapsed * HZ) / 1000);
    if (take.frame === DURATION) {
      cleanup();
      onFinish({ score });
    }
  }
  function frame(now) {
    if (!root.isConnected) {
      cleanup();
      return;
    }
    step(now);
    if (signal.aborted) return;
    if (!document.hidden && (!reduced || recording) && now - lastRender >= 32) {
      render(now);
      lastRender = now;
    }
    request = requestAnimationFrame(frame);
  }
  function adjust(i, v) {
    const now = performance.now();
    step(now);
    if (signal.aborted) return;
    take.levels[i] = clamp(v, 0, 100);
    channels[i].slider.value = take.levels[i];
    render(now);
  }
  function silence() {
    const now = performance.now();
    step(now);
    if (!signal.aborted && recording && cutNoise(take)) render(now);
  }
  channels.forEach(({ slider }, i) =>
    slider.addEventListener('input', () => adjust(i, slider.valueAsNumber), { signal }),
  );
  go.addEventListener(
    'click',
    () => {
      if (recording) return;
      recording = true;
      previous = performance.now();
      if (sound) audio = monitor();
      go.hidden = true;
      cut.hidden = false;
      root.classList.add('recording');
      text(mode, 'REC');
      channels[0].slider.focus({ preventScroll: true });
      render(previous);
    },
    { signal },
  );
  cut.addEventListener('click', silence, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      previous = performance.now();
      if (document.hidden) audio?.play([0, 0], false, 0);
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      const index = ['a', 'd', 'j', 'l'].indexOf(event.key.toLowerCase());
      if (index !== -1) {
        event.preventDefault();
        const mic = Math.floor(index / 2);
        adjust(mic, take.levels[mic] + (index % 2 ? 8 : -8));
      } else if (
        recording &&
        event.code === 'Space' &&
        (!event.target.closest?.('button') || event.target === cut)
      ) {
        event.preventDefault();
        if (!event.repeat) silence();
      }
    },
    { signal },
  );
  render(performance.now());
  request = requestAnimationFrame(frame);
  return cleanup;
}
