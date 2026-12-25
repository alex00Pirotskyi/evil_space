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
  restored.exec(`INSERT INTO stock_receipts(id,day,at,actor,supplier,state) VALUES('before-list',1,1,'test','Market','approved');
    INSERT INTO stock_lines(receipt,item,qty,pack,amount,category) VALUES('before-list',1,2,950,90000,'bar')`);
  restored.exec(readFileSync('migrations/0032_shopping_list.sql', 'utf8'));
  restored.exec(readFileSync('migrations/0033_on_hand.sql', 'utf8'));
  restored.exec(readFileSync('migrations/0034_manager.sql', 'utf8'));
  const scalar = (q) => Object.values(restored.prepare(q).get())[0];
  assert.equal(scalar('SELECT count(*) FROM manager_bills'), 0);
  assert.equal(scalar('SELECT count(*) FROM stock_shopping'), 0);
  assert.equal(scalar('SELECT on_hand FROM stock_on_hand WHERE item=1'), 2);
  assert.equal(scalar('SELECT count(*) FROM stock_on_hand WHERE on_hand=0'), 21);
  assert.equal(scalar('SELECT sum(amount) FROM stock_lines'), 90000);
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

import { createHash, randomBytes } from 'node:crypto';
function secondStockUser({ db, request }) {
  const token = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(token).digest('base64url');
  db.exec(
    "INSERT INTO admins(email,password_hash,password_salt,status,created_at,office_roles) VALUES('morning','unused','unused','approved',1,'stock')",
  );
  db.prepare(
    'INSERT INTO admin_sessions(admin_id,token_hash,created_at,expires_at) VALUES(2,?,1,4100000000)',
  ).run(hash);
  return async (action, b = {}) => {
    const r = await request(action, b, { Cookie: '__Host-evil_admin_session=' + token });
    assert.equal(r.status, 200, action);
    return r.json();
  };
}

const missingIds = async (call) =>
  (await call('inventory-items')).items.filter((i) => i.onHand === 0).map((i) => i.id);

test('zero stock follows counts, deliveries and use across shifts without a saved list', async (t) => {
  let now = Date.parse('2026-12-21T15:00:00Z');
  t.mock.method(Date, 'now', () => now);
  const f = fixture(),
    { call, db, unlock } = f,
    other = secondStockUser(f);
  await call('counts', { lines: [{ item: 1, qty: 1 }] });
  assert.ok(!(await missingIds(call)).includes(1));
  await call('inventory-save', { lines: [{ item: 1, before: 1, change: -1 }], nonce: 'evening' });
  now += 10 * 3600000;
  assert.ok((await missingIds(other)).includes(1));
  const buy = { nonce: 'morning', lines: [{ item: 1, before: 0, change: 2, unitPrice: 45000 }] };
  await other('inventory-save', buy);
  assert.ok(!(await missingIds(call)).includes(1));
  assert.equal(db.prepare('SELECT count(*) n FROM stock_shopping').get().n, 0);
  const receipt = db.prepare('SELECT * FROM stock_receipts').get();
  assert.equal(receipt.actor, 'morning');
  assert.equal(receipt.day, day());
  assert.equal(receipt.origin, 'inventory');
  assert.equal((await call('stock')).items.find((i) => i.id === 1).remaining, 2);
  await unlock();
  assert.equal((await call('finance')).purchases, 90000);
  assert.equal((await call('finance')).missingReceipts, 1);
  await call('void-stock', { table: 'stock_receipts', id: receipt.id, reason: 'Correction' });
  assert.equal((await call('finance')).purchases, 0);
  assert.ok((await missingIds(other)).includes(1));
});

test('old requests cannot hide zero stock or force a purchase', async () => {
  const { db, request, call } = fixture();
  db.exec("INSERT INTO stock_shopping(item,qty,actor,at) VALUES(1,10,'old',1)");
  await call('counts', { lines: [{ item: 1, qty: 1 }] });
  const active = await missingIds(call);
  assert.ok(!active.includes(1));
  assert.ok(active.includes(5));
  for (const op of ['shopping', 'inventory-list']) {
    const old = await call(op, { nonce: 'stale' });
    assert.deepEqual(
      old.open.map((i) => i.item),
      active,
    );
  }
  for (const op of ['shopping-add', 'shopping-remove', 'shopping-buy'])
    assert.equal((await request(op, { id: 1, amount: 45000, nonce: 'old' })).status, 410);
  await call('inventory-save', { nonce: 'new', lines: [{ item: 1, before: 1, change: 1, amount: 45000 }] });
  assert.equal(db.prepare('SELECT sum(amount) n FROM stock_lines').get().n, 45000);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_shopping WHERE receipt IS NULL').get().n, 1);
  assert.ok(!(await missingIds(call)).includes(1));
});

