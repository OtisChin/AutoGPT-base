import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { config } from "./config.js";

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });

export const db = new Database(config.databasePath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT,
    last_login_ip TEXT,
    last_login_user_agent TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS auth_events (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    event_type TEXT NOT NULL,
    success INTEGER NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_auth_events_created_at
    ON auth_events(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_auth_events_user_id
    ON auth_events(user_id);

  CREATE TABLE IF NOT EXISTS redeem_jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    idempotency_key TEXT NOT NULL,
    status TEXT NOT NULL,
    accepted_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, idempotency_key)
  );

  CREATE INDEX IF NOT EXISTS idx_redeem_jobs_user_id
    ON redeem_jobs(user_id);
  CREATE INDEX IF NOT EXISTS idx_redeem_jobs_updated_at
    ON redeem_jobs(updated_at DESC);

  CREATE TABLE IF NOT EXISTS redeem_items (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES redeem_jobs(id) ON DELETE CASCADE,
    cdk TEXT NOT NULL,
    token_tail TEXT NOT NULL,
    upstream_order_id TEXT,
    status TEXT NOT NULL,
    plan TEXT,
    message TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_redeem_items_job_id
    ON redeem_items(job_id);
  CREATE INDEX IF NOT EXISTS idx_redeem_items_upstream_order_id
    ON redeem_items(upstream_order_id);
`);

db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(
  new Date().toISOString(),
);

db.prepare(
  `UPDATE redeem_items
   SET message = '兑换任务已创建'
   WHERE message IN ('上游订单已创建', '订单已创建')`,
).run();
