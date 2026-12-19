// #13 回修新增测试（Qoder ④）：SQLite 数据库层 / 事务 / 迁移 / 持久化 / 主题与筛选无关的接口边界
// 旧 acceptance.test.mjs 的 16 条断言不改。
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Store, resolveDbPath } from '../lib/db.mjs';
import { seed, START_BALANCE } from '../lib/seed.mjs';
import { createOrder, acceptOrder, deliverOrder, releaseOrder, refundOrder, reconcile } from '../lib/escrow.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');

function req(port, method, p, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      let s = ''; res.setEncoding('utf8'); res.on('data', (c) => (s += c));
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch { /* 非 JSON */ } resolve({ status: res.statusCode, json, text: s }); });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUp(port, tries = 80) {
  for (let i = 0; i < tries; i++) { try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 未启动 */ } await sleep(100); }
  return false;
}

let proc, port, tmpDir, dbFile;
const API = (m, p, b) => req(port, m, p, b);
before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig13x-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

test('X1 数据库文件真实存在且为 SQLite（DB_PATH=.json 时落同名 .db）', async () => {
  const h = await API('GET', '/api/health');
  assert.equal(h.json.db, 'sqlite');
  assert.equal(h.json.integrity, true);
  const real = dbFile.replace(/\.json$/, '.db');
  assert.ok(fs.existsSync(real), '应生成 .db 文件');
  const head = fs.readFileSync(real).subarray(0, 15).toString('utf8');
  assert.ok(head.startsWith('SQLite format 3'), '文件头应是 SQLite');
  assert.equal(resolveDbPath('/a/b/db.json', ''), '/a/b/db.db');
  assert.equal(resolveDbPath('/a/b/x.db', ''), '/a/b/x.db');
});

test('X2 事务原子性：业务失败不落库；成功则余额+流水+订单同事务提交', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig13tx-'));
  const store = new Store(path.join(dir, 't.db'));
  // 失败：余额不足，createOrder 返回 ok:false → 不应有任何写入
  const before = store.load();
  const r = store.transact((db) => createOrder(db, { amount: START_BALANCE + 100 }));
  assert.equal(r.ok, false);
  const after = store.load();
  assert.equal(after.ledger.length, before.ledger.length);
  assert.equal(after.accounts.me.balance, before.accounts.me.balance);
  // 成功：一单冻结 → 2 条流水 + 余额变动 + 订单，全部落库
  const r2 = store.transact((db) => createOrder(db, { amount: 8 }));
  assert.equal(r2.ok, true);
  const s = store.load();
  assert.equal(s.ledger.length, 2);
  assert.equal(s.accounts.me.balance, START_BALANCE - 8);
  assert.equal(s.accounts.escrow.balance, 8);
  assert.equal(s.orders.length, 1);
  assert.equal(store.integrity().ok, true);
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('X3 旧 db.json 自动迁移：数据进 SQLite，原文件保留', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig13mig-'));
  const jsonPath = path.join(dir, 'db.json');
  const old = seed();
  const r = createOrder(old, { amount: 12, note: '迁移前的单' });
  acceptOrder(old, r.order.id, 'p_lin');
  fs.writeFileSync(jsonPath, JSON.stringify(old), 'utf8');
  const store = new Store(path.join(dir, 'db.db'));
  const s = store.load();
  assert.equal(s.orders.length, 1);
  assert.equal(s.orders[0].note, '迁移前的单');
  assert.equal(s.ledger.length, 2);
  assert.equal(s.accounts.me.balance, START_BALANCE - 12);
  assert.equal(store.getMeta('migratedFrom'), jsonPath);
  assert.ok(fs.existsSync(jsonPath), '原 json 不应被删除');
  assert.equal(store.integrity().ok, true);
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('X4 服务重启数据不丢：下单后杀进程重启，订单与流水仍在', async () => {
  await API('POST', '/api/reset');
  const r = await API('POST', '/api/order', { amount: 9, note: '重启验证' });
  const id = r.json.order.id;
  proc.kill(); await sleep(250);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.ok(await waitUp(port), '重启失败');
  const st = (await API('GET', '/api/state')).json;
  assert.ok(st.orders.some((o) => o.id === id && o.note === '重启验证'));
  assert.ok(st.ledger.some((l) => l.orderId === id));
  assert.equal(st.reconcile.ok, true);
});

test('X5 并发写入不丢账：20 个并发下单全部入账且对账通过（事务+串行化）', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/limits', { perDay: 1000 });
  const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => API('POST', '/api/order', { amount: 2, note: '并发' + i })));
  assert.ok(rs.every((x) => x.status === 200));
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.orders.length, 20);
  assert.equal(st.ledger.length, 40);
  assert.equal(st.reconcile.ok, true);
  const rec = await API('POST', '/api/reconcile');
  assert.equal(rec.json.integrity.ok, true);
  assert.equal(rec.json.integrity.seqOk, true);
});

