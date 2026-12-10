-- Included Event Spotlight uses for Bastropia Featured Business.
-- Two per calendar month, America/Chicago, no rollover.
-- Run once, by hand:
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0012_member_spotlights.sql

CREATE TABLE IF NOT EXISTS member_spotlights (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  event_id TEXT NOT NULL,
  month TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS member_spotlights_email_month ON member_spotlights (email, month);
