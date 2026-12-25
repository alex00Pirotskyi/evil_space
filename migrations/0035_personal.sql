-- Personal data never participates in staff reports, business memory, audit details or receipt storage.
CREATE TABLE personal_links (
  admin INTEGER PRIMARY KEY REFERENCES admins(id) ON DELETE CASCADE,
  uid INTEGER NOT NULL UNIQUE, linked INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 0, last_command INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER personal_unlink AFTER DELETE ON admin_telegram_links
BEGIN
  DELETE FROM personal_links WHERE admin=OLD.admin_id;
END;
CREATE TRIGGER personal_relink AFTER UPDATE OF telegram_user_id,telegram_chat_id,linked_at ON admin_telegram_links
WHEN NEW.telegram_user_id!=OLD.telegram_user_id OR NEW.telegram_chat_id!=OLD.telegram_chat_id OR NEW.linked_at!=OLD.linked_at
BEGIN
  DELETE FROM personal_links WHERE admin=OLD.admin_id;
END;

CREATE TABLE personal_turns (
  id INTEGER PRIMARY KEY AUTOINCREMENT, admin INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  channel TEXT NOT NULL, request TEXT NOT NULL, at INTEGER NOT NULL,
  prompt TEXT NOT NULL, image TEXT, digest TEXT NOT NULL, state TEXT NOT NULL, answer TEXT, evidence TEXT,
  kind TEXT, summary TEXT, payload TEXT, decision TEXT, delivery TEXT, UNIQUE(admin,channel,request)
);
CREATE INDEX personal_history ON personal_turns(admin,id);
CREATE UNIQUE INDEX personal_single ON personal_turns(admin) WHERE state='running';

CREATE TABLE personal_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, admin INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  at INTEGER NOT NULL, body TEXT NOT NULL, due INTEGER, fired INTEGER, removed INTEGER,
  uid INTEGER, linked INTEGER, origin INTEGER NOT NULL UNIQUE
);
CREATE INDEX personal_owner ON personal_notes(admin,id);
CREATE INDEX personal_due ON personal_notes(due) WHERE fired IS NULL AND removed IS NULL;
