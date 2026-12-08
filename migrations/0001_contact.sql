CREATE TABLE shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE contact_attempts (source TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX contact_attempts_source_time ON contact_attempts(source, at);
CREATE INDEX contact_attempts_time ON contact_attempts(at);
