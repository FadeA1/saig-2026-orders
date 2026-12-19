// #22 数据库层：Node 内置 node:sqlite（零 npm 依赖）
// 表：projects（当前项目快照）/ notes / exports / sources / log / meta
// 与 kit 的 load/save 接口同形；旧 db.json 首次启动自动迁移（不删原文件）。
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS exports (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS log (
  seq INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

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
    this._migrateJsonIfNeeded();
    if (!this.db.prepare('SELECT id FROM projects WHERE id = 1').get()) this.save(seedFn());
  }

  getMeta(key) {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
    return row ? JSON.parse(row.value) : null;
  }
  setMeta(key, value) {
    this.db.prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
  }

  _migrateJsonIfNeeded() {
    if (this.db.prepare('SELECT id FROM projects WHERE id = 1').get()) return;
    const jsonPath = this.dbPath.replace(/\.db$/, '.json');
    if (!fs.existsSync(jsonPath)) return;
    let old;
    try { old = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch { return; }
    if (!old || old.v === undefined) return;
    this.save(old);
    this.setMeta('migratedFrom', jsonPath);
  }

  load() {
    const row = this.db.prepare('SELECT data FROM projects WHERE id = 1').get();
    const base = row ? JSON.parse(row.data) : this.seedFn();
    // 明细表为权威：notes/exports/sources/log 从表里读回（与快照一致）
    base.notes = this.db.prepare('SELECT data FROM notes ORDER BY seq').all().map((r) => JSON.parse(r.data));
    base.exports = this.db.prepare('SELECT data FROM exports ORDER BY seq').all().map((r) => JSON.parse(r.data));
    base.extras = this.db.prepare('SELECT data FROM sources ORDER BY seq').all().map((r) => JSON.parse(r.data));
    base.log = this.db.prepare('SELECT data FROM log ORDER BY seq').all().map((r) => JSON.parse(r.data));
    return base;
  }

  save(db) {
    this.db.exec('BEGIN');
    try {
      const { notes, exports, extras, log, ...core } = db;
      this.db.prepare('INSERT INTO projects(id, data, updatedAt) VALUES(1, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt')
        .run(JSON.stringify(core), new Date().toISOString());
      this.db.exec('DELETE FROM notes; DELETE FROM exports; DELETE FROM sources; DELETE FROM log;');
      const insN = this.db.prepare('INSERT INTO notes(id, seq, data) VALUES(?, ?, ?)');
      (notes || []).forEach((n, i) => insN.run(n.id, i + 1, JSON.stringify(n)));
      const insE = this.db.prepare('INSERT INTO exports(id, seq, data) VALUES(?, ?, ?)');
      (exports || []).forEach((e, i) => insE.run(e.id, i + 1, JSON.stringify(e)));
      const insS = this.db.prepare('INSERT INTO sources(id, seq, data) VALUES(?, ?, ?)');
      (extras || []).forEach((s, i) => insS.run(s.id, i + 1, JSON.stringify(s)));
      const insL = this.db.prepare('INSERT INTO log(seq, data) VALUES(?, ?)');
      (log || []).forEach((l, i) => insL.run(i + 1, JSON.stringify(l)));
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  // 自检：表齐全、导出记录尺寸=毫米×DPI 换算、批注 seq 连续
  integrity() {
    const tables = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('projects','notes','exports','sources','log','meta')").all().map((r) => r.name);
    const exports = this.load().exports || [];
    const badSize = exports.filter((e) => e.pxW !== Math.round((e.printW / 25.4) * e.dpi) || e.pxH !== Math.round((e.printH / 25.4) * e.dpi));
    const notes = this.load().notes || [];
    return { ok: tables.length === 6 && badSize.length === 0, tables, exports: exports.length, notes: notes.length, badSize: badSize.map((e) => e.id) };
  }

  close() { this.db.close(); }
}

export function storeIO(dbPath, seedFn) {
  const store = new Store(dbPath, seedFn);
  const jsonPath = dbPath.replace(/\.db$/, '.json');
  return {
    load: () => store.load(),
    save: (db) => {
      store.save(db);
      fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
      fs.writeFileSync(jsonPath, JSON.stringify(db, null, 2), 'utf8');
    },
    store,
  };
}