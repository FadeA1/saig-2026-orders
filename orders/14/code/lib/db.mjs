// #14 数据层：Node 内置 node:sqlite（零 npm 依赖，Node ≥22.5）
// 表：students / orders / sources / snapshots / meta
// 旧 code/data/db.json 首次启动自动迁移（不删原文件）；DB_PATH 指向 .json 时数据库用同名 .db。
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, seq INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS snapshots (n INTEGER PRIMARY KEY, at TEXT NOT NULL, label TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

const TABLES = ['students', 'orders', 'sources', 'snapshots', 'meta'];
export const VER_KEEP = 20;

/** DB_PATH 兼容：测试传 .json 路径 → 数据库用同名 .db（旧 json 若存在则迁移）。 */
export function resolveDbPath(envPath, defaultJson) {
  const p = envPath || defaultJson;
  return p.endsWith('.db') ? p : p.replace(/\.json$/, '') + '.db';
}

export class Store {
  constructor(dbPath, seedFn) {
    this.dbPath = dbPath;
    this.seedFn = seedFn;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA);
    this._bootstrap();
  }

  _bootstrap() {
    const n = this.db.prepare('SELECT COUNT(*) AS c FROM students').get().c;
    if (n > 0) return;
    // 旧 db.json 同目录同名：首次启动自动迁移（原文件不删）
    const jsonPath = this.dbPath.replace(/\.db$/, '.json');
    let old = null;
    try {
      if (fs.existsSync(jsonPath)) {
        const j = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        if (j && Array.isArray(j.students) && Array.isArray(j.orders)) old = j;
      }
    } catch { old = null; }
    const data = old || this.seedFn();
    this.replaceAll(data);
    if (old) this.setMeta('migratedFrom', jsonPath);
    this.snapshot(old ? '迁移自旧 db.json' : '初始种子');
  }

  getMeta(key) {
    const r = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
    return r ? JSON.parse(r.value) : null;
  }
  setMeta(key, value) {
    this.db.prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
  }

  /** 与旧 JSON 版同形的内存对象：{v, seed, createdAt, students, orders, appliedSamples, sources} */
  load() {
    const students = this.db.prepare('SELECT data FROM students ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const orders = this.db.prepare('SELECT data FROM orders ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const sources = this.db.prepare('SELECT data FROM sources ORDER BY seq').all().map((r) => JSON.parse(r.data));
    return {
      v: 1,
      seed: this.getMeta('seed'),
      createdAt: this.getMeta('createdAt') || new Date().toISOString(),
      appliedSamples: this.getMeta('appliedSamples') || [],
      students, orders, sources,
    };
  }

  /** 全量替换（事务）—— save / reset / 迁移 / 回滚共用。 */
  replaceAll(db) {
    this.db.exec('BEGIN');
    try {
      this.db.exec('DELETE FROM students; DELETE FROM orders; DELETE FROM sources;');
      const insS = this.db.prepare('INSERT INTO students(id, seq, data) VALUES(?, ?, ?)');
      (db.students || []).forEach((s, i) => insS.run(s.id, i + 1, JSON.stringify(s)));
      const insO = this.db.prepare('INSERT INTO orders(id, seq, data) VALUES(?, ?, ?)');
      (db.orders || []).forEach((o, i) => insO.run(o.id, i + 1, JSON.stringify(o)));
      const insX = this.db.prepare('INSERT INTO sources(id, seq, data) VALUES(?, ?, ?)');
      (db.sources || []).forEach((s, i) => insX.run(s.id, i + 1, JSON.stringify(s)));
      this.setMeta('seed', db.seed ?? null);
      this.setMeta('createdAt', db.createdAt || new Date().toISOString());
      this.setMeta('appliedSamples', db.appliedSamples || []);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  /** 写盘 = 全量替换 + 自动留一版快照（保留近 20 版）。 */
  save(db) {
    this.replaceAll(db);
    return this.snapshot('自动 · 写入');
  }

  // ---------- 数据版本（SQLite snapshots 表） ----------
  snapshot(label) {
    const db = this.load();
    const row = this.db.prepare('SELECT COALESCE(MAX(n), 0) AS m FROM snapshots').get();
    const n = (row.m || 0) + 1;
    const at = new Date().toISOString();
    this.db.prepare('INSERT INTO snapshots(n, at, label, data) VALUES(?, ?, ?, ?)')
      .run(n, at, String(label || '写入').slice(0, 60), JSON.stringify(db));
    this.db.prepare('DELETE FROM snapshots WHERE n <= ?').run(n - VER_KEEP);
    return n;
  }

  listVersions() {
    return this.db.prepare('SELECT n, at, label, data FROM snapshots ORDER BY n DESC').all().map((r) => {
      let orders = 0, students = 0, scored = 0;
      try { const d = JSON.parse(r.data); orders = (d.orders || []).length; students = (d.students || []).length; scored = (d.orders || []).filter((o) => o.completed).length; } catch { /* 坏快照只给元数据 */ }
      return { n: r.n, at: r.at, label: r.label, orders, students, doneOrders: scored };
    });
  }

  getVersion(n) {
    const r = this.db.prepare('SELECT n, at, label, data FROM snapshots WHERE n = ?').get(Number(n));
    if (!r) return null;
    return { n: r.n, at: r.at, label: r.label, data: JSON.parse(r.data) };
  }

  restore(n) {
    const v = this.getVersion(n);
    if (!v) return null;
    this.snapshot('回滚前自动存档 · 目标 v' + v.n);
    this.replaceAll(v.data);
    const created = this.snapshot('回滚到 v' + v.n + '（' + v.label + '）');
    return { restored: v.n, newVersion: created };
  }

  // ---------- 自检 ----------
  integrity() {
    const names = this.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    const tables = TABLES.filter((t) => names.includes(t));
    const counts = {};
    for (const t of ['students', 'orders', 'sources', 'snapshots']) counts[t] = this.db.prepare('SELECT COUNT(*) AS c FROM ' + t).get().c;
    let mode = '';
    try { mode = this.db.prepare('PRAGMA journal_mode').get().journal_mode; } catch { /* 忽略 */ }
    return { ok: tables.length === TABLES.length, engine: 'node:sqlite', file: path.basename(this.dbPath), tables, counts, journalMode: mode };
  }

  close() { try { this.db.close(); } catch { /* 忽略 */ } }
}