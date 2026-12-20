import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './office_fixture.mjs';
import { day, date, monthEnd, sqlDay } from '../worker/office_common.js';

test('session isolation, protected old paths, staff access and automatic expiry', async () => {
  const { db, call, request, unlock } = fixture();
  assert.equal((await request('clients', {}, { Cookie: '' })).status, 401);
  assert.equal((await request('finance')).status, 403);
  assert.equal((await request('unlock', { password: 'bad' })).status, 403);
  assert.equal(
    (await request('unlock', { password: 'bad' }, { Origin: 'https://other.invalid' })).status,
    403,
  );
  assert.equal((await request('/api/admin/income', null)).status, 403);
  assert.equal((await call('/api/admin/operations', null)).snapshot.income, undefined);
  await unlock();
  assert.equal((await call('finance')).cash, 0);
  await call('lock');
  assert.equal((await request('audit')).status, 403);
  await unlock();
  db.exec('UPDATE admin_sessions SET owner_until=1');
  assert.equal((await request('settings')).status, 403);
  db.exec("UPDATE admins SET office_roles='stock'");
  assert.equal((await request('clients')).status, 403);
  const stock = await call('stock');
  assert.equal(stock.items[0].price, undefined);
});
test('directory includes retained contacts, collisions, old names, unassigned bookings and archived clients', async () => {
  const { db, call, unlock } = fixture();
  for (let i = 0; i < 123; i++)
    db.prepare('INSERT INTO customers(name,phone) VALUES(?,?)').run(
      'Same',
      '055400' + String(i).padStart(4, '0'),
    );
  db.exec(
    "INSERT INTO booking_requests(name,contact_type,contact_value,status,created_at) VALUES('Guest','telegram','@old_guest','cancelled',1)",
  );
  assert.equal((await call('clients')).total, 124);
  assert.equal((await call('clients', { q: '+84554000000' })).rows[0].id, 1);
  const other = await call('client-save', { name: 'Same', phone: '+84554000000' });
  assert.deepEqual((await call('clients', { q: '0554000000' })).rows[0].duplicates, [1]);
  await unlock();
  const { counts } = await call('coverage');
  assert.equal(counts.bookings, counts.retained);
  assert.equal(counts.unresolved, 1);
  await call('link', { source: 1, target: other.id, distinct: true });
  assert.equal((await call('clients', { filter: 'review' })).total, 1);
  await call('link', { source: -1, target: other.id });
  assert.equal((await call('client', { id: other.id })).bookings.length, 1);
  await call('link', { source: -1, target: other.id, undo: true });
  await call('/api/admin/customers/update', { id: 1, name: 'New', phone: '0111222333' });
  assert.equal((await call('clients', { q: '0554000000' })).total, 2);
  await call('/api/admin/customers/delete', { id: 1 });
  assert.equal((await call('clients', { filter: 'archive' })).rows[0].id, 1);
  assert.equal(db.prepare('select count(*) n from customers').get().n, 124);
});
test('weekday walk-in, renewal, owner device evidence, idempotent issue, refund and capacity', async (t) => {
  const clock = Date.parse('2026-12-21T06:00:00Z');
  t.mock.method(Date, 'now', () => clock);
  const { db, request, call, unlock } = fixture();
  const book = await call('/api/public/book', {
    serviceDate: date(day()),
    name: '',
    contactType: 'phone',
    contactValue: '0912345678',
    device: {
      deviceId: 'example_device_12345',
      screenWidth: 390,
      screenHeight: 844,
      pixelRatio: 3,
      userAgent: 'Mobile',
      referrer: 'https://tester.com/private',
      secret: 'abc',
    },
  });
  assert.equal(book.amountVnd, 0);
  const p = (await call('clients')).rows[0];
  assert.equal((await call('client', { id: p.id })).devices.length, 0);
  await unlock();
  const info = (await call('client', { id: p.id })).devices[0];
  assert.equal(info.screenHeight, 844);
  assert.equal(info.secret, undefined);
  assert.equal(info.referrer, undefined);
  assert.equal((await call('finance')).cash, 0);
  const pass = {
    client: p.id,
    plan: 'coworking-month-drink',
    method: 'cash',
    price: 3000000,
    nonce: 'test1',
  };
  const first = await call('pass', pass);
  await call('pass', pass);
  const renewal = await call('pass', { ...pass, nonce: 'test2' });
  assert.equal(renewal.start, first.end);
  assert.equal((await call('passes')).rows.length, 2);
  assert.equal((await call('today')).arrivals.length, 0);
  const visit = { client: p.id, member: 1, plan: 'checkin', nonce: 'a' };
  await call('pass', visit);
  await call('pass', visit);
  assert.equal((await request('pass', { ...visit, nonce: 'b' })).status, 409);
  assert.equal((await call('today')).space.occupied, 1);
  const report = await call('finance');
  assert.equal((await call('client', { id: p.id })).eligible, 'member');
  const drink = { client: p.id, product: 'latte:m', nonce: 'test-drink' };
  await call('benefit', drink);
  await call('benefit', drink);
  assert.equal((await request('benefit', { ...drink, nonce: 'new-drink' })).status, 409);
  assert.equal((await call('finance')).free, 1);
  assert.equal((await call('finance')).cash, 6000000);
  assert.equal((await call('client', { id: p.id })).eligible, null);
  assert.equal(report.cash, 6000000);
  assert.equal(report.earned, Math.floor(3000000 / 31));
  const refund = { amount: 3000000, reason: 'test', source: report.sales[0].source, nonce: 'test3' };
  await call('refund', refund);
  await call('refund', refund);
  assert.equal((await call('finance')).cash, 3000000);
  assert.equal(db.prepare('select count(*) n from office_refunds').get().n, 1);
  assert.equal(date(monthEnd(sqlDay('2028-01-31'))), '2028-02-29');
});
test('receipt retry, stock, dated recipe costing, free unit and profit bridge', async () => {
  const { call, unlock } = fixture();
  await unlock();
  const buy = {
    nonce: 'milk1',
    supplier: 'test',
    note: 'No image',
    lines: [{ item: 1, qty: 4, amount: 180000 }],
  };
  await call('receive', buy);
  await call('receive', buy);
  await call('counts', { lines: [{ item: 1, qty: 3 }] });
  await call('recipe', { product: 'latte:m', parts: [{ item: 1, qty: 190 }] });
  await call('manual-gift', { product: 'latte:m', nonce: 'gift', qty: 1 });
  const stock = await call('stock');
  assert.equal(stock.receipts.length, 1);
  assert.equal(stock.items.find((r) => r.id === 1).buy, 7);
  assert.equal(stock.variants.find((r) => r.product === 'latte:m').cost, 9000);
  const f = await call('finance');
  assert.equal(f.freeCost, 9000);
  assert.equal(f.cash, 0);
  assert.equal(f.profit, -9000);
  assert.equal(f.purchases, 180000);
  await call('incoming', { item: 1, qty: 2, nonce: 'milk2' });
  assert.equal((await call('stock')).items.find((r) => r.id === 1).buy, 5);
});