test('each and total are equivalent and cannot be charged twice', async () => {
  const { db, request, call, unlock } = fixture();
  const milk = { item: 1, before: 0, change: 3 };
  for (const fields of [
    { unitPrice: 45000, amount: 135000 },
    { unitPrice: 0 },
    { unitPrice: -1 },
    { unitPrice: 1.5 },
    { unitPrice: '45000' },
    { unitPrice: true },
    { unitPrice: 5000000000 },
    {},
  ]) {
    assert.equal(
      (await request('inventory-save', { nonce: 'bad', lines: [{ ...milk, ...fields }] })).status,
      400,
    );
  }
  const save = (fields) => call('inventory-save', { nonce: 'milk', lines: [{ ...milk, ...fields }] });
  await save({ unitPrice: 45000 });
  assert.equal((await save({ amount: 135000 })).replayed, true);
  assert.equal(db.prepare('SELECT sum(amount) n FROM stock_lines').get().n, 135000);
  assert.equal(
    (
      await request('inventory-save', {
        nonce: 'nocharge',
        lines: [{ item: 1, before: 3, change: -1, unitPrice: 10 }],
      })
    ).status,
    400,
  );
  const duplicate = await call('inventory-save', {
    nonce: 'repeat',
    lines: [{ item: 1, before: 3, change: 3, amount: 135000 }],
  });
  assert.ok(duplicate.warnings.length);
  await unlock();
  assert.equal((await call('finance')).purchases, 135000);
});

test('Telegram shows only active zero balances, irrespective of previous shopping requests', async () => {
  const { env, call, db } = fixture();
  const admin = { id: 1, email: 'test', office_roles: 'stock', telegram_user_id: 22 };
  let output;
  const show = () =>
    stockChat(
      env,
      admin,
      { chat: { id: 22 }, text: '' },
      { name: 'stock', args: 'plan' },
      async (env, id, msg) => {
        output = msg;
      },
    );
  db.exec('UPDATE stock_items SET active=0 WHERE id NOT IN (1,5)');
  await show();
  assert.equal(output, 'Нет в наличии\n• Молоко Далат\n• Ананас');
  await call('inventory-save', {
    nonce: 'milk',
    lines: [{ item: 1, before: 0, change: 3, unitPrice: 45000 }],
  });
  await show();
  assert.equal(output, 'Нет в наличии\n• Ананас');
  await call('counts', { lines: [{ item: 5, qty: 0.5 }] });
  await show();
  assert.equal(output, 'Всё в наличии');
  await call('inventory-save', { nonce: 'finish', lines: [{ item: 1, before: 3, change: -3 }] });
  await show();
  assert.equal(output, 'Нет в наличии\n• Молоко Далат');
  await call('inventory-new', { nonce: 'new', name: 'Tea & fruit' });
  await show();
  assert.equal(output, 'Нет в наличии\n• Молоко Далат\n• Tea & fruit');
});

