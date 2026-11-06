-- Preserve the original mixed test/production events without treating them as user counts.
CREATE TABLE IF NOT EXISTS usage_v2 (
 id TEXT PRIMARY KEY NOT NULL,
 visitor TEXT NOT NULL,
 session TEXT NOT NULL,
 event TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS usage_v2_session_event ON usage_v2(session, event);
CREATE INDEX IF NOT EXISTS usage_v2_created ON usage_v2(created_at);
CREATE TABLE IF NOT EXISTS usage_exclusions (visitor TEXT PRIMARY KEY NOT NULL, reason TEXT NOT NULL);
INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES('analytics_v2_since',CAST(unixepoch() * 1000 AS TEXT),unixepoch() * 1000);
