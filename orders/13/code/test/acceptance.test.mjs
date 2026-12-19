// #13 互助单担保结算（沙盒）· 验收测试（node --test）
// 覆盖 4 条验收：四种情况跑通 / 账目流水对得上 / 单笔和每日上限可设 / 说明完整
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, MAX_PER_ORDER, START_BALANCE } from '../lib/seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER_DIR = path.join(CODE, '..');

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

let proc, port, dbFile, tmpDir;
const API = (m, p, b) => req(port, m, p, b);
const reset = () => API('POST', '/api/reset');
const bal = (state, id) => state.accounts.find((a) => a.id === id).balance;
const orderOf = (state, id) => state.orders.find((o) => o.id === id);

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig13-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 验收 1：冻结、放款、退回、争议四种情况都跑通 ============ */

test('A1-1 放款：下单冻结 → 接单 → 送达 → 确认收到，钱从「我」经托管到跑腿方', async () => {
  await reset();
  let r = await API('POST', '/api/order', { amount: 20, note: '一食堂炸鸡饭' });
  assert.equal(r.status, 200);
  const id = r.json.order.id;
  assert.equal(r.json.order.state, 'frozen');
  assert.equal(bal(r.json.state, 'me'), START_BALANCE - 20);
  assert.equal(bal(r.json.state, 'escrow'), 20);

  r = await API('POST', '/api/order/accept', { orderId: id, payeeId: 'p_lin' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'accepted');
  assert.equal(bal(r.json.state, 'escrow'), 20); // 接单不动钱

  r = await API('POST', '/api/order/deliver', { orderId: id });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'delivered');

  r = await API('POST', '/api/order/release', { orderId: id });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'released');
  assert.equal(bal(r.json.state, 'escrow'), 0);
  assert.equal(bal(r.json.state, 'p_lin'), 20);
  assert.equal(bal(r.json.state, 'me'), START_BALANCE - 20);
  assert.equal(r.json.state.reconcile.ok, true);
});

test('A1-2 退回：超时没人接单，自动退回（cancelled），钱回发单方', async () => {
  await reset();
  let r = await API('POST', '/api/limits', { acceptTimeoutSec: 1 });
  assert.equal(r.status, 200);
  r = await API('POST', '/api/order', { amount: 15, note: '奶茶（没人接）' });
  const id = r.json.order.id;
  assert.equal(r.json.order.state, 'frozen');
  assert.equal(bal(r.json.state, 'escrow'), 15);
  await sleep(1250);
  r = await API('GET', '/api/state');
  const o = orderOf(r.json, id);
  assert.equal(o.state, 'cancelled');
  assert.ok(r.json.swept.includes(id), '超时扫描应包含这单');
  assert.equal(bal(r.json, 'escrow'), 0);
  assert.equal(bal(r.json, 'me'), START_BALANCE); // 全额退回
  assert.equal(r.json.reconcile.ok, true);
});

test('A1-3 退回：发单方在没人接单前取消（cancelled）；接单后协商退回（refunded）', async () => {
  await reset();
  let r = await API('POST', '/api/order', { amount: 10, note: '临时不吃了' });
  const id1 = r.json.order.id;
  r = await API('POST', '/api/order/refund', { orderId: id1, reason: '发单方取消' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'cancelled');
  assert.equal(bal(r.json.state, 'me'), START_BALANCE);

  r = await API('POST', '/api/order', { amount: 12, note: '已接单后协商退' });
  const id2 = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: id2, payeeId: 'p_zhou' });
  r = await API('POST', '/api/order/refund', { orderId: id2, reason: '跑腿方临时有事，协商退回' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'refunded');
  assert.equal(bal(r.json.state, 'me'), START_BALANCE);
  assert.equal(bal(r.json.state, 'escrow'), 0);
  assert.equal(bal(r.json.state, 'p_zhou'), 0);
});

test('A1-4 争议：转人工后钱仍锁在托管；裁决给跑腿方 → released；裁决给发单方 → refunded', async () => {
  await reset();
  // 判给跑腿方
  let r = await API('POST', '/api/order', { amount: 30, note: '麻辣烫（有争议）' });
  const a = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: a, payeeId: 'p_zhou' });
  await API('POST', '/api/order/deliver', { orderId: a });
  r = await API('POST', '/api/order/dispute', { orderId: a, by: 'me', reason: '晚了半小时' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'disputed');
  assert.equal(bal(r.json.state, 'escrow'), 30); // 争议中不提前放、不提前退
  assert.equal(r.json.state.disputes.length, 1);
  r = await API('POST', '/api/order/resolve', { orderId: a, winner: 'payee', note: '核实确实送到了' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'released');
  assert.equal(bal(r.json.state, 'p_zhou'), 30);
  assert.equal(bal(r.json.state, 'escrow'), 0);

  // 判回发单方
  r = await API('POST', '/api/order', { amount: 25, note: '洒了一半' });
  const b = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: b, payeeId: 'p_chen' });
  await API('POST', '/api/order/deliver', { orderId: b });
  await API('POST', '/api/order/dispute', { orderId: b, by: 'me', reason: '洒了' });
  r = await API('POST', '/api/order/resolve', { orderId: b, winner: 'payer', note: '全退' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'refunded');
  assert.equal(bal(r.json.state, 'p_chen'), 0);
  assert.equal(bal(r.json.state, 'me'), START_BALANCE - 30);
  assert.equal(r.json.state.reconcile.ok, true);
});

