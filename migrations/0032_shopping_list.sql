-- One shared list across shifts. A request never creates a stock count or expense.
CREATE TABLE stock_shopping (
 id INTEGER PRIMARY KEY,
 item INTEGER NOT NULL REFERENCES stock_items(id),
 qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 9999),
 actor TEXT NOT NULL,
 at INTEGER NOT NULL,
 removed_at INTEGER,
 receipt TEXT UNIQUE REFERENCES stock_receipts(id),
 after_count INTEGER REFERENCES stock_counts(id),
 CHECK (removed_at IS NULL OR receipt IS NULL)
);
CREATE UNIQUE INDEX stock_one_open_request ON stock_shopping(item)
 WHERE receipt IS NULL AND removed_at IS NULL;
CREATE INDEX stock_shopping_history ON stock_shopping(item,id);

-- A correction restores the outstanding request unless a newer decision has
-- already been made about this item. Keep the original receipt for the audit.
CREATE TRIGGER stock_shopping_correct AFTER UPDATE OF void_at,state ON stock_receipts
WHEN OLD.void_at IS NULL AND OLD.state!='rejected'
 AND (NEW.void_at IS NOT NULL OR NEW.state='rejected')
BEGIN
 INSERT INTO stock_shopping(item,qty,actor,at)
 SELECT s.item,s.qty,s.actor,s.at FROM stock_shopping s JOIN stock_items i ON i.id=s.item
 WHERE s.receipt=NEW.id AND i.active=1 AND NOT EXISTS
   (SELECT 1 FROM stock_shopping later WHERE later.item=s.item AND later.id>s.id);
END;
CREATE TRIGGER stock_shopping_retire AFTER UPDATE OF active ON stock_items
WHEN NEW.active=0
BEGIN
 UPDATE stock_shopping SET removed_at=unixepoch()
 WHERE item=NEW.id AND removed_at IS NULL AND receipt IS NULL;
END;
