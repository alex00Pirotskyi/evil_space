-- Publish the approved coworking v7 rates in the actual D1 catalog, not just the bundled file.

-- Copy the active catalog first. All previous catalog rows, orders, promo redemptions and payments remain intact.

-- One-time migration: subsequent admin publishes continue to control the catalog.

INSERT INTO menu_catalogs(version,source_json,active,created_at,created_by_email)
SELECT (SELECT COALESCE(MAX(version),0)+1 FROM menu_catalogs), json_set(c.source_json, '$.version', (SELECT COALESCE(MAX(version),0)+1 FROM menu_catalogs), '$.groups', json((
  SELECT json_group_array(json(entry)) FROM (
    SELECT 0 AS ord, '{"id":"coworking","name":{"en":"Coworking","ru":"Коворкинг","vi":"Coworking"},"items":[{"id":"coworking-four-hours","name":{"en":"4 hours","ru":"4 часа","vi":"4 giờ"},"priceVnd":100000,"enabled":true},{"id":"coworking-day","name":{"en":"Day pass","ru":"День","vi":"Vé ngày"},"priceVnd":150000,"description":{"en":"Full-day access, drink included","ru":"Доступ на весь день, напиток включён","vi":"Sử dụng cả ngày, bao gồm đồ uống"},"enabled":true},{"id":"coworking-month","name":{"en":"Monthly membership","ru":"Абонемент на месяц","vi":"Gói thành viên tháng"},"priceVnd":2500000,"description":{"en":"One month coworking access","ru":"Доступ в коворкинг на один месяц","vi":"Sử dụng coworking trong một tháng"},"enabled":true},{"id":"coworking-month-drink","name":{"en":"Monthly + drink","ru":"Месяц + напиток","vi":"Gói tháng + đồ uống"},"priceVnd":3000000,"enabled":true},{"id":"monitor-rental","name":{"en":"Monitor rental / day","ru":"Аренда монитора / день","vi":"Thuê màn hình / ngày"},"priceVnd":50000,"enabled":true},{"id":"coworking-private-room","name":{"en":"Private room / hour","ru":"Приватная комната / час","vi":"Phòng riêng / giờ"},"priceVnd":100000,"description":{"en":"One hour. Arrange availability with staff.","ru":"Один час. Уточните наличие у сотрудников.","vi":"Một giờ. Vui lòng hỏi nhân viên về phòng trống."},"enabled":true},{"id":"coworking-private-office","name":{"en":"Private office","ru":"Отдельный офис","vi":"Văn phòng riêng"},"priceVnd":null,"inquiryOnly":true,"description":{"en":"Contact us for availability and pricing","ru":"Уточните наличие и стоимость у нас","vi":"Liên hệ để biết tình trạng phòng và giá"},"enabled":true}]}' AS entry
    UNION ALL
    SELECT CAST(g.key AS INTEGER)+1, json_set(g.value,'$.items',json((
      SELECT json_group_array(json(i.value)) FROM json_each(g.value,'$.items') i
      WHERE json_extract(i.value,'$.id') NOT IN ('coworking-four-hours', 'coworking-day', 'coworking-month', 'coworking-month-drink', 'monitor-rental', 'coworking-private-room', 'coworking-private-office', 'storage-locker-month', 'private-room', 'private-room-hour', 'private-office', 'screen-rental')
    ))) FROM json_each(c.source_json,'$.groups') g
    WHERE json_extract(g.value,'$.id') NOT IN ('coworking','storage-locker')
      AND EXISTS (SELECT 1 FROM json_each(g.value,'$.items') i
        WHERE json_extract(i.value,'$.id') NOT IN ('coworking-four-hours', 'coworking-day', 'coworking-month', 'coworking-month-drink', 'monitor-rental', 'coworking-private-room', 'coworking-private-office', 'storage-locker-month', 'private-room', 'private-room-hour', 'private-office', 'screen-rental'))
    ORDER BY ord
  )
))), 0, unixepoch(), 'migration-coworking-v7@evils.space'
FROM menu_catalogs c WHERE c.active=1
  AND NOT EXISTS (SELECT 1 FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space');

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),group_key,group_name,group_order+1,item_key,name,price_vnd,description,item_order,enabled,options_json
FROM menu_items WHERE catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL
  AND group_key NOT IN ('coworking','storage-locker') AND item_key NOT IN ('coworking-four-hours', 'coworking-day', 'coworking-month', 'coworking-month-drink', 'monitor-rental', 'coworking-private-room', 'coworking-private-office', 'storage-locker-month', 'private-room', 'private-room-hour', 'private-office', 'screen-rental');

