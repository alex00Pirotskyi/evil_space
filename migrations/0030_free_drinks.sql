-- A standalone staff record has no sale. A mixed record follows its order's
-- payment state, including confirmation by bank or Telegram and soft deletion.
CREATE TABLE IF NOT EXISTS free_drink_batches (
  token_hash TEXT PRIMARY KEY NOT NULL,
  menu_order_id INTEGER UNIQUE REFERENCES menu_orders(id),
  recorded_by TEXT NOT NULL,
  recorded_at INTEGER NOT NULL,
  items_json TEXT NOT NULL CHECK (json_valid(items_json)),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100),
  menu_value_vnd INTEGER NOT NULL CHECK (menu_value_vnd > 0)
);
CREATE INDEX IF NOT EXISTS idx_free_drinks_date
  ON free_drink_batches(recorded_at) WHERE menu_order_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_booking_accepted_visit
  ON booking_requests(accepted_visit_id);
