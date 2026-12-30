-- Desk-approved Memories photos for the public Then and Now gallery.
-- Apply by hand. Deploy does not run this file.
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0021_memories_gallery.sql
-- Local: npx wrangler d1 execute bastropia-businesses --local --file migrations/0021_memories_gallery.sql

ALTER TABLE memories_entries ADD COLUMN gallery_approved INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS memories_entries_gallery ON memories_entries (gallery_approved, created_at);
