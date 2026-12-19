// #13 数据库层：Node 内置 node:sqlite（零 npm 依赖）
// 表：accounts / orders / ledger / disputes / meta（limits、settings、版本）
// 记账事务：每笔资金变动（两条流水 + 余额更新 + 订单状态）在同一事务内提交，杜绝半笔账。
// 兼容：DB_PATH 指向 .json 时，数据库文件用同名 .db；旧 db.json 首次启动自动迁移（不删原文件）。
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { seed } from './seed.mjs';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  balance REAL NOT NULL,
  initial REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  account TEXT NOT NULL,
  orderId TEXT,
  type TEXT NOT NULL,
  delta REAL NOT NULL,
  before REAL NOT NULL,
  after REAL NOT NULL,
  at TEXT NOT NULL,
  memo TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON ledger(account);
CREATE INDEX IF NOT EXISTS idx_ledger_order ON ledger(orderId);
CREATE TABLE IF NOT EXISTS disputes (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export class Store {
  constructor(dbPath) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA);
    this._migrateJsonIfNeeded();
    if (!this.getMeta('version')) this.reset();
  }

  // ---------- 元数据 ----------
  getMeta(key) {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
    return row ? JSON.parse(row.value) : null;
  }
  setMeta(key, value) {
    this.db.prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
  }

  // ---------- 旧 db.json 迁移 ----------
  _migrateJsonIfNeeded() {
    if (this.getMeta('version')) return;
    const jsonPath = this.dbPath.replace(/\.db$/, '.json');
    if (!fs.existsSync(jsonPath)) return;
    let old;
    try { old = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch { return; }
    if (!old || !old.accounts) return;
    this._replaceAll(old);
    this.setMeta('migratedFrom', jsonPath);
  }

  // ---------- 全量读写（内存对象与旧接口同形） ----------
  load() {
    const accounts = {};
    for (const a of this.db.prepare('SELECT * FROM accounts').all()) accounts[a.id] = { id: a.id, name: a.name, balance: a.balance, initial: a.initial };
    const orders = this.db.prepare('SELECT data FROM orders ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const disputes = this.db.prepare('SELECT data FROM disputes ORDER BY seq').all().map((r) => JSON.parse(r.data));
    const ledger = this.db.prepare('SELECT * FROM ledger ORDER BY seq').all().map((r) => ({
      id: r.id, seq: r.seq, at: r.at, type: r.type, account: r.account, delta: r.delta,
      before: r.before, after: r.after, orderId: r.orderId, memo: r.memo,
    }));
    return {
      version: this.getMeta('version') || 1,
      createdAt: this.getMeta('createdAt') || new Date().toISOString(),
      accounts,
      payees: this.getMeta('payees') || [],
      limits: this.getMeta('limits'),
      settings: this.getMeta('settings'),
      orders, ledger, disputes,
    };
  }

  _replaceAll(db) {
    this.db.exec('BEGIN');
    try {
      this.db.exec('DELETE FROM accounts; DELETE FROM orders; DELETE FROM ledger; DELETE FROM disputes;');
      const insA = this.db.prepare('INSERT INTO accounts(id, name, balance, initial) VALUES(?, ?, ?, ?)');
      for (const a of Object.values(db.accounts)) insA.run(a.id, a.name, a.balance, a.initial);
      const insO = this.db.prepare('INSERT INTO orders(id, seq, data) VALUES(?, ?, ?)');
      db.orders.forEach((o, i) => insO.run(o.id, i + 1, JSON.stringify(o)));
      const insL = this.db.prepare('INSERT INTO ledger(id, seq, account, orderId, type, delta, before, after, at, memo) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const l of db.ledger) insL.run(l.id, l.seq, l.account, l.orderId, l.type, l.delta, l.before, l.after, l.at, l.memo);
      const insD = this.db.prepare('INSERT INTO disputes(id, seq, data) VALUES(?, ?, ?)');
      db.disputes.forEach((d, i) => insD.run(d.id, i + 1, JSON.stringify(d)));
      this.setMeta('version', db.version || 1);
      this.setMeta('createdAt', db.createdAt || new Date().toISOString());
      this.setMeta('payees', db.payees || []);
      this.setMeta('limits', db.limits);
      this.setMeta('settings', db.settings);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  reset() {
    this._replaceAll(seed());
  }

  // ---------- 事务记账 ----------
  // mutate(db) 在内存快照上跑业务逻辑（escrow 纯函数）；返回 {ok:false} 则不落库。
  // 成功则把快照差异写回：账户余额、订单、流水、争议，全部在一个事务里。
  transact(mutate) {
    const db = this.load();
    const before = {
      accounts: Object.fromEntries(Object.entries(db.accounts).map(([k, a]) => [k, a.balance])),
      orderCount: db.orders.length,
      ledgerCount: db.ledger.length,
      disputeCount: db.disputes.length,
    };
    const result = mutate(db);
    if (result && result.ok === false) return result;
    this.db.exec('BEGIN');
    try {
      const upA = this.db.prepare('UPDATE accounts SET balance = ? WHERE id = ?');
      for (const [id, a] of Object.entries(db.accounts)) {
        if (before.accounts[id] !== a.balance) upA.run(a.balance, id);
      }
      const upO = this.db.prepare('UPDATE orders SET data = ? WHERE id = ?');
      const insO = this.db.prepare('INSERT INTO orders(id, seq, data) VALUES(?, ?, ?)');
      db.orders.forEach((o, i) => {
        if (i < before.orderCount) upO.run(JSON.stringify(o), o.id);
        else insO.run(o.id, i + 1, JSON.stringify(o));
      });
      const insL = this.db.prepare('INSERT INTO ledger(id, seq, account, orderId, type, delta, before, after, at, memo) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const l of db.ledger.slice(before.ledgerCount)) insL.run(l.id, l.seq, l.account, l.orderId, l.type, l.delta, l.before, l.after, l.at, l.memo);
      const upD = this.db.prepare('UPDATE disputes SET data = ? WHERE id = ?');
      const insD = this.db.prepare('INSERT INTO disputes(id, seq, data) VALUES(?, ?, ?)');
      db.disputes.forEach((d, i) => {
        if (i < before.disputeCount) upD.run(JSON.stringify(d), d.id);
        else insD.run(d.id, i + 1, JSON.stringify(d));
      });
      this.setMeta('limits', db.limits);
      this.setMeta('settings', db.settings);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return result;
  }

  // 只改设置（限额/超时），不动账
  saveSettings(db) {
    this.setMeta('limits', db.limits);
    this.setMeta('settings', db.settings);
  }

  // 数据库自检：表齐全、流水 seq 连续、账户余额与流水累加一致
  integrity() {
    const tables = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('accounts','orders','ledger','disputes','meta')").all().map((r) => r.name);
    const seqs = this.db.prepare('SELECT seq FROM ledger ORDER BY seq').all().map((r) => r.seq);
    const seqOk = seqs.every((s, i) => s === i + 1);
    const drift = this.db.prepare(`
      SELECT a.id, a.balance, a.initial + COALESCE(SUM(l.delta), 0) AS expect
      FROM accounts a LEFT JOIN ledger l ON l.account = a.id
      GROUP BY a.id HAVING ABS(a.balance - expect) > 0.005
    `).all();
    return { ok: tables.length === 5 && seqOk && drift.length === 0, tables, ledgerRows: seqs.length, seqOk, drift };
  }

  close() { this.db.close(); }
}

// DB_PATH 兼容：测试传 .json 路径 → 数据库用同名 .db（旧 json 若存在则迁移）
export function resolveDbPath(envPath, defaultJson) {
  const p = envPath || defaultJson;
  return p.endsWith('.db') ? p : p.replace(/\.json$/, '') + '.db';
}