import {
  check,
  id,
  number,
  str,
  oneOf,
  qty,
  sqlDay,
  day,
  date,
  DAY,
  weekDay,
  result,
  config,
  safeParseKey,
} from './office_common.js';

import { onHand } from './office_on_hand.js';
import { shopping } from './office_shopping.js';
import { isDrinkGroup, canonicalMenuGroupForItem } from './menu_catalog_policy.js';
const categories = [
  'bar',
  'resale',
  'dessert',
  'lunch',
  'packaging',
  'cleaning',
  'equipment',
  'repairs',
  'bills',
  'ads',
  'delivery',
  'other',
];
const sum = (a, f) => a.reduce((n, r) => n + f(r), 0);
export async function menuVariants(d) {
  const items = await d.rows(`SELECT i.item_key,i.name,i.price_vnd,i.options_json,i.group_key
    FROM menu_items i JOIN menu_catalogs c ON c.id=i.catalog_id WHERE c.active=1 AND i.enabled=1 AND i.group_key!='coworking'`);
  return items.flatMap((r) => {
    const opt = result(r.options_json, []).find((o) => ['size', 'brand', 'drink'].includes(o.id));
    return (opt?.values || [{ id: 'std' }]).map((v) => ({
      product: r.item_key + ':' + v.id,
      label: r.name + (v.id === 'std' ? '' : ' · ' + v.id.toUpperCase()),
      price: r.price_vnd + Number(v.priceDeltaVnd || 0),
      category: r.group_key,
      drink: isDrinkGroup(canonicalMenuGroupForItem(r.item_key, r.group_key)),
    }));
  });
}

export async function costs(d, end, settings) {
  const [items, recipes, prices, buys] = await Promise.all([
    d.rows('SELECT * FROM stock_items ORDER BY name'),
    d.rows('SELECT * FROM stock_recipes WHERE at<? ORDER BY at DESC,id DESC', end),
    d.rows('SELECT * FROM stock_prices WHERE at<? ORDER BY at DESC,id DESC', end),
    d.rows(
      `SELECT l.*,r.day,r.at,r.state,r.campaign,r.origin,s.after_count FROM stock_lines l JOIN stock_receipts r ON r.id=l.receipt
      LEFT JOIN stock_shopping s ON s.receipt=r.id
      WHERE r.void_at IS NULL AND r.day<? ORDER BY r.day DESC,r.at DESC,l.id DESC`,
      end,
    ),
  ]);
  const byId = new Map(items.map((r) => [r.id, r]));
  for (const r of recipes) r.parts = result(r.parts, []);
  function unitPrice(item, at) {
    const available = buys.filter(
      (r) =>
        r.item === item && r.state === 'approved' && r.day <= at && Math.min(r.at, r.day + DAY - 1) <= at,
    );
    const last = available[0];
    if (last) {
      const window = settings.average ? available.filter((r) => r.day >= day(at) - 29 * DAY) : [];
      return {
        price: window.length
          ? sum(window, (r) => r.amount) / sum(window, (r) => r.pack * r.qty)
          : last.amount / (last.qty * last.pack),
        estimated: false,
      };
    }
    const fallback = prices.find((r) => r.item === item && r.at <= at);
    return { price: fallback?.price ? fallback.price / fallback.pack : null, estimated: true };
  }
  function recipe(product, at) {
    const r = recipes.find((x) => x.product === product && x.at <= at);
    let cost = 0,
      estimated = false,
      missing = !r;
    const parts = (r?.parts || []).map((p) => {
      const { price, estimated: est } = unitPrice(p.item, at);
      if (price == null) missing = true;
      if (est) estimated = true;
      const value = p.qty * (price || 0);
      cost += value;
      return { ...p, cost: value, name: byId.get(p.item)?.name };
    });
    return { parts, cost: missing ? null : cost, estimated };
  }
  return { items, byId, recipes, buys, unitPrice, recipe };
}

