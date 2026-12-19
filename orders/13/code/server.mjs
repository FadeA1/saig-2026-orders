// #13 互助单担保结算（沙盒）· 冻结 / 放款 / 退回 / 争议 + 账本对账 + 限额
// 零依赖 Node（>=18）。node server.mjs → http://127.0.0.1:8787
// 线上发布：监听 process.env.PORT 并绑定 0.0.0.0
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed, MAX_PER_ORDER, START_BALANCE } from './lib/seed.mjs';
import { Store, resolveDbPath } from './lib/db.mjs';
import {
  STATES, FLOW, stateLabel, fmt, createOrder, acceptOrder, deliverOrder, releaseOrder,
  refundOrder, sweepTimeouts, openDispute, resolveDispute, reconcile, ledgerOf, usedToday,
} from './lib/escrow.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(__dirname, 'public');
const DOCS = path.join(__dirname, '..', 'docs');
const DB_FILE = resolveDbPath(process.env.DB_PATH, path.join(__dirname, 'data', 'db.json'));
const store = new Store(DB_FILE);
const PORT = Number(process.env.PORT) || 8787;
const HOST = '0.0.0.0';

const load = () => store.load();

// 可选在线模型：仅用于“结算说明 / 争议摘要”的人话润色；判定与金额计算永远在本地
const LLM = {
  base: (process.env.LLM_BASE_URL || 'https://llm.markyin.com/v1').replace(/\/+$/, ''),
  key: process.env.LLM_API_KEY || '',
  model: process.env.LLM_MODEL || 'qwen3.8-max',
  timeout: Number(process.env.LLM_TIMEOUT_MS) || 8000,
};
const onlineMode = () => !!LLM.key;
async function llmChat(messages) {
  if (!LLM.key) return { ok: false, mode: 'template', text: '' };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), LLM.timeout);
  try {
    const res = await fetch(`${LLM.base}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM.key}` }, body: JSON.stringify({ model: LLM.model, messages, temperature: 0.4, max_tokens: 220 }), signal: ctl.signal });
    if (!res.ok) return { ok: false, mode: 'fallback', text: '', status: res.status };
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return text ? { ok: true, mode: 'online', text } : { ok: false, mode: 'fallback', text: '' };
  } catch { return { ok: false, mode: 'fallback', text: '' }; } finally { clearTimeout(t); }
}

function publicState(db) {
  const rec = reconcile(db);
  return {
    mode: onlineMode() ? 'online' : 'template',
    maxPerOrder: MAX_PER_ORDER,
    startBalance: START_BALANCE,
    accounts: Object.values(db.accounts).map((a) => ({ id: a.id, name: a.name, balance: a.balance, initial: a.initial })),
    payees: db.payees,
    limits: db.limits,
    settings: db.settings,
    orders: db.orders.slice().reverse(),
    ledger: db.ledger.slice(-200),
    disputes: db.disputes,
    reconcile: rec,
    usedToday: usedToday(db),
    labels: Object.fromEntries(STATES.map((s) => [s, stateLabel(s)])),
    flow: FLOW,
    stats: {
      total: db.orders.length,
      frozen: db.orders.filter((o) => ['frozen', 'accepted', 'delivered'].includes(o.state)).length,
      released: db.orders.filter((o) => o.state === 'released').length,
      refunded: db.orders.filter((o) => ['refunded', 'cancelled'].includes(o.state)).length,
      disputed: db.orders.filter((o) => o.state === 'disputed').length,
      escrow: db.accounts.escrow.balance,
    },
  };
}

// 自动超时扫描（每次请求前跑一次，页面刷新就能看到“超时自动退回”）；有退回则事务落库
function tick() {
  const ids = sweepTimeoutsInStore();
  return ids;
}
function sweepTimeoutsInStore() {
  let ids = [];
  store.transact((db) => { ids = sweepTimeouts(db); return { ok: true }; });
  return ids;
}

