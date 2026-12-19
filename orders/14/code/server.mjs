// #14 互评与信用规则 · 服务器（零依赖 Node >= 22.5，内置 node:sqlite）
// 信用分只在互助场景内使用：本服务不提供任何对外查询接口，也不提供下载（统一 404）。
// 升级：① SQLite 数据层 ② 前后端分离（public/ 静态文件 + /api/* JSON）③ 数据版本快照
//       ④ 源代码链接 ⑤ 明暗主题（前端）⑥ git 代码版本管理（见 .git / /api/version/code）
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from './lib/kit.mjs';
import { seed, SEED } from './lib/seed.mjs';
import { detectFraud, creditOf, leaderboard, FORMULA } from './lib/credit.mjs';
import { Store, resolveDbPath } from './lib/db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_JSON = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const DB_FILE = resolveDbPath(process.env.DB_PATH, path.join(__dirname, 'data', 'db.json'));
const store = new Store(DB_FILE, seed);

const io = {
  load: () => store.load(),
  save: (db) => store.save(db),
};

const withFraud = (db) => ({ ...db, __fraud: detectFraud(db), __lb: null });

function codeVersions() {
  // 代码版本管理（只读展示；没有 git 环境时返回空列表，不报错）
  try {
    const out = execFileSync('git', ['log', '--pretty=format:%h|%h|%s', '-10'], { cwd: path.join(__dirname, '..'), encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split(/\r?\n/).filter(Boolean).map((line) => { const [hash, short, ...rest] = line.split('|'); return { hash, short, subject: rest.join('|') }; });
  } catch { return []; }
}

function publicState(db) {
  const d = db.__fraud ? db : withFraud(db);
  const lb = leaderboard(d);
  return {
    seed: SEED, formula: FORMULA,
    students: d.students.map((s) => ({ id: s.id, name: s.name, building: s.building })),
    lb,
    totalOrders: d.orders.length,
    flaggedCount: d.__fraud.flagged.size,
    fraud: {
      pairs: d.__fraud.pairsDetail, retaliators: d.__fraud.retaliators, alts: d.__fraud.alts,
      reasons: [...d.__fraud.flagged].slice(0, 60).map((id) => ({ id, why: d.__fraud.reasons.get(id) })),
    },
    recent: d.orders.slice(-40).reverse().map((o) => ({ id: o.id, at: o.at, payer: o.payer, helper: o.helper, completed: o.completed, price: o.price, rates: o.rates, flagged: d.__fraud.flagged.has(o.id) ? d.__fraud.reasons.get(o.id) : null })),
    // —— 升级新增（不动旧字段）——
    sources: d.sources || [],
    versions: store.listVersions(),
    storage: { engine: 'node:sqlite', file: path.basename(DB_FILE), ...store.integrity() },
    codeVersions: codeVersions(),
    api: { base: '/api', docs: 'docs/API_接口说明.md' },
  };
}

function normalizeSource(body) {
  const url = String(body && body.url || '').trim();
  const label = String(body && body.label || '').trim().slice(0, 80) || '源代码仓库';
  if (!url) return { error: '请填源代码链接。' };
  if (url.length > 500) return { error: '链接太长（最多 500 字符）。' };
  let u;
  try { u = new URL(url); } catch { return { error: '链接格式不对，要 http:// 或 https:// 开头的完整地址。' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: '只接受 http:// 或 https:// 链接。' };
  return { url: u.href, label };
}

serve({
  title: '14 互评与信用规则',
  root: __dirname,
  port: 8787,
  load: io.load,
  save: io.save,
  seed,
  state: publicState,
  routes: {
    // 对账：单个同学的信用分拆解（只回给当前页面，不做对外接口）
    'POST /api/credit/calc': ({ db, body }) => {
      const d = withFraud(db);
      const c = creditOf(d, body.sid);
      if (!c) return { status: 400, error: '没有这个同学。' };
      return { credit: c, noSave: true };
    },
    // 给一单补评价（演示「完成后双方互评」）—— 会把该单的星写入并重算
    'POST /api/rate': ({ db, body }) => {
      const o = db.orders.find((x) => x.id === body.orderId);
      if (!o) return { status: 404, error: '没有这个订单。' };
      const s = body.stars;
      if (typeof s !== 'number' || !Number.isInteger(s) || s < 1 || s > 5) return { status: 400, error: '星级要是 1~5 的整数。' };
      const who = body.by === 'payer' || body.by === 'helper' ? body.by : null;
      if (!who) return { status: 400, error: '评价方只能是 payer 或 helper。' };
      if (!o.rates) o.rates = {};
      const from = who === 'payer' ? o.payer : o.helper;
      const to = who === 'payer' ? o.helper : o.payer;
      o.rates[from] = s;
      if (body.done === true) o.completed = true;
      return { order: o, rated: { from, to, stars: s } };
    },
    // 跑刷分识别（纯函数，确定性；便于演示「再识别一次」）
    'POST /api/fraud/scan': ({ db }) => {
      const f = detectFraud(db);
      return { fraud: { flagged: f.flagged.size, pairs: f.pairsDetail, retaliators: f.retaliators, alts: f.alts }, noSave: true };
    },

    // ---------- 升级：源代码链接上传 ----------
    'POST /api/source': ({ db, body }) => {
      const v = normalizeSource(body);
      if (v.error) return { status: 400, error: v.error };
      if ((db.sources || []).some((s) => s.url === v.url)) return { status: 409, error: '这个链接已经在列表里了。' };
      const row = { id: 'src' + Date.now().toString(36), url: v.url, label: v.label, at: new Date().toISOString() };
      if (!Array.isArray(db.sources)) db.sources = [];
      db.sources.push(row);
      return { added: row };
    },
    'POST /api/source/remove': ({ db, body }) => {
      const id = String(body && body.id || '');
      const i = (db.sources || []).findIndex((s) => s.id === id);
      if (i < 0) return { status: 404, error: '没有这条链接。' };
      const [removed] = db.sources.splice(i, 1);
      return { removed };
    },

    // ---------- 升级：数据版本快照 ----------
    'POST /api/version/save': ({ body }) => ({ version: store.snapshot(String((body && body.label) || '手动存档').slice(0, 60) || '手动存档'), noSave: true }),
    'POST /api/version/get': ({ body }) => {
      const v = store.getVersion(body && body.n);
      if (!v) return { status: 404, error: '没有这个版本。' };
      return { version: v, noSave: true, noState: true };
    },
    'POST /api/version/restore': ({ body }) => {
      const r = store.restore(body && body.n);
      if (!r) return { status: 404, error: '没有这个版本。' };
      return { ...r, noSave: true, noState: true, state: publicState(store.load()) };
    },
  },
});

process.on('exit', () => { try { store.close(); } catch { /* 忽略 */ } });