import { runOffice, stockChat } from '../worker/office_bot.js';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
test('history preview, replay, stock approval and budget totals', async () => {
  const { call, request, unlock, db } = fixture();
  const rows = [{ ref: 'history#41', day: date(day()), item: 1, qty: 4, amount: 180000, supplier: 'Dairy' }];
  assert.equal((await request('import-preview', { rows })).status, 403);
  await unlock();
  assert.equal((await call('import-preview', { rows })).rows[0].existing, false);
  assert.equal((await call('finance')).purchases, 0);
  await call('import-receipts', { rows });
  assert.equal((await call('import-receipts', { rows })).rows[0].existing, true);
  assert.equal((await request('import-receipts', { rows: [{ ...rows[0], amount: 1 }] })).status, 409);
  assert.equal((await request('import-preview', { rows: rows.concat(rows) })).status, 400);
  await call('configure', {
    weekly: 100000,
    monthly: 200000,
    categoryLimits: { bar: 175000 },
    threshold: 100000,
    base: 55000,
    morning: '08:00',
    evening: '23:00',
    reminder: '22:45',
    reportTime: '09:00',
  });
  const data = await call('finance');
  assert.equal(data.purchases, 180000);
  assert.deepEqual(
    data.budgets.map((b) => b.excess),
    [80000, 0, 5000],
  );
  await call('lock');
  const receipt = {
    nonce: 'review',
    supplier: 'Test',
    note: 'test',
    lines: [{ item: 1, qty: 1, amount: 170000 }],
  };
  assert.ok((await call('receive', receipt)).warnings.length);
  assert.equal((await call('receive', { ...receipt, confirm: true })).state, 'pending');
  assert.equal((await request('approve', { id: 'review', state: 'approved' })).status, 403);
  await unlock();
  await call('approve', { id: 'review', state: 'rejected', note: 'Incorrect' });
  assert.equal((await call('finance')).purchases, 180000);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
});
test('a daily pass has one included drink, four hours has none and a void removes a paid term', async () => {
  const { call, request, unlock, db } = fixture();
  const prices = (await call('passes')).prices;
  for (const plan of ['coworking-day', 'coworking-four-hours']) {
    const { id } = await call('client-save', { name: 'Test customer' });
    await call('pass', { client: id, plan, method: 'qr', price: prices[plan], nonce: plan });
    const result = await request('benefit', { client: id, product: 'latte:m', nonce: 'free-' + plan });
    assert.equal(result.status, plan === 'coworking-day' ? 200 : 409);
  }
  const { id } = await call('client-save', { name: 'Different client' });
  await call('pass', {
    client: id,
    plan: 'coworking-month',
    method: 'cash',
    price: prices['coworking-month'],
    nonce: 'term',
  });
  const visit = db.prepare('SELECT id FROM visits WHERE membership_id IS NOT NULL').get();
  await unlock();
  await call('/api/admin/income/delete', { transactionType: 'visit', id: visit.id });
  assert.ok((await call('passes')).rows[0].cancelled_at);
  const f = await call('finance');
  assert.equal(f.methods.qr, prices['coworking-day'] + prices['coworking-four-hours']);
  assert.equal(f.methods.cash, 0);
  assert.equal(f.free, 1);
  assert.equal(f.profit, null);
});
test('calendar jobs run once per day, weekend stays quiet, no channel configured', async () => {
  const { env, db } = fixture();
  for (const t of ['2027-01-01', '2027-01-02', '2027-01-04']) {
    for (let i = 0; i < 2; i++) await runOffice(env, sqlDay(t) + 23 * 3600);
  }
  const keys = db
    .prepare('SELECT job FROM office_notices')
    .all()
    .map((r) => r.job);
  assert.equal(keys.filter((k) => k.startsWith('daily')).length, 2);
  assert.equal(keys.filter((k) => k.startsWith('monthly')).length, 1);
  assert.equal(keys.filter((k) => k.startsWith('weekly')).length, 1);
  assert.equal(keys.filter((k) => k.endsWith('01-02')).length, 0);
  assert.equal(db.prepare('SELECT count(*) n FROM office_jobs').get().n, 0);
});
test('stock chat isolates staff drafts and stale confirmation buttons', async () => {
  const { env, db } = fixture();
  const admin = { id: 1, email: 'test', office_roles: 'stock', telegram_user_id: 22 };
  const out = [];
  const message = (text, args, chat = 22) =>
    stockChat(
      env,
      admin,
      { text, chat: { id: chat } },
      args ? { name: 'stock', args } : null,
      async (env, id, text, keyboard) => out.push({ text, keyboard }),
    );
  assert.equal(await message('', 'receive', 9), false);
  await message('', 'receive');
  await message('1 1 90000');
  await message('No receipt');
  assert.match(out.at(-1).text, /30%/);
  const button = out.at(-1).keyboard.inline_keyboard[0][0].callback_data.slice(6);
  await message('', 'waste');
  await message('1 0.5 spill');
  const valid = out.at(-1).keyboard.inline_keyboard[0][0].callback_data.slice(6);
  await message('', button);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_waste').get().n, 0);
  await message('', valid);
  await message('', valid);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_waste').get().n, 1);
});
test('browser capability reporting respects privacy preferences and strips URL paths', () => {
  const store = new Map(),
    win = {},
    nav = { userAgent: 'Android Mobile Chrome/135.0', platform: 'Linux', language: 'vi' };
  const ctx = {
    window: win,
    parent: win,
    navigator: nav,
    crypto,
    location: { pathname: '/' },
    screen: { width: 390, height: 844 },
    devicePixelRatio: 3,
    innerWidth: 390,
    innerHeight: 700,
    matchMedia: () => ({ matches: false }),
    document: { addEventListener() {}, referrer: 'https://test.local/guest?phone=private' },
    URL,
    localStorage: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
  };
  runInNewContext(readFileSync('web/client_device.js', 'utf8'), ctx);
  const sample = win.evilDevice();
  assert.equal(sample.referrer, 'https://test.local');
  assert.equal(sample.screenWidth, 390);
  assert.equal(sample.deviceId, win.evilDevice().deviceId);
  win.evilDeviceChoice(false);
  assert.equal(win.evilDevice(), null);
  win.evilDeviceChoice(true);
  nav.globalPrivacyControl = true;
  assert.equal(win.evilDevice(), null);
  nav.globalPrivacyControl = false;
  nav.doNotTrack = '1';
  assert.equal(win.evilDevice(), null);
  nav.doNotTrack = '0';
  ctx.location.pathname = '/admin';
  assert.equal(win.evilDevice(), null);
});

