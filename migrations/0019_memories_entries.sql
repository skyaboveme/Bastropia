-- Bastrop County Memories contest entries. Photos live in R2, not in this table.
-- New table only. The site keeps working before this file is applied.
-- Apply by hand. Deploy does not run this file.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0019_memories_entries.sql
-- Local: npx wrangler d1 execute bastropia-businesses --local --file migrations/0019_memories_entries.sql

CREATE TABLE IF NOT EXISTS memories_entries (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  city TEXT NOT NULL,
  year_approx TEXT NOT NULL,
  place TEXT NOT NULL,
  story TEXT NOT NULL,
  photo_key TEXT NOT NULL,
  photo_type TEXT NOT NULL,
  photo_name TEXT NOT NULL,
  photo_bytes INTEGER NOT NULL,
  permission INTEGER NOT NULL,
  rules INTEGER NOT NULL,
  newsletter INTEGER NOT NULL DEFAULT 0,
  ip_hash TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX IF NOT EXISTS memories_entries_email ON memories_entries (email);
CREATE INDEX IF NOT EXISTS memories_entries_created ON memories_entries (created_at);
CREATE INDEX IF NOT EXISTS memories_entries_ip ON memories_entries (ip_hash, created_at);
