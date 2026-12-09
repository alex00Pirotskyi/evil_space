const q = v => v == null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replaceAll("'", "''")}'`;
const marker = 'staging-v7-seed@invalid.example';
const cid = `(SELECT id FROM menu_catalogs WHERE created_by_email=${q(marker)} ORDER BY id LIMIT 1)`;
const list = values => values.map(q).join(',');
const loc = value => typeof value === 'string' ? { en: value, ru: value, vi: value } : (value ?? {});
export function seedSql(menu) {
  // Do not overwrite a previously published staging menu or reset staged pricing.
  const lines = [
    `UPDATE pricing_settings SET day_pass_vnd=150000, month_pass_vnd=2500000, updated_at=1 WHERE id=1 AND updated_at=0;`,
    `INSERT INTO menu_catalogs(version,source_json,active,created_at,created_by_email) SELECT ${list([menu.version, JSON.stringify(menu), 1, 1, marker])} WHERE NOT EXISTS(SELECT 1 FROM menu_catalogs);`,
  ];
  menu.groups.forEach((group, gi) => {
    const gn = loc(group.name);
    lines.push(`INSERT OR IGNORE INTO menu_group_translations(catalog_id,group_key,name_en,name_ru,name_vi) SELECT ${cid},${list([group.id,gn.en,gn.ru,gn.vi])} WHERE ${cid} IS NOT NULL;`);
    group.items.forEach((item, ii) => {
      const n = loc(item.name), d = loc(item.description);
      if (item.inquiryOnly === true) return;
      lines.push(`INSERT OR IGNORE INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json) SELECT ${cid},${list([group.id,gn.en,gi,item.id,n.en,item.priceVnd,d.en??null,ii,item.enabled===false?0:1,item.options?.length?JSON.stringify(item.options):null])} WHERE ${cid} IS NOT NULL;`);
      lines.push(`INSERT OR IGNORE INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi) SELECT ${cid},${list([item.id,n.en,n.ru,n.vi,d.en??null,d.ru??null,d.vi??null])} WHERE ${cid} IS NOT NULL;`);
    });
  });
  return lines.join('\n') + '\n';
}