export async function units(d, start, end) {
  return d.rows(
    `SELECT u.*,coalesce(t.reason,g.reason,'unclassified') reason,coalesce(t.client,u.client) guest,t.campaign
    FROM office_units u LEFT JOIN gift_tags t ON t.line=u.line LEFT JOIN office_gifts g ON u.line='g'||g.id
    WHERE u.at>=? AND u.at<? AND u.product NOT LIKE 'coworking-%' AND u.product!='monitor-rental'
    ORDER BY u.at DESC`,
    start,
    end,
  );
}

export async function stock(d, when = d.today, page = 0) {
  const settings = await config(d),
    end = when + DAY;
  const [data, counts, waste, received, planned, open, variants, orders, requests] = await Promise.all([
    costs(d, end, settings),
    d.rows('SELECT * FROM stock_counts WHERE day<=? AND void_at IS NULL ORDER BY day DESC,at DESC', when),
    d.rows('SELECT * FROM stock_waste WHERE day<=? AND void_at IS NULL ORDER BY day DESC,at DESC', when),
    d.rows(
      `SELECT id,day,at,actor,origin,supplier,image IS NOT NULL photo,note,state,delivery,reason FROM stock_receipts
       WHERE void_at IS NULL AND day<=? AND (? OR actor=?) ORDER BY state='pending' DESC,day DESC,at DESC,id DESC LIMIT 101 OFFSET ?`,
      when,
      +d.owner,
      d.actor,
      page * 100,
    ),
    d.get('SELECT * FROM stock_plans WHERE day=?', when),
    d.rows('SELECT * FROM office_incoming WHERE closed_at IS NULL'),
    menuVariants(d),
    units(d, when - 30 * DAY, end),
    d.rows("SELECT id,title FROM purchase_requests WHERE status='needed' ORDER BY id DESC LIMIT 50"),
  ]);
  const wd = weekDay(when),
    dom = +date(when).slice(-2);
  const consumption = new Map();
  for (const line of orders) {
    const r = data.recipe(line.product + ':' + line.variant, line.at);
    for (const p of r.parts) {
      const a = consumption.get(p.item) || [];
      a.push({ day: day(line.at), value: p.qty * line.qty });
      consumption.set(p.item, a);
    }
  }
  const physical =
    when >= d.today
      ? new Map((await d.rows('SELECT * FROM stock_on_hand')).map((r) => [r.item, r.on_hand]))
      : null;
  const items = data.items.map((item) => {
    const { id: i, pack, minimum, target, schedule } = item;
    const [last, prior] = counts.filter((c) => c.item === i);
    const incoming = sum(
      open.filter((r) => r.item === i),
      (r) => r.qty,
    );
    const history = data.buys.filter((l) => l.item === i && l.state !== 'rejected');
    const arrived =
      sum(
        history.filter((l) => l.day === when),
        (l) => l.qty * l.pack,
      ) / pack;
    const used = (a) =>
      sum(
        (consumption.get(i) || []).filter((p) => p.day > a),
        (p) => p.value,
      );
    // A fast purchase can follow a count on the same day. A later recount
    // supersedes that purchase even if both writes share a timestamp.
    const diff = (snapshot) =>
      sum(
        history.filter((l) => l.day > snapshot.day || l.after_count === snapshot.id),
        (l) => l.qty * l.pack,
      ) -
      sum(
        waste.filter((r) => r.item === i && r.day > snapshot.day),
        (r) => r.qty * r.pack,
      );
    const remaining = physical
      ? physical.get(i)
      : last && when - last.day <= 30 * DAY
        ? (last.qty * last.pack + diff(last) - used(last.day)) / pack
        : null;
    let variance = null;
    if (last && prior && last.day >= when - 7 * DAY && prior.day >= when - 30 * DAY) {
      const actual = prior.qty * prior.pack + diff(prior) - diff(last) - last.qty * last.pack;
      const expected = used(prior.day) - used(last.day);
      const gap = actual - expected;
      variance = { actual, expected, gap, alert: expected ? Math.abs(gap / expected) > 0.15 : gap !== 0 };
    }
    const scheduled =
      schedule === 'daily' ||
      (schedule.startsWith('m')
        ? schedule.slice(1).split(',').includes(String(dom))
        : schedule.split(',').includes(String(wd)));
    const low = remaining !== null && remaining <= minimum;
    const suggested =
      target > 0 && remaining !== null
        ? Math.ceil(target - remaining - incoming)
        : Math.ceil((history[0]?.qty || 1) - incoming - arrived);
    const buy = item.active && (scheduled || low) ? Math.max(0, suggested) : 0;
    const unit = data.unitPrice(i, d.at);
    const { price, estimated, ...publicFields } = item;
    return {
      ...publicFields,
      incoming,
      arrived,
      last: last?.day,
      lastQty: last?.qty,
      remaining,
      buy,
      scheduled,
      low,
      ...(d.owner
        ? { variance, price: unit.price ? Math.round(unit.price * pack) : null, estimated: unit.estimated }
        : {}),
    };
  });
  const receipts = received
    .slice(0, 100)
    .map((r) => ({ ...r, lines: data.buys.filter((l) => l.receipt === r.id) }));
  const plan = planned ? { ...planned, list: result(planned.list, []) } : null;
  return {
    items,
    plan,
    orders: open,
    receipts,
    nextPage: received.length > 100,
    requests,
    when,
    waste: waste.filter((r) => d.owner || r.actor === d.actor).slice(0, 60),
    counts: counts.filter((r) => d.owner || r.actor === d.actor).slice(0, 60),
    variants: d.owner ? variants.map((v) => ({ ...v, ...data.recipe(v.product, d.at) })) : variants,
  };
}

