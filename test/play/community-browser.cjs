// CHROME_PATH=/path/to/chromium node --test test/play/community-browser.cjs
const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const { chromium } = require('playwright-core');
const { preview } = require('../../tool/tycoon.cjs');

test('demo pays An and rewards a repair without overwriting the player’s room', async (t) => {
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
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
  });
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
  const press = (action) => button(action).click();
  const cash = (amount) =>
    page
      .locator('#cash')
      .filter({ hasText: new RegExp('^' + amount + '$') })
      .waitFor();
  const ledger = page.locator('dialog[open] .item');
  const checkOriginal = async () => {
    await cash('10k');
    await page
      .locator('#objective')
      .filter({ hasText: /first desk/i })
      .waitFor();
    assert.equal(await button('exitDemo').count(), 0);
    assert.equal(await button('inspect:An').count(), 0);
    await press('coins');
    assert.equal(await ledger.filter({ hasText: /Reclaimed timber.*\+10k/ }).count(), 1);
    assert.equal(await ledger.filter({ hasText: /barista|repair/i }).count(), 0);
  };

  // Give the real room a recognizable history, so a fresh start cannot pass.
  await page.goto(url);
  await page
    .locator('#objective')
    .filter({ hasText: /first desk/i })
    .waitFor();
  const { center } = await import('../../web/play/live/sim.mjs');
  const { x, y } = center(13);
  const floor = await page.locator('#room').boundingBox();
  await page.mouse.click(floor.x + (x * floor.width) / 1536, floor.y + (y * floor.height) / 1024);
  await cash('10k');
  await press('menu');
  await press('demo');
  await button('exitDemo').waitFor();
  await press('pause');
  await cash('280k');
  await press('people');
  await press('tab:Staff');
  await press('hire');
  await cash('215k');
  await button('inspect:An').waitFor();

  await press('speed');
  await press('speed');
  assert.equal(await button('speed').textContent(), '4x');
  await press('pause');
  await button('repair').waitFor();
  await press('repair');
  const board = page.locator('dialog[open] .circuit');
  const par = Number((await board.locator('.score b').textContent()).match(/\d+/)[0]);
  assert.ok(par >= 4 && par <= 8);
  for (let move = 0; move < par; move++) {
    await board.locator('[data-hint]').click();
    await board.locator('[data-tile].hint').click();
  }
  assert.match(await board.locator('.tip').textContent(), /Power restored.*\+65k/);
  await board.getByRole('button', { name: 'Back to work' }).click();
  await press('coins');
  assert.equal(await ledger.filter({ hasText: /Emergency repair.*\+65k/ }).count(), 1);
  assert.equal(await ledger.filter({ hasText: /An.*barista shift.*-65k/ }).count(), 1);
  await press('close');
  await press('exitDemo');
  await checkOriginal();
  await page.reload();
  await checkOriginal();
  assert.deepEqual(errors, []);
});
