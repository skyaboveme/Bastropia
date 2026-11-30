-- Claims that must not become a directory row.
-- Partners and Featured listings with no businesses row are stored here.
-- kit_ok is always 0. Nothing in this table is a public listing.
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
