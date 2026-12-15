-- Support ticket submissions for migrate.techclick.in (Customer form + Email + Admin Dashboard)
CREATE TABLE IF NOT EXISTS migrate_support_requests (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  org TEXT NOT NULL DEFAULT '',
  source_vendor TEXT NOT NULL DEFAULT '',
  target_vendor TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT 'Firewall Migration Support',
  message TEXT NOT NULL,
  page_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  admin_notes TEXT NOT NULL DEFAULT '',
  email_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_migrate_support_status
  ON migrate_support_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_migrate_support_email
  ON migrate_support_requests(email);
