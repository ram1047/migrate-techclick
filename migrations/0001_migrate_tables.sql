-- TechClick Firewall Migration Studio (migrate.techclick.in) D1 tables
-- Prefixed migrate_* inside shared auth-techclick D1 (does not alter existing auth/cissp tables)

CREATE TABLE IF NOT EXISTS migrate_user_prefs (
  user_id INTEGER PRIMARY KEY,
  save_history INTEGER NOT NULL DEFAULT 1,
  default_source TEXT DEFAULT 'auto',
  default_target TEXT DEFAULT 'fortigate',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS migrate_conversions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'firewall',
  source_vendor TEXT NOT NULL,
  target_vendor TEXT NOT NULL,
  title TEXT NOT NULL,
  stats_json TEXT NOT NULL DEFAULT '{}',
  masked_output TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_migrate_conversions_user
  ON migrate_conversions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS migrate_chat_logs (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  message TEXT NOT NULL,
  citations_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_migrate_chat_logs_user
  ON migrate_chat_logs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS migrate_kb_chunks (
  id TEXT PRIMARY KEY,
  source_site TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  content TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_migrate_kb_site
  ON migrate_kb_chunks(source_site);
