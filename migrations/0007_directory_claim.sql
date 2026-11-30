-- Pending claims on a directory listing.
-- claimed stays 0 and claim_status stays empty until a person submits.
-- A submit sets claim_status to 'pending' and leaves claimed at 0.
-- Public listing fields (name, category, phone, website, hours, status) are not updated here.
-- Run once. D1 rejects the statement if a column already exists.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0007_directory_claim.sql
ALTER TABLE businesses ADD COLUMN claimed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE businesses ADD COLUMN claimed_at TEXT;
ALTER TABLE businesses ADD COLUMN owner_name TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN owner_email TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN owner_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN claim_status TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN claim_notes TEXT NOT NULL DEFAULT '';
-- 'no' means a later Kit sync must skip this row. Empty means not flagged.
-- Partners and Featured claims set this. It is not shown on the public listing.
ALTER TABLE businesses ADD COLUMN claim_kit TEXT NOT NULL DEFAULT '';