import { backup, DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('populated 0030 backup, restore and migration preserve sales, pending gifts, sign-ins and customer IDs', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'office-restore-'));
  const source = new DatabaseSync(':memory:');
  const copy = join(dir, 'pre-migration.db');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of readdirSync('migrations')
    .filter((n) => n.endsWith('.sql') && n < '0031')
    .sort()) {
    source.exec(readFileSync('migrations/' + name, 'utf8'));
  }
  source.exec(`
    INSERT INTO customers(id,name,phone) VALUES(801,'Guest','0901234567');
    INSERT INTO customer_identities(customer_id,provider,provider_subject,verified_at,created_at,updated_at)
      VALUES(801,'phone','+84901234567',1,1,1);
    INSERT INTO booking_requests(id,name,contact_type,contact_value,customer_id,status) VALUES(888,'Guest','phone','0901234567',801,'accepted');
    INSERT INTO visits(name,customer_id,kind,amount,booking_request_id) VALUES('Guest',801,'day',150000,888);
    INSERT INTO memberships(id,name,starts_at,expires_at,customer_id) VALUES(41,'Guest',1,4100000000,801);
    INSERT INTO visits(name,customer_id,kind,membership_id,amount,payment_method) VALUES('Guest',801,'month',41,2500000,'qr');
    INSERT INTO menu_catalogs(id,version,source_json,active,created_at,created_by_email) VALUES(4,1,'{}',1,1,'test');
    INSERT INTO menu_items(id,catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,item_order)
      VALUES(4,4,'classic-coffee','Coffee',1,'latte','Latte',55000,1);
    INSERT INTO menu_orders(id,public_token_hash,order_code,catalog_id,item_id,item_key,item_name,amount_vnd,payment_message,status,created_at,expires_at)
      VALUES(17,'fake-1','ORDER1',4,4,'latte','Latte',55000,'example','pending',1,2);
    INSERT INTO free_drink_batches(token_hash,menu_order_id,recorded_by,recorded_at,items_json,quantity,menu_value_vnd)
      VALUES('sample',17,'test',1,'[{"item_key":"latte","item_name":"Latte","quantity":1,"unit_price_vnd":55000,"selection_summary":"M"}]',1,55000);
  `);
  const grants = source.prepare('SELECT count(*) n FROM customer_promo_grants').get().n;
  await backup(source, copy);
  source.close();
  const restored = new DatabaseSync(copy);
  t.after(() => restored.close());
  restored.exec(readFileSync('migrations/0031_office.sql', 'utf8'));
  const scalar = (q) => Object.values(restored.prepare(q).get())[0];
  assert.equal(scalar('PRAGMA integrity_check'), 'ok');
  assert.equal(restored.prepare('PRAGMA foreign_key_check').all().length, 0);
  assert.equal(scalar('SELECT count(*) FROM customer_promo_grants'), grants);
  assert.equal(scalar('SELECT customer_id FROM customer_identities'), 801);
  assert.equal(scalar('SELECT client FROM office_members WHERE id=41'), 801);
  assert.equal(scalar("SELECT count(*) FROM office_contacts WHERE origin='booking #888'"), 1);
  assert.equal(scalar('SELECT count(*) FROM office_units'), 0);
  assert.equal(scalar('SELECT sum(amount) FROM office_sales'), 2500000);
  restored.exec("UPDATE menu_orders SET status='paid',paid_at=4 WHERE id=17");
  assert.equal(scalar('SELECT sum(amount) FROM office_sales'), 2555000);
  assert.equal(scalar('SELECT variant FROM office_units WHERE free=1'), 'm');
  restored.exec('UPDATE menu_orders SET deleted_at=9 WHERE id=17');
  assert.equal(scalar('SELECT count(*) FROM office_units'), 0);
  assert.equal(scalar('SELECT sum(amount) FROM office_sales'), 2500000);
});

