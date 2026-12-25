-- Only the release workflow can enqueue a synthetic check. No chat data or model output.
CREATE TABLE manager_checks (
  id TEXT PRIMARY KEY,
  requested INTEGER NOT NULL DEFAULT (unixepoch()),
  state TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX manager_check_queue ON manager_checks(state,requested);

-- The incompatible Worker rejected these requests locally before network I/O.
-- Release only zero-duration holds with the exact failure signature during
-- the confirmed outage. Keep all usage rows and all uncertain network charges.
UPDATE manager_usage SET status='rejected', nanos=0
WHERE at >= unixepoch('2026-12-25 07:25:00') AND at < unixepoch('2026-12-25 07:45:00')
  AND status='unknown' AND elapsed=0 AND input IS NULL AND output IS NULL
  AND purpose='manager' AND nanos=313500000
  AND EXISTS (
    SELECT 1 FROM manager_turns t WHERE t.id=manager_usage.turn AND t.admin=manager_usage.admin
      AND t.state='error'
      AND t.answer='OpenAI unavailable or incomplete (timeout). Check Manager history before retrying.'
  );
