-- Booked page-sponsor months (YYYY-MM) and anchor-mention days (YYYY-MM-DD).
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0016_ad_bookings.sql

CREATE TABLE IF NOT EXISTS ad_bookings (
  placement TEXT NOT NULL,
  slot TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'booked',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL,
  PRIMARY KEY (placement, slot)
);