test('each unit of a paid cart line can be assigned once and never collected again', async () => {
  const { call, request, db, unlock } = fixture();
  const first = (await call('client-save', { name: 'One' })).id;
  const second = (await call('client-save', { name: 'Two' })).id;
  const { id: item } = db.prepare("SELECT id FROM menu_items WHERE item_key='coworking-month'").get();
  const now = Math.floor(Date.now() / 1000);
  db.prepare(
    `INSERT INTO menu_orders(id,public_token_hash,order_code,catalog_id,item_id,item_key,item_name,
    amount_vnd,original_amount_vnd,payment_message,status,created_at,expires_at,paid_at,payment_method)
    VALUES(91,'fake','sample',1,?,'coworking-month','Monthly ×2',4500000,5000000,'sample','paid',?,?,?,'qr')`,
  ).run(item, now, now + 900, now);
  db.prepare(
    `INSERT INTO menu_order_items(id,order_id,item_id,item_key,item_name,unit_price_vnd,quantity,line_total_vnd,created_at)
    VALUES(42,91,?,'coworking-month','Monthly',2500000,2,5000000,?)`,
  ).run(item, now);
  assert.equal((await call('passes')).open.length, 2);
  const purchase = { client: first, plan: 'coworking-month', item: 42, unit: 1, nonce: 'assign1' };
  const original = await call('pass', purchase);
  assert.deepEqual(await call('pass', purchase), original);
  assert.equal((await request('pass', { ...purchase, client: second, nonce: 'conflict' })).status, 409);
  await call('pass', { ...purchase, unit: 2, client: second, nonce: 'assign2' });
  assert.equal((await call('passes')).open.length, 0);
  assert.equal((await call('client', { id: second })).sales.length, 1);
  await unlock();
  const f = await call('finance');
  assert.equal(f.cash, 4500000);
  assert.equal(f.sales.length, 1);
  assert.equal(f.deferred + f.earned, 4500000);
  await call('refund', { source: 'o91', amount: 4500000, reason: 'reversed', nonce: 'reverse' });
  assert.ok((await call('passes')).rows.every((m) => m.cancelled_at));
  const after = await call('finance');
  assert.equal(after.cash, 0);
  assert.equal(after.earned, 0);
  assert.equal(after.deferred, 0);
});

