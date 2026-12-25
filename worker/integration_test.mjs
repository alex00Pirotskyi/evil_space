import assert from 'node:assert/strict';
import { createHash, pbkdf2Sync, randomBytes, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isBookableServiceDay, serviceDateKey, serviceDayForOffset } from './booking_rules.js';
import { buildSeo } from '../tool/build_seo.mjs';
import { landingPages, SEO_ORIGIN } from '../seo/pages.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wranglerVersion = readFileSync(
  path.join(repoRoot, 'tool', 'wrangler_version.txt'),
  'utf8',
).trim();
const npxInvocation = resolveNpxInvocation();
const persistDir = path.join(repoRoot, '.wrangler', 'integration-test');
const testAssetsDir = path.join(persistDir, 'assets');
const officeScripts = ['office.js', 'office_inventory.js', 'office_products.js', 'office_manager.js'];
const port = 8794;
const baseUrl = `http://127.0.0.1:${port}`;
const adminEmail = `ci-${randomBytes(6).toString('hex')}@example.invalid`;
const reviewAdminEmail = `review-${randomBytes(6).toString('hex')}@example.invalid`;
const presetAdminEmail = `preset-${randomBytes(6).toString('hex')}@example.invalid`;
const presetAdminLogin = `barista-${randomBytes(4).toString('hex')}`;
const adminPassword = randomBytes(24).toString('base64url');
const testSuperPassword = randomBytes(24).toString('base64url');
const reviewApprovalToken = randomBytes(32).toString('base64url');
const testPaymentAccount = String(randomInt(1000000000, 10000000000));
const liveCustomerToken = randomBytes(32).toString('base64url');
const otherCustomerToken = randomBytes(32).toString('base64url');
let dev = null;
let devOutput = '';

try {
  assert.match(wranglerVersion, /^4\.\d+\.\d+$/);
  await removePathWithRetry(persistDir, { required: true });
  mkdirSync(testAssetsDir, { recursive: true });
  writeFileSync(
    path.join(testAssetsDir, 'index.html'),
    readFileSync(path.join(repoRoot, 'web', 'index.html'), 'utf8'),
  );
  for (const asset of ['office.html', ...officeScripts, 'office.css', 'office-logo.svg', 'client_device.js']) {
    writeFileSync(path.join(testAssetsDir, asset), readFileSync(path.join(repoRoot, 'web', asset)));
  }
  await buildSeo(testAssetsDir);

  console.log('Integration: applying clean local D1 migrations');
  await runWrangler([
    'd1',
    'migrations',
    'apply',
    'evil-space',
    '--local',
    '--persist-to',
    persistDir,
  ]);

  console.log('Integration: seeding admin fixtures');
  await seedAdmins();

  console.log('Integration: starting local Worker');
  dev = startDev();
  await waitForServer();

  console.log('Integration: running API flow');
  const office = await fetch(baseUrl + '/admin');
  assert.equal(office.status, 200);
  assert.match(office.headers.get('cache-control') || '', /no-store/);
  assert.match(await office.text(), /office\.js/);
  for (const script of officeScripts) {
    const response = await fetch(baseUrl + '/' + script);
    assert.equal(response.status, 200, script);
    assert.match(response.headers.get('content-type') || '', /javascript/, script);
    assert.equal(await response.text(), readFileSync(path.join(repoRoot, 'web', script), 'utf8'), script);
  }
  assert.match(await (await fetch(baseUrl + '/admin?classic=1')).text(), /flutter_bootstrap/);
  await runFlow();
  console.log('Integration: checking root-only search routes');
  await runSeoFlow();
  console.log('Worker integration flow passed.');
} finally {
  await stopDev();
  await removePathWithRetry(persistDir);
}

function resolveNpxInvocation() {
  // CI installs the pinned CLI before running tests, so npm download time is
  // never charged against the local database operation's timeout.
  const cli = process.env.WRANGLER_CLI_PATH;
  if (cli) {
    if (!existsSync(cli)) throw new Error('WRANGLER_CLI_PATH does not exist: ' + cli);
    return { executable: process.execPath, prefixArgs: [cli], direct: true };
  }
  if (process.platform !== 'win32') {
    return { executable: 'npx', prefixArgs: [] };
  }

  const searchDirs = new Set([
    path.dirname(process.execPath),
    ...(process.env.PATH ?? '')
      .split(path.delimiter)
      .map((entry) => entry.trim().replace(/^"|"$/g, ''))
      .filter(Boolean),
  ]);
  for (const directory of searchDirs) {
    const cli = path.join(directory, 'node_modules', 'npm', 'bin', 'npx-cli.js');
    if (existsSync(cli)) {
      return { executable: process.execPath, prefixArgs: [cli] };
    }
  }

  throw new Error(
    'Could not locate npm npx-cli.js on Windows. Reinstall Node.js with npm or add the Node.js directory to PATH.',
  );
}

function wranglerArgs(args) {
  if (npxInvocation.direct) return [...npxInvocation.prefixArgs, ...args];
  return [
    ...npxInvocation.prefixArgs,
    '--yes',
    `wrangler@${wranglerVersion}`,
    ...args,
  ];
}

async function runWrangler(args, { timeoutMs = 240000 } = {}) {
  console.log('Integration: Wrangler ' + args.slice(0, 3).join(' '));
  const result = await runProcess(
    npxInvocation.executable,
    wranglerArgs(args),
    {
      timeoutMs,
      input: 'y\n',
      echo: true,
    },
  );
  if (result.code !== 0) {
    throw new Error(
      `Wrangler failed (${result.code}): ${args.join(' ')}\n${result.output}`,
    );
  }
  return result.output;
}

function runProcess(
  executable,
  args,
  { timeoutMs, input = '', echo = false } = {},
) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd: repoRoot,
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        CI: 'true',
        WRANGLER_SEND_METRICS: 'false',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let output = '';
    let settled = false;
    let timer = null;

    const collect = (chunk) => {
      const text = chunk.toString();
      output += text;
      if (echo) process.stdout.write(text);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);

    const finish = (callback) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      callback();
    };

    child.on('error', (error) => {
      finish(() => reject(error));
    });
    child.on('exit', (code, signal) => {
      finish(() => resolve({ code: code ?? (signal ? 1 : 0), output }));
    });

    if (input) child.stdin.end(input);
    else child.stdin.end();

    if (timeoutMs != null) {
      timer = setTimeout(() => {
        if (settled) return;
        killProcessTree(child);
        finish(() =>
          reject(
            new Error(
              `${executable} ${args.join(' ')} timed out after ${timeoutMs} ms.\n${output}`,
            ),
          ),
        );
      }, timeoutMs);
    }
  });
}

