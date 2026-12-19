// #17 数据库层：Node 内置 node:sqlite（零 npm 依赖）
// 表：menu / orders / kds / log / meta（prefs、seq、scan 等元数据）
// 与 kit 的 load/save 接口同形：load() 返回内存对象，save(db) 事务写回差异。
// 旧 db.json 首次启动自动迁移（不删原文件）；DB_PATH 传 .json 时数据库落同名 .db。
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS menu (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(seq);
CREATE TABLE IF NOT EXISTS kds (
  seq INTEGER PRIMARY KEY,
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
    if (!this.getMeta('v')) this.save(seedFn());
  }

  getMeta(key) {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
    return row ? JSON.parse(row.value) : null;
  }
  setMeta(key, value) {
    this.db.prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
  }

  _migrateJsonIfNeeded() {
    if (this.getMeta('v')) return;
    const jsonPath = this.dbPath.replace(/\.db$/, '.json');
    if (!fs.existsSync(jsonPath)) return;
    let old;
    try { old = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch { return; }
    if (!old || !old.menu) return;
    this.save(old);
    this.setMeta('migratedFrom', jsonPath);
  }

  load() {
    const menu = this.db.prepare('SELECT data FROM menu ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const orders = this.db.prepare('SELECT data FROM orders ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const kds = this.db.prepare('SELECT data FROM kds ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const log = this.db.prepare('SELECT data FROM log ORDER BY seq').all().map((r) => JSON.parse(r.data));
    return {
      v: this.getMeta('v') || 1,
      seed: this.getMeta('seed'),
      menu, orders, kds, log,
      tables: this.getMeta('tables') || [],
      seq: this.getMeta('seq') || 0,
      elder: !!this.getMeta('elder'),
      scan: this.getMeta('scan') || null,
      scanSeq: this.getMeta('scanSeq') || 0,
    };
  }

  // 全量事务写回（kit 的 save 语义）：菜单/订单/消息/日志按 seq 对齐，元数据进 meta
  save(db) {
    this.db.exec('BEGIN');
    try {
      this.db.exec('DELETE FROM menu; DELETE FROM orders; DELETE FROM kds; DELETE FROM log;');
      const insM = this.db.prepare('INSERT INTO menu(id, seq, data) VALUES(?, ?, ?)');
      db.menu.forEach((x, i) => insM.run(x.id, i + 1, JSON.stringify(x)));
      const insO = this.db.prepare('INSERT INTO orders(id, seq, data) VALUES(?, ?, ?)');
      db.orders.forEach((o, i) => insO.run(o.id, i + 1, JSON.stringify(o)));
      const insK = this.db.prepare('INSERT INTO kds(seq, data) VALUES(?, ?)');
      (db.kds || []).forEach((k, i) => insK.run(i + 1, JSON.stringify(k)));
      const insL = this.db.prepare('INSERT INTO log(seq, data) VALUES(?, ?)');
      (db.log || []).forEach((l, i) => insL.run(i + 1, JSON.stringify(l)));
      this.setMeta('v', db.v || 1);
      this.setMeta('seed', db.seed);
      this.setMeta('tables', db.tables || []);
      this.setMeta('seq', db.seq || 0);
      this.setMeta('elder', !!db.elder);
      this.setMeta('scan', db.scan || null);
      this.setMeta('scanSeq', db.scanSeq || 0);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  // 数据库自检：表齐全、订单 seq 连续、订单金额=明细累加
  integrity() {
    const tables = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('menu','orders','kds','log','meta')").all().map((r) => r.name);
    const orders = this.load().orders;
    const seqOk = orders.every((o, i) => o.no === i + 1);
    const badAmount = orders.filter((o) => o.lines.reduce((s, l) => s + l.price * l.qty, 0) !== o.total);
    return { ok: tables.length === 5 && seqOk && badAmount.length === 0, tables, orders: orders.length, seqOk, badAmount: badAmount.map((o) => o.id) };
  }

  close() { this.db.close(); }
}

// kit 兼容适配器：load/save 与 dbIO 同形；save 同时把 JSON 快照写到 .json 路径（可读回/可迁移）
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