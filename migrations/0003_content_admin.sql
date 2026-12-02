CREATE TABLE IF NOT EXISTS cms_records (
 id TEXT PRIMARY KEY, type TEXT NOT NULL, slug TEXT NOT NULL,
 data TEXT NOT NULL, revision TEXT NOT NULL, published_data TEXT,
 published_revision TEXT, published_at TEXT, updated_at TEXT NOT NULL,
 archived INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0, published_order INTEGER NOT NULL DEFAULT 0,
 UNIQUE(type,slug)
);
CREATE INDEX IF NOT EXISTS cms_records_type ON cms_records(type,archived,sort_order);
CREATE TABLE IF NOT EXISTS cms_media (id TEXT PRIMARY KEY, object_key TEXT NOT NULL UNIQUE, content_type TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cms_challenges (id TEXT PRIMARY KEY, email_hash TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS cms_sessions (token_hash TEXT PRIMARY KEY, email_hash TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS cms_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL);
