-- Daily sponsor banner views and clicks, by advertiser, placement, and page.
-- New table only. The site keeps working before this file is applied.
-- Apply by hand. Deploy does not run this file.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0017_sponsor_daily.sql
-- Local: npx wrangler d1 execute bastropia-businesses --local --file migrations/0017_sponsor_daily.sql

CREATE TABLE IF NOT EXISTS sponsor_daily (
  sponsor_id TEXT NOT NULL,
  sponsor_name TEXT NOT NULL DEFAULT '',
  placement TEXT NOT NULL,
  page_path TEXT NOT NULL,
  day TEXT NOT NULL,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (sponsor_id, placement, page_path, day)
);

CREATE INDEX IF NOT EXISTS sponsor_daily_day ON sponsor_daily (day);
CREATE INDEX IF NOT EXISTS sponsor_daily_sponsor ON sponsor_daily (sponsor_id, day);