INSERT INTO menu_group_translations(catalog_id,group_key,name_en,name_ru,name_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),t.group_key,t.name_en,t.name_ru,t.name_vi
FROM menu_group_translations t WHERE t.catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL
  AND EXISTS (SELECT 1 FROM menu_items i WHERE i.catalog_id=(SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) AND i.group_key=t.group_key);

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),t.item_key,t.name_en,t.name_ru,t.name_vi,t.description_en,t.description_ru,t.description_vi
FROM menu_item_translations t WHERE t.catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL
  AND EXISTS (SELECT 1 FROM menu_items i WHERE i.catalog_id=(SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) AND i.item_key=t.item_key);

INSERT INTO menu_group_translations(catalog_id,group_key,name_en,name_ru,name_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking','Коворкинг','Coworking' WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking',0,'coworking-four-hours','4 hours',100000,NULL,0,1,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking-four-hours','4 hours','4 часа','4 giờ',NULL,NULL,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking',0,'coworking-day','Day pass',150000,'Full-day access, drink included',1,1,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking-day','Day pass','День','Vé ngày','Full-day access, drink included','Доступ на весь день, напиток включён','Sử dụng cả ngày, bao gồm đồ uống' WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking',0,'coworking-month','Monthly membership',2500000,'One month coworking access',2,1,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking-month','Monthly membership','Абонемент на месяц','Gói thành viên tháng','One month coworking access','Доступ в коворкинг на один месяц','Sử dụng coworking trong một tháng' WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking',0,'coworking-month-drink','Monthly + drink',3000000,NULL,3,1,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking-month-drink','Monthly + drink','Месяц + напиток','Gói tháng + đồ uống',NULL,NULL,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking',0,'monitor-rental','Monitor rental / day',50000,NULL,4,1,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'monitor-rental','Monitor rental / day','Аренда монитора / день','Thuê màn hình / ngày',NULL,NULL,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_items(catalog_id,group_key,group_name,group_order,item_key,name,price_vnd,description,item_order,enabled,options_json)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking','Coworking',0,'coworking-private-room','Private room / hour',100000,'One hour. Arrange availability with staff.',5,1,NULL WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

INSERT INTO menu_item_translations(catalog_id,item_key,name_en,name_ru,name_vi,description_en,description_ru,description_vi)
SELECT (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1),'coworking-private-room','Private room / hour','Приватная комната / час','Phòng riêng / giờ','One hour. Arrange availability with staff.','Один час. Уточните наличие у сотрудников.','Một giờ. Vui lòng hỏi nhân viên về phòng trống.' WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;

-- Keep unrelated unsaved draft changes; replace only the workspace offerings.
UPDATE menu_drafts SET
  source_json=json_set(source_json, '$.version', (SELECT version FROM menu_catalogs WHERE id=(SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1)), '$.groups', json((
  SELECT json_group_array(json(entry)) FROM (
    SELECT 0 AS ord, '{"id":"coworking","name":{"en":"Coworking","ru":"Коворкинг","vi":"Coworking"},"items":[{"id":"coworking-four-hours","name":{"en":"4 hours","ru":"4 часа","vi":"4 giờ"},"priceVnd":100000,"enabled":true},{"id":"coworking-day","name":{"en":"Day pass","ru":"День","vi":"Vé ngày"},"priceVnd":150000,"description":{"en":"Full-day access, drink included","ru":"Доступ на весь день, напиток включён","vi":"Sử dụng cả ngày, bao gồm đồ uống"},"enabled":true},{"id":"coworking-month","name":{"en":"Monthly membership","ru":"Абонемент на месяц","vi":"Gói thành viên tháng"},"priceVnd":2500000,"description":{"en":"One month coworking access","ru":"Доступ в коворкинг на один месяц","vi":"Sử dụng coworking trong một tháng"},"enabled":true},{"id":"coworking-month-drink","name":{"en":"Monthly + drink","ru":"Месяц + напиток","vi":"Gói tháng + đồ uống"},"priceVnd":3000000,"enabled":true},{"id":"monitor-rental","name":{"en":"Monitor rental / day","ru":"Аренда монитора / день","vi":"Thuê màn hình / ngày"},"priceVnd":50000,"enabled":true},{"id":"coworking-private-room","name":{"en":"Private room / hour","ru":"Приватная комната / час","vi":"Phòng riêng / giờ"},"priceVnd":100000,"description":{"en":"One hour. Arrange availability with staff.","ru":"Один час. Уточните наличие у сотрудников.","vi":"Một giờ. Vui lòng hỏi nhân viên về phòng trống."},"enabled":true},{"id":"coworking-private-office","name":{"en":"Private office","ru":"Отдельный офис","vi":"Văn phòng riêng"},"priceVnd":null,"inquiryOnly":true,"description":{"en":"Contact us for availability and pricing","ru":"Уточните наличие и стоимость у нас","vi":"Liên hệ để biết tình trạng phòng và giá"},"enabled":true}]}' AS entry
    UNION ALL
    SELECT CAST(g.key AS INTEGER)+1, json_set(g.value,'$.items',json((
      SELECT json_group_array(json(i.value)) FROM json_each(g.value,'$.items') i
      WHERE json_extract(i.value,'$.id') NOT IN ('coworking-four-hours', 'coworking-day', 'coworking-month', 'coworking-month-drink', 'monitor-rental', 'coworking-private-room', 'coworking-private-office', 'storage-locker-month', 'private-room', 'private-room-hour', 'private-office', 'screen-rental')
    ))) FROM json_each(source_json,'$.groups') g
    WHERE json_extract(g.value,'$.id') NOT IN ('coworking','storage-locker')
      AND EXISTS (SELECT 1 FROM json_each(g.value,'$.items') i
        WHERE json_extract(i.value,'$.id') NOT IN ('coworking-four-hours', 'coworking-day', 'coworking-month', 'coworking-month-drink', 'monitor-rental', 'coworking-private-room', 'coworking-private-office', 'storage-locker-month', 'private-room', 'private-room-hour', 'private-office', 'screen-rental'))
    ORDER BY ord
  )
))),
  base_catalog_id=CASE WHEN base_catalog_id=(SELECT id FROM menu_catalogs WHERE active=1 LIMIT 1) THEN (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) ELSE base_catalog_id END,
  updated_at=unixepoch()
WHERE (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL AND json_valid(source_json);

-- The old catalog remains available to every historical order.
UPDATE menu_catalogs SET active=0 WHERE active=1 AND (SELECT id FROM menu_catalogs WHERE created_by_email='migration-coworking-v7@evils.space' AND active=0 AND version>(SELECT version FROM menu_catalogs WHERE active=1) ORDER BY id DESC LIMIT 1) IS NOT NULL;
UPDATE menu_catalogs SET active=1 WHERE created_by_email='migration-coworking-v7@evils.space'
  AND NOT EXISTS (SELECT 1 FROM menu_catalogs WHERE active=1);

-- Synchronize the separate booking-price settings with the approved base rates.
UPDATE pricing_settings SET day_pass_vnd=150000, month_pass_vnd=2500000,
  updated_at=unixepoch(), updated_by_email='migration-coworking-v7@evils.space'
WHERE id=1 AND (day_pass_vnd<>150000 OR month_pass_vnd<>2500000);
