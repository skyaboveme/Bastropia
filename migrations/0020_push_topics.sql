-- Topic flags for Web Push. Existing rows keep both topics on.
-- Apply by hand. Deploy does not run this file.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0020_push_topics.sql
-- Local: npx wrangler d1 execute bastropia-businesses --local --file migrations/0020_push_topics.sql

ALTER TABLE push_subscriptions ADD COLUMN morning_daily INTEGER NOT NULL DEFAULT 1;
ALTER TABLE push_subscriptions ADD COLUMN breaking INTEGER NOT NULL DEFAULT 1;
