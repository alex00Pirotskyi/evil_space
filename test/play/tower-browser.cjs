// CHROME_PATH=/path/to/chromium node --test test/play/tower-browser.cjs
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { buffer } = require('node:stream/consumers');
const test = require('node:test');
const { chromium } = require('playwright-core');
const { preview } = require('../../tool/tycoon.cjs');

async function launch(t, mobile = false) {
  const server = preview(process.env.PLAY_ROOT);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/play/';
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 },
    hasTouch: mobile,
    isMobile: mobile,
    serviceWorkers: 'block',
  });
  // Freeze background paints and advance only the game clocks we exercise.
  // This also keeps all three floors at the same starting time on slower hosts.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(60000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(url)) return route.continue();
    errors.push('Unexpected request ' + route.request().url());
    return route.abort();
  });
  const button = (action) => page.locator('button[data-action="' + action + '"]:visible');
  const press = (action) => (mobile ? button(action).tap() : button(action).click());
  const text = (selector) => page.locator(selector).innerText();
  return { page, url, button, press, text, errors };
}

test('exploring the tower keeps colors separate and restores the real save and cup on exit', async (t) => {
  const { page, url, button, press, text, errors } = await launch(t);
  const style = async (values, apply = false) => {
    await press('style');
    for (const action of values) {
      if (apply) await press(action);
      assert.equal(await button(action).getAttribute('aria-pressed'), 'true', action);
    }
    await press('close');
  };
  const cup = async (choice, apply = false) => {
    await press('tower');
    await page.getByRole('button', { name: 'Cup', exact: true }).click();
    const focus = page.locator('[data-focus="' + choice + '"]');
    if (apply) await focus.click();
    assert.equal(await focus.getAttribute('aria-pressed'), 'true');
    await press('close');
  };
  const realStyle = ['paint:jade', 'rug:coral', 'finish:oak'];
  const checkHome = async () => {
    await page
      .locator('#objective')
      .filter({ hasText: /first desk/i })
      .waitFor();
    assert.equal(await button('exitDemo').count(), 0);
    assert.equal(await text('#cash'), '0');
    await style(realStyle);
    await cup('welcome');
    await press('tower');
    assert.equal(await page.locator('.venue strong').filter({ hasText: 'Goals' }).count(), 2);
    await press('close');
  };

  await page.goto(url);
  await page
    .locator('#objective')
    .filter({ hasText: /first desk/i })
    .waitFor();
  await press('pause');
  await style(realStyle, true);
  await press('menu');
  await press('explore');
  await button('exitDemo').waitFor();
  await press('pause');
  assert.equal(await text('#cash'), '980k');
  const styles = [
    ['paint:original', 'rug:lagoon', 'finish:teal'],
    ['paint:lilac', 'rug:bare', 'finish:oak'],
    ['paint:berry', 'rug:coral', 'finish:charcoal'],
  ];
  const names = ['Bay Café', 'Signal Loft', 'Sky Garden'];
  for (const id of [1, 2, 0]) {
    const lift = button('lift:' + id);
    assert.ok((await lift.getAttribute('aria-label')).includes(names[id]));
    await lift.click();
    assert.equal(await lift.getAttribute('aria-pressed'), 'true');
    await style(styles[id], true);
  }
  await cup('private', true);
  // Return through the directory as well as the desktop shortcut rail.
  for (const id of [2, 0, 1]) {
    await press('tower');
    await page.locator('.venue[data-action="lift:' + id + '"]').click();
    await style(styles[id]);
  }
  await cup('private');

  // Inspect the actual downloaded file. An empty capture can still have a URL.
  await page.keyboard.press('p');
  const save = page.locator('.postcard [data-download][href]');
  const [download] = await Promise.all([page.waitForEvent('download'), save.click()]);
  assert.match(download.suggestedFilename(), /floor-2-.*-postcard\.png$/);
  const png = await buffer(await download.createReadStream());
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 1536);
  assert.equal(png.readUInt32BE(20), 1024);
  await page.locator('.postcard [data-frame]').click();
  assert.match(await save.getAttribute('download'), /floor-2-day-\d+\.png$/);
  await press('close');

  await press('people');
  await press('tab:Staff');
  await press('hire');
  assert.equal(await text('#cash'), '890k');
  await button('inspect:Lan').waitFor();
  await press('exitDemo');
  await checkHome();
  await page.reload();
  await checkHome();
  assert.deepEqual(errors, []);
});

