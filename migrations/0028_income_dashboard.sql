PRAGMA foreign_keys = ON;

ALTER TABLE visits ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'unknown'
  CHECK (payment_method IN ('cash', 'qr', 'unknown'));
ALTER TABLE visits ADD COLUMN payment_method_updated_at INTEGER;
ALTER TABLE visits ADD COLUMN payment_method_updated_by_email TEXT;
ALTER TABLE visits ADD COLUMN deleted_at INTEGER;
ALTER TABLE visits ADD COLUMN deleted_by_email TEXT;

ALTER TABLE menu_orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'unknown'
  CHECK (payment_method IN ('cash', 'qr', 'unknown'));
ALTER TABLE menu_orders ADD COLUMN payment_method_updated_at INTEGER;
ALTER TABLE menu_orders ADD COLUMN payment_method_updated_by_email TEXT;
ALTER TABLE menu_orders ADD COLUMN deleted_at INTEGER;
ALTER TABLE menu_orders ADD COLUMN deleted_by_email TEXT;

-- Provider-confirmed bank transfers and Telegram payment confirmations are QR.
UPDATE menu_orders
SET payment_method = 'qr'
WHERE status = 'paid'
  AND (payment_provider IS NOT NULL OR paid_by_telegram_user_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_visits_income_created
  ON visits(created_at, deleted_at, payment_method);
CREATE INDEX IF NOT EXISTS idx_menu_orders_income_paid
  ON menu_orders(paid_at, status, deleted_at, payment_method);

CREATE TABLE IF NOT EXISTS income_transaction_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('visit', 'menu_order')),
  transaction_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('deleted', 'payment_method_changed')),
  old_payment_method TEXT,
  new_payment_method TEXT,
  details_json TEXT,
  actor_email TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_income_transaction_audit_transaction
  ON income_transaction_audit(transaction_type, transaction_id, created_at DESC);
