CREATE TABLE IF NOT EXISTS stats_counters (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blog_view_dedup (
    slug TEXT NOT NULL,
    device_hash TEXT NOT NULL,
    view_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (slug, device_hash, view_date)
);

CREATE INDEX IF NOT EXISTS idx_blog_view_dedup_date ON blog_view_dedup (view_date);