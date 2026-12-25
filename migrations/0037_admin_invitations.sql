-- Only invitations issued or replaced after this migration have a deadline.
-- Preserve all existing credentials and in-progress first logins.
ALTER TABLE admins ADD COLUMN temporary_expires_at INTEGER;
