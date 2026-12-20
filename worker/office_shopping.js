import { check, id, number, str } from './office_common.js';

// No current costs, supplier history or other employees' prices in the picker.
export function openShopping(d) {
  return d.rows(`SELECT s.id,s.item,s.qty,i.name FROM stock_shopping s
    JOIN stock_items i ON i.id=s.item
    WHERE s.receipt IS NULL AND s.removed_at IS NULL AND i.active=1 ORDER BY s.id`);
}

export async function shopping(d, action, b, receive) {
  d.need('stock');
  if (action === 'shopping') {
    const [items, open, bought] = await Promise.all([
      d.rows(`SELECT i.id,i.name,b.on_hand AS onHand FROM stock_items i JOIN stock_on_hand b ON b.item=i.id
        WHERE i.active=1 ORDER BY i.nightly DESC,i.id`),
      openShopping(d),
      d.rows(
        `SELECT l.id,l.item,i.name,l.qty,r.state,
        CASE WHEN r.actor=? OR ? THEN l.amount END amount
        FROM stock_receipts r JOIN stock_lines l ON l.receipt=r.id
        JOIN stock_items i ON i.id=l.item
        WHERE r.origin IN ('shopping','inventory') AND r.day=? AND r.void_at IS NULL AND r.state!='rejected'
        ORDER BY r.at DESC,l.id DESC`,
        d.actor,
        +d.owner,
        d.today,
      ),
    ]);
    return { items, open, bought, today: d.today };
  }
  const nonce = str(b.nonce, 100, true);
  if (action === 'shopping-add') {
    check(Array.isArray(b.lines) && b.lines.length && b.lines.length <= 300, 'Choose items');
    const lines = b.lines.map((l) => ({ item: id(l?.item), qty: number(l?.qty ?? 1, 1, 9999) }));
    check(new Set(lines.map((l) => l.item)).size === lines.length, 'Choose each item once');
    const payload = JSON.stringify(lines);
    await d.commit(
      [
        d.guard(
          `(SELECT count(*) FROM json_each(?) x JOIN stock_items i ON i.id=json_extract(x.value,'$.item') WHERE i.active=1)=?`,
          payload,
          lines.length,
        ),
        d.s(
          `INSERT INTO stock_shopping(item,qty,actor,at)
      SELECT json_extract(value,'$.item'),json_extract(value,'$.qty'),?,? FROM json_each(?) WHERE true
      ON CONFLICT(item) WHERE receipt IS NULL AND removed_at IS NULL DO NOTHING`,
          d.actor,
          d.at,
          payload,
        ),
      ],
      'shopping.add',
      nonce,
      { lines },
      nonce,
    );
    return {};
  }
  const key = id(b.id);
  const available = `EXISTS(SELECT 1 FROM stock_shopping WHERE id=? AND receipt IS NULL AND removed_at IS NULL)`;
  if (action === 'shopping-remove') {
    await d.commit(
      [d.guard(available, key), d.s('UPDATE stock_shopping SET removed_at=? WHERE id=?', d.at, key)],
      'shopping.remove',
      key,
      {},
      nonce,
    );
    return {};
  }
  check(action === 'shopping-buy');
  const row = await d.get(
    `SELECT s.id,s.item,s.qty,s.receipt,i.supplier,r.actor,r.state,r.void_at,
      l.amount,l.qty AS paidQty FROM stock_shopping s JOIN stock_items i ON i.id=s.item
      LEFT JOIN stock_receipts r ON r.id=s.receipt LEFT JOIN stock_lines l ON l.receipt=r.id AND l.item=s.item
      WHERE s.id=? AND i.active=1 AND s.removed_at IS NULL`,
    key,
  );
  check(row, 'List changed. Refresh the list.', 409);
  const amount = id(b.amount),
    qty = number(b.qty ?? row.qty, 1, 9999);
  if (row.receipt) {
    check(
      row.receipt === nonce &&
        row.actor === d.actor &&
        row.amount === amount &&
        row.paidQty === qty &&
        row.void_at === null &&
        row.state !== 'rejected',
      'This item has already been processed.',
      409,
    );
    return { state: row.state };
  }
  // Construct the receipt here. API clients cannot pick a date, item, supplier,
  // source, approval or an arbitrary expense through the quick purchase action.
  return receive(
    d,
    {
      nonce,
      confirm: b.confirm === true,
      supplier: row.supplier,
      lines: [{ item: row.item, qty, amount }],
    },
    row,
  );
}
