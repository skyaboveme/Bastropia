-- Reader tips and corrections from story pages and /tips.
-- Apply by hand. Deploy does not run this file.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0022_story_tips.sql
-- Local: npx wrangler d1 execute bastropia-businesses --local --file migrations/0022_story_tips.sql

CREATE TABLE IF NOT EXISTS story_tips (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  story_slug TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS story_tips_created ON story_tips (created_at);
CREATE INDEX IF NOT EXISTS story_tips_ip ON story_tips (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS story_tips_slug ON story_tips (story_slug, created_at);