test('uncounted items start at zero and staff can add a name without owner settings or a price', async () => {
  const { call, db, request } = fixture();
  db.exec("UPDATE admins SET office_roles='desk'");
  for (const op of [
    'inventory-new',
    'inventory-items',
    'inventory-list',
    'inventory-save',
    'shopping',
    'shopping-add',
    'shopping-remove',
    'shopping-buy',
  ])
    assert.equal((await request(op)).status, 403);
  db.exec("UPDATE admins SET office_roles='stock'");
  const start = await call('inventory-items');
  assert.equal(start.items.length, 22);
  assert.ok(start.items.every((i) => i.onHand === 0));
  const add = {
    name: '  Matcha   tea ',
    nonce: 'tea',
    price: 95000,
    pack: 5,
    category: 'equipment',
    active: 0,
  };
  await call('inventory-new', add);
  await call('inventory-new', add);
  const tea = db.prepare("SELECT * FROM stock_items WHERE name='Matcha tea'").get();
  assert.deepEqual([tea.pack, tea.active, tea.price, tea.category], [1, 1, null, 'other']);
  for (const name of ['matcha tea', 'МОЛОКО ДАЛАТ'])
    assert.equal((await request('inventory-new', { nonce: 'copy', name })).status, 409);
  assert.equal((await request('inventory-new', { nonce: 'blank', name: '  ' })).status, 400);
  const first = await missingIds(call);
  assert.equal(first.length, 23);
  assert.ok(first.includes(tea.id));
  await call('counts', { lines: [{ item: 1, qty: 0.5 }] });
  db.exec('UPDATE stock_items SET active=0 WHERE id=5');
  const next = await missingIds(call);
  assert.equal(next.length, 21);
  assert.ok(next.includes(tea.id));
  assert.ok(!next.includes(1) && !next.includes(5));
  assert.equal(db.prepare('SELECT count(*) n FROM stock_lines').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_counts').get().n, 1);
});

test('two shifts share the zero list, add several products once and use packs without more spending', async () => {
  const f = fixture(),
    { call, request, db, unlock } = f,
    other = secondStockUser(f);
  assert.equal((await missingIds(other)).length, 22);
  const lines = [
    { item: 1, before: 0, change: 3, unitPrice: 45000 },
    { item: 5, before: 0, change: 2, amount: 60000 },
  ];
  const purchase = { nonce: 'morning', lines };
  assert.equal((await other('inventory-save', purchase)).state, 'approved');
  assert.equal((await other('inventory-save', purchase)).replayed, true);
  const balance = async () =>
    (await call('inventory-items')).items.filter((i) => [1, 5].includes(i.id)).map((i) => i.onHand);
  assert.deepEqual(await balance(), [3, 2]);
  assert.equal((await missingIds(call)).length, 20);
  assert.deepEqual(Object.keys((await call('inventory-items')).items[0]).sort(), ['id', 'name', 'onHand']);
  assert.deepEqual(
    db
      .prepare('SELECT amount FROM stock_lines ORDER BY amount')
      .all()
      .map((i) => i.amount),
    [60000, 135000],
  );
  await unlock();
  assert.equal((await call('finance')).purchases, 195000);
  const use = { nonce: 'one-bottle', lines: [{ item: 1, before: 3, change: -1 }] };
  await call('inventory-save', use);
  await call('inventory-save', use);
  assert.deepEqual(await balance(), [2, 2]);
  assert.equal(
    (await request('inventory-save', { ...use, lines: [{ item: 1, before: 2, change: -1 }] })).status,
    409,
  );
  assert.equal((await request('inventory-save', { ...use, nonce: 'stale' })).status, 409);
  assert.equal(db.prepare('SELECT sum(qty) n FROM stock_used').get().n, 1);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_waste').get().n, 0);
  const finance = await call('finance');
  assert.equal(finance.purchases, 195000);
  assert.equal(finance.cashChange, -195000);
  await call('inventory-save', { nonce: 'finish', lines: [{ item: 5, before: 2, change: -2 }] });
  const fresh = await missingIds(other);
  assert.equal(fresh.length, 21);
  assert.ok(fresh.includes(5));
  assert.ok(!fresh.includes(1));
  await call('void-stock', { table: 'stock_receipts', id: 'inv:morning:1', reason: 'Wrong milk receipt' });
  assert.deepEqual(await balance(), [0, 0]);
  assert.equal((await call('finance')).purchases, 60000);
  await call('inventory-save', { nonce: 'corrected', lines: [lines[0]] });
  assert.deepEqual(await balance(), [3, 0]);
});

test('a batch requires one valid price per purchase, current quantities and an atomic commit', async () => {
  const { call, request, db } = fixture();
  const milk = { item: 1, before: 0, change: 3, amount: 135000 };
  const fruit = { item: 5, before: 0, change: 2, amount: 60000 };
  const save = (lines, nonce = 'invalid') => request('inventory-save', { nonce, lines, confirm: true });
  for (const invalid of [
    { ...fruit, change: 0 },
    { ...fruit, change: -1 },
    { ...fruit, change: 0.5 },
    ...[0, -1, 1.25, true, undefined, '100'].map((amount) => ({ ...fruit, amount })),
    milk,
  ])
    assert.equal((await save([milk, invalid])).status, 400);
  assert.equal((await save([{ item: 1, before: 2, change: -0.0001 }])).status, 400);
  assert.equal((await save([{ item: 1, before: 2, change: -1, amount: 10 }])).status, 400);
  assert.equal((await save([milk, { ...fruit, before: 1 }])).status, 409);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_receipts').get().n, 0);
  const both = [milk, fruit];
  db.exec(
    "CREATE TRIGGER interrupt_purchase BEFORE INSERT ON stock_lines WHEN NEW.item=5 BEGIN SELECT RAISE(ABORT,'test constraint'); END",
  );
  assert.equal((await save(both)).status, 409);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_receipts').get().n, 0);
  assert.equal(db.prepare('SELECT count(*) n FROM stock_lines').get().n, 0);
  db.exec('DROP TRIGGER interrupt_purchase');
  const responses = await Promise.all([save(both, 'race-a'), save(both, 'race-b')]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  assert.equal(db.prepare('SELECT sum(amount) n FROM stock_lines').get().n, 195000);
  assert.equal((await missingIds(call)).length, 20);
});

test('same-second counts, waste and mixed pack changes are applied once with no list required', async (t) => {
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { call, unlock } = fixture();
  const balance = async () =>
    (await call('inventory-items')).items.filter((i) => [1, 5].includes(i.id)).map((i) => i.onHand);
  const save = (nonce, lines) => call('inventory-save', { lines, nonce });
  await save('direct', [{ item: 1, before: 0, change: 3, amount: 135000 }]);
  await save('mix', [
    { item: 1, before: 3, change: -1 },
    { item: 5, before: 0, change: 2, amount: 60000 },
  ]);
  assert.deepEqual(await balance(), [2, 2]);
  await call('waste', { item: 1, qty: 1, reason: 'spill', nonce: 'spill1' });
  assert.deepEqual(await balance(), [1, 2]);
  await call('counts', { lines: [{ item: 1, qty: 1.5 }] });
  await save('more', [{ item: 1, before: 1.5, change: 1, amount: 45000 }]);
  await call('waste', { item: 1, qty: 1, reason: 'spill', nonce: 'spill2' });
  await save('last', [{ item: 1, before: 1.5, change: -1 }]);
  assert.deepEqual(await balance(), [0.5, 2]);
  await save('half', [{ item: 1, before: 0.5, change: -0.5 }]);
  assert.deepEqual(await balance(), [0, 2]);
  await unlock();
  assert.equal((await call('finance')).purchases, 240000);
});

test('price checks apply to the whole batch before saving any changes', async () => {
  const { call, request, unlock } = fixture();
  const payload = {
    nonce: 'costly',
    lines: [
      { item: 1, before: 0, change: 1, amount: 270000 },
      { item: 5, before: 0, change: 1, amount: 30000 },
    ],
  };
  assert.ok((await call('inventory-save', payload)).warnings.length);
  assert.equal((await missingIds(call)).length, 22);
  assert.equal((await call('inventory-save', { ...payload, confirm: true })).state, 'pending');
  assert.equal((await request('inventory-save', { ...payload, lines: payload.lines.slice(1) })).status, 409);
  await unlock();
  assert.equal((await call('finance')).purchases, 300000);
  await call('approve', { id: 'inv:costly:1', state: 'rejected', note: 'Error' });
  assert.equal((await call('finance')).purchases, 30000);
  assert.equal((await call('inventory-items')).items.find((i) => i.id === 1).onHand, 0);
});

function inventoryBotFixture(t) {
  const f = fixture();
  const { db, env, call } = f;
  env.TELEGRAM_BOT_TOKEN = 'test-only-token-for-stock-messages';
  const attempts = [];
  const mock = t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body);
    attempts.push({ url, body });
    return Response.json({ ok: true, result: { message_id: attempts.length, chat: { id: body.chat_id } } });
  });
  function add(name, chat, roles = 'stock', language = 'en') {
    const id = db
      .prepare(
        `INSERT INTO admins(email,password_hash,password_salt,status,created_at,office_roles)
      VALUES(?,'unused','unused','approved',1,?)`,
      )
      .run(name + '@example.com', roles).lastInsertRowid;
    db.prepare(
      `INSERT INTO admin_telegram_links(admin_id,telegram_user_id,telegram_chat_id,telegram_username,linked_at,updated_at,language)
       VALUES(?,?,?,?,1,1,?)`,
    ).run(id, chat, chat, '@' + name, language);
    return id;
  }
  const options = async () => (await call('inventory-recipients')).recipients;
  return { ...f, attempts, mock, add, options };
}

