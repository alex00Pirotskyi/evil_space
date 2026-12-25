-- One D1 database per venue, like the till. Never import chat guesses into the ledgers.
CREATE TABLE manager_turns (
 id INTEGER PRIMARY KEY, admin INTEGER NOT NULL, channel TEXT NOT NULL, request TEXT NOT NULL,
 at INTEGER NOT NULL, started INTEGER, finished INTEGER, state TEXT NOT NULL DEFAULT 'queued',
 prompt TEXT NOT NULL, answer TEXT, evidence TEXT, attachment TEXT, digest TEXT NOT NULL,
 pair TEXT, delivery TEXT, language TEXT NOT NULL, UNIQUE(admin,channel,request)
);
CREATE INDEX manager_history ON manager_turns(admin,id);
CREATE INDEX manager_queue ON manager_turns(state,at);
CREATE UNIQUE INDEX manager_one_writer ON manager_turns(admin) WHERE state='running';
CREATE TABLE manager_usage (
 id TEXT PRIMARY KEY, turn INTEGER NOT NULL, admin INTEGER NOT NULL, month TEXT NOT NULL,
 at INTEGER NOT NULL, purpose TEXT NOT NULL, model TEXT NOT NULL, nanos INTEGER NOT NULL,
 input INTEGER, output INTEGER, cached INTEGER, elapsed INTEGER, status TEXT NOT NULL
);
CREATE INDEX manager_allowance ON manager_usage(month);
CREATE TABLE manager_files (
 hash TEXT PRIMARY KEY, data TEXT, object_key TEXT, created INTEGER NOT NULL
);
CREATE TABLE manager_actions (
 id INTEGER PRIMARY KEY, turn INTEGER NOT NULL UNIQUE, admin INTEGER NOT NULL, at INTEGER NOT NULL,
 expires INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, summary TEXT NOT NULL,
 state TEXT NOT NULL, owner_only INTEGER NOT NULL DEFAULT 0, result TEXT, finished INTEGER,
 attachment TEXT, reference INTEGER, auto_candidate INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX manager_inbox ON manager_actions(admin,state,id);
CREATE INDEX manager_refs ON manager_actions(attachment);
CREATE INDEX manager_outcomes ON manager_actions(at,kind,state);
CREATE INDEX manager_day ON manager_turns(at,channel);
CREATE TABLE manager_memory (
 id INTEGER PRIMARY KEY, scope INTEGER NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL,
 author INTEGER NOT NULL, action INTEGER NOT NULL, at INTEGER NOT NULL, retired INTEGER
);
CREATE UNIQUE INDEX manager_current_fact ON manager_memory(scope,name) WHERE retired IS NULL;
CREATE TABLE manager_tasks (
 id INTEGER PRIMARY KEY, title TEXT NOT NULL, assigned INTEGER NOT NULL, due INTEGER NOT NULL,
 actor INTEGER NOT NULL, at INTEGER NOT NULL, closed INTEGER, resolved_by INTEGER, resolution TEXT
);
CREATE INDEX manager_outstanding ON manager_tasks(assigned,closed,due);
CREATE TABLE manager_events (
 id INTEGER PRIMARY KEY, venue TEXT NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, detail TEXT NOT NULL,
 value REAL, unit TEXT, day INTEGER NOT NULL, at INTEGER NOT NULL, actor INTEGER NOT NULL,
 action INTEGER NOT NULL, revision INTEGER, started INTEGER, ended INTEGER
);
CREATE INDEX manager_series ON manager_events(venue,kind,day);
CREATE TABLE manager_watches (
 id INTEGER PRIMARY KEY, admin INTEGER NOT NULL, title TEXT NOT NULL, spec TEXT NOT NULL, at INTEGER NOT NULL,
 stopped INTEGER, pair TEXT, last_run INTEGER
);
CREATE TABLE manager_snapshots (
 id INTEGER PRIMARY KEY, watch INTEGER, admin INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL,
 result TEXT NOT NULL, state TEXT NOT NULL, UNIQUE(watch,day)
);
CREATE TABLE manager_bills (
 id INTEGER PRIMARY KEY, admin INTEGER NOT NULL, vendor TEXT NOT NULL, invoice TEXT, fingerprint TEXT NOT NULL,
 bought INTEGER NOT NULL, received INTEGER NOT NULL, total INTEGER NOT NULL CHECK(total>0),
 stock_total INTEGER NOT NULL, tender TEXT NOT NULL, paid INTEGER, reimbursement TEXT,
 attachment TEXT, at INTEGER NOT NULL, void_at INTEGER
);
CREATE UNIQUE INDEX manager_bill_identity ON manager_bills(fingerprint) WHERE void_at IS NULL;
CREATE UNIQUE INDEX manager_bill_image ON manager_bills(attachment) WHERE void_at IS NULL;
CREATE INDEX manager_settled ON manager_bills(paid,received);
ALTER TABLE office_expenses ADD COLUMN manager_bill INTEGER REFERENCES manager_bills(id);
CREATE INDEX manager_expense ON office_expenses(manager_bill);
-- Keep the old controls from voiding one side of a mixed bill.
CREATE TRIGGER manager_protect_stock BEFORE UPDATE OF void_at,state ON stock_receipts
 WHEN EXISTS (SELECT 1 FROM manager_bills WHERE 'ai:'||id=OLD.id AND void_at IS NULL)
 BEGIN SELECT RAISE(ABORT,'Void the unified manager bill'); END;
CREATE TRIGGER manager_protect_expense BEFORE UPDATE OF void_at ON office_expenses
 WHEN EXISTS (SELECT 1 FROM manager_bills WHERE id=OLD.manager_bill AND void_at IS NULL)
 BEGIN SELECT RAISE(ABORT,'Void the unified manager bill'); END;
CREATE TABLE manager_closings (
 day INTEGER PRIMARY KEY, opening INTEGER NOT NULL, actor INTEGER NOT NULL, at INTEGER NOT NULL,
 closed INTEGER, expected INTEGER, counted INTEGER, removed INTEGER, expenses INTEGER, difference INTEGER
);
CREATE TABLE manager_departures (
 day INTEGER NOT NULL, client INTEGER NOT NULL, at INTEGER NOT NULL, actor INTEGER NOT NULL, PRIMARY KEY(day,client)
);
CREATE TABLE manager_costs (
 month INTEGER NOT NULL, name TEXT NOT NULL, expense INTEGER, actor INTEGER NOT NULL, at INTEGER NOT NULL,
 PRIMARY KEY(month,name)
);

CREATE UNIQUE INDEX manager_cost_link ON manager_costs(expense) WHERE expense IS NOT NULL;

-- Materialize the monthly total so each claim stays independent of the log size.
CREATE TABLE manager_budget (
 month TEXT PRIMARY KEY, nanos INTEGER NOT NULL CHECK(nanos>=0), held INTEGER NOT NULL, calls INTEGER NOT NULL
);
CREATE INDEX manager_rate ON manager_usage(admin,at);
CREATE TRIGGER manager_reserve AFTER INSERT ON manager_usage
BEGIN
 INSERT INTO manager_budget VALUES(NEW.month,NEW.nanos,NEW.nanos,1)
 ON CONFLICT(month) DO UPDATE SET nanos=nanos+NEW.nanos,held=held+NEW.nanos,calls=calls+1;
END;
CREATE TRIGGER manager_settle AFTER UPDATE OF status,nanos ON manager_usage
BEGIN
 UPDATE manager_budget SET nanos=nanos+NEW.nanos-OLD.nanos,
 held=held-(CASE WHEN OLD.status IN ('reserved','unknown') THEN OLD.nanos ELSE 0 END)
         +(CASE WHEN NEW.status IN ('reserved','unknown') THEN NEW.nanos ELSE 0 END)
 WHERE month=NEW.month;
END;
CREATE INDEX manager_activity ON manager_turns(admin,at);
CREATE INDEX manager_deliver ON manager_turns(channel,delivery,at);
CREATE INDEX manager_snapshot_admin ON manager_snapshots(admin,id);
