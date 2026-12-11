-- Free member accounts. New tables only. Safe to apply before or after
-- migrations/0013_submissions.sql: the report tables use IF NOT EXISTS.
-- Run once, by hand:
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0014_member_accounts.sql

CREATE TABLE IF NOT EXISTS user (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  emailVerified INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session (
  id TEXT PRIMARY KEY,
  expiresAt TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  userId TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES user (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS account (
  id TEXT PRIMARY KEY,
  accountId TEXT NOT NULL,
  providerId TEXT NOT NULL,
  userId TEXT NOT NULL,
  accessToken TEXT,
  refreshToken TEXT,
  idToken TEXT,
  accessTokenExpiresAt TEXT,
  refreshTokenExpiresAt TEXT,
  scope TEXT,
  password TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES user (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS account_provider ON account (providerId, accountId);

CREATE TABLE IF NOT EXISTS verification (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS verification_identifier ON verification (identifier);

CREATE TABLE IF NOT EXISTS member_profiles (
  user_id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_initial TEXT NOT NULL DEFAULT '',
  town TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS member_signups (
  email TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_initial TEXT NOT NULL DEFAULT '',
  town TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS member_suggestions (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('tip', 'suggestion')),
  body TEXT NOT NULL,
  town TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS member_suggestions_member ON member_suggestions (member_id, created_at);

CREATE TABLE IF NOT EXISTS directory_reviews (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (member_id, business_id)
);

CREATE INDEX IF NOT EXISTS directory_reviews_business ON directory_reviews (business_id, status);

CREATE TABLE IF NOT EXISTS review_replies (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL UNIQUE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_reports (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  review_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'handled')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS content_reports_status ON content_reports (status, created_at);

-- Same shape as migrations/0013_submissions.sql so either file can land first.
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

CREATE TABLE IF NOT EXISTS submission_hits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS submission_hits_lookup ON submission_hits (bucket, subject, created_at);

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
