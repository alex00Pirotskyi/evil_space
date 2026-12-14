CREATE TABLE IF NOT EXISTS telegram_menu_order_messages (
  order_id INTEGER NOT NULL,
  telegram_chat_id TEXT NOT NULL,
  telegram_message_id INTEGER NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER,
  PRIMARY KEY (order_id, telegram_chat_id, telegram_message_id)
);

CREATE INDEX IF NOT EXISTS idx_telegram_menu_order_messages_order
  ON telegram_menu_order_messages(order_id);

CREATE INDEX IF NOT EXISTS idx_menu_orders_status_paid_at
  ON menu_orders(status, paid_at);