test('each booking, saved contact, sign-in and previous value resolves to the right visible profile', async () => {
  const { db, call, request, unlock } = fixture();
  assert.equal((await request('coverage')).status, 403);
  db.exec(`INSERT INTO customers(id,name,phone,telegram,contact_other) VALUES
    (1,'A','090 123 4512','https://t.me/First_User/','Zalo 066 777 9988'),
    (2,'B',NULL,NULL,NULL),(3,'C',NULL,NULL,NULL);
    UPDATE customers SET telegram='second_user' WHERE id=1;
    INSERT INTO booking_requests(id,contact_type,contact_value,customer_id,status) VALUES
      (11,'phone','+84 (90) 123 4512',1,'accepted'),
      (12,'telegram','@third_user',1,'cancelled'),
      (13,'telegram','@third_user',1,'declined'),
      (14,'phone','0123456789',999,'new'),
      (15,'telegram','t.me/Unattached',NULL,'processing');
    INSERT INTO customer_telegram_links(customer_id,telegram_user_id,telegram_chat_id,telegram_username,linked_at,updated_at)
      VALUES (1,123456789,123456789,'old_link',1,1),(3,652414775,652414775,'',1,1);
    UPDATE customer_telegram_links SET telegram_username='new_link' WHERE customer_id=1;
    INSERT INTO customer_identities(customer_id,provider,provider_subject,display_value,verified_at,created_at,updated_at)
      VALUES (1,'phone','+84943257899','094 325 7899',1,1,1),(1,'telegram','123456789','@current_user',1,1,1);`);
  await unlock();
  await call('link', { source: 1, target: 2 });
  const search = async (q) => (await call('clients', { q })).rows.map((r) => r.id);
  for (const q of [
    '@first_user',
    't.me/SECOND_user',
    'https://telegram.me/Third_user?start=hi',
    '+84901234512',
    '0901234512',
    '0667779988',
    '@old_link',
    '@new_link',
    '@current_user',
    '0943257899',
  ])
    assert.deepEqual(await search(q), [2], q);
  assert.deepEqual(await search('t.me/unattached'), [-15]);
  assert.deepEqual(await search('652414775'), [3]);
  assert.deepEqual(await search('@someone_4512'), []);
  assert.equal((await call('clients', { filter: 'missing' })).total, 0);
  const { missing, checks } = await call('coverage');
  assert.equal(missing, 0);
  assert.equal(checks.find((r) => r.category === 'booking_telegram').matched, 3);
  assert.equal(checks.find((r) => r.category === 'booking_phone').unassigned, 1);
  assert.equal(checks.find((r) => r.category === 'identity').matched, 4);
  await call('archive', { id: 2, archived: true });
  assert.deepEqual(await search('@third_user'), [2]);
  assert.equal((await call('coverage')).checks.find((r) => r.category === 'booking_telegram').archived, 2);
  // Equal totals can hide a replaced observation. Simulate a broken view.
  db.exec(`CREATE TABLE observations AS SELECT * FROM office_contacts;
    UPDATE observations SET value='@wrong' WHERE origin='booking #12';
    DROP VIEW office_contacts;
    CREATE VIEW office_contacts AS SELECT * FROM observations;`);
  const broken = await call('coverage');
  assert.equal(broken.counts.bookings, broken.counts.retained);
  assert.equal(broken.missing, 1);
  assert.equal(broken.checks.find((r) => r.category === 'booking_telegram').matched, 2);
});