test('A1-5 边界：不能跳步（409）、没接单不能放款（400）、终态不能回退（409）、查无此单（404）', async () => {
  await reset();
  let r = await API('POST', '/api/order', { amount: 8, note: '边界' });
  const id = r.json.order.id;
  // frozen 不能直接送达 / 放款 / 裁决
  assert.equal((await API('POST', '/api/order/deliver', { orderId: id })).status, 409);
  assert.equal((await API('POST', '/api/order/release', { orderId: id })).status, 400);
  assert.equal((await API('POST', '/api/order/resolve', { orderId: id, winner: 'payee' })).status, 409);
  // 没接单的争议单：只能判回发单方
  await API('POST', '/api/order/dispute', { orderId: id, by: 'me', reason: '没人接' });
  r = await API('POST', '/api/order/resolve', { orderId: id, winner: 'payee' });
  assert.equal(r.status, 400);
  r = await API('POST', '/api/order/resolve', { orderId: id, winner: 'payer' });
  assert.equal(r.status, 200); assert.equal(r.json.order.state, 'refunded');
  // 终态不能再动
  assert.equal((await API('POST', '/api/order/refund', { orderId: id })).status, 409);
  assert.equal((await API('POST', '/api/order/accept', { orderId: id, payeeId: 'p_lin' })).status, 409);
  // 查无此单 / 接单人不对 / winner 乱传
  assert.equal((await API('POST', '/api/order/release', { orderId: 'o_999' })).status, 404);
  const r2 = await API('POST', '/api/order', { amount: 5 });
  assert.equal((await API('POST', '/api/order/accept', { orderId: r2.json.order.id, payeeId: 'me' })).status, 400);
  assert.equal((await API('POST', '/api/order/accept', { orderId: r2.json.order.id, payeeId: 'nobody' })).status, 400);
  assert.equal((await API('POST', '/api/order/refund', { orderId: r2.json.order.id, reason: '取消' })).status, 200);
});

/* ============ 验收 2：账目流水对得上 ============ */

test('A2-1 对账：每个账户 余额 = 初始 + 该账户流水累加；总余额守恒；托管 = 未终局订单之和', async () => {
  await reset();
  // 跑一串混合操作
  let r = await API('POST', '/api/order', { amount: 20, note: 'A' }); const a = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: a, payeeId: 'p_lin' });
  await API('POST', '/api/order/deliver', { orderId: a });
  await API('POST', '/api/order/release', { orderId: a });
  r = await API('POST', '/api/order', { amount: 15, note: 'B' }); const b = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: b, payeeId: 'p_su' });
  await API('POST', '/api/order/deliver', { orderId: b });
  await API('POST', '/api/order/dispute', { orderId: b, by: 'me', reason: '凉了' });
  r = await API('POST', '/api/order', { amount: 9, note: 'C' });
  r = await API('POST', '/api/reconcile');
  assert.equal(r.status, 200); assert.equal(r.json.ok, true);
  const rec = r.json.reconcile;
  for (const row of rec.rows) {
    assert.equal(row.ok, true, `${row.name} 对不上：应有 ${row.expect} 实际 ${row.actual}`);
    assert.ok(Math.abs(row.expect - row.actual) < 0.005);
  }
  assert.ok(Math.abs(rec.totalBalance - START_BALANCE) < 0.005, '总余额应等于初始总额');
  assert.ok(Math.abs(rec.totalDelta) < 0.005, '全部流水 delta 之和应为 0');
  assert.ok(Math.abs(rec.escrowActual - rec.escrowExpect) < 0.005);
  assert.equal(rec.escrowActual, 24); // 争议 15 + 冻结 9
});