function entryDate(d, b) {
  const t = sqlDay(b.day);
  check(t <= d.today && (d.owner || t >= d.today - DAY), 'Only today or yesterday');
  return t;
}
async function reviewPurchase(d, input, t, ref, quick, note = '') {
  const [catalog, settings, plan, prior] = await Promise.all([
    d.rows('SELECT * FROM stock_items WHERE active=1'),
    config(d),
    d.get('SELECT list FROM stock_plans WHERE day=? AND approved=1', t),
    d.rows(`SELECT l.*,r.at FROM stock_lines l JOIN stock_receipts r ON l.receipt=r.id
      WHERE r.void_at IS NULL AND r.state='approved' ORDER BY r.day DESC,r.at DESC LIMIT 500`),
  ]);
  const list = result(plan?.list, []);
  let urgent = false,
    unplanned = 0;
  const warnings = [];
  const lines = input.map((line) => {
    const item = catalog.find((i) => i.id === id(line.item));
    check(item, 'Unknown stock item');
    const n = qty(line.qty),
      amount = id(line.amount);
    if (item.category === 'equipment') urgent = true;
    if (!quick && (item.category === 'other' || item.category === 'lunch'))
      check(note, 'Enter purpose or lunch destination');
    if (item.schedule !== 'daily' && !list.some((r) => r.item === item.id)) unplanned += amount;
    const old = prior.find((l) => l.item === item.id);
    const price = old ? (old.amount / old.qty / old.pack) * item.pack : item.price;
    if (price && amount / n >= 1.3 * price) warnings.push('Цена +30% · ' + item.name);
    if (
      prior.some(
        (r) =>
          r.at > d.at - 600 && r.item === item.id && r.qty === n && r.amount === amount && r.receipt !== ref,
      )
    )
      warnings.push('Повтор · ' + item.name);
    return { item: item.id, qty: n, amount, pack: item.pack, category: item.category };
  });
  const state = !d.owner && (urgent || unplanned > (settings.threshold ?? 200000)) ? 'pending' : 'approved';
  return { state, warnings, lines };
}
export async function receive(d, b, shoppingRow = null) {
  const t = entryDate(d, b),
    ref = str(b.nonce, 100, true),
    title = str(b.supplier, 120, !shoppingRow);
  const imported = b.origin === 'import';
  if (imported) d.need('owner');
  const photo = str(b.image, 460000),
    note = str(b.note, 500, !photo && !imported && !shoppingRow);
  check(!photo || /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(photo), 'Use a JPEG receipt');
  check(Array.isArray(b.lines) && b.lines.length > 0 && b.lines.length <= 30, 'Choose 1–30 items');
  const { state, warnings, lines } = await reviewPurchase(d, b.lines, t, ref, !!shoppingRow, note);
  if (b.preview || (!imported && warnings.length && !b.confirm)) return { warnings };
  const delivery = number(b.delivery || 0);
  const campaign = b.campaign ? id(b.campaign) : null;
  const ops = [
    d.s(
      `INSERT INTO stock_receipts(id,day,at,actor,supplier,image,note,state,campaign,delivery,origin)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      ref,
      t,
      d.at,
      d.actor,
      title,
      photo || null,
      note,
      state,
      campaign,
      delivery,
      shoppingRow ? 'shopping' : imported ? 'import' : b.bot ? 'bot' : 'web',
    ),
    ...lines.map((l) =>
      d.s(
        'INSERT INTO stock_lines(receipt,item,qty,pack,amount,category) VALUES(?,?,?,?,?,?)',
        ref,
        l.item,
        l.qty,
        l.pack,
        l.amount,
        l.category,
      ),
    ),
  ];
  if (shoppingRow) {
    const { id: key, item } = shoppingRow;
    ops.unshift(
      d.guard(
        `EXISTS(SELECT 1 FROM stock_shopping s JOIN stock_items i ON i.id=s.item
      WHERE s.id=? AND s.item=? AND s.receipt IS NULL AND s.removed_at IS NULL AND i.active=1 AND i.pack=? AND i.category=?)`,
        key,
        item,
        lines[0].pack,
        lines[0].category,
      ),
    );
    ops.push(
      d.s(
        `UPDATE stock_shopping SET receipt=?,
        after_count=(SELECT id FROM stock_counts WHERE item=? AND day=? AND void_at IS NULL)
      WHERE id=?`,
        ref,
        item,
        t,
        key,
      ),
    );
  }
  if (b.incoming) ops.push(d.s('UPDATE office_incoming SET closed_at=? WHERE id=?', d.at, id(b.incoming)));
  if (b.request)
    ops.push(
      d.s(
        "UPDATE purchase_requests SET status='bought',bought_at=?,bought_by_email=? WHERE id=?",
        d.at,
        d.actor,
        id(b.request),
      ),
    );
  await d.commit(
    ops,
    'stock.receive',
    ref,
    { t, title, lines, delivery, state, note, campaign, shoppingId: shoppingRow?.id },
    ref,
  );
  return { state };
}

export async function inventory(d, action, b) {
  const { s, commit, today, actor, at } = d;
  if (
    ['stock', 'receive', 'receipt', 'waste', 'counts', 'void-stock', 'manual-gift', 'incoming'].includes(
      action,
    )
  )
    d.need('stock');
  switch (action) {
    case 'inventory-new':
    case 'inventory-list':
    case 'inventory-save':
      return onHand(d, action, b, reviewPurchase);
    case 'shopping':
    case 'shopping-add':
    case 'shopping-remove':
    case 'shopping-buy':
      return shopping(d, action, b, receive);
    case 'stock':
      return stock(d, sqlDay(b.day), number(b.page || 0, 0, 100000));
    case 'import-preview':
    case 'import-receipts':
      return historicalReceipts(d, b, action === 'import-receipts');
    case 'receive':
      return receive(d, b);
    case 'receipt': {
      const row = await d.get(
        'SELECT image FROM stock_receipts WHERE id=? AND (actor=? OR ?)',
        str(b.id),
        actor,
        +d.owner,
      );
      check(row?.image, 'No attachment', 404);
      return row;
    }
    case 'approve': {
      d.need('owner');
      const state = oneOf(b.state, ['approved', 'rejected']);
      const note = str(b.note, 300, state === 'rejected');
      await commit(
        [
          d.guard(
            "EXISTS(SELECT 1 FROM stock_receipts WHERE id=? AND void_at IS NULL AND state='pending')",
            str(b.id),
          ),
          s(
            'UPDATE stock_receipts SET state=?,reason=? WHERE id=? AND void_at IS NULL',
            state,
            note,
            str(b.id),
          ),
        ],
        'stock.approve',
        b.id,
        { state, note },
      );
      return {};
    }
    case 'counts': {
      const t = entryDate(d, b);
      check(Array.isArray(b.lines) && b.lines.length && b.lines.length <= 40);
      const catalog = await d.rows('SELECT id,pack,target FROM stock_items');
      const statements = [];
      const warnings = [];
      for (const l of b.lines) {
        const i = catalog.find((i) => i.id === id(l.item)),
          n = qty(l.qty, 0);
        check(i);
        if (i.target > 0 && n > i.target * 2) warnings.push('Выше максимума × 2 · #' + i.id);
        statements.push(
          s(
            'UPDATE stock_counts SET void_at=? WHERE item=? AND day=? AND void_at IS NULL AND (? OR (actor=? AND at>?))',
            at,
            i.id,
            t,
            +d.owner,
            actor,
            at - DAY,
          ),
          s(
            'INSERT INTO stock_counts(item,day,qty,pack,at,actor) VALUES(?,?,?,?,?,?)',
            i.id,
            t,
            n,
            i.pack,
            at,
            actor,
          ),
        );
      }
      if (b.preview || (warnings.length && !b.confirm)) return { warnings };
      await commit(statements, 'stock.count', t, { lines: b.lines }, b.nonce);
      return {};
    }
    case 'waste': {
      const t = entryDate(d, b),
        i = id(b.item),
        n = qty(b.qty),
        reason = str(b.reason, 240, true);
      await commit(
        [
          s(
            `INSERT INTO stock_waste(item,day,qty,pack,reason,at,actor)
        SELECT id,?,?,pack,?,?,? FROM stock_items WHERE id=?`,
            t,
            n,
            reason,
            at,
            actor,
            i,
          ),
        ],
        'stock.waste',
        i,
        { t, n, reason },
        str(b.nonce, 100, true),
      );
      return {};
    }
    case 'void-stock': {
      const table = oneOf(b.table, ['stock_receipts', 'stock_counts', 'stock_waste']);
      const original = await d.get(`SELECT actor,at FROM ${table} WHERE id=? AND void_at IS NULL`, b.id);
      check(
        original && (d.owner || (original.actor === actor && original.at > at - DAY)),
        'Owner required',
        403,
      );
      await commit([s(`UPDATE ${table} SET void_at=? WHERE id=?`, at, b.id)], 'stock.void', b.id, {
        table,
        reason: str(b.reason, 180, true),
      });
      return {};
    }
    case 'item': {
      d.need('owner');
      const fields = [
        str(b.name, 110, true),
        oneOf(b.category, categories),
        oneOf(b.unit, ['ml', 'g', 'pcs', 'leaf']),
        qty(b.pack),
        str(b.supplier),
        str(b.schedule, 32),
        qty(b.minimum || 0, 0),
        qty(b.target || 0, 0),
        +!!b.nightly,
        b.price ? id(b.price) : null,
        +!b.off,
      ];
      check(fields[7] >= fields[6]);
      const k = b.id ? id(b.id) : null;
      if (k)
        check(
          (await d.get('SELECT unit FROM stock_items WHERE id=?', k))?.unit === fields[2],
          'Create a new item to change units.',
        );
      await commit(
        [
          s(
            `INSERT INTO stock_items(id,name,category,unit,pack,supplier,schedule,minimum,target,nightly,price,active)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,category=excluded.category,pack=excluded.pack,
        supplier=excluded.supplier,schedule=excluded.schedule,minimum=excluded.minimum,target=excluded.target,
        nightly=excluded.nightly,price=excluded.price,active=excluded.active`,
            k,
            ...fields,
          ),
          s(
            'INSERT INTO stock_prices(item,at,price,pack) SELECT id,?,price,pack FROM stock_items WHERE name=?',
            at,
            fields[0],
          ),
        ],
        'stock.item',
        k,
        { fields },
      );
      return {};
    }
    case 'recipe': {
      d.need('owner');
      const product = safeParseKey(b.product);
      check(Array.isArray(b.parts) && b.parts.length && b.parts.length < 40);
      const items = await d.rows('SELECT id FROM stock_items WHERE active=1');
      const parts = b.parts.map((p) => {
        check(items.some((i) => i.id === id(p.item)));
        return { item: id(p.item), qty: qty(p.qty) };
      });
      await commit(
        [s('INSERT INTO stock_recipes(product,at,parts) VALUES(?,?,?)', product, at, JSON.stringify(parts))],
        'stock.recipe',
        product,
        { parts },
      );
      return {};
    }
    case 'plan': {
      d.need('owner');
      const t = sqlDay(b.day);
      check(Array.isArray(b.list) && b.list.length <= 300);
      const list = b.list.map((l) => ({ item: id(l.item), qty: qty(l.qty) }));
      await commit(
        [
          s(
            'INSERT OR REPLACE INTO stock_plans VALUES(?,?,?,?,?)',
            t,
            JSON.stringify(list),
            actor,
            at,
            +!!b.approved,
          ),
        ],
        'stock.plan',
        t,
        { list, approved: !!b.approved },
      );
      return {};
    }
    case 'incoming': {
      if (b.id)
        await commit(
          [s('UPDATE office_incoming SET closed_at=? WHERE id=?', at, id(b.id))],
          'incoming.close',
          b.id,
        );
      else
        await commit(
          [s('INSERT INTO office_incoming(item,qty,day) VALUES(?,?,?)', id(b.item), qty(b.qty), today)],
          'incoming',
          b.item,
          { qty: b.qty },
          str(b.nonce, 100, true),
        );
      return {};
    }
    case 'benefit-menu':
    case 'benefit': {
      d.need('desk');
      const client = id(b.client),
        reason = await benefit(d, client);
      check(reason, 'No eligible check-in', 409);
      const variants = (await menuVariants(d)).filter((v) => v.drink);
      if (action === 'benefit-menu') return { variants };
      const product = safeParseKey(b.product),
        variant = variants.find((v) => v.product === product);
      check(variant, 'Unavailable drink');
      await commit(
        [
          s(
            'INSERT INTO office_gifts(at,actor,client,product,price,qty,reason) VALUES(?,?,?,?,?,1,?)',
            at,
            actor,
            client,
            product,
            variant.price,
            reason,
          ),
          s(
            "INSERT INTO gift_tags VALUES('g'||last_insert_rowid(),?,?,NULL,?,?,?)",
            reason,
            client,
            today,
            actor,
            at,
          ),
        ],
        'gift.redeem',
        client,
        { product, reason, today },
        str(b.nonce, 100, true),
      );
      return {};
    }
    case 'manual-gift': {
      const product = safeParseKey(b.product),
        client = b.client ? id(b.client) : null;
      const variant = (await menuVariants(d)).find((v) => v.product === product);
      check(variant?.drink);
      const reason = oneOf(b.reason || 'unclassified', ['staff', 'treat', 'unclassified']);
      await commit(
        [
          s(
            'INSERT INTO office_gifts(at,actor,client,product,price,qty,reason) VALUES(?,?,?,?,?,?,?)',
            at,
            actor,
            client,
            product,
            variant.price,
            number(b.qty || 1, 1, 100),
            reason,
          ),
        ],
        'gift.manual',
        product,
        { client, reason, qty: b.qty },
        str(b.nonce, 100, true),
      );
      return {};
    }
  }
}

// Each source line carries a stable key from the workbook. Re-importing an
// identical file is safe, even if an earlier run stopped between batches.
async function historicalReceipts(d, b, write) {
  d.need('owner');
  check(Array.isArray(b.rows) && b.rows.length > 0 && b.rows.length <= 15, 'Import 1–15 rows');
  const refs = b.rows.map((r) => 'import:' + str(r.ref, 80, true));
  check(new Set(refs).size === refs.length, 'Repeated source link');
  const prior = await d.rows(
    'SELECT ref,raw FROM office_imports WHERE ref IN (' + refs.map(() => '?').join(',') + ')',
    ...refs,
  );
  const catalog = await d.rows('SELECT id,name,pack,category FROM stock_items');
  const ops = [],
    rows = [];
  for (const [i, r] of b.rows.entries()) {
    const ref = refs[i],
      t = sqlDay(str(r.day, 10, true)),
      supplier = str(r.supplier, 120, true),
      note = str(r.note, 500);
    check(t <= d.today, 'Future purchase · ' + ref);
    const item = catalog.find((v) => v.id === Number(r.item) || v.name === r.item);
    check(item, 'Unknown item · ' + ref);
    const amount = id(r.amount),
      n = qty(r.qty),
      pack = qty(r.pack || item.pack);
    const raw = JSON.stringify([ref, t, item.id, n, pack, amount, supplier, note]);
    const old = prior.find((x) => x.ref === ref);
    check(!old || old.raw === raw, 'Changed row · ' + ref, 409);
    rows.push({ ref, name: item.name, amount, existing: !!old });
    if (old) continue;
    ops.push(
      d.s('INSERT INTO office_imports VALUES(?,?,?,?)', ref, d.at, d.actor, raw),
      d.s(
        `INSERT INTO stock_receipts(id,day,at,actor,supplier,note,state,origin)
        VALUES(?,?,?,?,?,?,'approved','import')`,
        ref,
        t,
        t,
        d.actor,
        supplier,
        note,
      ),
      d.s(
        'INSERT INTO stock_lines(receipt,item,qty,pack,amount,category) VALUES(?,?,?,?,?,?)',
        ref,
        item.id,
        n,
        pack,
        amount,
        item.category,
      ),
    );
  }
  if (write && ops.length)
    await d.commit(ops, 'stock.import', refs[0], { refs: rows.filter((r) => !r.existing).map((r) => r.ref) });
  return { rows };
}

// A check-in and the payment/term must both exist. A held desk is not a visit.
export async function benefit(d, client, t = d.today, at = d.at) {
  const attended = await d.get('SELECT 1 FROM office_attendance WHERE client=? AND day=?', client, t);
  if (!attended) return null;
  const member = await d.get(
    `SELECT 1 FROM office_members m JOIN attendance a ON a.membership=m.id
    WHERE m.client=? AND a.day=? AND m.plan='coworking-month-drink' AND m.starts_at<=? AND m.expires_at>? AND m.cancelled_at IS NULL`,
    client,
    t,
    at,
    at,
  );
  if (member) return 'member';
  const paid = await d.get(
    `SELECT 1 FROM office_sales s
    LEFT JOIN visits v ON s.source='v'||v.id
    WHERE ((s.client=? AND v.kind='day' AND coalesce(v.office_plan,'coworking-day')='coworking-day' AND s.at>=? AND s.at<?)
    OR EXISTS(SELECT 1 FROM desk_allocations a JOIN menu_order_items i ON a.item=i.id
      WHERE s.source='o'||i.order_id AND i.item_key='coworking-day' AND a.client=? AND a.day=?))
    AND s.amount>(SELECT coalesce(sum(amount),0) FROM office_refunds WHERE source=s.source) LIMIT 1`,
    client,
    t,
    t + DAY,
    client,
    t,
  );
  return paid ? 'visit' : null;
}
