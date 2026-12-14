-- Update only customer-facing Halva Latte copy, retaining allergen disclosure.
-- New catalog version preserves past orders and all other menu entries.
INSERT INTO menu_catalogs(version,source_json,active,created_at,created_by_email)
SELECT (SELECT COALESCE(MAX(version),0)+1 FROM menu_catalogs),
 json_set(c.source_json,'$.version',(SELECT COALESCE(MAX(version),0)+1 FROM menu_catalogs),
 (SELECT '$.groups['||g.key||'].items['||i.key||'].description' FROM json_each(c.source_json,'$.groups') g, json_each(g.value,'$.items') i WHERE json_extract(i.value,'$.id')='halva-latte' LIMIT 1),json('{"en":"Latte with natural halva at the bottom and natural halva crumbles on top. Contains sesame and milk.","ru":"Латте с натуральной халвой на дне и крошкой натуральной халвы сверху. Содержит кунжут и молоко.","vi":"Latte với halva tự nhiên ở đáy ly và vụn halva tự nhiên rắc bên trên. Có chứa mè và sữa."}')),
 0,unixepoch(),'migration-halva-description-v3@evils.space'
FROM menu_catalogs c
WHERE c.active=1 AND (SELECT '$.groups['||g.key||'].items['||i.key||'].description' FROM json_each(c.source_json,'$.groups') g, json_each(g.value,'$.items') i WHERE json_extract(i.value,'$.id')='halva-latte' LIMIT 1) IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space');

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),group_key,group_name,group_order,item_key,name,price_vnd,
 CASE WHEN item_key='halva-latte' THEN 'Latte with natural halva at the bottom and natural halva crumbles on top. Contains sesame and milk.' ELSE description END,
 item_order,enabled,options_json
FROM menu_items WHERE catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_group_translations(catalog_id,group_key,name_en,name_ru,name_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),group_key,name_en,name_ru,name_vi
FROM menu_group_translations WHERE catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),item_key,name_en,name_ru,name_vi,
 CASE WHEN item_key='halva-latte' THEN 'Latte with natural halva at the bottom and natural halva crumbles on top. Contains sesame and milk.' ELSE description_en END,
 CASE WHEN item_key='halva-latte' THEN 'Латте с натуральной халвой на дне и крошкой натуральной халвы сверху. Содержит кунжут и молоко.' ELSE description_ru END,
 CASE WHEN item_key='halva-latte' THEN 'Latte với halva tự nhiên ở đáy ly và vụn halva tự nhiên rắc bên trên. Có chứa mè và sữa.' ELSE description_vi END
FROM menu_item_translations WHERE catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

-- Localized descriptions must also exist if the active catalog was imported from legacy data.
INSERT OR IGNORE INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'halva-latte',name,'Халва Латте','Latte halva',
 'Latte with natural halva at the bottom and natural halva crumbles on top. Contains sesame and milk.','Латте с натуральной халвой на дне и крошкой натуральной халвы сверху. Содержит кунжут и молоко.','Latte với halva tự nhiên ở đáy ly và vụn halva tự nhiên rắc bên trên. Có chứa mè và sữa.'
FROM menu_items WHERE catalog_id=(SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) AND item_key='halva-latte';

-- Preserve all unrelated draft changes, including an intentional item removal.
UPDATE menu_drafts SET
 source_json=CASE WHEN (SELECT '$.groups['||g.key||'].items['||i.key||'].description' FROM json_each(menu_drafts.source_json,'$.groups') g, json_each(g.value,'$.items') i WHERE json_extract(i.value,'$.id')='halva-latte' LIMIT 1) IS NULL THEN
  json_set(source_json,'$.version',(SELECT version FROM menu_catalogs WHERE id=(SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1)))
 ELSE json_set(source_json,'$.version',(SELECT version FROM menu_catalogs WHERE id=(SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1)),
 (SELECT '$.groups['||g.key||'].items['||i.key||'].description' FROM json_each(menu_drafts.source_json,'$.groups') g, json_each(g.value,'$.items') i WHERE json_extract(i.value,'$.id')='halva-latte' LIMIT 1),json('{"en":"Latte with natural halva at the bottom and natural halva crumbles on top. Contains sesame and milk.","ru":"Латте с натуральной халвой на дне и крошкой натуральной халвы сверху. Содержит кунжут и молоко.","vi":"Latte với halva tự nhiên ở đáy ly và vụn halva tự nhiên rắc bên trên. Có chứa mè và sữa."}')) END,
 base_catalog_id=CASE WHEN base_catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) THEN (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) ELSE base_catalog_id END,
 updated_at=unixepoch()
WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL AND json_valid(source_json);

UPDATE menu_catalogs SET active=0 WHERE active=1 AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-halva-description-v3@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;
UPDATE menu_catalogs SET active=1 WHERE created_by_email='migration-halva-description-v3@evils.space'
 AND NOT EXISTS(SELECT 1 FROM menu_catalogs WHERE active=1);