test('A2-2 逐笔可查：每条流水 before + delta = after，seq 连续，按订单可查', async () => {
  await reset();
  let r = await API('POST', '/api/order', { amount: 20, note: 'A' }); const a = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: a, payeeId: 'p_lin' });
  await API('POST', '/api/order/deliver', { orderId: a });
  await API('POST', '/api/order/release', { orderId: a });
  r = await API('POST', '/api/order', { amount: 15, note: 'B' }); const b = r.json.order.id;
  await API('POST', '/api/order/accept', { orderId: b, payeeId: 'p_su' });
  await API('POST', '/api/order/deliver', { orderId: b });
  await API('POST', '/api/order/dispute', { orderId: b, by: 'me', reason: '凉了' });
  await API('POST', '/api/order', { amount: 9, note: 'C' });
  r = await API('GET', '/api/ledger');
  assert.equal(r.status, 200);
  const rows = r.json.ledger;
  assert.equal(rows.length, 8, '流水条数：放款单 4 + 争议单 2 + 冻结单 2');
  rows.forEach((l, i) => {
    assert.equal(l.seq, i + 1, 'seq 应连续递增');
    assert.ok(Math.abs(l.before + l.delta - l.after) < 0.005, `流水 ${l.id} before+delta≠after`);
    assert.ok(l.account && l.type && l.at && l.memo !== undefined, `流水 ${l.id} 字段不全`);
  });
  // 对账：每个账户的流水累加 == 当前余额 - 初始
  const st = (await API('GET', '/api/state')).json;
  for (const a of st.accounts) {
    const sum = rows.filter((l) => l.account === a.id).reduce((s, l) => s + l.delta, 0);
    assert.ok(Math.abs(a.initial + sum - a.balance) < 0.005, `${a.name} 流水累加与余额不符`);
  }
  // 按订单过滤：只返回该单的流水，且冻结=2 条（我 + 托管）等
  const oid = a;
  const one = await API('GET', '/api/ledger?orderId=' + oid);
  assert.equal(one.status, 200);
  assert.equal(one.json.ledger.length, 4, '放款单应有 4 条流水：冻结 2（我/托管）+ 放款 2（托管/跑腿）');
  assert.ok(one.json.ledger.every((l) => l.orderId === oid));
});

test('A2-3 并发下单不丢写：10 个并发请求全部入账，账本仍对得上', async () => {
  await reset();
  await API('POST', '/api/limits', { perDay: 1000 });
  const reqs = Array.from({ length: 10 }, (_, i) => API('POST', '/api/order', { amount: 5, note: '并发' + i }));
  const rs = await Promise.all(reqs);
  assert.ok(rs.every((x) => x.status === 200), '并发请求都该成功');
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.orders.length, 10);
  assert.equal(st.ledger.length, 20, '每单 2 条流水（我 -5 / 托管 +5）');
  assert.equal(bal(st, 'me'), START_BALANCE - 50);
  assert.equal(bal(st, 'escrow'), 50);
  assert.equal(st.reconcile.ok, true);
});

/* ============ 验收 3：单笔和每日金额上限可设 ============ */

test('A3-1 单笔上限默认 50：50 能过、50.01 被拒；常量只定义一处', async () => {
  await reset();
  assert.equal(MAX_PER_ORDER, 50);
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.maxPerOrder, 50);
  assert.equal(st.limits.perOrder, 50);
  let r = await API('POST', '/api/order', { amount: 50, note: '刚好 50' });
  assert.equal(r.status, 200);
  await API('POST', '/api/order/refund', { orderId: r.json.order.id, reason: '取消' });
  r = await API('POST', '/api/order', { amount: 50.01, note: '超 1 分' });
  assert.equal(r.status, 400);
  assert.match(r.json.error, /单笔上限/);
  r = await API('POST', '/api/order', { amount: 51 });
  assert.equal(r.status, 400);
});

test('A3-2 单笔上限可调小：设为 20 后 25 被拒、20 能过；设 >50 或 ≤0 被拒', async () => {
  await reset();
  let r = await API('POST', '/api/limits', { perOrder: 20 });
  assert.equal(r.status, 200); assert.equal(r.json.state.limits.perOrder, 20);
  r = await API('POST', '/api/order', { amount: 25 });
  assert.equal(r.status, 400); assert.match(r.json.error, /单笔上限 20/);
  r = await API('POST', '/api/order', { amount: 20 });
  assert.equal(r.status, 200);
  // 单笔上限是红线，不能超过 50
  assert.equal((await API('POST', '/api/limits', { perOrder: 51 })).status, 400);
  assert.equal((await API('POST', '/api/limits', { perOrder: 100 })).status, 400);
  assert.equal((await API('POST', '/api/limits', { perOrder: 0 })).status, 400);
  assert.equal((await API('POST', '/api/limits', { perOrder: -5 })).status, 400);
});

