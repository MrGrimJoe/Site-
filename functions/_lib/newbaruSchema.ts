import type { Env } from './env';

/** Created on first request, so deploying needs no manual migration. Everything is prefixed nb_ except the shared rate_limits table. */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS nb_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, handle TEXT NOT NULL UNIQUE,
     display_name TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS nb_auth (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL,
     expires_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS nb_packages (name TEXT PRIMARY KEY, owner_id TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS nb_versions (name TEXT NOT NULL, version TEXT NOT NULL, type TEXT NOT NULL,
     description TEXT NOT NULL, manifest_json TEXT NOT NULL, readme TEXT NOT NULL, sha256 TEXT NOT NULL, bytes INTEGER NOT NULL,
     status TEXT NOT NULL, yanked INTEGER NOT NULL DEFAULT 0, deprecated TEXT, published_at TEXT NOT NULL,
     PRIMARY KEY (name, version))`,
  `CREATE TABLE IF NOT EXISTS nb_chunks (name TEXT NOT NULL, version TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB NOT NULL,
     PRIMARY KEY (name, version, idx))`,
  `CREATE TABLE IF NOT EXISTS rate_limits (key TEXT NOT NULL, window_start INTEGER NOT NULL, count INTEGER NOT NULL,
     PRIMARY KEY (key, window_start))`,
];

const ready = new WeakSet<object>();

export async function ensureSchema(env: Env): Promise<void> {
  if (ready.has(env.DB)) return;
  await env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)));
  ready.add(env.DB);
}
