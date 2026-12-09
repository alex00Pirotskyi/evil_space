import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html=readFileSync(new URL('../tool/living_home.html',import.meta.url),'utf8');

test('living home scripts parse and all six amenities are present',()=>{
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,2);
  for(const [,source] of scripts)new Script(source);
  assert.equal([...html.matchAll(/data-amenity="/g)].length,6);
  assert.match(html,/Up to 800 Mbps/);
  assert.match(html,/140 × 70 cm/);
  assert.match(html,/Удобства/);
  assert.match(html,/Tiện ích/);
});

test('private room has hourly rate and private office only offers contact',()=>{
  const room=html.match(/<li class="rate" data-private-room>[\s\S]*?<\/li>/)?.[0];
  const office=html.match(/<li class="rate" data-private-office>[\s\S]*?<\/li>/)?.[0];
  assert.ok(room&&office);
  assert.match(room,/>100k</);
  assert.match(room,/>\/ hour</);
  assert.match(office,/>Inquire ↗</);
  assert.doesNotMatch(office,/>\s*\d+[kK]?(?: VND)?\s*</);
  assert.match(room,/https:\/\/t\.me\/your_evil_space/);
  assert.match(office,/https:\/\/t\.me\/your_evil_space/);
});

test('motion remains demand-driven with touch, keyboard and reduced motion support',()=>{
  assert.match(html,/pointerdown/);
  assert.match(html,/pointerType==='touch'/);
  assert.match(html,/touch-action:pan-y/);
  assert.match(html,/if\(unsettled\(\)\)request\(\);else last=0/);
  assert.match(html,/Canvas 2D'&&last&&now-last<31/);
  assert.match(html,/prefers-reduced-motion: reduce/);
  assert.match(html,/IntersectionObserver/);
});
