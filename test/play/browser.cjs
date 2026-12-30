// CHROME_PATH=/path/to/chromium node --test test/play/browser.cjs
// Set PLAY_ROOT=build/web to run the same journeys against the Flutter output.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { preview } = require('../../tool/tycoon.cjs');
const test = require('node:test');
const { chromium } = require('playwright-core');

async function serve(t) {
  const server = preview(process.env.PLAY_ROOT);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return 'http://127.0.0.1:' + server.address().port + '/play/';
}

async function run(t, browser, url, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 740 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: 'block',
  });
  const failures = [];
  t.after(async () => {
    await page.close();
    assert.deepEqual(failures, [], 'The game must run cleanly using only local game assets.');
  });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });
  page.on('response', (response) => {
    if (!response.ok()) failures.push(response.status() + ' ' + response.url());
  });
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(url)) return route.continue();
    failures.push('Unexpected request ' + route.request().url());
    return route.abort();
  });

  // A scene hotspot and a tray action may have the same name. Choose the
  // actual control under test, including in dialogs above the live tray.
  const control = (action, scope = '#sheet[open]') =>
    page.locator(scope + ' button[data-do="' + action + '"]').first();
  const press = (action, scope) =>
    mobile ? control(action, scope).tap() : control(action, scope).click();
  const tray = (action) => press(action, '#tray');
  async function check(step, day, cash) {
    await page.locator('#game[data-step="' + step + '"]').waitFor();
    assert.equal(await page.locator('#day').textContent(), 'Day ' + day);
    assert.equal(await page.locator('#cash').textContent(), cash);
    assert.equal(await page.locator('#notice').isVisible(), false);
  }

  await page.goto(url + 'classic.html');
  await check('wreck', 0, '0');
  await press('salvage', mobile ? '#tray' : '#points');
  await check('fit', 0, '0');
  if (mobile) {
    await press('auto');
  } else {
    await press('rotate:0');
    await press('fit:0');
    await control('fit:0').locator('css=:scope:disabled').waitFor();
    await page.reload();
    await check('fit', 0, '0');
    assert.ok(await control('fit:0').isDisabled());
    await press('rotate:1');
    await press('rotate:1');
    await press('fit:1');
  }
  await press('remove');
  const finish = mobile ? 'charcoal' : 'oak';
  await press('paint:' + finish);
  await page.locator('#sheet button[data-do="paint:' + finish + '"][aria-pressed=true]').waitFor();
  await press('build');
  await check('place', 0, '0');
  await press(mobile ? 'place:E2' : 'place:A1', mobile ? '#tray' : '#points');
  await check('repair', 0, '50k');
  await page.reload();
  await check('repair', 0, '50k');
  await press('ledger', 'header');
  assert.equal(await page.locator('#sheet .entry').count(), 2); // One sale plus total.
  assert.match(await page.locator('#sheet').textContent(), mobile ? /Mai/ : /Linh/);
  await press('close');
  await press('decorate', 'header');
  await press('rug:lagoon');
  await page.locator('#sheet button[data-do="rug:lagoon"][aria-pressed=true]').waitFor();
  await press('plant');
  await control('plant').filter({ hasText: 'Remove palm' }).waitFor();
  await page.reload();
  await check('repair', 0, '50k');
  await press('decorate', 'header');
  assert.equal(await control('rug:lagoon').getAttribute('aria-pressed'), 'true');
  assert.match(await control('plant').textContent(), /Remove palm/);
  await press('close');
  await tray(mobile ? 'repair:router' : 'repair:roof');
  await check('visits', 1, '0');
  await tray('serve');
  await check('repair', 1, '100k');
  await tray(mobile ? 'repair:roof' : 'repair:router');
  await check('swap', 2, '50k');
  await tray(mobile ? 'seat:Mai' : 'seat:Linh');
  await check('invest', 3, '450k');
  await tray('market');
  await press('quote:save');
  await press('market');
  await check('invest', 3, '450k');
  const item = mobile ? 'booth' : 'desk';
  await press('quote:' + item);
  await press('invest:' + item);

  // The authored first week has walk-ins on odd days and calls on even days.
  const balances = mobile
    ? ['50k', '170k', '510k', '630k', '970k', '1,090k']
    : ['150k', '420k', '540k', '810k', '930k', '1,200k'];
  for (let day = 3; day <= 7; day++) {
    await check('shift', day, balances[day - 3]);
    if (day === 3 && !mobile) {
      await press('cell:C1');
      await press('cell:A2');
      await page.locator('#sheet [role=status]').filter({ hasText: 'blocks' }).waitFor();
      assert.ok(await control('undo').isDisabled());
      await press('cell:B1');
      await press('cell:E1');
      await control('cell:E1').filter({ hasText: 'Max' }).waitFor();
      await press('undo');
      await control('cell:B1').filter({ hasText: 'Max' }).waitFor();
      await press('hint');
      await page.locator('#sheet [role=status]').filter({ hasText: 'E1' }).waitFor();
      await press('cell:E1');
      await control('cell:E1').filter({ hasText: 'Max' }).waitFor();
      await press('open');
    } else if (day === 3) {
      await press('open');
      await press('settle'); // An imperfect shift still pays.
    } else {
      await press('assist');
      await page.locator('#sheet button[data-do=assist]:disabled').waitFor();
      await press('open');
    }
    await check('recap', day, balances[day - 2]);
    if (day === 4) {
      await page.reload();
      await check('recap', day, balances[day - 2]);
    }
    await tray('next');
  }

  await check('final', 7, balances.at(-1));
  assert.match(await page.locator('#sheet').textContent(), /3 \/ 3/);
  await press('restart');
  await press('close');
  await check('final', 7, balances.at(-1));
  await tray('summary');
  await press('restart');
  await press('reset');
  await check('wreck', 0, '0');
  await page.reload();
  await check('wreck', 0, '0');
}

test('playable chapter', async (t) => {
  const url = await serve(t);
  for (const path of ['/', '/play']) {
    const response = await fetch(new URL(path, url), { redirect: 'manual' });
    assert.equal(response.headers.get('location'), '/play/');
  }
  for (const path of ['/admin', '/api/health', '/play/missing.mjs', '/play/../index.html']) {
    assert.equal((await fetch(new URL(path, url))).status, 404);
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  t.after(() => browser.close());
  await t.test('desktop, manual fit, window, roof, desk and undo', (t) => run(t, browser, url, false));
  await t.test('touch, auto-fit, entrance, router and booth', (t) => run(t, browser, url, true));
});
