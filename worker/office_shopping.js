// All inventory views read physical stock. There is no second list to maintain.
export function inventoryItems(d) {
  d.need('stock');
  return d.rows(`SELECT i.id,i.name,h.on_hand AS onHand
    FROM stock_items i JOIN stock_on_hand h ON h.item=i.id
    WHERE i.active=1 ORDER BY i.nightly DESC,i.id`);
}

export const missingItems = (items) => items.filter((i) => i.onHand === 0);

// Tablets still running the previous admin can read their old response shape.
// Even the old create-list button only reads the current balances.
export async function legacyStockView(d) {
  const items = await inventoryItems(d);
  const open = missingItems(items).map((i) => ({ item: i.id, name: i.name, qty: 1, id: null }));
  return { items, open, bought: [], today: d.today };
}