test('stock picker only offers approved and opted-in private admin links with inventory or buyer access', async (t) => {
  const { db, request, call, attempts, add, options, env } = inventoryBotFixture(t);
  assert.deepEqual(await options(), []);
  add('morning', 110001);
  add('buyer', 110002, 'buyer');
  add('desk', 110003, 'desk');
  add('reports', 110004, 'reports');
  db.exec(`UPDATE admins SET status='pending' WHERE id=${add('pending', 110005)}`);
  db.exec(`UPDATE admins SET must_change_password=1 WHERE id=${add('preset', 110006)}`);
  db.exec(`UPDATE admin_telegram_links SET telegram_chat_id=-33 WHERE admin_id=${add('group', 110007)}`);
  db.exec(`UPDATE admin_telegram_links SET notifications_enabled=0 WHERE admin_id=${add('off', 110008)}`);
  db.exec(`UPDATE admin_telegram_links SET purchase_notifications=0 WHERE admin_id=${add('muted', 110009)}`);
  const recipients = await options();
  assert.deepEqual(
    recipients.map((i) => i.name),
    ['buyer', 'morning'],
  );
  assert.doesNotMatch(JSON.stringify(recipients), /110001|110002|example.com|chat_id|token-for-stock/);
  const payload = { nonce: 'test', recipient: recipients[0].key };
  assert.equal((await request('inventory-send', { ...payload, chat_id: 110001 })).status, 400);
  assert.equal((await request('inventory-send', { ...payload, text: 'custom' })).status, 400);
  assert.equal((await request('inventory-send', { ...payload, recipient: '110001' })).status, 409);
  db.exec("UPDATE admins SET office_roles='desk' WHERE id=1");
  for (const action of ['inventory-recipients', 'inventory-send']) {
    assert.equal((await request(action, payload)).status, 403);
    assert.equal((await request(action, payload, { Cookie: '' })).status, 401);
  }
  db.exec("UPDATE admins SET office_roles='stock' WHERE id=1");
  delete env.TELEGRAM_BOT_TOKEN;
  assert.equal((await call('inventory-recipients')).state, 'unavailable');
  assert.equal((await call('inventory-send', payload)).state, 'unavailable');
  assert.equal(attempts.length, 0);
});

