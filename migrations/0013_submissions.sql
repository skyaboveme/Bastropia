-- Community reports from /report. Files live in the SUBMISSIONS R2 bucket.
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'verifying', 'approved', 'published', 'declined')),
  what TEXT NOT NULL,
  town TEXT NOT NULL,
  happened_at TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  credit_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  rights INTEGER NOT NULL DEFAULT 0,
  correspondent INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS submission_files (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  clean_key TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'video')),
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  exif_stripped INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS submission_files_submission ON submission_files (submission_id);

-- Rate-limit counters. subject is a hash, not the raw IP or email.
CREATE TABLE IF NOT EXISTS submission_hits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS submission_hits_lookup ON submission_hits (bucket, subject, created_at);

-- An upload session exists only until the report form claims the object.
CREATE TABLE IF NOT EXISTS submission_uploads (
  key TEXT PRIMARY KEY,
  upload_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0
);