async function seedAdmins() {
  const now = Math.floor(Date.now() / 1000);
  const salt = randomBytes(16);
  const saltBase64 = salt.toString('base64');
  const passwordHash = pbkdf2Sync(
    adminPassword,
    salt,
    50000,
    32,
    'sha256',
  ).toString('base64');
  const reviewHash = createHash('sha256')
    .update(reviewApprovalToken)
    .digest('base64url');

  const sql = `
    INSERT INTO visits (id, name, kind, amount, created_at, booking_request_id)
      VALUES (9100, 'Legacy reservation', 'day', 150000, ${now}, 9100);
    INSERT INTO booking_requests (id, name, contact_type, contact_value, status, created_at, accepted_visit_id)
      VALUES (9100, 'Legacy reservation', 'telegram', '@legacy', 'accepted', ${now}, 9100);
    INSERT INTO customers (id, name, created_at, updated_at)
      VALUES (9001, 'Live checkout customer', ${now}, ${now}),
             (9002, 'Other checkout customer', ${now}, ${now});
    INSERT INTO customer_sessions (customer_id, token_hash, created_at, expires_at, last_seen_at)
      VALUES (9001, ${sqlString(createHash('sha256').update(liveCustomerToken).digest('base64url'))}, ${now}, ${now + 3600}, ${now}),
             (9002, ${sqlString(createHash('sha256').update(otherCustomerToken).digest('base64url'))}, ${now}, ${now + 3600}, ${now});
    INSERT INTO marketing_promotions (id, promo_key, name, discount_type, discount_value,
      distribution_type, max_total_uses, created_at, created_by_email)
      VALUES (9101, 'LIVE10', 'Ten thousand off', 'fixed_vnd', 10000, 'manual', NULL, ${now}, 'test'),
             (9102, 'LIVE20', 'Twenty thousand off', 'fixed_vnd', 20000, 'manual', NULL, ${now}, 'test'),
             (9103, 'LIVE_LIMIT', 'Limited campaign', 'fixed_vnd', 5000, 'manual', 1, ${now}, 'test');
    INSERT INTO marketing_promotion_groups (promotion_id, group_key)
      VALUES (9101, 'beverages'), (9102, 'beverages'), (9103, 'beverages');
    INSERT INTO customer_promo_grants (id, customer_id, promotion_id, granted_uses, granted_at)
      VALUES (9201, 9001, 9101, 1, ${now}), (9202, 9001, 9102, 1, ${now}),
             (9203, 9001, 9103, 1, ${now}), (9204, 9002, 9103, 1, ${now});
    CREATE TRIGGER test_cart_insert_failure BEFORE INSERT ON menu_order_items
      WHEN NEW.quantity = 19 BEGIN SELECT RAISE(ABORT, 'forced test insert failure'); END;
    DELETE FROM admins WHERE email IN (${sqlString(adminEmail)}, ${sqlString(reviewAdminEmail)});
    INSERT INTO admins
      (email, password_hash, password_salt, status, approval_token_hash,
       approval_expires_at, created_at, approved_at)
    VALUES
      (${sqlString(adminEmail)}, ${sqlString(passwordHash)}, ${sqlString(saltBase64)},
       'approved', NULL, NULL, ${now}, ${now});
    INSERT INTO admins
      (email, password_hash, password_salt, status, approval_token_hash,
       approval_expires_at, created_at, approved_at)
    VALUES
      (${sqlString(reviewAdminEmail)}, ${sqlString(passwordHash)}, ${sqlString(saltBase64)},
       'pending', ${sqlString(reviewHash)}, ${now + 3600}, ${now}, NULL);
  `;
  const seedFile = path.join(persistDir, 'admin-seed.sql');
  writeFileSync(seedFile, sql, 'utf8');

  await runWrangler([
    'd1',
    'execute',
    'evil-space',
    '--local',
    '--persist-to',
    persistDir,
    '--file',
    seedFile,
  ]);
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function startDev() {
  const child = spawn(
    npxInvocation.executable,
    wranglerArgs([
      'dev',
      '--local',
      '--assets',
      testAssetsDir,
      '--persist-to',
      persistDir,
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--var',
      `VIETQR_ACCOUNT_NUMBER:${testPaymentAccount}`,
      '--var',
      `SUPER_ADMIN_PASSWORD:${testSuperPassword}`,
      '--var',
      'EVIL_SPACE_DISABLE_STATUS_CACHE:1',
      // Keep the comprehensive legacy checkout regression exercising every
      // existing option type, even when production opts into size-only orders.
      '--var',
      'EVIL_SPACE_SIMPLE_MENU:0',
      '--log-level',
      'warn',
    ]),
    {
      cwd: repoRoot,
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        CI: 'true',
        WRANGLER_SEND_METRICS: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  const collect = (chunk) => {
    const text = chunk.toString();
    devOutput += text;
    process.stdout.write(text);
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  return child;
}

async function waitForServer() {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (dev?.exitCode !== null) {
      throw new Error(`Wrangler dev exited early.\n${devOutput}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/health`, {
        signal: AbortSignal.timeout(1000),
      });
      if (response.status === 200) return;
    } catch {}
    await delay(200);
  }
  throw new Error(`Wrangler dev did not become ready.\n${devOutput}`);
}

async function runSeoFlow() {
  const root = await http('/');
  assert.equal(root.status, 200);
  const rootHtml = await root.text();
  assert.match(rootHtml, /<title>Evil Space \| Coworking Space in Nha Trang<\/title>/);
  for (const page of landingPages) {
    assert.ok(rootHtml.includes('href="' + page.path + '"'));
    assert.ok(rootHtml.includes('hreflang="' + page.lang + '"'));
  }

  for (const page of landingPages) {
    const response = await http(page.path);
    assert.equal(response.status, 200, 'SEO guide GET failed: ' + page.path);
    assert.match(response.headers.get('content-type') ?? '', /text\/html/);
    const html = await response.text();
    assert.ok(html.includes('<html lang="' + page.lang + '">'));
    assert.ok(html.includes('<h1 id="main-title">' + page.heading + '</h1>'));
    assert.ok(html.includes('href="' + SEO_ORIGIN + page.path + '"'));
    assert.ok(!html.includes('flutter_bootstrap.js'));

    for (const alias of [page.path.slice(0, -1), page.path + 'index.html']) {
      const redirect = await fetch(baseUrl + alias, {redirect: 'manual'});
      assert.equal(redirect.status, 301);
      assert.equal(new URL(redirect.headers.get('location')).pathname, page.path);
    }
    const head = await fetch(baseUrl + page.path, {method: 'HEAD'});
    assert.equal(head.status, 200);
  }

  for (const lang of ['en', 'ru', 'vi']) {
    for (const slug of ['/', '/pricing/', '/visit/']) {
      const redirect = await fetch(`${baseUrl}/${lang}${slug}`, { redirect: 'manual' });
      assert.equal(redirect.status, 301);
      assert.equal(new URL(redirect.headers.get('location')).pathname, '/');
    }
    const unknown = await http(`/${lang}/this-page-does-not-exist`);
    assert.equal(unknown.status, 404);
  }

  const robots = await http('/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /Sitemap: https:\/\/evils\.space\/sitemap\.xml/);
  const sitemap = await http('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.deepEqual([...((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g))].map((m) => m[1]),
    [SEO_ORIGIN + '/', ...landingPages.map(page => SEO_ORIGIN + page.path)]);
  const css = await http('/seo/site.css');
  assert.equal(css.status, 200);
  assert.ok((await css.text()).includes('--paper:#f2f0e8'));
  const admin = await http('/admin');
  assert.equal(admin.headers.get('x-robots-tag'), 'noindex, follow');
}

async function runFlow() {
  let response = await http('/api/public/not-a-route');
  assert.equal(response.status, 404);

  response = await http('/api/admin/operations');
  assert.equal(response.status, 401);
  response = await http('/api/admin/income');
  assert.equal(response.status, 401);

  response = await jsonRequest('/api/admin/login', {
    email: adminEmail,
    password: adminPassword,
  });
  assert.equal(response.status, 200);
  const setCookie = response.headers.get('set-cookie');
  assert.ok(setCookie?.includes('__Host-evil_admin_session='));
  const cookie = setCookie.split(';', 1)[0];

  response = await http('/api/admin/session', {
    headers: { Cookie: cookie },
  });
  assert.equal(response.status, 200);
  let payload = await response.json();
  assert.equal(payload.authenticated, true);
  assert.equal(payload.email, adminEmail);
  assert.equal(payload.mustChangePassword, false);
  response = await http('/api/admin/income', {headers:{Cookie:cookie}});
  assert.equal(response.status,403,'Legacy income controls still require owner access');
  response = await jsonRequest('/api/admin/office/unlock',{password:testSuperPassword},{Cookie:cookie});
  assert.equal(response.status,200,'Owner can unlock this session');
  for(const [action,params] of [
    ['manager',{}],['staff-finance',{}],['today',{}],['clients',{}],['coverage',{}],['passes',{}],['finance',{}],['stock',{}],['inventory-items',{}],['campaigns',{}],['settings',{}]
  ]){
    const response=await jsonRequest('/api/admin/office/'+action,params,{Cookie:cookie});
    assert.equal(response.status,200,'D1 office endpoint '+action+' · '+(await response.text()).slice(0,80));
  }

  const officePost = async (action, body = {}) => {
    const result = await jsonRequest('/api/admin/office/' + action, body, {Cookie: cookie});
    assert.equal(result.status, 200, 'Inventory · ' + action);
    return result.json();
  };
  const recipients = await officePost('inventory-recipients');
  assert.deepEqual(recipients.recipients, [], 'No Telegram recipients in the clean local database');
  await officePost('inventory-new', {name: 'Matcha', nonce: 'new-matcha'});
  const inventory = async () => (await officePost('inventory-items')).items;
  const opening = await inventory();
  assert.ok(opening.some(i => i.name === 'Matcha' && i.onHand === 0));
  assert.ok(opening.every(i => i.onHand === 0));
  const purchase = {
    nonce: 'restock',
    lines: [
      {item: 1, before: 0, change: 3, unitPrice: 45000},
      {item: 5, before: 0, change: 2, amount: 60000},
    ],
  };
  await officePost('inventory-save', purchase);
  assert.equal((await officePost('inventory-save', purchase)).replayed, true);
  assert.equal((await inventory()).filter(i => i.onHand === 0).length, opening.length - 2);
  assert.equal((await officePost('finance')).purchases, 195000);
  await officePost('inventory-save', {
    nonce: 'used-supplies',
    lines: [{item: 1, before: 3, change: -1}, {item: 5, before: 2, change: -2}],
  });
  const after = await inventory();
  assert.equal(after.find(i => i.id === 1).onHand, 2);
  assert.equal(after.filter(i => i.onHand === 0).length, opening.length - 1);
  assert.equal((await officePost('finance')).purchases, 195000);
  await officePost('void-stock', {table: 'stock_receipts', id: 'inv:restock:1', reason: 'Integration test'});
  assert.equal((await officePost('finance')).purchases, 60000);
  assert.ok((await inventory()).every(i => i.onHand === 0));
  console.log('Integration: automatic zero balances, unit and total pricing, usage and correction passed');

  response = await jsonRequest('/api/admin/admins/preset', {
    email: presetAdminEmail,
    superPassword: testSuperPassword,
  }, {Cookie: cookie});
  assert.equal(response.status, 201);
  payload = await response.json();
  assert.equal(payload.email, presetAdminEmail);
  assert.equal(payload.mustChangePassword, true);
  const temporaryPassword = payload.temporaryPassword;
  assert.ok(temporaryPassword.length >= 12);

  response = await http('/api/admin/admins', {headers: {Cookie: cookie}});
  assert.equal(response.status, 200);
  payload = await response.json();
  const presetAccount = payload.admins.find((admin) => admin.email === presetAdminEmail);
  assert.equal(presetAccount?.status, 'approved');
  assert.equal(presetAccount?.must_change_password, 1);

  response = await jsonRequest('/api/admin/login', {
    email: presetAdminEmail,
    password: temporaryPassword,
  });
  assert.equal(response.status, 200);
  let presetCookie = response.headers.get('set-cookie').split(';', 1)[0];

  response = await http('/api/admin/session', {headers: {Cookie: presetCookie}});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.mustChangePassword, true);

  response = await http('/api/admin/operations', {headers: {Cookie: presetCookie}});
  assert.equal(response.status, 401, 'preset account cannot access the dashboard before changing its password');

  const oldPresetCookie = presetCookie;
  response = await jsonRequest('/api/admin/password/change', {
    password: '7',
  }, {Cookie: presetCookie});
  assert.equal(response.status, 200, 'a single-character password is allowed');
  assert.equal((await response.json()).mustChangePassword, false);
  presetCookie = response.headers.get('set-cookie').split(';', 1)[0];

  response = await http('/api/admin/session', {headers: {Cookie: presetCookie}});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.mustChangePassword, false);

  response = await http('/api/admin/session', {headers: {Cookie: oldPresetCookie}});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).authenticated, false, 'password change revokes the temporary-password session');

  response = await jsonRequest('/api/admin/admins/preset', {
    login: `bad-temp-${randomBytes(4).toString('hex')}`,
    temporaryPassword: 'x'.repeat(201),
    superPassword: testSuperPassword,
  }, {Cookie: cookie});
  assert.equal(response.status, 400, 'custom temporary passwords are limited to 200 characters');

  const usernameTemporaryPassword = `Barista-${randomBytes(8).toString('hex')}!`;
  response = await jsonRequest('/api/admin/admins/preset', {
    login: presetAdminLogin,
    temporaryPassword: usernameTemporaryPassword,
    superPassword: testSuperPassword,
  }, {Cookie: cookie});
  assert.equal(response.status, 201, await response.clone().text());
  payload = await response.json();
  assert.equal(payload.login, presetAdminLogin);
  assert.equal(payload.email, presetAdminLogin);
  assert.equal(payload.temporaryPassword, usernameTemporaryPassword);

  response = await jsonRequest('/api/admin/login', {
    login: presetAdminLogin,
    password: usernameTemporaryPassword,
  });
  assert.equal(response.status, 200, await response.clone().text());
  payload = await response.json();
  assert.equal(payload.login, presetAdminLogin);
  assert.equal(payload.mustChangePassword, true);
  const usernameCookie = response.headers.get('set-cookie').split(';', 1)[0];

  response = await http('/api/admin/session', {headers: {Cookie: usernameCookie}});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.login, presetAdminLogin);
  assert.equal(payload.mustChangePassword, true);

  response = await jsonRequest('/api/admin/delete', {
    login: presetAdminLogin,
    superPassword: testSuperPassword,
  }, {Cookie: cookie});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.login, presetAdminLogin);

  response = await jsonRequest('/api/admin/login', {
    email: presetAdminEmail,
    password: temporaryPassword,
  });
  assert.equal(response.status, 401, 'temporary password is invalid after the first password change');

  response = await jsonRequest('/api/admin/login', {
    email: presetAdminEmail,
    password: '7',
  });
  assert.equal(response.status, 200, 'single-character password can be used for later sign-ins');

  response = await jsonRequest('/api/admin/delete', {
    email: presetAdminEmail,
    superPassword: testSuperPassword,
  }, {Cookie: cookie});
  assert.equal(response.status, 200);
  console.log('Integration: preset admin creation, forced first password change and one-character password passed');

  response = await jsonRequest(
    '/api/admin/menu/upload',
    {
      version: 1,
      groups: [
        {
          id: 'beverages',
          name: 'Beverages',
          items: [
            {
              id: 'cola',
              name: 'Cola',
              priceVnd: 30000,
              description: null,
            },
            {
              id: 'americano',
              name: 'Americano',
              priceVnd: 45000,
              description: null,
              options: [
                {
                  id: 'size',
                  type: 'single',
                  name: { en: 'Size', ru: 'Размер', vi: 'Kích cỡ' },
                  required: true,
                  default: 'small',
                  values: [
                    {
                      id: 'small',
                      name: { en: '0.2 L', ru: '0.2 л', vi: '0.2 L' },
                      priceDeltaVnd: 0,
                    },
                    {
                      id: 'large',
                      name: { en: '0.3 L', ru: '0.3 л', vi: '0.3 L' },
                      priceDeltaVnd: 15000,
                    },
                  ],
                },
                {
                  id: 'strength',
                  type: 'dots',
                  name: { en: 'Strength', ru: 'Крепость', vi: 'Độ đậm' },
                  min: 1,
                  max: 3,
                  default: 1,
                  pricePerStepVnd: 20000,
                },
                {
                  id: 'extras',
                  type: 'multiple',
                  name: { en: 'Extras', ru: 'Добавки', vi: 'Thêm' },
                  values: [
                    {
                      id: 'milk',
                      name: { en: 'Milk', ru: 'Молоко', vi: 'Sữa' },
                      priceDeltaVnd: 5000,
                    },
                  ],
                },
              ],
            },
          ],
        },
        {id: 'snacks', name: 'Snacks', items: [{id: 'cookie', name: 'Cookie', priceVnd: 35000}]},
      ],
    },
    { Cookie: cookie },
  );
  assert.equal(response.status, 201);
  payload = await response.json();
  assert.equal(payload.snapshot.catalog.version, 1);
  assert.equal(payload.snapshot.catalog.groups[0].items[0].priceVnd, 30000);
  let expectedIncomeToday = await currentIncomeToday(cookie);
  assert.equal(expectedIncomeToday, 0, 'unpaid historic desk reservations are excluded');
  assert.equal(payload.snapshot.paymentConfigured, true);

  response = await http('/api/public/menu');
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.menu.groups[0].isDrink, true);
  assert.equal(payload.menu.groups[1].isDrink, false);
  assert.equal(payload.menu.groups[0].items[0].id, 'cola');
  assert.equal(payload.menu.groups[0].items[0].priceVnd, 30000);

  const americano = payload.menu.groups[0].items.find((item) => item.id === 'americano');
  assert.ok(americano);
  assert.equal(americano.options.length, 3);
  assert.equal(americano.options[0].name.ru, 'Размер');

  response = await jsonRequest('/api/public/menu/order', {
    items: [
      {
        itemId: 'americano',
        quantity: 1,
        options: {
          size: 'large',
          strength: 2,
          extras: ['milk'],
        },
      },
    ],
  });
  assert.equal(response.status, 201);
  const configuredOrder = (await response.json()).order;
  assert.equal(configuredOrder.amountVnd, 85000);
  assert.match(configuredOrder.itemName, /Americano/);
  assert.match(configuredOrder.itemName, /0\.3 L/);
  assert.match(configuredOrder.itemName, /Milk/);
  const confirmPath = '/api/admin/menu/order/confirm';
  const cashBody = {token:configuredOrder.token,checkoutRevision:configuredOrder.checkoutRevision,
    amountVnd:configuredOrder.amountVnd,method:'cash'};
  assert.equal(cashBody.checkoutRevision,0);
  assert.equal((await jsonRequest(confirmPath,cashBody)).status,401);
  assert.equal((await jsonRequest(confirmPath,cashBody,{Cookie:cookie,Origin:'https://other.invalid'})).status,403);
  assert.equal((await jsonRequest(confirmPath,{...cashBody,amountVnd:1},{Cookie:cookie})).status,409);
  assert.equal((await jsonRequest(confirmPath,{...cashBody,checkoutRevision:99},{Cookie:cookie})).status,409);
  assert.equal((await jsonRequest(confirmPath,{...cashBody,method:'invalid'},{Cookie:cookie})).status,400);
  assert.equal((await jsonRequest(confirmPath,cashBody,{Cookie:cookie})).status,200);
  assert.equal((await jsonRequest(confirmPath,cashBody,{Cookie:cookie})).status,200);
  assert.equal((await (await http('/api/public/menu/order?token='+configuredOrder.token)).json()).order.status,'paid');
  expectedIncomeToday += configuredOrder.amountVnd;
  assert.equal(await currentIncomeToday(cookie), expectedIncomeToday,
    'website-confirmed cash order is included in admin income exactly once');
  const qrCreated = await jsonRequest('/api/public/menu/order',{itemId:'cola'});
  assert.equal(qrCreated.status,201);
  const qrOrder = (await qrCreated.json()).order;
  const qrUpdated = await jsonRequest('/api/public/menu/order/update',{
    token:qrOrder.token,items:[{itemId:'cola',quantity:2}]});
  assert.equal(qrUpdated.status,200);
  const updatedQr = (await qrUpdated.json()).order;
  assert.equal(updatedQr.checkoutRevision,1);
  assert.equal((await jsonRequest(confirmPath,{token:qrOrder.token,checkoutRevision:0,
    amountVnd:qrOrder.amountVnd,method:'qr'},{Cookie:cookie})).status,409);
  const qrBody = {token:updatedQr.token,checkoutRevision:updatedQr.checkoutRevision,
    amountVnd:updatedQr.amountVnd,method:'qr'};
  assert.equal((await jsonRequest(confirmPath,qrBody,{Cookie:cookie})).status,200);
  assert.equal((await (await http('/api/public/menu/order?token='+updatedQr.token)).json()).order.status,'paid');
  expectedIncomeToday += updatedQr.amountVnd;
  assert.equal(await currentIncomeToday(cookie), expectedIncomeToday,
    'website-confirmed QR order is included in admin income exactly once');
  console.log('Integration: direct staff cash and QR confirmations passed');

  response = await http('/api/admin/income?days=7', {headers: {Cookie: cookie}});
  assert.equal(response.status, 200);
  let incomePayload = await response.json();
  let incomeReport = incomePayload.report;
  assert.equal(incomeReport.total, expectedIncomeToday);
  let cashTransaction = incomeReport.transactions.find(
    (transaction) => transaction.order_code === configuredOrder.orderCode,
  );
  let qrTransaction = incomeReport.transactions.find(
    (transaction) => transaction.order_code === updatedQr.orderCode,
  );
  assert.ok(cashTransaction);
  assert.ok(qrTransaction);
  assert.equal(cashTransaction.payment_method, 'cash');
  assert.equal(qrTransaction.payment_method, 'qr');
  assert.equal(incomeReport.cash, configuredOrder.amountVnd);
  assert.equal(incomeReport.qr, updatedQr.amountVnd);

  response = await jsonRequest('/api/admin/income/payment-method', {
    transactionType: 'menu_order',
    id: cashTransaction.id,
    paymentMethod: 'qr',
  }, {Cookie: cookie});
  assert.equal(response.status, 200);
  response = await http('/api/admin/income', {headers: {Cookie: cookie}});
  incomeReport = (await response.json()).report;
  cashTransaction = incomeReport.transactions.find(
    (transaction) => transaction.order_code === configuredOrder.orderCode,
  );
  assert.equal(cashTransaction.payment_method, 'qr');
  assert.equal(incomeReport.cash, 0);
  assert.equal(incomeReport.qr, expectedIncomeToday);

  response = await jsonRequest('/api/admin/income/payment-method', {
    transactionType: 'menu_order',
    id: cashTransaction.id,
    paymentMethod: 'cash',
  }, {Cookie: cookie});
  assert.equal(response.status, 200);

  response = await jsonRequest('/api/admin/income/delete', {
    transactionType: 'menu_order',
    id: cashTransaction.id,
  }, {Cookie: cookie});
  assert.equal(response.status, 200, await response.clone().text());
  expectedIncomeToday -= configuredOrder.amountVnd;
  assert.equal(await currentIncomeToday(cookie), expectedIncomeToday);
  response = await http('/api/admin/income', {headers: {Cookie: cookie}});
  incomeReport = (await response.json()).report;
  assert.ok(!incomeReport.transactions.some(
    (transaction) => transaction.order_code === configuredOrder.orderCode,
  ));
  assert.equal(incomeReport.total, expectedIncomeToday);
  assert.equal(
    (await (await http('/api/public/menu/order?token='+configuredOrder.token)).json()).order.status,
    'paid',
    'deleting a sales record does not rewrite the original payment status',
  );

  const passName = 'Income Test ' + randomBytes(4).toString('hex');
  response = await jsonRequest('/api/admin/day-pass', {
    name: passName,
    paymentMethod: 'cash',
  }, {Cookie: cookie});
  assert.equal(response.status, 201);
  payload = await response.json();
  const passVisit = payload.snapshot.today_visits.find((visit) => visit.name === passName);
  assert.ok(passVisit?.id);
  expectedIncomeToday += passVisit.amount;
  assert.equal(await currentIncomeToday(cookie), expectedIncomeToday);

  response = await http('/api/admin/income', {headers: {Cookie: cookie}});
  incomeReport = (await response.json()).report;
  let passTransaction = incomeReport.transactions.find(
    (transaction) => transaction.id === passVisit.id && transaction.transaction_type === 'visit',
  );
  assert.ok(passTransaction);
  assert.equal(passTransaction.payment_method, 'cash');

  response = await jsonRequest('/api/admin/income/payment-method', {
    transactionType: 'visit',
    id: passVisit.id,
    paymentMethod: 'qr',
  }, {Cookie: cookie});
  assert.equal(response.status, 200);
  response = await http('/api/admin/income', {headers: {Cookie: cookie}});
  incomeReport = (await response.json()).report;
  passTransaction = incomeReport.transactions.find(
    (transaction) => transaction.id === passVisit.id && transaction.transaction_type === 'visit',
  );
  assert.equal(passTransaction.payment_method, 'qr');

  response = await jsonRequest('/api/admin/income/delete', {
    transactionType: 'visit',
    id: passVisit.id,
  }, {Cookie: cookie});
  assert.equal(response.status, 200);
  expectedIncomeToday -= passVisit.amount;
  assert.equal(await currentIncomeToday(cookie), expectedIncomeToday);
  response = await jsonRequest('/api/admin/income/delete', {
    transactionType: 'visit',
    id: passVisit.id,
  }, {Cookie: cookie});
  assert.equal(response.status, 409);
  console.log('Integration: income date report, cash/QR correction, and individual soft deletion passed');

  const legacyIncomeBefore = await currentIncomeToday(cookie);
  response = await jsonRequest('/api/public/menu/order', {
    itemId: 'cola',
    priceVnd: 1,
  });
  assert.equal(response.status, 201);
  const menuOrder = (await response.json()).order;
  assert.equal(menuOrder.itemName, 'Cola');
  assert.equal(menuOrder.amountVnd, 30000);
  assert.match(menuOrder.paymentMessage, /^EVIL [A-Z2-9]{6}$/);
  assert.match(menuOrder.qrPayload, /5303704540530000/);
  assert.ok(typeof menuOrder.token === 'string' && menuOrder.token.length >= 32);

  response = await http(
    `/api/public/menu/order?token=${encodeURIComponent(menuOrder.token)}`,
  );
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.order.status, 'pending');
  assert.equal(payload.order.amountVnd, 30000);

  response = await http('/api/admin/menu', { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  payload = await response.json();
  const adminMenuOrder = payload.snapshot.orders.find(
    (row) => row.orderCode === menuOrder.orderCode,
  );
  assert.ok(adminMenuOrder?.id);

  response = await jsonRequest(
    '/api/admin/menu/order/paid',
    { id: adminMenuOrder.id },
    { Cookie: cookie },
  );
  assert.equal(response.status, 200);

  response = await http(
    `/api/public/menu/order?token=${encodeURIComponent(menuOrder.token)}`,
  );
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.order.status, 'paid');
  assert.equal(await currentIncomeToday(cookie), legacyIncomeBefore + menuOrder.amountVnd,
    'admin-marked legacy menu payment is included in income');
  const legacySalesResponse = await http('/api/admin/operations', {headers: {Cookie: cookie}});
  assert.equal(legacySalesResponse.status, 200);
  const legacySales = (await legacySalesResponse.json()).snapshot.menu_sales;
  const legacySale = legacySales.find((sale) => sale.order_code === menuOrder.orderCode);
  assert.ok(legacySale);
  assert.equal(legacySale.item_name, menuOrder.itemName);
  assert.equal(legacySale.amount_vnd, menuOrder.amountVnd);
  assert.equal(legacySale.items.length, 1);
  assert.equal(legacySale.items[0].item_name, 'Cola');
  assert.equal(legacySale.items[0].quantity, 1);

  await runLiveCartFlow(cookie);
  await runFreeDrinkFlow(cookie);

  response = await http('/api/public/status');
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.ok, true);
  assert.ok(Number(payload.status.todayPrice) > 0);
  assert.equal('occupied' in payload.status, false);
  assert.equal('total' in payload.status, false);

  // The production site is closed on weekends. This integration booking flow
  // needs both today and tomorrow to be open; deterministic weekday/weekend
  // coverage lives in booking_rules_test.mjs.
  const localToday = new Date(Date.now() + 7 * 3600000);
  const weekday = localToday.getUTCDay();
  if (weekday >= 1 && weekday <= 4 && localToday.getUTCHours() < 23) {
    const beforeHold = await currentIncomeToday(cookie);
    const contactValue = `@integration_${randomBytes(6).toString('hex')}`;
    response = await jsonRequest('/api/public/book', {
      name: 'Integration Test',
      contactType: 'telegram',
      contactValue,
      serviceDate: nhaTrangDateKey(),
      language: 'en',
    });
    assert.equal(response.status, 201);
    const booking = await response.json();
    assert.equal(booking.ok, true);
    assert.equal(booking.status, 'accepted');
    assert.ok(typeof booking.token === 'string' && booking.token.length >= 32);

    response = await http(
      `/api/public/booking?token=${encodeURIComponent(booking.token)}`,
    );
    assert.equal(response.status, 200);
    payload = await response.json();
    assert.equal(payload.status, 'accepted');

    response = await http('/api/admin/operations', {
      headers: { Cookie: cookie },
    });
    assert.equal(response.status, 200);
    payload = await response.json();
    const requestRow = payload.snapshot.booking_requests.find(
      (row) => row.contact_value === contactValue,
    );
    assert.ok(requestRow?.id);
    assert.equal(requestRow.amount_vnd, 0);
    assert.equal(await currentIncomeToday(cookie), beforeHold);

    response = await jsonRequest(
      '/api/admin/booking/accept',
      { id: requestRow.id },
      { Cookie: cookie },
    );
    assert.equal(response.status, 200);

    response = await http(
      `/api/public/booking?token=${encodeURIComponent(booking.token)}`,
    );
    assert.equal(response.status, 200);
    payload = await response.json();
    assert.equal(payload.status, 'accepted');

    await runBookingFlow(cookie, booking, requestRow.id, contactValue);

  } else {
    console.log('Integration: skipping two-day booking flow (weekend/Friday/after closing).');
  }
  // Exercise phone-only reservations even on Sundays, when only Monday is open.
  const now = Math.floor(Date.now() / 1000);
  const serviceDay = [0, 1].map(i => serviceDayForOffset(i, now))
    .find(day => isBookableServiceDay(day, now));
  if (serviceDay != null) {
    const profile = {contactType: 'phone', contactValue: '090 123 4567', serviceDate: serviceDateKey(serviceDay)};
    const beforeHold = await currentIncomeToday(cookie);
    response = await jsonRequest('/api/public/book', {...profile, contactValue: '123'});
    assert.equal(response.status, 400);
    response = await jsonRequest('/api/public/book', profile);
    assert.equal(response.status, 201);
    const hold = await response.json();
    assert.equal(hold.status, 'accepted');
    assert.equal(hold.amountVnd, 0);
    assert.equal(hold.serviceDate, profile.serviceDate);
    assert.equal('name' in hold, false);
    assert.equal(await currentIncomeToday(cookie), beforeHold);
    response = await jsonRequest('/api/public/book', {...profile, contactValue: '+84901234567'});
    assert.equal(response.status, 409);
    response = await jsonRequest('/api/public/booking/delete', {token: hold.token});
    assert.equal(response.status, 200);
  }
  const reviewToken = reviewApprovalToken;
  response = await http(
    `/api/admin/review?token=${encodeURIComponent(reviewToken)}`,
  );
  assert.equal(response.status, 200);
  let html = await response.text();
  assert.match(html, /APPROVE ADMIN/);
  assert.match(html, /REJECT ADMIN/);

  response = await http('/api/admin/decision', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Origin: baseUrl,
    },
    body: new URLSearchParams({ token: reviewToken, decision: 'reject' }),
  });
  assert.equal(response.status, 200);
  html = await response.text();
  assert.match(html, /Admin rejected/);

  response = await http('/api/admin/admins', {headers: {Cookie: cookie}});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.ok(payload.admins.some((admin) => admin.email === reviewAdminEmail));

  response = await jsonRequest('/api/admin/delete', {
    email: reviewAdminEmail,
    superPassword: 'incorrect-super-password',
  }, {Cookie: cookie});
  assert.equal(response.status, 403, 'admin deletion requires the super password');

  response = await jsonRequest('/api/admin/delete', {
    email: reviewAdminEmail,
    superPassword: testSuperPassword,
  }, {Cookie: cookie});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.email, reviewAdminEmail);
  assert.equal(payload.deletedSelf, false);

  response = await http('/api/admin/admins', {headers: {Cookie: cookie}});
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.ok(!payload.admins.some((admin) => admin.email === reviewAdminEmail));

  response = await http(
    `/api/admin/review?token=${encodeURIComponent(reviewToken)}`,
  );
  assert.equal(response.status, 404);

  response = await jsonRequest('/api/admin/logout', {}, { Cookie: cookie });
  assert.equal(response.status, 200);

  response = await http('/api/admin/session', {
    headers: { Cookie: cookie },
  });
  assert.equal(response.status, 200);
  payload = await response.json();
  assert.equal(payload.authenticated, false);
}

