// CHROME_PATH=/path/to/chromium node --test test/play/live-browser.cjs
const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const { chromium } = require('playwright-core');
const { preview } = require('../../tool/tycoon.cjs');

async function journey(t, browser, url, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 740 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: 'block',
  });
  const errors = [];
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(url)) return route.continue();
    errors.push('Unexpected request ' + route.request().url());
    return route.abort();
  });
  const button = (action) => page.locator('button[data-action="' + action + '"]');
  const press = (action) => (mobile ? button(action).tap() : button(action).click());
  const waitForCash = (amount) =>
    page
      .locator('#cash')
      .filter({ hasText: new RegExp('^' + amount + '$') })
      .waitFor();
  const jobs = (count) =>
    page.locator('#tasks[data-count="' + count + '"]').waitFor({ state: 'attached' });
  const ready = () =>
    page
      .locator('#objective')
      .filter({ hasText: /first desk/i })
      .waitFor();

  await page.goto(url);
  await ready();
  await waitForCash('0');
  await press('pause');
  await page.locator('#paused').waitFor();
  const pausedAt = await page.locator('#time').textContent();
  for (const speed of ['2x', '4x']) {
    await press('speed');
    assert.equal(await button('speed').textContent(), speed);
  }

  // Map world units through the actual canvas bounds. Portrait crops the
  // canvas horizontally and scales its two axes independently.
  const { center } = await import('../../web/play/live/sim.mjs');
  const rect = await page.locator('#room').boundingBox();
  const point = ({ x, y }) => [rect.x + (x * rect.width) / 1536, rect.y + (y * rect.height) / 1024];
  const door = point(center(8));
  const windowSeat = point(center(1));
  if (mobile) {
    await page.touchscreen.tap(...door);
    await page.locator('#back').waitFor();
    await page.touchscreen.tap(...windowSeat);
  } else {
    await page.mouse.move(...door);
    await page.mouse.down();
    await page.mouse.move(...windowSeat, { steps: 10 });
    await page.mouse.up();
  }
  await jobs(1);
  assert.equal(await page.locator('#time').textContent(), pausedAt);
  await press('pause');
  await jobs(0);
  await waitForCash('50k'); // No manual guest assignment or payment action.
  await press('pause');
  await press('people');
  assert.match(await page.locator('#gLinh').textContent(), /1 happy visit/);
  await press('build');
  await press('buy:roof');
  await jobs(1);
  await waitForCash('0');
  await press('pause');
  await jobs(0);
  await press('pause');

  await page.reload();
  await jobs(0);
  await press('build');
  await button('buy:roof').filter({ hasText: 'Installed' }).waitFor();
  assert.ok(await button('buy:roof').isDisabled());
  await press('coins');
  const ledger = page.locator('dialog[open] .item');
  assert.equal(await ledger.filter({ hasText: /Linh.*\+50k/ }).count(), 1);
  assert.equal(await ledger.filter({ hasText: /roof.*-50k/i }).count(), 1);
  await waitForCash('0');
}

test('live coworking room', async (t) => {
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
  await t.test('desktop drag, automatic sale and saved repair', (t) => journey(t, browser, url, false));
  await t.test('phone touch placement, automatic sale and saved repair', (t) =>
    journey(t, browser, url, true),
  );
});
