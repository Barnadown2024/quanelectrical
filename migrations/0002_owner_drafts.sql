-- Draft content is private server data; never commit customer drafts to public GitHub.
CREATE TABLE IF NOT EXISTS owner_drafts (
  id TEXT PRIMARY KEY,
  revision TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS owner_draft_photos (
  draft_id TEXT NOT NULL,
  revision TEXT NOT NULL,
  position INTEGER NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (draft_id, revision, position)
);
CREATE INDEX IF NOT EXISTS owner_draft_photos_created ON owner_draft_photos(created_at);
