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

async function createList(d, nonce) {
  // Re-read balances in the write transaction. Never accept the browser's list of zeros.
  await d.commit(
    [
      d.s(
        `UPDATE stock_shopping SET removed_at=? WHERE receipt IS NULL AND removed_at IS NULL AND
      NOT EXISTS(SELECT 1 FROM stock_on_hand h JOIN stock_items i ON i.id=h.item
      WHERE h.item=stock_shopping.item AND i.active=1 AND h.on_hand=0)`,
        d.at,
      ),
      d.s(
        `INSERT INTO stock_shopping(item,qty,actor,at)
      SELECT i.id,1,?,? FROM stock_items i JOIN stock_on_hand h ON h.item=i.id
      WHERE i.active=1 AND h.on_hand=0 ORDER BY i.nightly DESC,i.id
      ON CONFLICT(item) WHERE receipt IS NULL AND removed_at IS NULL DO NOTHING`,
        d.actor,
        d.at,
      ),
    ],
    'inventory.list',
    nonce,
    {},
    nonce,
  );
  return {};
}

function changeLines(values) {
  check(Array.isArray(values) && values.length > 0 && values.length <= 300, 'Choose items');
  const lines = values.map((line) => {
    check(
      line &&
        typeof line === 'object' &&
        Number.isSafeInteger(line.item) &&
        typeof line.before === 'number' &&
        typeof line.change === 'number' &&
        (line.request == null || Number.isSafeInteger(line.request)),
    );
    const item = id(line.item);
    const before = number(line.before, 0, 1e10, false);
    const change = number(line.change, -9999, 9999, false);
    check(change !== 0 && before + change >= 0 && (change < 0 || Number.isInteger(change)), 'Check quantity');
    check(Number(change.toFixed(3)) === change, 'Check quantity');
    check(change > 0 ? Number.isSafeInteger(line.amount) : line.amount == null, 'Check purchase total');
    return {
      item,
      before,
      change,
      request: line.request == null ? 0 : id(line.request),
      amount: change > 0 ? id(line.amount) : null,
    };
  });
  check(new Set(lines.map((l) => l.item)).size === lines.length, 'Choose each item once');
  return lines;
}

export async function onHand(d, action, b, reviewPurchase) {
  d.need('stock');
  const nonce = str(b.nonce, 64, true);
  if (action === 'inventory-new') return newItem(d, b, nonce);
  if (action === 'inventory-list') return createList(d, nonce);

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
    LEFT JOIN stock_shopping s ON s.item=i.id AND s.receipt IS NULL AND s.removed_at IS NULL
    WHERE h.on_hand=json_extract(j.value,'$.before')
      AND coalesce(s.id,0)=json_extract(j.value,'$.request')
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
      d.s(
        `UPDATE stock_shopping SET receipt='inv:'||?||':'||item,
        after_count=(SELECT c.id FROM stock_counts c WHERE c.item=stock_shopping.item AND c.day=? AND c.void_at IS NULL)
        WHERE id IN(SELECT json_extract(value,'$.request') FROM json_each(?) WHERE json_extract(value,'$.change')>0)`,
        nonce,
        d.today,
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