async function runBookingFlow(cookie, booking, bookingId, contactValue) {
  const adminHeaders = {Cookie: cookie};
  const snapshot = async () => {
    const response = await http('/api/admin/operations', {headers: adminHeaders});
    assert.equal(response.status, 200);
    return (await response.json()).snapshot;
  };
  const before = await snapshot();
  assert.ok(before.today_visits.some(v => v.name === 'Integration Test'));
  let response = await jsonRequest('/api/public/book', {
    name: 'Duplicate', contactType: 'telegram', contactValue,
    serviceDate: nhaTrangDateKey(),
  });
  assert.equal(response.status, 409);
  response = await jsonRequest('/api/admin/booking/cancel', {id: bookingId});
  assert.equal(response.status, 401);
  for (let i = 0; i < 2; i++) {
    response = await jsonRequest('/api/admin/booking/cancel', {id: bookingId}, adminHeaders);
    assert.equal(response.status, 200);
  }
  response = await http(`/api/public/booking?token=${encodeURIComponent(booking.token)}`);
  assert.equal((await response.json()).status, 'cancelled');
  const after = await snapshot();
  assert.equal(after.today_visits.length, before.today_visits.length - 1);

  async function sql(text) {
    const file = path.join(persistDir, 'booking-fixture.sql');
    writeFileSync(file, text);
    await runWrangler(['d1', 'execute', 'evil-space', '--local', '--persist-to', persistDir, '--file', file]);
  }
  // Tomorrow has one desk. Two simultaneous requests must reserve only one.
  await sql('UPDATE site_state SET total_desks = 1 WHERE id = 1;');
  const tomorrow = nhaTrangDateKey(1);
  const request = (contact) => jsonRequest('/api/public/book', {
    name: 'Tomorrow guest', contactType: 'phone', contactValue: contact,
    serviceDate: tomorrow, language: 'vi',
  });
  const results = await Promise.all([request('+84900001111'), request('+84900002222')]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  const winner = await results.find(r => r.status === 201).json();
  assert.equal(winner.status, 'accepted');
  assert.equal(winner.serviceDate, tomorrow);
  const cancel = await jsonRequest('/api/public/booking/delete', {token: winner.token});
  assert.equal(cancel.status, 200);
  const replacement = await request('+84900003333');
  assert.equal(replacement.status, 201);
  const replacementBooking = await replacement.json();
  response = await jsonRequest('/api/public/booking/delete', {token: replacementBooking.token});
  assert.equal(response.status, 200);
  response = await jsonRequest('/api/public/book', {
    name: 'Wrong day', contactType: 'phone', contactValue: '+84900004444',
    serviceDate: nhaTrangDateKey(2),
  });
  assert.equal(response.status, 400);
  // Concurrent duplicate contacts are rejected even when capacity is available.
  await sql('UPDATE site_state SET total_desks = 10 WHERE id = 1;');
  const duplicateResults = await Promise.all([request('+84900005555'), request('+84900005555')]);
  assert.deepEqual(duplicateResults.map(r => r.status).sort(), [201, 409]);
  const duplicateWinner = await duplicateResults.find(r => r.status === 201).json();
  await jsonRequest('/api/public/booking/delete', {token: duplicateWinner.token});
}

async function runLiveCartFlow(adminCookie) {
  const customerCookie = `__Host-evil_customer_session=${liveCustomerToken}`;
  const otherCookie = `__Host-evil_customer_session=${otherCustomerToken}`;
  const headers = {Cookie: customerCookie};
  const items = [{itemId: 'cola', quantity: 2}];
  const token = randomBytes(32).toString('base64url');
  async function post(endpoint, body, who = headers) {
    // Separate these fixtures from earlier legacy checkout scenarios. A fast
    // local run must not exhaust the six-creates-per-minute production limit.
    const testIp = who.Cookie === customerCookie ? '192.0.2.101'
      : who.Cookie === otherCookie ? '192.0.2.102' : '192.0.2.103';
    const response = await jsonRequest(`/api/public/menu/${endpoint}`, body,
      {...who, 'CF-Connecting-IP': testIp});
    const data = await response.json();
    return {response, data};
  }
  async function wallet(who = headers) {
    const response = await http('/api/public/account/promos', {headers: who});
    assert.equal(response.status, 200);
    return (await response.json()).promos;
  }
  async function grant(id) { return (await wallet()).find(p => p.id === id); }
  async function adminOrder(code) {
    const response = await http('/api/admin/menu', {headers: {Cookie: adminCookie}});
    return (await response.json()).snapshot.orders.find(o => o.orderCode === code);
  }
  let result = await post('order', {token, items, promoGrantId: 9201, amountVnd: 1});
  assert.equal(result.response.status, 201, JSON.stringify(result.data));
  const initial = result.data.order;
  assert.equal(initial.amountVnd, 50000);
  assert.equal(initial.expiresAt, 0);

  // Legacy pending payments and their promo reservation remain valid even
  // after their old deadline. No data migration or recreation is required.
  const tokenHash = createHash('sha256').update(token).digest('base64url');
  const legacyFile = path.join(persistDir, 'legacy-checkout-expiry.sql');
  writeFileSync(legacyFile, `
    UPDATE menu_orders SET expires_at = 1 WHERE public_token_hash = ${sqlString(tokenHash)};
    UPDATE promo_redemptions SET expires_at = 1 WHERE order_type = 'menu'
      AND order_id IN (SELECT id FROM menu_orders WHERE public_token_hash = ${sqlString(tokenHash)});
  `);
  await runWrangler(['d1', 'execute', 'evil-space', '--local', '--persist-to', persistDir, '--file', legacyFile]);
  const oldStatus = await http(`/api/public/menu/order?token=${encodeURIComponent(token)}`);
  assert.equal(oldStatus.status, 200);
  const oldOrder = (await oldStatus.json()).order;
  assert.equal(oldOrder.status, 'pending');
  assert.equal(oldOrder.expiresAt, 0);
  assert.equal((await grant(9201)).reservedUses, 1);

  // A lost create response/retry updates the same order and never reserves twice.
  result = await post('order', {token, items, promoGrantId: 9201});
  assert.equal(result.response.status, 200);
  assert.equal(result.data.order.orderCode, initial.orderCode);
  assert.equal((await grant(9201)).reservedUses, 1);

  result = await post('promos', {items, paymentToken: token});
  assert.ok(result.data.promos.some(p => p.grantId === 9201));
  result = await post('promos', {items});
  assert.ok(!result.data.promos.some(p => p.grantId === 9201));
  result = await post('promos', {items, paymentToken: token}, {Cookie: otherCookie});
  assert.ok(!result.data.promos.some(p => p.grantId === 9201));

  result = await post('order/update', {token, items: [{itemId: 'cola', quantity: 3}], promoGrantId: 9201});
  assert.equal(result.response.status, 200);
  assert.equal(result.data.order.amountVnd, 80000);
  assert.equal(result.data.order.paymentMessage, initial.paymentMessage);
  assert.notEqual(result.data.order.qrPayload, initial.qrPayload);
  assert.equal((await grant(9201)).reservedUses, 1);

  // Switching, removing and reapplying promos reuse the redemption row safely.
  result = await post('order/update', {token, items, promoGrantId: 9202});
  assert.equal(result.response.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.order.amountVnd, 40000);
  assert.equal((await grant(9201)).remainingUses, 1);
  assert.equal((await grant(9202)).reservedUses, 1);
  result = await post('order/update', {token, items});
  assert.equal(result.response.status, 200);
  assert.equal(result.data.order.amountVnd, 60000);
  assert.equal((await grant(9202)).remainingUses, 1);
  result = await post('order/update', {token, items, promoGrantId: 9201});
  assert.equal(result.response.status, 200);

  // Unavailable items, another customer's grant, and insert failures roll back
  // both the order snapshot and the previous promo reservation.
  result = await post('order/update', {token, items: [{itemId: 'missing', quantity: 1}], promoGrantId: 9202});
  assert.equal(result.response.status, 409);
  result = await post('order/update', {token, items, promoGrantId: 9201}, {Cookie: otherCookie});
  assert.equal(result.response.status, 403);
  result = await post('order/update', {token, items, promoGrantId: 9201}, {});
  assert.equal(result.response.status, 401);
  result = await post('order/update', {token, items: [{itemId: 'cola', quantity: 19}], promoGrantId: 9202});
  assert.equal(result.response.status, 500);
  assert.equal((await grant(9201)).reservedUses, 1);
  assert.equal((await grant(9202)).remainingUses, 1);
  const pending = await adminOrder(initial.orderCode);
  const cartIncomeBeforePayment = await currentIncomeToday(adminCookie);
  assert.equal(pending.amountVnd, 50000);
  assert.match(pending.itemName, /2 × Cola/);

  // Staff confirmation wins against later edits/cancellation. Repeated paid
  // confirmations consume exactly one use; no paid snapshot is overwritten.
  let stale = await jsonRequest('/api/admin/menu/order/paid', {id: pending.id, revision: 0}, {Cookie: adminCookie});
  assert.equal(stale.status, 409);
  let response = await jsonRequest('/api/admin/menu/order/paid', {id: pending.id, revision: pending.checkoutRevision}, {Cookie: adminCookie});
  assert.equal(response.status, 200);
  response = await jsonRequest('/api/admin/menu/order/paid', {id: pending.id, revision: pending.checkoutRevision}, {Cookie: adminCookie});
  assert.equal(response.status, 200);
  result = await post('order/update', {token, items: [{itemId: 'cola', quantity: 4}], promoGrantId: 9202});
  assert.equal(result.response.status, 409);
  result = await post('order/cancel', {token});
  assert.equal(result.response.status, 409);
  assert.equal((await grant(9201)).usedUses, 1);
  assert.equal((await grant(9201)).reservedUses, 0);
  const paid = await adminOrder(initial.orderCode);
  assert.equal(paid.status, 'paid');
  assert.equal(paid.amountVnd, 50000);
  assert.equal(await currentIncomeToday(adminCookie), cartIncomeBeforePayment + paid.amountVnd,
    'repeated confirmation adds the paid cart to income only once');
  assert.match(paid.itemName, /2 × Cola/);
  const salesResponse = await http('/api/admin/operations', {headers: {Cookie: adminCookie}});
  assert.equal(salesResponse.status, 200);
  const sales = (await salesResponse.json()).snapshot.menu_sales;
  const sale = sales.find((row) => row.order_code === initial.orderCode);
  assert.ok(sale, 'paid cart appears in admin sales history');
  assert.equal(sale.amount_vnd, paid.amountVnd);
  assert.equal(sale.payment_message, initial.paymentMessage);
  assert.equal(sale.items.length, 1);
  assert.equal(sale.items[0].item_name, 'Cola');
  assert.equal(sale.items[0].quantity, 2);
  assert.equal(sale.items[0].line_total_vnd, 60000);
  assert.equal(sale.promo_discount_vnd, 10000);

  const cancelToken = randomBytes(32).toString('base64url');
  result = await post('order', {token: cancelToken, items, promoGrantId: 9202});
  assert.equal(result.response.status, 201);
  const cancelled = await Promise.all([post('order/cancel', {token: cancelToken}), post('order/cancel', {token: cancelToken})]);
  assert.deepEqual(cancelled.map(r => r.response.status), [200, 200]);
  assert.equal((await adminOrder(result.data.order.orderCode)).status, 'cancelled');
  result = await post('order/cancel', {token: randomBytes(32).toString('base64url')});
  assert.equal(result.response.status, 404);
  assert.equal((await grant(9202)).reservedUses, 0);
  assert.equal((await grant(9202)).remainingUses, 1);
  result = await post('order/update', {token: cancelToken, items});
  assert.equal(result.response.status, 409);

  // A campaign with one remaining use may be reserved by only one order.
  const limited = await Promise.all([
    post('order', {items, promoGrantId: 9203}),
    post('order', {items, promoGrantId: 9204}, {Cookie: otherCookie}),
  ]);
  assert.deepEqual(limited.map(r => r.response.status).sort(), [201, 409]);
  const winner = limited.find(r => r.response.status === 201).data.order;
  const winnerCookie = winner.promoGrantId === 9203 ? headers : {Cookie: otherCookie};
  result = await post('order/update', {token: winner.token, items: [{itemId: 'cola', quantity: 3}],
    promoGrantId: winner.promoGrantId}, winnerCookie);
  assert.equal(result.response.status, 200); // Own reservation isn't the campaign cap.
  await post('order/cancel', {token: winner.token}, winnerCookie);

  // If the post-payment promo consumption was interrupted, wallet cleanup
  // repairs the paid reservation by status, without waiting for a deadline.
  const recoveryToken = randomBytes(32).toString('base64url');
  result = await post('order', {token: recoveryToken, items, promoGrantId: 9202});
  assert.equal(result.response.status, 201);
  const recoveryHash = createHash('sha256').update(recoveryToken).digest('base64url');
  const recoveryFile = path.join(persistDir, 'paid-promo-recovery.sql');
  writeFileSync(recoveryFile, `UPDATE menu_orders SET status = 'paid',
    paid_at = ${Math.floor(Date.now() / 1000)} WHERE public_token_hash = ${sqlString(recoveryHash)};`);
  await runWrangler(['d1', 'execute', 'evil-space', '--local', '--persist-to', persistDir, '--file', recoveryFile]);
  await Promise.all([wallet(), wallet()]);
  assert.equal((await grant(9202)).reservedUses, 0);
  assert.equal((await grant(9202)).usedUses, 1);

  // Deleting a configured line keeps the other variant and reprices the
  // existing payment; removing the final line cancels it.
  const variants = [
    {itemId: 'americano', quantity: 2, options: {extras: ['milk']}},
    {itemId: 'americano', quantity: 1, options: {extras: []}},
  ];
  result = await post('order', {items: variants});
  assert.equal(result.response.status, 201);
  const variantsOrder = result.data.order;
  assert.equal(variantsOrder.items.length, 2);
  assert.equal(variantsOrder.amountVnd, 145000);
  result = await post('order/update', {token: variantsOrder.token, items: [variants[1]]});
  assert.equal(result.response.status, 200);
  assert.equal(result.data.order.paymentMessage, variantsOrder.paymentMessage);
  assert.equal(result.data.order.items.length, 1);
  assert.equal(result.data.order.amountVnd, 45000);
  assert.deepEqual(result.data.order.items[0].selection.extras, []);
  const remainingOrder = await adminOrder(variantsOrder.orderCode);
  assert.equal(remainingOrder.amountVnd, 45000);
  assert.doesNotMatch(remainingOrder.itemName, /Milk/);
  result = await post('order/cancel', {token: variantsOrder.token});
  assert.equal(result.response.status, 200);
  assert.equal((await adminOrder(variantsOrder.orderCode)).status, 'cancelled');

  const snapshotResponse = await http('/api/admin/menu', {headers: {Cookie: adminCookie}});
  const allOrders = (await snapshotResponse.json()).snapshot.orders;
  assert.equal(allOrders.filter(o => o.orderCode === initial.orderCode).length, 1);
  console.log('Integration: live cart retry, repricing, promo switching, rollback and confirmation passed');
}

async function runFreeDrinkFlow(cookie) {
  const headers = {Cookie: cookie, 'CF-Connecting-IP': '192.0.2.121'};
  const guest = {'CF-Connecting-IP': '192.0.2.122'};
  const endpoint = '/api/admin/menu/free-drinks';
  const order = '/api/public/menu/order';
  const token = () => randomBytes(32).toString('base64url');
  const report = async () => {
    const r = await http('/api/admin/income?days=30', {headers});
    assert.equal(r.status, 200);
    return (await r.json()).report;
  };
  const before = await report();
  assert.equal(before.free_drink_count, 0);
  assert.equal(before.transactions.some(t => t.title === 'Legacy reservation'), false);
  const gift = {itemId: 'cola', quantity: 1, freeQuantity: 1, unitPriceVnd: 1};
  const free = {token: token(), items: [gift, gift]};
  assert.equal((await jsonRequest(endpoint, free)).status, 401);
  assert.equal((await jsonRequest(endpoint, free, {...headers, Origin: 'https://other.invalid'})).status, 403);
  assert.equal((await jsonRequest(endpoint, {token: token(), items: [{...gift, itemId: 'cookie'}]}, headers)).status, 400);
  assert.equal((await jsonRequest(endpoint, {token: token(), items: [{...gift, freeQuantity: 0}]}, headers)).status, 400);
  assert.equal((await jsonRequest(order, free, headers)).status, 400);
  for (let i = 0; i < 2; ++i) {
    const saved = await jsonRequest(endpoint, free, headers);
    assert.equal(saved.status, 200, await saved.clone().text());
    assert.equal((await saved.json()).menuValueVnd, 60000);
  }
  assert.equal((await jsonRequest(endpoint, {...free, items: [gift]}, headers)).status, 409);
  let stats = await report();
  assert.equal(stats.total, before.total);
  assert.equal(stats.transaction_count, before.transaction_count);
  assert.equal(stats.free_drink_count, 2);
  assert.equal(stats.free_drinks[0].recorded_by, adminEmail);
  assert.equal(stats.free_drinks[0].quantity, 2);
  assert.equal(stats.free_drink_value_vnd, 60000);
  assert.equal((await http(order + '?token=' + free.token)).status, 404);

  const mixed = {token: token(), items: [{...gift, quantity: 2}]};
  assert.equal((await jsonRequest(order, mixed, guest)).status, 401);
  for (const freeQuantity of [-1, 1.5, 2, '1']) {
    const invalid = {token: token(), items: [{...gift, freeQuantity}]};
    assert.equal((await jsonRequest(order + '/update', invalid, headers)).status, 400);
  }
  const created = await jsonRequest(order, mixed, headers);
  assert.equal(created.status, 201, await created.clone().text());
  const pending = (await created.json()).order;
  assert.equal(pending.amountVnd, 30000);
  assert.equal(pending.items[0].quantity, 2);
  assert.equal(pending.items[0].freeQuantity, 1);
  assert.equal(pending.items[0].lineTotalVnd, 30000);
  const plain = {token: mixed.token, items: [{itemId: 'cola', quantity: 1}]};
  assert.equal((await jsonRequest(order + '/update', plain, guest)).status, 401);
  const undo = (await (await jsonRequest(order + '/update', plain, headers)).json()).order;
  assert.equal(undo.checkoutRevision, pending.checkoutRevision + 1);
  const withSize = {...plain, items: [...plain.items,
    {...gift, itemId: 'americano', options: {size: 'large', strength: 1, extras: []}}]};
  const updated = (await (await jsonRequest(order + '/update', withSize, headers)).json()).order;
  const retry = (await (await jsonRequest(order + '/update', withSize, headers)).json()).order;
  assert.equal(updated.checkoutRevision, undo.checkoutRevision + 1);
  assert.equal(retry.checkoutRevision, updated.checkoutRevision);
  assert.equal(updated.amountVnd, 30000);
  assert.equal((await report()).free_drink_count, 2);
  const confirm = '/api/admin/menu/order/confirm';
  const exact = {token: mixed.token, method: 'cash', amountVnd: 30000, checkoutRevision: updated.checkoutRevision};
  assert.equal((await jsonRequest(confirm, {...exact, checkoutRevision: 0}, headers)).status, 409);
  for (let i = 0; i < 2; ++i) {
    assert.equal((await jsonRequest(confirm, exact, headers)).status, 200);
  }
  stats = await report();
  assert.equal(stats.total, before.total + 30000);
  assert.equal(stats.cash, before.cash + 30000);
  assert.equal(stats.free_drink_count, 3);
  assert.equal(stats.period_free_drink_count, 3);
  assert.equal(stats.period_free_drink_value_vnd, 120000);
  assert.equal(stats.free_drink_value_vnd, 120000);
  assert.match(stats.free_drinks.find(d => d.item_name === 'Americano').selection_summary, /0\.3 L/);
  const sale = stats.transactions.find(t => t.order_code === updated.orderCode);
  assert.equal(sale.items.length, 1);
  assert.equal(sale.items[0].quantity, 1);
  assert.equal((await jsonRequest('/api/admin/income/delete',
    {transactionType: 'menu_order', id: sale.id}, headers)).status, 200);
  const cancel = {...mixed, token: token()};
  assert.equal((await jsonRequest(order, cancel, headers)).status, 201);
  assert.equal((await jsonRequest(order + '/cancel', {token: cancel.token}, headers)).status, 200);
  stats = await report();
  assert.equal(stats.free_drink_count, 2);
  assert.equal(stats.total, before.total);
  console.log('Integration: admin-only free drinks, mixed checkout, sizes, retries, cancellation and deletion passed');
}

async function currentIncomeToday(cookie) {
  const response = await http('/api/admin/operations', {headers: {Cookie: cookie}});
  assert.equal(response.status, 200);
  const payload = await response.json();
  return Number(payload.snapshot?.income?.today ?? 0);
}

async function http(pathname, options = {}) {
  return fetch(`${baseUrl}${pathname}`, {
    ...options,
    signal: AbortSignal.timeout(10000),
  });
}

async function jsonRequest(pathname, body, headers = {}) {
  return http(pathname, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: baseUrl,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function removePathWithRetry(target, { required = false } = {}) {
  let lastError = null;
  const attempts = process.platform === 'win32' ? 30 : 5;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      rmSync(target, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 100,
      });
      return;
    } catch (error) {
      lastError = error;
      const code = String(error?.code ?? '');
      if (!['EPERM', 'EBUSY', 'ENOTEMPTY'].includes(code)) break;
      await delay(100 + attempt * 50);
    }
  }

  if (required && lastError) throw lastError;
  if (lastError) {
    console.warn(
      `Integration cleanup warning: could not remove ${target}: ${lastError.message ?? lastError}`,
    );
  }
}

function nhaTrangDateKey(offset = 0) {
  return new Date(Date.now() + 7 * 60 * 60 * 1000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}

async function stopDev() {
  if (!dev || dev.exitCode !== null) return;
  killProcessTree(dev);
  for (let attempt = 0; attempt < 30 && dev.exitCode === null; attempt += 1) {
    await delay(100);
  }
}

function killProcessTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      timeout: 10000,
    });
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {}
  }
}