test('A3-3 每日上限可设：改到 15 后，今天再下单超 15 被拒；退回的不占额度', async () => {
  await reset();
  let r = await API('POST', '/api/limits', { perDay: 15 });
  assert.equal(r.status, 200);
  r = await API('POST', '/api/order', { amount: 10, note: '占 10' });
  assert.equal(r.status, 200);
  const o1 = r.json.order.id;
  r = await API('POST', '/api/order', { amount: 10, note: '再占 10 会超' });
  assert.equal(r.status, 400); assert.match(r.json.error, /每日上限 15/);
  assert.equal(r.json.state, undefined);
  // 把第一单取消，占用的 10 释放，再下 10 就能过
  await API('POST', '/api/order/refund', { orderId: o1, reason: '取消' });
  r = await API('POST', '/api/order', { amount: 10, note: '现在能过了' });
  assert.equal(r.status, 200);
  // 非法每日上限
  assert.equal((await API('POST', '/api/limits', { perDay: -1 })).status, 400);
  assert.equal((await API('POST', '/api/limits', { acceptTimeoutSec: 0 })).status, 400);
});

test('A3-4 金额校验：0 / 负数 / 三位小数 / 非数字 被拒；余额不足被拒且状态不变', async () => {
  await reset();
  for (const bad of [0, -1, 0.001, 'abc', null, undefined]) {
    const r = await API('POST', '/api/order', { amount: bad });
    assert.equal(r.status, 400, `金额 ${String(bad)} 应被拒`);
  }
  let r = await API('POST', '/api/order', { amount: 0.07 });
  assert.equal(r.status, 200, '0.07 两位小数应能过');
  await API('POST', '/api/order/refund', { orderId: r.json.order.id, reason: '取消' });
  // 余额不足：先调大每日上限，连下 4 个 50 → 余额 200 刚好用完，第 5 个被拒
  await API('POST', '/api/limits', { perDay: 100000 });
  for (let i = 0; i < 4; i++) {
    const x = await API('POST', '/api/order', { amount: 50 });
    assert.equal(x.status, 200, `第 ${i + 1} 单 50 应能过`);
  }
  r = await API('POST', '/api/order', { amount: 50 });
  assert.equal(r.status, 400); assert.match(r.json.error, /余额不够/);
  const st = (await API('GET', '/api/state')).json;
  assert.equal(bal(st, 'me'), 0);
  assert.equal(st.orders.filter((o) => o.state === 'frozen').length, 4);
  assert.equal(st.reconcile.ok, true);
});

/* ============ 验收 4：说明完整 ============ */

test('A4-1 README 一页说明四项齐全：模型 / 许可证 / 自测结果 / 硬件环境', () => {
  const p = path.join(ORDER_DIR, 'README.md');
  assert.ok(fs.existsSync(p), 'README.md 必须存在');
  const s = fs.readFileSync(p, 'utf8');
  for (const k of ['模型', '许可证', '自测结果', '硬件环境']) assert.ok(s.includes(k), `README 缺「${k}」`);
  assert.ok(/MIT/.test(s), 'README 要写明许可证');
  assert.ok(/node --test|selftest/.test(s), 'README 要写自测命令或结果');
});

test('A4-2 文档齐全：状态流转图 + 流水字段表；服务可读文档接口', async () => {
  assert.ok(fs.existsSync(path.join(ORDER_DIR, 'docs', '状态流转图.md')));
  assert.ok(fs.existsSync(path.join(ORDER_DIR, 'docs', '流水字段表.md')));
  const r = await API('GET', '/api/docs/' + encodeURIComponent('状态流转图.md'));
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('disputed'));
});

/* ============ 其它：演示 / 重置 / 静态页 / 无 Key 默认模板模式 ============ */

test('E1 /api/demo 四种情况各走一遍：放款 / 超时退回 / 争议转人工 / 取消，之后对账通过', async () => {
  await reset();
  const r = await API('POST', '/api/demo');
  assert.equal(r.status, 200); assert.equal(r.json.ok, true);
  const st = r.json.state;
  const states = st.orders.map((o) => `${o.id}:${o.state}`).sort();
  assert.deepEqual(states, ['o_001:released', 'o_002:cancelled', 'o_003:refunded', 'o_004:cancelled']);
  assert.equal(st.reconcile.ok, true);
  assert.equal(bal(st, 'escrow'), 0);
  assert.equal(bal(st, 'me'), START_BALANCE - 20); // 只有放款那单的钱离开了
  assert.equal(bal(st, 'p_lin'), 20);
});

test('E2 首页可访问、无 Key 默认模板模式、接口 404 不崩', async () => {
  const r = await req(port, 'GET', '/');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('互助单担保结算'));
  assert.ok(!/alipay|wechatpay|wxpay/i.test(r.text), '页面不能出现真实支付渠道');
  const h = await API('GET', '/api/health');
  assert.equal(h.json.mode, 'template');
  assert.equal((await API('GET', '/api/nope')).status, 404);
});