test('one selected recipient gets current missing names only, in their bot language, once per send', async (t) => {
  const { db, env, call, request, attempts, add, options } = inventoryBotFixture(t);
  add('anna', 220001);
  add('bao', 220002, 'stock', 'vi');
  add('buyer', 220003, 'buyer', 'ru');
  const [anna, bao, buyer] = await options();
  assert.equal(bao.handle, '@bao');
  db.exec('UPDATE stock_items SET active=0 WHERE id NOT IN (1,5)');
  await call('inventory-save', {
    nonce: 'newstock',
    lines: [{ item: 1, before: 0, change: 2, amount: 90000 }],
  });
  await call('inventory-new', { name: 'Tea & <Mint>', nonce: 'tea' });
  const send = { recipient: bao.key, nonce: 'bao' };
  assert.equal((await call('inventory-send', send)).state, 'sent');
  assert.equal((await call('inventory-send', send)).state, 'sent');
  assert.equal((await request('inventory-send', { ...send, recipient: anna.key })).status, 409);
  assert.equal(attempts.length, 1);
  const { url, body } = attempts[0];
  assert.equal(url, 'https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendMessage');
  assert.equal(body.chat_id, 220002);
  assert.equal(body.text, 'Evil Space · Hết hàng\n• Dứa\n• Tea & <Mint>');
  assert.equal(body.parse_mode, undefined);
  assert.equal(body.reply_markup.inline_keyboard[0][0].url, 'https://evils.space/admin#inventory');
  assert.equal((await call('inventory-send', { recipient: buyer.key, nonce: 'buyer' })).state, 'sent');
  assert.equal(attempts[1].body.chat_id, 220003);
  assert.equal(attempts[1].body.text, 'Evil Space · Нет в наличии\n• Ананас\n• Tea & <Mint>');
  assert.equal(attempts[1].body.reply_markup, undefined);
  assert.equal(
    db.prepare("SELECT count(*) n FROM office_audit WHERE action='inventory.delivery'").get().n,
    2,
  );
  assert.equal(db.prepare('SELECT count(*) n FROM stock_receipts').get().n, 1);
});

