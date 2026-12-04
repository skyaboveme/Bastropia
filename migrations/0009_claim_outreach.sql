-- Where a directory claim came from. Nullable so existing rows stay NULL.
-- Does not auto-apply. Run once, by hand, before the claim form that writes
-- these columns is deployed. Until then a new claim returns the columns error.
-- D1 rejects ALTER TABLE when a column already exists.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0009_claim_outreach.sql
ALTER TABLE businesses ADD COLUMN claim_utm_source TEXT;
ALTER TABLE businesses ADD COLUMN claim_utm_campaign TEXT;
ALTER TABLE businesses ADD COLUMN claim_listing_slug TEXT;
ALTER TABLE businesses ADD COLUMN claim_heard_from TEXT;

ALTER TABLE directory_claims ADD COLUMN claim_utm_source TEXT;
ALTER TABLE directory_claims ADD COLUMN claim_utm_campaign TEXT;
ALTER TABLE directory_claims ADD COLUMN claim_listing_slug TEXT;
ALTER TABLE directory_claims ADD COLUMN claim_heard_from TEXT;