// 一键演示：四种情况各走一遍（整体一个事务）
function demo() {
  return store.transact((db) => {
    const fresh = seed(); Object.keys(db).forEach((k) => delete db[k]); Object.assign(db, fresh);
    const log = [];
    // ① 放款：下单 20 → 接单 → 送达 → 确认收到 → 放款
    let r = createOrder(db, { amount: 20, note: '一食堂炸鸡饭' }); log.push(['放款①下单冻结', r.order.id, r.order.state]);
    acceptOrder(db, r.order.id, db.payees[0].id); deliverOrder(db, r.order.id); releaseOrder(db, r.order.id);
    log.push(['放款①确认收到', r.order.id, db.orders.find((o) => o.id === r.order.id).state]);
    // ② 退回：下单 15，没人接 → 标记为已过期 → 扫描自动退回
    r = createOrder(db, { amount: 15, note: '奶茶（没人接）' }); const o2 = r.order;
    o2.expiresAt = new Date(Date.now() - 1000).toISOString();
    sweepTimeouts(db); log.push(['退回②超时自动退回', o2.id, o2.state]);
    // ③ 争议：下单 30 → 接单 → 送达 → 有争议转人工 → 裁决
    r = createOrder(db, { amount: 30, note: '麻辣烫（有争议）' }); const o3 = r.order;
    acceptOrder(db, o3.id, db.payees[1].id); deliverOrder(db, o3.id);
    openDispute(db, o3.id, { by: 'me', reason: '说好 12:30 到，13:10 才到，汤洒了一半' });
    log.push(['争议③转人工', o3.id, o3.state]);
    resolveDispute(db, o3.id, 'payer', '超时且洒漏，双方各让一步：全退');
    log.push(['争议③裁决退回', o3.id, o3.state]);
    // ④ 取消：下单 10 → 发单方取消 → 退回
    r = createOrder(db, { amount: 10, note: '临时不吃了' }); const o4 = r.order;
    refundOrder(db, o4.id, { reason: '发单方取消', manual: true }); log.push(['取消④退回', o4.id, o4.state]);
    return { ok: true, log, state: publicState(db) };
  });
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const send = (res, status, obj) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const readBody = (req) => new Promise((resolve) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > 2e5) req.destroy(); }); req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve({}); } }); });
function serveStatic(res, p) {
  const rel = decodeURIComponent((p === '/' ? '/index.html' : p).split('?')[0]);
  const file = path.join(PUB, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, buf) => { if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404'); } res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(buf); });
}
function serveDoc(res, name) {
  const f = path.join(DOCS, path.basename(decodeURIComponent(name)));
  if (!fs.existsSync(f)) return send(res, 404, { error: 'no doc' });
  res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8' }); res.end(fs.readFileSync(f, 'utf8'));
}
const R = (r, res, okExtra) => send(res, r.ok ? 200 : (r.status || 400), r.ok ? { ok: true, ...okExtra } : { error: r.error });

// 写请求串行化：同一时刻只处理一个请求，避免并发读改写把 db.json 写丢（账本最怕丢写）
let chain = Promise.resolve();
const server = http.createServer((req, res) => {
  chain = chain.then(() => handle(req, res)).catch((e) => {
    try { if (!res.headersSent) send(res, 500, { error: '服务出错了：' + String(e && e.message || e) }); } catch { /* 已断开 */ }
  });
});

async function handle(req, res) {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  const swept = tick();
  const db = load();
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, mode: onlineMode() ? 'online' : 'template', port: PORT, db: 'sqlite', integrity: store.integrity().ok });
    if (p === '/api/state' && req.method === 'GET') return send(res, 200, { ...publicState(db), swept });
    if (p === '/api/order' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => createOrder(d, { amount: Number(b.amount), payeeId: b.payeeId || null, note: b.note }));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, state: publicState(load()) });
    }
    if (p === '/api/order/accept' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => acceptOrder(d, b.orderId, b.payeeId));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, state: publicState(load()) });
    }
    if (p === '/api/order/deliver' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => deliverOrder(d, b.orderId));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, state: publicState(load()) });
    }
    if (p === '/api/order/release' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => releaseOrder(d, b.orderId));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, state: publicState(load()) });
    }
    if (p === '/api/order/refund' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => refundOrder(d, b.orderId, { reason: b.reason || '发单方取消，退回', manual: true }));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, state: publicState(load()) });
    }
    if (p === '/api/order/dispute' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => openDispute(d, b.orderId, { by: b.by || 'me', reason: b.reason }));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, dispute: r.dispute, state: publicState(load()) });
    }
    if (p === '/api/order/resolve' && req.method === 'POST') {
      const b = await readBody(req);
      const r = store.transact((d) => resolveDispute(d, b.orderId, b.winner, b.note));
      if (!r.ok) return R(r, res);
      return send(res, 200, { ok: true, order: r.order, state: publicState(load()) });
    }
    if (p === '/api/ledger' && req.method === 'GET') {
      const oid = u.searchParams.get('orderId');
      return send(res, 200, { ledger: oid ? ledgerOf(db, oid) : db.ledger, reconcile: reconcile(db) });
    }
    if (p === '/api/reconcile' && req.method === 'POST') return send(res, 200, { ok: reconcile(db).ok, reconcile: reconcile(db), integrity: store.integrity() });
    if (p === '/api/limits' && req.method === 'POST') {
      const b = await readBody(req);
      if (b.perOrder !== undefined) { const n = Number(b.perOrder); if (!Number.isFinite(n) || n <= 0 || n > MAX_PER_ORDER) return send(res, 400, { error: `单笔上限只能在 0–${MAX_PER_ORDER} 之间（手册红线默认 50）。` }); db.limits.perOrder = n; }
      if (b.perDay !== undefined) { const n = Number(b.perDay); if (!Number.isFinite(n) || n < 0 || n > 100000) return send(res, 400, { error: '每日上限要是 0–100000 的数字。' }); db.limits.perDay = n; }
      if (b.acceptTimeoutSec !== undefined) { const n = Number(b.acceptTimeoutSec); if (!Number.isInteger(n) || n < 1 || n > 3600) return send(res, 400, { error: '接单超时要 1–3600 秒的整数。' }); db.settings.acceptTimeoutSec = n; }
      store.saveSettings(db);
      return send(res, 200, { ok: true, state: publicState(load()) });
    }
    if (p === '/api/demo' && req.method === 'POST') return send(res, 200, demo());
    if (p === '/api/reset' && req.method === 'POST') { store.reset(); return send(res, 200, { ok: true, state: publicState(load()) }); }
    if (p === '/api/llm/chat' && req.method === 'POST') { const b = await readBody(req); const r = await llmChat(Array.isArray(b.messages) ? b.messages : []); return send(res, 200, r); }
    if (p.startsWith('/api/docs/') && req.method === 'GET') return serveDoc(res, p.slice('/api/docs/'.length));
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' });
    if (req.method === 'GET') return serveStatic(res, p);
    return send(res, 405, { error: 'method not allowed' });
  } catch (e) { console.error(e); return send(res, 500, { error: '服务出错了：' + String(e.message || e) }); }
}
server.listen(PORT, HOST, () => console.log(`#13 担保结算（沙盒）已启动： http://127.0.0.1:${PORT} （模式：${onlineMode() ? '在线' : '模板'} · 数据库：SQLite ${path.basename(DB_FILE)}）`));