test('a stale recipient, disconnected chat or empty stock shortage never sends', async (t) => {
  const { db, options, call, request, attempts, add } = inventoryBotFixture(t);
  add('morning', 330001);
  const recipient = (await options())[0].key;
  const send = { recipient, nonce: 'stale' };
  db.exec('UPDATE admin_telegram_links SET telegram_chat_id=330002,telegram_user_id=330002');
  assert.equal((await request('inventory-send', send)).status, 409);
  const next = (await options())[0].key;
  db.exec('UPDATE admin_telegram_links SET purchase_notifications=0');
  assert.equal((await request('inventory-send', { ...send, recipient: next })).status, 409);
  db.exec('UPDATE admin_telegram_links SET purchase_notifications=1');
  db.exec('UPDATE stock_items SET active=0 WHERE id<>1');
  await call('counts', { lines: [{ item: 1, qty: 1 }] });
  assert.equal((await call('inventory-send', { ...send, recipient: next })).state, 'empty');
  db.exec('DELETE FROM admin_telegram_links');
  assert.equal((await request('inventory-send', { ...send, recipient: next })).status, 409);
  assert.equal(attempts.length, 0);
});

test('simultaneous delivery retries cannot send twice, and errors never claim success', async (t) => {
  const { options, add, call, mock } = inventoryBotFixture(t);
  add('morning', 440001);
  const recipient = (await options())[0].key;
  const send = (nonce) => call('inventory-send', { recipient, nonce });
  let release, started;
  const gate = new Promise((resolve) => (release = resolve)),
    ready = new Promise((resolve) => (started = resolve));
  mock.mock.mockImplementation(async () => {
    started();
    await gate;
    return Response.json({ ok: true, result: { message_id: 17, chat: { id: 440001 } } });
  });
  const first = send('same');
  await ready;
  const second = await send('same');
  release();
  assert.equal(second.state, 'sending');
  assert.equal((await first).state, 'sent');
  assert.equal(mock.mock.callCount(), 1);
  mock.mock.mockImplementation(async () => Response.json({ ok: false }, { status: 403 }));
  assert.equal((await send('bad')).state, 'failed');
  mock.mock.mockImplementation(async () => {
    throw new Error('timeout');
  });
  assert.equal((await send('timeout')).state, 'uncertain');
  assert.equal((await send('timeout')).state, 'uncertain');
  assert.equal(mock.mock.callCount(), 3);
});

test('a long missing list is split between complete lines for the same recipient', async (t) => {
  const { db, options, add, call, attempts } = inventoryBotFixture(t);
  add('morning', 550001);
  const names = Array.from({ length: 90 }, (_, n) => 'Extra ' + n + ' ' + 'Z'.repeat(94));
  const insert =
    db.prepare(`INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly)
    VALUES(?,'other','pcs',1,'','',0,0,0)`);
  for (const name of names) insert.run(name);
  const recipient = (await options())[0].key;
  assert.equal((await call('inventory-send', { recipient, nonce: 'long' })).state, 'sent');
  assert.ok(attempts.length >= 3);
  assert.ok(attempts.every(({ body }) => body.chat_id === 550001 && body.text.length <= 4096));
  const lines = attempts.flatMap(({ body }) => body.text.split('\n').slice(1));
  assert.ok(lines.includes('• Dalat milk'));
  assert.deepEqual(
    lines.slice(-names.length),
    names.map((n) => '• ' + n),
  );
});
