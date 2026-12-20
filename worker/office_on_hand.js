import { check, id, number, str } from './office_common.js';

const normalizeName = (value) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

async function newItem(d, b, nonce) {
  const name = str(b.name, 110, true).replace(/\s+/g, ' ');
  const duplicate = (await d.rows('SELECT name FROM stock_items')).find(
    (i) => normalizeName(i.name) === normalizeName(name),
  );
  if (duplicate) {
    const prior = await d.get('SELECT payload FROM office_actions WHERE actor=? AND nonce=?', d.actor, nonce);
    check(
      prior?.payload === JSON.stringify(['inventory.new', nonce, { name }]),
      'This name is already in use.',
      409,
    );
    return {};
  }
  // Staff can add a name only. Prices, suppliers and thresholds stay with the owner.
  await d.commit(
    [
      d.guard('NOT EXISTS(SELECT 1 FROM stock_items WHERE name=? COLLATE NOCASE)', name),
      d.s(
        `INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly)
      VALUES(?,'other','pcs',1,'','',0,0,0)`,
        name,
      ),
    ],
    'inventory.new',
    nonce,
    { name },
    nonce,
  );
  return {};
}

function purchaseTotal(line, change) {
  const { amount, unitPrice } = line;
  if (change < 0) {
    check(amount == null && unitPrice == null, 'Usage has no price');
    return null;
  }
  check((amount == null) !== (unitPrice == null), 'Enter one price per item');
  const price = unitPrice ?? amount;
  check(Number.isSafeInteger(price), 'Check purchase price');
  return id(unitPrice == null ? price : id(price) * change);
}

function changeLines(values) {
  check(Array.isArray(values) && values.length > 0 && values.length <= 300, 'Choose items');
  const lines = values.map((line) => {
    check(
      line &&
        typeof line === 'object' &&
        Number.isSafeInteger(line.item) &&
        typeof line.before === 'number' &&
        typeof line.change === 'number',
    );
    const item = id(line.item);
    const before = number(line.before, 0, 1e10, false);
    const change = number(line.change, -9999, 9999, false);
    check(change !== 0 && before + change >= 0 && (change < 0 || Number.isInteger(change)), 'Check quantity');
    check(Number(change.toFixed(3)) === change, 'Check quantity');
    return { item, before, change, amount: purchaseTotal(line, change) };
  });
  check(new Set(lines.map((l) => l.item)).size === lines.length, 'Choose each item once');
  return lines;
}

export async function onHand(d, action, b, reviewPurchase) {
  d.need('stock');
  const nonce = str(b.nonce, 64, true);
  if (action === 'inventory-new') return newItem(d, b, nonce);

  const lines = changeLines(b.lines);
  const prior = await d.get('SELECT payload FROM office_actions WHERE actor=? AND nonce=?', d.actor, nonce);
  if (prior) {
    check(
      prior.payload === JSON.stringify(['inventory.save', nonce, { lines }]),
      'Request already used',
      409,
    );
    return { replayed: true };
  }
  const bought = lines
    .filter((l) => l.change > 0)
    .map((l) => ({ item: l.item, qty: l.change, amount: l.amount }));
  const review = bought.length ? await reviewPurchase(d, bought, d.today, null, true) : null;
  if (review?.warnings.length && b.confirm !== true) return { warnings: review.warnings };
  const state = review?.state || 'approved';
  const details = JSON.stringify(
    lines.map((l) => {
      const purchase = review?.lines.find((p) => p.item === l.item);
      return {
        ...l,
        pack: purchase?.pack,
        category: purchase?.category,
        ref: l.change > 0 ? 'inv:' + nonce + ':' + l.item : null,
      };
    }),
  );

  // The entire basket succeeds or fails together. Each positive line has its own
  // receipt, so correcting one product never reverses another. Blank prices and
  // concurrent modifications must not leave a partial expense or usage record.
  const ops = [
    d.guard(
      `(SELECT count(*) FROM json_each(?) j
    JOIN stock_items i ON i.id=json_extract(j.value,'$.item') AND i.active=1
    JOIN stock_on_hand h ON h.item=i.id
    WHERE h.on_hand=json_extract(j.value,'$.before')
      AND (json_extract(j.value,'$.change')<0 OR
        (i.pack=json_extract(j.value,'$.pack') AND i.category=json_extract(j.value,'$.category'))))=?`,
      details,
      lines.length,
    ),
  ];
  if (bought.length) {
    ops.push(
      d.s(
        `INSERT INTO stock_receipts(id,day,at,actor,supplier,state,origin)
        SELECT json_extract(j.value,'$.ref'),?,?,?,i.supplier,?,'inventory'
        FROM json_each(?) j JOIN stock_items i ON i.id=json_extract(j.value,'$.item')
        WHERE json_extract(j.value,'$.change')>0`,
        d.today,
        d.at,
        d.actor,
        state,
        details,
      ),
      d.s(
        `INSERT INTO stock_lines(receipt,item,qty,pack,amount,category)
        SELECT json_extract(value,'$.ref'),json_extract(value,'$.item'),json_extract(value,'$.change'),
          json_extract(value,'$.pack'),json_extract(value,'$.amount'),json_extract(value,'$.category')
        FROM json_each(?) WHERE json_extract(value,'$.change')>0`,
        details,
      ),
    );
  }
  if (bought.length !== lines.length)
    ops.push(
      d.s(
        `INSERT INTO stock_used(item,qty,pack,day,at,actor,batch,after_line)
    SELECT i.id,-json_extract(j.value,'$.change'),i.pack,?,?,?,?,coalesce((SELECT max(id) FROM stock_lines),0)
    FROM json_each(?) j JOIN stock_items i ON i.id=json_extract(j.value,'$.item')
    WHERE json_extract(j.value,'$.change')<0`,
        d.today,
        d.at,
        d.actor,
        nonce,
        details,
      ),
    );
  await d.commit(ops, 'inventory.save', nonce, { lines }, nonce);
  return { state };
}
