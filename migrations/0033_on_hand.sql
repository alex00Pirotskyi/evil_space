-- Using a pack is a physical movement. It never creates an expense, waste or a sale.
CREATE TABLE stock_used (
 id INTEGER PRIMARY KEY,
 item INTEGER NOT NULL REFERENCES stock_items(id),
 qty REAL NOT NULL CHECK(qty>0),
 pack REAL NOT NULL CHECK(pack>0),
 day INTEGER NOT NULL, at INTEGER NOT NULL, actor TEXT NOT NULL,
 batch TEXT NOT NULL, after_line INTEGER NOT NULL, UNIQUE(actor,batch,item)
);
CREATE INDEX stock_used_item ON stock_used(item,day);
CREATE INDEX stock_waste_item ON stock_waste(item,day);

-- Counts are snapshots. Record the last committed row of each type so purchases,
-- waste and use in the same second as a count are applied exactly once.
CREATE TABLE stock_count_cutoffs (
 count_id INTEGER PRIMARY KEY REFERENCES stock_counts(id) ON DELETE CASCADE,
 line_id INTEGER NOT NULL, used_id INTEGER NOT NULL, waste_id INTEGER NOT NULL
);
CREATE TRIGGER stock_count_cutoff AFTER INSERT ON stock_counts
BEGIN
 INSERT INTO stock_count_cutoffs VALUES(NEW.id,
   coalesce((SELECT max(id) FROM stock_lines),0),
   coalesce((SELECT max(id) FROM stock_used),0),
   coalesce((SELECT max(id) FROM stock_waste),0));
END;

-- Order a same-second loss relative to purchases, including after a correction.
CREATE TABLE stock_waste_cutoffs (
 waste_id INTEGER PRIMARY KEY REFERENCES stock_waste(id) ON DELETE CASCADE,
 line_id INTEGER NOT NULL
);
CREATE TRIGGER stock_waste_cutoff AFTER INSERT ON stock_waste
BEGIN
 INSERT INTO stock_waste_cutoffs VALUES(NEW.id,coalesce((SELECT max(id) FROM stock_lines),0));
END;

-- Default opening balance is zero. Preserve existing receipts and physical counts.
-- Historical workbook imports alone don't establish an opening balance.
CREATE VIEW stock_on_hand AS
WITH baseline AS (
 SELECT i.id item,i.pack,c.id snapshot,c.day,c.at,coalesce(c.qty*c.pack,0) opening,
   cut.line_id,cut.waste_id,cut.used_id
 FROM stock_items i
 LEFT JOIN stock_counts c ON c.id=(
   SELECT id FROM stock_counts WHERE item=i.id AND void_at IS NULL ORDER BY day DESC,id DESC LIMIT 1
 )
 LEFT JOIN stock_count_cutoffs cut ON cut.count_id=c.id
), movements(item,day,at,position,units) AS (
 SELECT l.item,r.day,r.at,2*l.id,l.qty*l.pack FROM stock_lines l
 JOIN baseline b ON b.item=l.item
 JOIN stock_receipts r ON r.id=l.receipt
 LEFT JOIN stock_shopping s ON s.receipt=r.id
 WHERE r.void_at IS NULL AND r.state!='rejected' AND (
   (b.snapshot IS NULL AND r.origin!='import') OR r.day>b.day OR
   (r.day=b.day AND r.origin!='import' AND
     (l.id>b.line_id OR (b.line_id IS NULL AND (s.after_count=b.snapshot OR r.at>b.at))))
 )
 UNION ALL
 SELECT u.item,u.day,u.at,2*u.after_line+1,-u.qty*u.pack FROM stock_used u
 JOIN baseline b ON b.item=u.item
 WHERE b.snapshot IS NULL OR u.day>b.day OR (u.day=b.day AND u.id>coalesce(b.used_id,0))
 UNION ALL
 SELECT w.item,w.day,w.at,coalesce(2*wc.line_id+1,9223372036854775807),-w.qty*w.pack FROM stock_waste w
 JOIN baseline b ON b.item=w.item
 LEFT JOIN stock_waste_cutoffs wc ON wc.waste_id=w.id
 WHERE w.void_at IS NULL AND (b.snapshot IS NULL OR w.day>b.day OR
   (w.day=b.day AND (w.id>b.waste_id OR (b.waste_id IS NULL AND w.at>b.at))))
), running AS (
 SELECT item,units,sum(units) OVER (PARTITION BY item ORDER BY day,at,position) AS balance
 FROM movements
)
-- Clamp at zero after each movement. If a receipt was voided after use,
-- a later purchase must still increase the visible quantity by the full amount.
SELECT b.item,round((b.opening+coalesce(sum(r.units),0)
  -min(0,b.opening+coalesce(min(r.balance),0)))/b.pack,3) AS on_hand
FROM baseline b LEFT JOIN running r ON r.item=b.item GROUP BY b.item;