test('touch tower games mix a show, harvest fruit and cancel a paused arcade ride', async (t) => {
  const { page, url, button, press, text, errors } = await launch(t, true);
  await page.goto(url + '#tower');
  await button('exitDemo').waitFor();
  await press('pause');
  const frozen = await text('#time');
  const open = async (action) => {
    await press('tower');
    await press('tower:play');
    await press('game:' + action);
  };
  await open('1-studio');
  const mix = async () => {
    // Touch the middle of each green band on the live channels.
    const live = page.locator('.studio .channel:not([data-state=idle])');
    assert.ok(await live.count());
    for (const channel of await live.all()) {
      const r = await channel.locator('.track i').boundingBox();
      await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      assert.equal(await channel.locator('.guide').innerText(), 'Clear');
    }
  };
  await mix();
  await page.locator('[data-record]').tap();
  await page.clock.fastForward(100);
  for (let phrase = 0; phrase < 8; phrase++) {
    await mix();
    await page.clock.fastForward(1000);
    const cut = page.locator('[data-cut]');
    if (phrase === 2 || phrase === 5) {
      assert.equal(await cut.getAttribute('aria-disabled'), 'false');
      if (phrase === 2) await cut.tap();
      else await page.keyboard.press('Space');
      assert.equal(await cut.innerText(), 'Noise cut');
    }
    await page.clock.fastForward(2000);
  }
  assert.match(await text('.gameResult'), /Score 100 \/ 100/);
  assert.equal(await text('#cash'), '1,140k');
  await press('game:1-studio');
  assert.match(await text('#title'), /Practice/);
  await page.locator('[data-record]').tap();
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'hidden' });
  await page.clock.fastForward(25000);
  assert.equal(await text('#cash'), '1,140k');

  await open('2-garden');
  const hint = page.locator('[data-hint]');
  const step = async () => {
    await hint.tap();
    await page.locator('[data-tree].lit.suggested').tap();
  };
  const initial = await text('.orchard-steps');
  await step();
  await page.locator('[data-undo]').tap();
  assert.equal(await text('.orchard-steps'), initial);
  for (let i = 0; i < parseInt(initial); i++) await step();
  await page.locator('[data-serve]').tap();
  assert.match(await text('.gameResult'), /Score 100 \/ 100/);
  assert.equal(await text('#cash'), '1,290k');
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'hidden' });

  await open('0-arcade');
  await page.locator('.bay-start').tap();
  await page.locator('.bay-left').tap();
  await page.keyboard.press('ArrowRight');
  const road = await page.locator('.bay-road canvas').boundingBox();
  await page.touchscreen.tap(road.x + road.width * 0.75, road.y + road.height * 0.8);
  // The ride limits a single update to 100 ms so a slow frame cannot end it.
  const ride = async () => {
    for (let i = 0; i < 13; i++) await page.clock.fastForward(100);
  };
  await ride();
  await page.locator('.bay-pause').tap();
  const paused = Number(await text('.bay-clock'));
  assert.ok(paused < 24);
  await page.clock.fastForward(3000);
  assert.equal(Number(await text('.bay-clock')), paused);
  await page.keyboard.press('p');
  await ride();
  assert.ok(Number(await text('.bay-clock')) < paused);
  await press('close');
  await page.clock.fastForward(25000);
  assert.equal(await text('#time'), frozen);
  assert.equal(await text('#cash'), '1,290k');
  await press('coins');
  const entries = page.locator('dialog[open] .item');
  assert.equal(await entries.filter({ hasText: /Loft.*On air.*\+160k/ }).count(), 1);
  assert.equal(await entries.filter({ hasText: /Garden.*Orchard.*\+150k/ }).count(), 1);
  assert.equal(await entries.filter({ hasText: /Bay Run/ }).count(), 0);
  await press('close');
  await press('exitDemo');
  assert.equal(await text('#cash'), '0');
  assert.equal(new URL(page.url()).hash, '');
  assert.deepEqual(errors, []);
});

