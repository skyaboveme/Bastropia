-- Complimentary featured directory placement for a verified claim plus newsletter subscription.
-- This file is not applied by the pull request. Apply it only after review.
-- The site keeps working before these columns exist.
-- npx wrangler d1 execute bastropia-businesses --local --file migrations/0017_featured_comp_offer.sql

ALTER TABLE businesses ADD COLUMN claim_newsletter INTEGER NOT NULL DEFAULT 0;
ALTER TABLE businesses ADD COLUMN featured_comp_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE businesses ADD COLUMN featured_comp_started_at TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN featured_comp_until TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN featured_comp_reminder_at TEXT NOT NULL DEFAULT '';