test('X6 裁决理由与争议边界：winner 乱传 400；非争议态裁决 409；理由落库可查', async () => {
  await API('POST', '/api/reset');
  const r = await API('POST', '/api/order', { amount: 18 });
  const id = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: id, payeeId: 'p_su' });
  await API('POST', '/api/order/deliver', { orderId: id });
  await API('POST', '/api/order/dispute', { orderId: id, by: 'me', reason: '汤洒了' });
  assert.equal((await API('POST', '/api/order/resolve', { orderId: id, winner: 'nobody' })).status, 400);
  const ok = await API('POST', '/api/order/resolve', { orderId: id, winner: 'payer', note: '洒漏属实，全退' });
  assert.equal(ok.status, 200);
  const st = (await API('GET', '/api/state')).json;
  const d = st.disputes.find((x) => x.orderId === id);
  assert.equal(d.ruling, 'payer');
  assert.equal(d.rulingNote, '洒漏属实，全退');
  assert.ok(d.rulingAt);
  assert.equal((await API('POST', '/api/order/resolve', { orderId: id, winner: 'payer' })).status, 409);
});

test('X7 对账接口含数据库自检：表齐全 / seq 连续 / 无余额偏差', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/demo');
  const r = await API('POST', '/api/reconcile');
  assert.equal(r.json.ok, true);
  const it = r.json.integrity;
  assert.equal(it.ok, true);
  assert.equal(it.tables.length, 5);
  assert.equal(it.seqOk, true);
  assert.deepEqual(it.drift, []);
});

test('X8 首页含明暗主题切换与筛选控件，无外链资源', async () => {
  const r = await req(port, 'GET', '/');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('id="btnTheme"'), '应有主题切换按钮');
  assert.ok(r.text.includes('data-theme="dark"'), '应有暗色主题变量');
  assert.ok(r.text.includes('saig13-theme'), '主题应本地记忆');
  assert.ok(r.text.includes('id="ledAcct"') && r.text.includes('id="ledType"') && r.text.includes('id="ledOrder"'), '流水筛选控件');
  assert.ok(r.text.includes('max="50"'), '下单输入框应有单笔上限 max=50');
  assert.ok(!/<script[^>]+src="https?:/i.test(r.text));
  const payWords = ['ali' + 'pay', 'wechat' + 'pay', 'wx' + 'pay'];
  assert.ok(!payWords.some((w) => r.text.toLowerCase().includes(w)), '页面不得出现真实支付渠道词');
});

test('X9 Store 直接压测：100 笔混合操作后 integrity 与 reconcile 全绿', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig13stress-'));
  const store = new Store(path.join(dir, 's.db'));
  for (let i = 0; i < 30; i++) {
    store.transact((db) => {
      const r = createOrder(db, { amount: 3 + (i % 5), note: '压测' + i });
      if (!r.ok) return r;
      const id = r.order.id;
      if (i % 3 === 0) { acceptOrder(db, id, 'p_lin'); deliverOrder(db, id); releaseOrder(db, id); }
      else if (i % 3 === 1) { refundOrder(db, id, { reason: '取消', manual: true }); }
      return { ok: true };
    });
  }
  const db = store.load();
  assert.equal(reconcile(db).ok, true);
  assert.equal(store.integrity().ok, true);
  assert.ok(db.ledger.length >= 60);
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
});