test('phone controls pin a desk, style a floor, choose passes, and host a demo party', async (t) => {
  const { page, url, press, button, text, errors } = await launch(t, true);
  await page.goto(url + '#tower');
  await press('pause');
  await press('build');
  await press('stock:Café');
  assert.equal(await button('buy:desk').count(), 0);
  assert.equal(await button('buy:arcade').count(), 1);
  await press('close');
  await press('people');
  await press('pin:Bao');
  const floor = await page.locator('#room').boundingBox();
  await page.touchscreen.tap(
    floor.x + (531 * floor.width) / 1536,
    floor.y + (438 * floor.height) / 1024,
  );
  await press('people');
  assert.equal(await button('pin:Bao').innerText(), 'Unpin B1');
  await press('tab:Requests');
  await press('reserve:Bao');
  assert.equal(await button('reserve:Bao').innerText(), 'Cancel request');
  await press('close');
  await press('coins');
  await press('finance:rates');
  await press('rate:club');
  assert.equal(await button('rate:club').getAttribute('aria-pressed'), 'true');
  await press('close');
  await press('style');
  await press('sign');
  const input = page.locator('input[name=sign]');
  await input.fill('SPACE CLUB');
  await page.locator('[data-tint=pink]').tap();
  await page.locator('.signShop [type=submit]').tap();
  await press('style');
  await press('sign');
  assert.equal(await input.inputValue(), 'SPACE CLUB');
  assert.equal(await page.locator('[data-tint=pink]').getAttribute('aria-pressed'), 'true');
  await press('close');
  await press('tower');
  await press('tower:festival');
  await press('party');
  await page.clock.runFor(200);
  await page.locator('[data-light="0"]').tap();
  assert.match(await text('.party p'), /Linh/);
  await page.locator('[data-all]').tap();
  await page.clock.runFor(250);
  await page.locator('[data-photo]').tap();
  await page.locator('.postcard a[href]').waitFor();
  await press('close');
  await press('exitDemo');
  assert.equal(await text('#cash'), '0');
  assert.deepEqual(errors, []);
});

test('the pocket album points to floor goals, follows a guest and prints a demo souvenir without progress', async (t) => {
  const { page, url, press, button, text, errors } = await launch(t, true);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(url);
  const album = async () => {
    await press('tower');
    await press('tower:album');
  };
  await album();
  assert.equal(await page.locator('[data-memory]').count(), 9);
  await page.locator('[data-memory=Sol]').tap();
  assert.equal(await page.locator('[data-preview]').count(), 0);
  await press('lift:2');
  assert.ok(await button('expand:2').isDisabled());
  await press('close');
  await press('menu');
  await press('explore');
  await album();
  await page.locator('[data-memory=Sol]').tap();
  await press('follow:Sol-Requests');
  assert.equal(await page.locator('#panel article').first().getAttribute('data-wish'), 'Sol');
  await press('close');
  await album();
  await page.locator('[data-memory=Kai]').tap();
  await page.locator('[data-preview]').tap();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.album a[download]').tap(),
  ]);
  const png = await buffer(await file.createReadStream());
  assert.equal(file.suggestedFilename(), 'nha-trang-kai.png');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 840);
  await page.locator('[data-back]').tap();
  assert.equal(await text('.albumTitle b'), '0 / 9');
  await press('close');
  await press('exitDemo');
  await album();
  assert.equal(await text('.albumTitle b'), '0 / 9');
  assert.equal(await page.locator('.album .hearts .on').count(), 0);
  assert.deepEqual(errors, []);
});
