// Run with CHROME_PATH=/path/to/chromium node test/play/storage.cjs
const { strict: assert } = require('node:assert');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright-core');

test('the game saves once across reloads, competing tabs and interrupted writes', async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const body = readFileSync(join(__dirname, '../../web/play/core/store.mjs'));
  await context.route('**/*', (route) =>
    route.fulfill(
      route.request().url().endsWith('/store.mjs')
        ? { contentType: 'text/javascript', body }
        : { contentType: 'text/html', body: '<!doctype html>' },
    ),
  );

  async function open(page) {
    await page.goto('https://tycoon.test/play/');
    return page.evaluate(async () => {
      window.slot = await (await import('./store.mjs')).openStore();
      return slot.persistent;
    });
  }
  const load = (page) => page.evaluate(() => slot.load());
  const save = (page, revision, cash, id) =>
    page.evaluate(
      ([revision, cash, id]) => slot.commit(revision, { cash }, id).catch((e) => e.code || e.name),
      [revision, cash, id],
    );
  const a = await context.newPage();
  const b = await context.newPage();
  assert.equal(await open(a), true);
  assert.equal(await open(b), true);
  const empty = { revision: 0, state: null };
  assert.deepEqual(await load(a), empty);
  const sold = { revision: 1, state: { cash: 50 } };
  assert.deepEqual(await save(a, 0, 50, 'first'), sold);
  assert.deepEqual(await save(b, 0, 50, 'first'), sold);
  assert.equal(await save(b, 0, 100, 'first'), 'STALE');
  assert.equal(await save(b, 0, 100, 'other'), 'STALE');

  // Simulate a failure after both writes were queued. Neither should commit.
  await a.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function () {
      IDBObjectStore.prototype.add = add;
      throw new Error('Interrupted receipt write');
    };
  });
  assert.equal(await save(a, 1, 0, 'roof'), 'Error');
  assert.deepEqual(await load(b), sold);
  const paid = { revision: 2, state: { cash: 0 } };
  const race = await Promise.all([save(a, 1, 0, 'roof'), save(b, 1, 0, 'router')]);
  assert.deepEqual(
    race.filter((x) => x !== 'STALE'),
    [paid],
  );
  await open(a);
  assert.deepEqual(await load(a), paid);
  assert.equal(await save(a, 2, 50, 'first'), 'STALE');
  assert.deepEqual(
    await a.evaluate(
      () =>
        new Promise((resolve) => {
          const request = indexedDB.open('evil-space-tycoon');
          request.onsuccess = () => {
            const read = request.result.transaction('saves').objectStore('saves').get('previous');
            read.onsuccess = () => resolve(read.result);
            request.result.close();
          };
        }),
    ),
    sold,
  );

  const denied = await context.newPage();
  await denied.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  assert.equal(await open(denied), false);
  assert.deepEqual(await load(denied), empty);
  assert.deepEqual(await save(denied, 0, 50, 'first'), sold);
  assert.deepEqual(await save(denied, 0, 50, 'first'), sold);
  assert.equal(await save(denied, 0, 100, 'other'), 'STALE');
  assert.deepEqual(await load(denied), sold);
  assert.deepEqual(await load(a), paid);
});
