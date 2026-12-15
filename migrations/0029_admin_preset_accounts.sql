ALTER TABLE admins
  ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0
  CHECK (must_change_password IN (0, 1));

ALTER TABLE admins ADD COLUMN created_by_email TEXT;