test('legacy name and note contacts stay searchable without promoting guesses or exposing notes', async () => {
  const { db, call } = fixture();
  db.exec(`INSERT INTO customers(id,name,notes) VALUES
    (1,'Linh @desk_guest','Private words. 091 200 7711 or t.me/Second_Guest'),
    (2,'No match','desk@example.com 2026-12-20 2.500.000'),
    (3,'@prior_guest',NULL);
    UPDATE customers SET name='Corrected' WHERE id=3;
    INSERT INTO visits(name,kind,customer_id) VALUES('Former +7 (999) 345 6789','day',1),('Walk-in @orphan_visitor','day',NULL);
    INSERT INTO memberships(name,starts_at,expires_at) VALUES('Member 0901239911',1,2);`);
  for (const q of ['desk_guest', '+84912007711', '@second_guest', '79993456789']) {
    const r = await call('clients', { q });
    assert.deepEqual(
      r.rows.map((p) => p.id),
      [1],
      q,
    );
    assert.ok(!JSON.stringify(r).includes('Private words'));
  }
  assert.equal((await call('clients', { q: '@prior_guest' })).rows[0].id, 3);
  const { contacts } = await call('client', { id: 1 });
  assert.equal(contacts.length, 4);
  assert.ok(contacts.every((r) => r.possible && !r.verified));
  assert.equal((await call('client', { id: 2 })).contacts.length, 0);
  for (const q of ['orphan_visitor', '0901239911']) {
    const r = await call('clients', { q });
    const orphan = await call('client', { id: r.rows[0].id });
    assert.ok(orphan.p.readOnly);
    assert.ok(orphan.contacts[0].possible);
  }
  assert.equal(db.prepare('SELECT count(*) n FROM customers').get().n, 3);
  assert.equal(db.prepare('SELECT count(*) n FROM client_links').get().n, 0);
});
