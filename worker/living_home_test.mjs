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
  assert.match(html,/setPointerCapture\(e\.pointerId\)/);
  assert.match(html,/touch-action:pan-y/);
  assert.match(html,/if\(unsettled\(\)\)request\(\);else last=0/);
  assert.match(html,/Canvas 2D'&&last&&now-last<31/);
  assert.match(html,/smooth=reduced\?1:/);
  assert.match(html,/function beginInput\(\)/);
  assert.match(html,/prefers-reduced-motion: reduce/);
  assert.match(html,/IntersectionObserver/);
});


test('contact shortcuts have accessible labels, safe external links and local SVG artwork',()=>{
  const nav=html.match(/<nav class="contacts"[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav);
  const links=[...nav.matchAll(/<a class="contact-icon" data-contact="([^"]+)" href="([^"]+)" target="_blank" rel="noopener noreferrer" aria-label="([^"]+)" title="[^"]+"><svg[\s\S]*?<\/a>/g)];
  assert.equal(links.length,6);
  assert.deepEqual(links.map(m=>m[1]),['whatsapp','telegram','instagram','facebook','zalo','map']);
  assert.equal(links[0][2],'https://wa.me/84565056748');
  assert.equal(links[1][2],'https://t.me/your_evil_space');
  assert.equal(links[2][2],'https://www.instagram.com/evil_space_coworking');
  assert.match(links[3][2],/^https:\/\/www\.facebook\.com\/search\/pages\//);
  assert.match(links[3][3],/page search/);
  assert.equal(links[4][2],'https://zalo.me/84565056748');
  assert.match(links[5][2],/^https:\/\/maps\.app\.goo\.gl\//);
  assert.match(html,/id="footer-reviews"/);
  assert.match(html,/data-action="wifi"/);
});


test('rotation retains laptop-style inertia and stops rendering when settled',()=>{
  assert.match(html,/friction=-60\*Math\.log\(\.91\)/);
  assert.match(html,/targetYaw\+=vy\*distance/);
  assert.match(html,/vy\*=decay/);
  assert.match(html,/targetYaw\+=da/);
  assert.match(html,/canvas\.dataset\.spinning/);
  assert.match(html,/addEventListener\('dblclick',reset\)/);
  assert.match(html,/active===null&&!reduced/);
  const leave=html.match(/function endHover\(\)\{[^}]+\}/)?.[0];
  assert.ok(leave);
  assert.doesNotMatch(leave,/targetYaw=yaw|stopMomentum\(/);
});


test('transparent sculptures render all points with additive depth attenuation',()=>{
  assert.match(html,/gl\.disable\(gl\.DEPTH_TEST\)/);
  assert.match(html,/gl\.blendFunc\(gl\.SRC_ALPHA,gl\.ONE\)/);
  assert.match(html,/globalCompositeOperation='lighter'/);
  assert.match(html,/nearFade=clamp/);
  assert.doesNotMatch(html,/gl\.drawArrays\(gl\.TRIANGLES/);
});


test('Gami Focus V2 geometry is finite, detailed and bounded',()=>{
  const start=html.indexOf('const PI=Math.PI');
  const end=html.indexOf('// Holographic point clouds',start);
  assert.ok(start>=0&&end>start);
  const geometry=new Script(html.slice(start,end)+'\nmakeChair();').runInNewContext();
  assert.equal(geometry.pts.length,4663);
  for(const p of geometry.pts)assert.ok(Object.values(p).every(Number.isFinite));
  assert.ok(geometry.pts.some(p=>p.y>1.4),'Separate headrest');
  assert.ok(geometry.pts.some(p=>p.y< -1.25),'Five-spoke base and casters');
  assert.match(html,/panel\(back,27,25/);
  assert.match(html,/panel\(lumbar,11,24/);
  assert.match(html,/panel\(head,9,25/);
  assert.match(html,/mount\('chair',makeChair\(\),-\.67/);
});


test('refined coffee cup stays lightweight and free of extra geometry',()=>{
  const start=html.indexOf('const PI=Math.PI');
  const end=html.indexOf('// Holographic point clouds',start);
  const geometry=new Script(html.slice(start,end)+'\nmakeCup();').runInNewContext();
  assert.equal(geometry.pts.length,2488);
  assert.ok(geometry.pts.every(p=>Object.values(p).every(Number.isFinite)));
  assert.ok(geometry.pts.some(p=>p.x>1.15),'Open loop handle');
  assert.ok(geometry.pts.every(p=>p.y>=-.70&&p.y<=.62),'Cup only, no saucer or steam');
});
