-- Claims that must not become a directory row.
-- Every claim with no businesses row is stored here, including a regular name,
-- a partner, and a Featured listing that has no row.
-- kit_ok is always 0. Nothing in this table is a public listing.
-- A later verify step can make a verified claim eligible for Kit. Do not set kit_ok here.
-- Not applied yet. Run once, by hand, after 0007:
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0008_directory_claims.sql
CREATE TABLE IF NOT EXISTS directory_claims (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL,
  business_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  town TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT '',
  owner_email TEXT NOT NULL DEFAULT '',
  owner_phone TEXT NOT NULL DEFAULT '',
  claim_status TEXT NOT NULL DEFAULT 'pending',
  claim_notes TEXT NOT NULL DEFAULT '',
  kit_ok INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
