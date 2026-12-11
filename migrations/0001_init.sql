-- AI Cloth Swap: the tables the Worker writes (one database per environment in wrangler.toml).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages(created_at);

CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  created_at TEXT,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS shipsite_accounts (
  customer_id TEXT PRIMARY KEY,
  email TEXT,
  tier_id TEXT,
  status TEXT,
  period_start TEXT,
  period_end TEXT
);

CREATE TABLE IF NOT EXISTS shipsite_cloud_swaps (
  id TEXT PRIMARY KEY,
  customer_id TEXT,
  idempotency_key TEXT,
  status TEXT,
  error TEXT,
  object_key TEXT,
  created_at TEXT,
  expires_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_swaps_customer ON shipsite_cloud_swaps(customer_id, created_at);
CREATE INDEX IF NOT EXISTS idx_swaps_idem ON shipsite_cloud_swaps(idempotency_key);

-- A finished swap's picture, in base64 chunks of at most 900,000 characters (no R2 on this account).
CREATE TABLE IF NOT EXISTS shipsite_swap_images (
  swap_id TEXT,
  part INTEGER,
  data TEXT,
  PRIMARY KEY (swap_id, part)
);

-- Selling-funnel events (page_view, paywall_shown, cta_click ...), kept 90 days.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_occurred ON shipsite_events(occurred_at);
