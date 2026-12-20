-- Additive. No historic customer inserts, signup grants or revenue changes.
ALTER TABLE admin_sessions ADD COLUMN owner_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admins ADD COLUMN office_roles TEXT NOT NULL DEFAULT 'desk,stock';
CREATE TABLE office_audit (
 id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL,
 detail TEXT NOT NULL DEFAULT '{}', at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX office_audit_time ON office_audit(at);
CREATE TABLE office_actions (
 actor TEXT NOT NULL, nonce TEXT NOT NULL, payload TEXT NOT NULL, at INTEGER NOT NULL,
 PRIMARY KEY(actor,nonce)
);
CREATE TABLE office_config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
ALTER TABLE customers ADD COLUMN archived_at INTEGER;
ALTER TABLE customers ADD COLUMN referral TEXT;
ALTER TABLE customers ADD COLUMN feedback TEXT;
ALTER TABLE customers ADD COLUMN office_revision INTEGER NOT NULL DEFAULT 0;
CREATE TABLE client_links (
 source INTEGER PRIMARY KEY, target INTEGER NOT NULL REFERENCES customers(id),
 actor TEXT NOT NULL, at INTEGER NOT NULL, CHECK(source != target)
);
CREATE INDEX client_link_target ON client_links(target);
CREATE TABLE contact_history (
 id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, kind TEXT NOT NULL,
 value TEXT NOT NULL, at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(customer_id,kind,value)
);
CREATE TRIGGER office_history AFTER UPDATE OF phone,telegram,contact_other,email,name ON customers
BEGIN
 INSERT OR IGNORE INTO contact_history(customer_id,kind,value)
 SELECT OLD.id,'phone',OLD.phone WHERE OLD.phone IS NOT NEW.phone AND length(trim(OLD.phone))>0
 UNION ALL SELECT OLD.id,'telegram',OLD.telegram WHERE OLD.telegram IS NOT NEW.telegram AND length(trim(OLD.telegram))>0
 UNION ALL SELECT OLD.id,'other',OLD.contact_other WHERE OLD.contact_other IS NOT NEW.contact_other AND length(trim(OLD.contact_other))>0
 UNION ALL SELECT OLD.id,'email',OLD.email WHERE OLD.email IS NOT NEW.email AND length(trim(OLD.email))>0
 UNION ALL SELECT OLD.id,'name',OLD.name WHERE OLD.name IS NOT NEW.name AND length(trim(OLD.name))>0;
 UPDATE customers SET office_revision=office_revision+1 WHERE id=NEW.id;
END;
CREATE TRIGGER office_telegram_history AFTER UPDATE OF telegram_username ON customer_telegram_links
WHEN OLD.telegram_username != NEW.telegram_username AND OLD.telegram_username != ''
BEGIN
 INSERT OR IGNORE INTO contact_history(customer_id,kind,value) VALUES(OLD.customer_id,'telegram',OLD.telegram_username);
END;
-- A negative profile key means a retained booking with no surviving client.
CREATE VIEW office_profiles AS
 SELECT id,name,phone,telegram,email,contact_other,created_at,archived_at FROM customers
 UNION ALL SELECT -b.id,coalesce(nullif(b.name,''),'Guest'),
 CASE WHEN contact_type='phone' THEN contact_value END,
 CASE WHEN contact_type='telegram' THEN contact_value END,NULL,NULL,b.created_at,NULL
 FROM booking_requests b LEFT JOIN customers c ON b.customer_id=c.id WHERE c.id IS NULL;
CREATE VIEW office_contacts AS
 WITH base(cid,kind,value,origin,at,verified) AS (
 SELECT id,'phone',phone,'profile',created_at,0 FROM customers
 UNION ALL SELECT id,'telegram',telegram,'profile',created_at,0 FROM customers
 UNION ALL SELECT id,'email',email,'profile',created_at,0 FROM customers
 UNION ALL SELECT id,'other',contact_other,'profile',created_at,0 FROM customers
 ), extra(cid,kind,value,origin,at,verified) AS (
 SELECT coalesce(c.id,-b.id),b.contact_type,b.contact_value,'booking #'||b.id,b.created_at,0
 FROM booking_requests b LEFT JOIN customers c ON c.id=b.customer_id
 UNION ALL SELECT customer_id,'telegram',telegram_username,'telegram',updated_at,1 FROM customer_telegram_links
 UNION ALL SELECT customer_id,'telegram_id',cast(telegram_user_id AS TEXT),'telegram',updated_at,1 FROM customer_telegram_links
 UNION ALL SELECT customer_id,CASE WHEN provider='telegram' THEN 'telegram_id' ELSE provider END,
 provider_subject,'account',verified_at,1 FROM customer_identities WHERE provider IN ('phone','telegram')
 ), observations AS (
 SELECT * FROM base UNION ALL SELECT * FROM extra
 UNION ALL SELECT customer_id,provider,display_value,'account',verified_at,1 FROM customer_identities
 UNION ALL SELECT customer_id,kind,value,'previous',at,0 FROM contact_history)
 SELECT coalesce(l.target,cid) AS client,cid,kind,value,origin,observations.at,verified
 FROM observations LEFT JOIN client_links l ON l.source=cid WHERE length(trim(value))>0;
CREATE TABLE booking_devices (
 booking_id INTEGER PRIMARY KEY REFERENCES booking_requests(id) ON DELETE CASCADE,
 info_json TEXT NOT NULL CHECK(json_valid(info_json)), at INTEGER NOT NULL
);
ALTER TABLE memberships ADD COLUMN plan TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE memberships ADD COLUMN cancelled_at INTEGER;
ALTER TABLE memberships ADD COLUMN order_item INTEGER;
ALTER TABLE memberships ADD COLUMN order_unit INTEGER;
ALTER TABLE memberships ADD COLUMN amount_paid INTEGER;
ALTER TABLE memberships ADD COLUMN sale_key TEXT;
CREATE UNIQUE INDEX membership_unit ON memberships(order_item,order_unit);
CREATE UNIQUE INDEX membership_sale ON memberships(sale_key);
CREATE INDEX member_active ON memberships(customer_id,expires_at,starts_at);
CREATE TABLE attendance (
 client INTEGER NOT NULL REFERENCES customers(id), day INTEGER NOT NULL,
 at INTEGER NOT NULL, actor TEXT NOT NULL, membership INTEGER, PRIMARY KEY(client,day)
);
CREATE TABLE office_refunds (
 id INTEGER PRIMARY KEY, source TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0),
 reason TEXT NOT NULL, actor TEXT NOT NULL, at INTEGER NOT NULL, method TEXT NOT NULL
);
CREATE INDEX office_refunds_source ON office_refunds(source);
CREATE VIEW office_sales AS
 SELECT 'v'||id source,customer_id client,created_at at,amount,payment_method method,
 kind title,created_by_email actor,membership_id member FROM visits
 WHERE amount>0 AND deleted_at IS NULL AND (payment_method IN ('cash','qr') OR
 (booking_request_id IS NULL AND NOT EXISTS(SELECT 1 FROM booking_requests b WHERE b.accepted_visit_id=visits.id)))
 UNION ALL SELECT 'o'||id,customer_id,coalesce(paid_at,created_at),amount_vnd,payment_method,
 item_name,paid_by_email,NULL FROM menu_orders WHERE status='paid' AND deleted_at IS NULL;
