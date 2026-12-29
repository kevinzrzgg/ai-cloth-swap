-- Credit pack purchases: each paid order buys 5 cloud swaps that never expire.
-- A pack credit covers a swap only after the month's plan credits are spent,
-- so the spend order lives in backend/pay.mjs (spendCredit), not here.
CREATE TABLE IF NOT EXISTS shipsite_pack_credits (
  id TEXT PRIMARY KEY,
  email TEXT,
  order_id TEXT UNIQUE,
  credits INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pack_email ON shipsite_pack_credits(email);
