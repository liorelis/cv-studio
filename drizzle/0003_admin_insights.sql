-- Additive and safe to run before deploying. Existing events and feedback stay intact.
CREATE TABLE IF NOT EXISTS usage_browser (
 session TEXT PRIMARY KEY NOT NULL,
 browser TEXT NOT NULL,
 device TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS usage_browser_created ON usage_browser(created_at);
CREATE TABLE IF NOT EXISTS feedback_archive (
 feedback_id TEXT PRIMARY KEY NOT NULL,
 archived_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_archive_created ON feedback_archive(archived_at);
