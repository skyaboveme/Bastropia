-- Web push subscriptions and the alerts already sent to each one.
-- Nullable expiration. Existing rows are not touched because this is a new table.
-- Does not auto-apply. Run once, by hand, before this branch is deployed.
-- D1 rejects CREATE only when you change an existing table here; CREATE IF NOT EXISTS is safe to repeat.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0010_push_subscriptions.sql
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  expiration_time INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_alert_sends (
  alert_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (alert_id, subscription_id)
);
