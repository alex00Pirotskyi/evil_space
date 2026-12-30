import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceTake, createTake, cutNoise, DURATION, studioCue } from '../../web/play/live/studio.mjs';

const hz = 60;
const phrase = 3 * hz;
const grace = 0.75 * hz;

test('a 24-second take is repeatable, with eight reachable cues and two overlaps', () => {
  assert.equal(DURATION, 24 * hz);
  const variants = new Set();
  for (let seed = 0; seed < 128; seed++) {
    const take = createTake(seed);
    assert.deepEqual(take, createTake(seed));
    variants.add(JSON.stringify(take.cues));
    const last = [50, 50];
    let overlaps = 0;
    for (let start = 0; start < DURATION; start += phrase) {
      advanceTake(take, start);
      const { targets } = studioCue(take);
      assert.ok(targets.some((n) => n !== null));
      if (targets.every((n) => n !== null)) overlaps++;
      for (const [mic, gain] of targets.entries()) {
        if (gain === null) continue;
        assert.ok(gain >= 12 && gain <= 88);
        assert.ok(Math.abs(gain - last[mic]) > 12);
        last[mic] = gain;
      }
    }
    assert.equal(overlaps, 2);
  }
  assert.equal(variants.size, 128);
});

test('each cue allows a short reaction, then awards proportional credit near the green band', () => {
  for (const [distance, score] of [
    [0, 10],
    [12, 10],
    [18, 5],
    [24, 0],
  ]) {
    const take = createTake(45);
    const [gain] = studioCue(take).targets;
    assert.equal(advanceTake(take, grace), 0);
    take.levels[0] = gain + (gain < 50 ? distance : -distance);
    assert.equal(advanceTake(take, phrase), score);
  }
});

test('each two-second traffic window pays once, never on early, repeated or late cuts', () => {
  const take = createTake(512);
  assert.equal(take.traffic.length, 2);
  for (const event of take.traffic) {
    advanceTake(take, event.start - 1);
    assert.equal(cutNoise(take), false);
    advanceTake(take, event.start);
    const prior = take.points;
    assert.equal(cutNoise(take), true);
    assert.equal(cutNoise(take), false);
    assert.equal(take.points, prior + 10);
    advanceTake(take, event.start + 2 * hz - 1);
    assert.equal(studioCue(take).noise, event);
    advanceTake(take, event.start + 2 * hz);
    assert.equal(studioCue(take).noise, undefined);
    assert.equal(cutNoise(take), false);
  }
});

test('one careful adjustment per cue can earn 80 points, plus 20 for clean audio', () => {
  for (let seed = 0; seed < 128; seed++) {
    const take = createTake(seed);
    assert.ok(advanceTake(createTake(seed), DURATION) <= 40);
    for (let start = 0; start < DURATION; start += phrase) {
      advanceTake(take, start + grace);
      studioCue(take).targets.forEach((gain, i) => {
        if (gain !== null) take.levels[i] = gain;
      });
      advanceTake(take, start + hz);
      cutNoise(take);
    }
    assert.equal(advanceTake(take, DURATION), 100);
    assert.equal(advanceTake(take, DURATION * 2), 100);
    assert.equal(take.frame, DURATION);
    assert.equal(cutNoise(take), false);
  }
});

test('dropped, repeated or out-of-order renders do not change the score', () => {
  const slow = createTake(4294967295);
  const fast = structuredClone(slow);
  for (let frame = 0; frame < DURATION; frame++) {
    advanceTake(fast, frame);
    advanceTake(fast, frame - 1);
  }
  assert.equal(advanceTake(slow, DURATION), advanceTake(fast, DURATION));
  assert.deepEqual(fast, slow);
});
