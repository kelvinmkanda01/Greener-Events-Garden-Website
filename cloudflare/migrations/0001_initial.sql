CREATE TABLE IF NOT EXISTS admin_sessions (
 id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, email TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now')), expires_at TEXT NOT NULL,
 last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS admin_sessions_expires_at_idx ON admin_sessions(expires_at);
CREATE INDEX IF NOT EXISTS admin_sessions_email_idx ON admin_sessions(email);
CREATE TABLE IF NOT EXISTS site_content (
 id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL DEFAULT '{}',
 draft_content TEXT NOT NULL DEFAULT '{}', published_content TEXT NOT NULL DEFAULT '{}',
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0), updated_at TEXT NOT NULL DEFAULT(datetime('now')),
 published_at TEXT, published_by TEXT
);
INSERT OR IGNORE INTO site_content(id,content,draft_content,published_content) VALUES(1,'{}','{}','{}');
CREATE TABLE IF NOT EXISTS media_assets (
 id TEXT PRIMARY KEY, object_key TEXT NOT NULL UNIQUE, public_url TEXT NOT NULL,
 original_name TEXT NOT NULL, content_type TEXT NOT NULL, size_bytes INTEGER NOT NULL CHECK(size_bytes>0),
 created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE INDEX IF NOT EXISTS media_assets_created_at_idx ON media_assets(created_at DESC);
CREATE TABLE IF NOT EXISTS event_enquiries (
 id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 email TEXT NOT NULL CHECK(length(email)<=254), phone TEXT NOT NULL DEFAULT '',
 event_type TEXT NOT NULL DEFAULT '', event_date TEXT,
 guest_count INTEGER CHECK(guest_count IS NULL OR guest_count BETWEEN 1 AND 10000),
 message TEXT NOT NULL CHECK(length(message) BETWEEN 10 AND 3000),
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','booked','declined','archived')),
 contact_channel TEXT NOT NULL DEFAULT 'whatsapp' CHECK(contact_channel IN ('whatsapp','email')),
 created_at TEXT NOT NULL DEFAULT(datetime('now')), updated_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE INDEX IF NOT EXISTS event_enquiries_created_at_idx ON event_enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS event_enquiries_status_created_at_idx ON event_enquiries(status,created_at DESC);
CREATE TABLE IF NOT EXISTS admin_users (
 email TEXT PRIMARY KEY, password_salt TEXT NOT NULL, password_hash TEXT NOT NULL,
 iterations INTEGER NOT NULL DEFAULT 210000, created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
