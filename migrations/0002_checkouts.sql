-- One row per checkout session the Worker opens: identifies an abandoned checkout
-- (conversion step 8) by its unique merchant reference, and carries the recovery
-- guard — a reminder is possible only once (reminder_sent_at) and only when the
-- buyer explicitly consented (reminder_consent = 1).
CREATE TABLE IF NOT EXISTS shipsite_checkouts (
  id TEXT PRIMARY KEY,
  reference TEXT UNIQUE,
  email TEXT,
  tier_id TEXT,
  amount_usd TEXT,
  status TEXT DEFAULT 'pending',
  order_id TEXT,
  reminder_consent INTEGER DEFAULT 0,
  reminder_sent_at TEXT,
  created_at TEXT,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_checkouts_status ON shipsite_checkouts(status, created_at);
CREATE INDEX IF NOT EXISTS idx_checkouts_email ON shipsite_checkouts(email, created_at);
