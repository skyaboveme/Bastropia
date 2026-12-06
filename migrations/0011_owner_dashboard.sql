-- Owner sign-in, listing counts, edit review, and Stripe plan rows.
-- New tables only. The site keeps working before this file is applied.
-- Run once, by hand:
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0011_owner_dashboard.sql

CREATE TABLE IF NOT EXISTS owner_login_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS owner_sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS owner_login_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  reset_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listing_daily (
  slug TEXT NOT NULL,
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (slug, day, event)
);

CREATE TABLE IF NOT EXISTS listing_edits (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  business_id TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS listing_edits_status ON listing_edits (status, created_at);

CREATE TABLE IF NOT EXISTS listing_purchases (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  plan TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  amount TEXT NOT NULL DEFAULT '',
  stripe_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS listing_purchases_ref ON listing_purchases (stripe_ref);
