import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

type Arg = string | number | null;

/** Minimal D1 look-alike over node:sqlite so the real SQL (triggers, batches, changes()) runs in tests. */
class Stmt {
  constructor(private db: DatabaseSync, readonly sql: string, private args: Arg[] = []) {}
  bind(...a: unknown[]) {
    return new Stmt(this.db, this.sql, a.map((v) => (v === undefined ? null : (v as Arg))));
  }
  async first<T>(col?: string): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.args) as Record<string, unknown> | undefined;
    if (!row) return null;
    return (col ? row[col] : { ...row }) as T;
  }
  async all<T>() {
    const rows = this.db.prepare(this.sql).all(...this.args) as Record<string, unknown>[];
    return { results: rows.map((r) => ({ ...r })) as T[], success: true, meta: {} };
  }
  runSync() {
    const r = this.db.prepare(this.sql).run(...this.args);
    return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
  async run() {
    return this.runSync();
  }
}

export class TestD1 {
  db = new DatabaseSync(':memory:');
  constructor() {
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec(readFileSync(new URL('../../migrations/0001_init.sql', import.meta.url), 'utf8'));
  }
  prepare(sql: string) {
    return new Stmt(this.db, sql);
  }
  /** A real transaction: any failing statement rolls the whole batch back, like D1. */
  async batch(stmts: Stmt[]) {
    this.db.exec('BEGIN');
    try {
      const out = stmts.map((s) => s.runSync());
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
  exec(sql: string) {
    this.db.exec(sql);
  }
  rows(sql: string, ...args: Arg[]) {
    return this.db.prepare(sql).all(...args) as Record<string, unknown>[];
  }
}