CREATE TABLE office_sale_links(source TEXT PRIMARY KEY, client INTEGER NOT NULL REFERENCES customers(id));
CREATE TABLE office_campaigns(id INTEGER PRIMARY KEY,title TEXT NOT NULL,start INTEGER NOT NULL,
 end INTEGER NOT NULL,budget INTEGER NOT NULL,terms TEXT NOT NULL);
CREATE TABLE office_gifts (
 id INTEGER PRIMARY KEY, at INTEGER NOT NULL, actor TEXT NOT NULL, client INTEGER,
 product TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL, reason TEXT NOT NULL
);
CREATE TABLE gift_tags(
 line TEXT PRIMARY KEY, reason TEXT NOT NULL, client INTEGER, campaign INTEGER REFERENCES office_campaigns(id),
 day INTEGER, actor TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE UNIQUE INDEX gift_once ON gift_tags(client,day) WHERE reason IN ('visit','member');
-- Give free batches public-safe references independent of the checkout token.
ALTER TABLE free_drink_batches ADD COLUMN ref TEXT;
UPDATE free_drink_batches SET ref=lower(hex(randomblob(12)));
CREATE UNIQUE INDEX office_free_ref ON free_drink_batches(ref);
CREATE TRIGGER office_free_key AFTER INSERT ON free_drink_batches WHEN NEW.ref IS NULL
BEGIN
 UPDATE free_drink_batches SET ref=lower(hex(randomblob(12))) WHERE token_hash=NEW.token_hash;
END;
CREATE VIEW office_units AS
 SELECT 'p'||i.id line,'o'||o.id source,i.item_key product,
 lower(coalesce(json_extract(i.selection_json,'$.size'),json_extract(i.selection_json,'$.brand'),
 json_extract(i.selection_json,'$.drink'),nullif(i.selection_summary,''),'std')) variant,
 i.item_name label,i.quantity qty,i.unit_price_vnd price,0 free,coalesce(o.paid_at,o.created_at) at,
 o.customer_id client, o.paid_by_email actor, i.group_key category
 FROM menu_order_items i JOIN menu_orders o ON o.id=i.order_id
 WHERE o.status='paid' AND o.deleted_at IS NULL
 UNION ALL
 SELECT 'f'||f.ref||'-'||j.key,'o'||o.id,json_extract(j.value,'$.item_key'),
 lower(coalesce(json_extract(j.value,'$.variant'),nullif(json_extract(j.value,'$.selection_summary'),''),'std')),
 json_extract(j.value,'$.item_name'),json_extract(j.value,'$.quantity'),json_extract(j.value,'$.unit_price_vnd'),
 1,coalesce(o.paid_at,f.recorded_at),o.customer_id,f.recorded_by,'free'
 FROM free_drink_batches f LEFT JOIN menu_orders o ON f.menu_order_id=o.id,json_each(f.items_json) j
 WHERE f.menu_order_id IS NULL OR (o.status='paid' AND o.deleted_at IS NULL)
 UNION ALL SELECT 'g'||id,NULL,substr(product,1,instr(product,':')-1),substr(product,instr(product,':')+1),
 product,qty,price,1,at,client,actor,'manual' FROM office_gifts;
CREATE TABLE stock_items (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, category TEXT NOT NULL, unit TEXT NOT NULL,
 pack REAL NOT NULL CHECK(pack>0), supplier TEXT NOT NULL, schedule TEXT NOT NULL,
 minimum REAL NOT NULL, target REAL NOT NULL, nightly INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1,
 price INTEGER, estimated INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE stock_receipts (
 id TEXT PRIMARY KEY, day INTEGER NOT NULL, at INTEGER NOT NULL, actor TEXT NOT NULL,
 supplier TEXT NOT NULL, image TEXT, note TEXT, state TEXT NOT NULL,
 campaign INTEGER, delivery INTEGER NOT NULL DEFAULT 0, origin TEXT NOT NULL DEFAULT 'web',
 reason TEXT, void_at INTEGER
);
CREATE TABLE stock_lines (
 id INTEGER PRIMARY KEY, receipt TEXT NOT NULL REFERENCES stock_receipts(id),
 item INTEGER NOT NULL REFERENCES stock_items(id), qty REAL NOT NULL CHECK(qty>0),
 pack REAL NOT NULL CHECK(pack>0), amount INTEGER NOT NULL CHECK(amount>0),category TEXT NOT NULL
);
CREATE INDEX stock_price_lookup ON stock_lines(item,receipt);
CREATE INDEX stock_receipt_day ON stock_receipts(day,void_at);
CREATE TABLE stock_counts (
 id INTEGER PRIMARY KEY, item INTEGER NOT NULL REFERENCES stock_items(id),day INTEGER NOT NULL,
 qty REAL NOT NULL CHECK(qty>=0),pack REAL NOT NULL, at INTEGER NOT NULL,actor TEXT NOT NULL,void_at INTEGER
);
CREATE UNIQUE INDEX stock_count_day ON stock_counts(item,day) WHERE void_at IS NULL;
CREATE TABLE stock_waste (
 id INTEGER PRIMARY KEY, item INTEGER NOT NULL REFERENCES stock_items(id),day INTEGER NOT NULL,
 qty REAL NOT NULL CHECK(qty>0),pack REAL NOT NULL,reason TEXT NOT NULL,
 at INTEGER NOT NULL,actor TEXT NOT NULL,void_at INTEGER
);
CREATE TABLE stock_recipes (
 id INTEGER PRIMARY KEY,product TEXT NOT NULL,at INTEGER NOT NULL,parts TEXT NOT NULL CHECK(json_valid(parts))
);
CREATE INDEX recipe_history ON stock_recipes(product,at DESC);
CREATE TABLE stock_prices (id INTEGER PRIMARY KEY,item INTEGER NOT NULL,at INTEGER NOT NULL, price INTEGER,pack REAL NOT NULL);
CREATE INDEX stock_price_at ON stock_prices(item,at);
CREATE TABLE stock_plans(day INTEGER PRIMARY KEY, list TEXT NOT NULL, actor TEXT NOT NULL,at INTEGER NOT NULL, approved INTEGER NOT NULL);
CREATE TABLE office_expenses (
 id INTEGER PRIMARY KEY,day INTEGER NOT NULL,at INTEGER NOT NULL,actor TEXT NOT NULL,
 title TEXT NOT NULL,amount INTEGER NOT NULL,kind TEXT NOT NULL,paid INTEGER NOT NULL,void_at INTEGER
);
CREATE TABLE office_jobs (job TEXT PRIMARY KEY, state TEXT NOT NULL, tries INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE stock_drafts (admin INTEGER PRIMARY KEY, data TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE office_notices (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, job TEXT UNIQUE);
CREATE TABLE office_imports (ref TEXT PRIMARY KEY, at INTEGER NOT NULL, actor TEXT NOT NULL, raw TEXT NOT NULL);

-- Provisional pack sizes from Appendix A. No synthetic purchases or recipes.
INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly,price) VALUES
('Молоко Далат','bar','ml',950,'Moonmilk / Grab','1,4',4,10,1,45000),
('Сливки Браво','bar','ml',1000,'BigC','1',0,0,1,103000),
('Гранатовый сок','bar','ml',1000,'BigC','1',0,0,1,74000),
('Апельсин','bar','ml',77.5,'Рынок','daily',0,0,1,4500);
INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly,price) VALUES
('Ананас','bar','ml',300,'Рынок','daily',0,0,1,30140),
('Лайм','bar','ml',20,'Рынок','daily',0,0,1,2024),
('Банан','bar','pcs',1,'Рынок','daily',0,0,1,2970),
('Мята','bar','g',1,'Рынок','daily',0,0,1,NULL);
INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly,price) VALUES
('Базилик','bar','g',1,'Рынок','daily',0,0,1,NULL),
('Лёд Moonmilk','bar','g',2000,'Moonmilk / Grab','daily',0,0,1,20000),
('Кофе в зёрнах','bar','g',1000,'Магазин','m1',0,0,0,220000),
('Малиновый джем','bar','g',1000,'BigC','1',0,0,0,225000);
INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly,price) VALUES
('Клубничный джем','bar','g',1000,'BigC','1',0,0,0,245000),
('Персиковый джем','bar','g',1000,'BigC','1',0,0,0,240000),
('Арахисовая паста','bar','g',340,'BigC','1',0,0,0,72000),
('Тхина','bar','g',200,'Магазин','m1',0,0,0,103000);
INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly,price) VALUES
('Крем-чиз','bar','g',155,'BigC','1',0,0,0,36000),
('Мёд','bar','ml',100,'BigC','1',0,0,0,48000),
('Кокосовое молоко','bar','ml',1000,'BigC','1',0,0,0,NULL),
('Стаканчик','packaging','pcs',1,'Поставщик','m5,20',0,0,0,660);
INSERT INTO stock_items(name,category,unit,pack,supplier,schedule,minimum,target,nightly,price) VALUES
('Сироп Monin','bar','ml',700,'Shopee','m1',0,0,0,220000),
('Тоник Schweppes','bar','ml',330,'BigC','1',0,0,0,7700);
INSERT INTO stock_prices(item,at,price,pack) SELECT id,unixepoch('2026-12-18 17:00:00'),price,pack FROM stock_items;
CREATE TABLE desk_handoffs (ticket TEXT PRIMARY KEY, info TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE office_guard (ok INTEGER NOT NULL CHECK(ok=1));
CREATE TRIGGER office_save_old_handle BEFORE DELETE ON customer_telegram_links WHEN OLD.telegram_username!=''
BEGIN
 INSERT OR IGNORE INTO contact_history(customer_id,kind,value) VALUES(OLD.customer_id,'telegram',OLD.telegram_username);
END;
CREATE TABLE office_shifts (day INTEGER PRIMARY KEY,opening INTEGER NOT NULL,closing INTEGER NOT NULL,
 removed INTEGER NOT NULL,expenses INTEGER NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE office_incoming (id INTEGER PRIMARY KEY,item INTEGER NOT NULL,qty REAL NOT NULL,day INTEGER NOT NULL,closed_at INTEGER);


ALTER TABLE visits ADD COLUMN office_sale_only INTEGER NOT NULL DEFAULT 0;
CREATE INDEX office_hold ON visits(customer_id,created_at,office_sale_only);
CREATE TABLE desk_allocations (
 item INTEGER NOT NULL,unit INTEGER NOT NULL,client INTEGER NOT NULL REFERENCES customers(id),
 day INTEGER NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(item,unit)
);
CREATE VIEW office_members AS
 SELECT m.*,coalesce(l.target,m.customer_id) AS client FROM memberships m
 LEFT JOIN client_links l ON l.source=m.customer_id;
CREATE VIEW office_attendance AS
 SELECT coalesce(l.target,a.client) client, a.day,a.at FROM attendance a LEFT JOIN client_links l ON l.source=a.client
 UNION ALL SELECT coalesce(l.target,v.customer_id),((v.created_at+25200)/86400)*86400-25200,v.created_at
 FROM visits v LEFT JOIN client_links l ON l.source=v.customer_id
 WHERE v.office_sale_only=0 AND v.deleted_at IS NULL AND v.booking_request_id IS NULL
 AND NOT EXISTS(SELECT 1 FROM booking_requests b WHERE b.accepted_visit_id=v.id)
 AND NOT EXISTS(SELECT 1 FROM attendance a WHERE a.client=v.customer_id AND a.day=((v.created_at+25200)/86400)*86400-25200);


ALTER TABLE visits ADD COLUMN office_plan TEXT;
-- Reversing a charge in the legacy till must not leave an active entitlement.
CREATE TRIGGER office_void_visit AFTER UPDATE OF deleted_at ON visits
 WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL AND NEW.amount>0
BEGIN
 SELECT RAISE(ABORT,'already refunded') WHERE EXISTS(SELECT 1 FROM office_refunds WHERE source='v'||NEW.id);
 UPDATE memberships SET cancelled_at=coalesce(cancelled_at,NEW.deleted_at) WHERE id=NEW.membership_id;
END;
CREATE TRIGGER office_void_order AFTER UPDATE OF deleted_at ON menu_orders
 WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL
BEGIN
 SELECT RAISE(ABORT,'already refunded') WHERE EXISTS(SELECT 1 FROM office_refunds WHERE source='o'||NEW.id);
 UPDATE memberships SET cancelled_at=coalesce(cancelled_at,NEW.deleted_at)
 WHERE order_item IN (SELECT id FROM menu_order_items WHERE order_id=NEW.id);
END;

CREATE TABLE office_distinct_clients (
 first_id INTEGER NOT NULL,second_id INTEGER NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL,
 PRIMARY KEY(first_id,second_id), CHECK(first_id<second_id)
);
CREATE INDEX office_bookings_by_client ON booking_requests(customer_id,created_at);
CREATE INDEX office_charges_by_client ON menu_orders(customer_id,paid_at);
CREATE INDEX office_counts_day ON stock_counts(day,item);
CREATE INDEX office_waste_day ON stock_waste(day,item);
CREATE INDEX office_attended ON attendance(day,client);
CREATE INDEX office_gift_guest ON gift_tags(client,day);
CREATE INDEX office_gift_event ON office_gifts(at);
CREATE INDEX office_legacy_receipts ON stock_lines(receipt);
