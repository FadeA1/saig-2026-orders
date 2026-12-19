// #14 互评与信用规则 · 验收测试（node --test）
// 覆盖 4 条验收：信用分与公开规则一致 / 识别 3 种刷分 / 界面清楚 / 说明完整 + 红线边界
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, SEED } from '../lib/seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER_DIR = path.join(CODE, '..');

function req(port, method, p, body, raw) {
  return new Promise((resolve, reject) => {
    const data = raw !== undefined ? Buffer.from(raw) : (body === undefined ? null : Buffer.from(JSON.stringify(body)));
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
const r1 = (v) => Math.round(v * 10) / 10;

let proc, port, dbFile, tmpDir;
const API = (m, p, b) => req(port, m, p, b);
const reset = () => API('POST', '/api/reset');

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig14-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 验收 1：信用分计算和公开规则一致 ============ */

test('A1-1 素材：虚拟数据 30 位同学 + ≥200 条模拟订单，确定性种子可复现', () => {
  assert.ok(Array.isArray(seed().students) && seed().students.length === 30);
  const a = seed(), b = seed();
  assert.ok(a.orders.length >= 200, `订单数 ${a.orders.length} 应 ≥ 200`);
  const strip = (d) => JSON.stringify({ ...d, createdAt: '' });
  assert.equal(strip(a), strip(b), '同一 SEED 两次生成应完全一致（除 createdAt）');
  assert.equal(a.seed, SEED);
  assert.ok(a.appliedSamples.includes('pair') && a.appliedSamples.includes('retaliate') && a.appliedSamples.includes('alt'));
  // 所有学生是虚构的：无手机号字段、无学号字段
  for (const s of a.students) assert.deepEqual(Object.keys(s).sort(), ['building', 'id', 'name', 'no']);
});

test('A1-2 公开规则三部分：满分 60 + 25 + 15，每项都有公式与口径说明', async () => {
  const r = await API('GET', '/api/state');
  assert.equal(r.status, 200);
  const f = r.json.formula;
  assert.equal(f.length, 3);
  assert.deepEqual(f.map((x) => [x.key, x.max]), [['fulfill', 60], ['rating', 25], ['active', 15]]);
  for (const x of f) { assert.ok(x.expr && x.how, `${x.name} 缺公式或口径`); }
  assert.match(f[0].expr, /60/);
  assert.match(f[2].expr, /有效单数/);
});

test('A1-3 手算一致：对榜首按公开规则从原始订单逐项复算，等于页面给出的信用分', async () => {
  await reset();
  const r = await API('GET', '/api/state');
  const S = r.json;
  const all = seed().orders;
  const top = S.lb[0];
  const mine = all.filter((o) => o.helper === top.id);
  const total = mine.length;
  const done = mine.filter((o) => o.completed).length;
  assert.equal(top.total, total, '接单数应等于原始订单里作为接单方的条数');
  assert.equal(top.done, done, '完成数应等于原始订单里 completed=true 的条数');
  // 榜首无异常单，可完全从原始订单手算
  assert.equal(top.abnormal, 0);
  const fulfill = r1(60 * (done / total));
  const received = all.filter((o) => (o.payer === top.id && typeof o.rates[o.helper] === 'number') || (o.helper === top.id && typeof o.rates[o.payer] === 'number'))
    .map((o) => (o.payer === top.id ? o.rates[o.helper] : o.rates[o.payer]));
  const good = received.filter((v) => v >= 4).length;
  const rr = received.length ? good / received.length : 0.5;
  const rating = r1(25 * Math.max(0, rr - 0.5) * 2);
  const active = r1(15 * Math.min(1, (total - 0) / 20));
  assert.equal(top.fulfill, fulfill);
  assert.equal(top.rating, rating);
  assert.equal(top.active, active);
  assert.equal(top.score, r1(fulfill + rating + active), '信用分 = 三项之和（每项先四舍五入到 1 位小数）');
});

test('A1-4 全部 30 人：三项分项之和 === 信用分，且分项落在各自上限内', async () => {
  const S = (await API('GET', '/api/state')).json;
  assert.equal(S.lb.length, 30);
  for (const x of S.lb) {
    assert.ok(x.fulfill >= 0 && x.fulfill <= 60, `${x.name} 履约分越界`);
    assert.ok(x.rating >= 0 && x.rating <= 25, `${x.name} 好评分越界`);
    assert.ok(x.active >= 0 && x.active <= 15, `${x.name} 活跃分越界`);
    assert.equal(x.score, r1(x.fulfill + x.rating + x.active), `${x.name} 三项之和不等于信用分`);
    assert.ok(x.score >= 0 && x.score <= 100);
    // 公开规则口径：履约率 = 完成 / 接单；活跃分 = 15 × min(1, 有效单 / 20)
    assert.equal(x.fulfillRate, Math.round((x.done / x.total) * 1000) / 1000 || 0);
    assert.equal(x.valid, Math.max(0, x.total - x.abnormal));
    assert.equal(x.active, r1(15 * Math.min(1, x.valid / 20)));
    // 手算步骤三行齐全
    assert.equal(x.steps.length, 3);
  }
  // 榜单按信用分降序
  for (let i = 1; i < S.lb.length; i++) assert.ok(S.lb[i - 1].score >= S.lb[i].score, '榜单应按信用分降序');
});

test('A1-5 拆解接口：/api/credit/calc 对每位同学给出与榜单一致的拆解，非法 id 报 400', async () => {
  const S = (await API('GET', '/api/state')).json;
  for (const sid of ['s01', 's03', 's07', 's20', 's30']) {
    const r = await API('POST', '/api/credit/calc', { sid });
    assert.equal(r.status, 200);
    const lb = S.lb.find((x) => x.id === sid);
    assert.equal(r.json.credit.score, lb.score);
    assert.equal(r.json.credit.fulfill, lb.fulfill);
    assert.equal(r.json.credit.steps.length, 3);
  }
  const bad = await API('POST', '/api/credit/calc', { sid: 's99' });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.error);
});

/* ============ 验收 2：识别 3 种刷分方式 ============ */

test('A2-1 三种刷分全部被标出：同两人互评 / 低分报复 / 小号批量', async () => {
  const f = (await API('POST', '/api/fraud/scan')).json.fraud;
  // ① 同两人互评：样本 s03 ↔ s04
  assert.equal(f.pairs.length, 1);
  assert.equal(f.pairs[0].pair, 's03|s04');
  assert.ok(f.pairs[0].orders >= 6 && f.pairs[0].high >= 5, '互评对阈值：≥6 单且 ≥5 单互给高分');
  // ② 低分报复：样本 s05 → s06（3 次）
  assert.equal(f.retaliators.length, 1);
  assert.equal(f.retaliators[0].from, 's05');
  assert.equal(f.retaliators[0].to, 's06');
  assert.equal(f.retaliators[0].times, 3);
  // ③ 小号批量：s21–s25 各 1 单给 s07 5 星
  assert.equal(f.alts.length, 1);
  assert.equal(f.alts[0].helper, 's07');
  assert.deepEqual(f.alts[0].alts.slice().sort(), ['s21', 's22', 's23', 's24', 's25']);
  assert.equal(f.alts[0].orders, 5);
  assert.equal(f.flagged, 24, '24 条异常评价（16 互评高分 + 3 报复 + 5 小号）');
});

test('A2-2 每条异常评价都带人话理由，且被标出的单不计入活跃分', async () => {
  const S = (await API('GET', '/api/state')).json;
  assert.equal(S.flaggedCount, S.fraud.reasons.length); // 24 ≤ 60 全部返回
  const kinds = new Set();
  for (const r of S.fraud.reasons) {
    assert.ok(r.id && r.why && r.why.length > 8, '理由应有单号与说明');
    if (r.why.startsWith('同两人互评')) kinds.add('pair');
    else if (r.why.startsWith('低分报复')) kinds.add('ret');
    else if (r.why.startsWith('小号批量')) kinds.add('alt');
  }
  assert.deepEqual([...kinds].sort(), ['alt', 'pair', 'ret']);
  // 理由里写的是姓名，不是 s03/s04 这种编号
  assert.ok(S.fraud.reasons.some((r) => r.why.includes('沈念白') && r.why.includes('陈一诺')));
  // 被标出的人：异常单 > 0，且 active 用「有效单数」算而不是总接单数
  const s03 = S.lb.find((x) => x.id === 's03');
  assert.ok(s03.abnormal > 0);
  assert.equal(s03.valid, s03.total - s03.abnormal);
  assert.equal(s03.active, r1(15 * Math.min(1, s03.valid / 20)));
  assert.ok(s03.flaggedOrders.length === s03.abnormal);
  assert.ok(s03.active < r1(15 * Math.min(1, s03.total / 20)), '异常单必须拉低活跃分');
  // 榜单上普通学生 s01 没有异常单
  const s01 = S.lb.find((x) => x.id === 's01');
  assert.equal(s01.abnormal, 0);
});

test('A2-3 刷分识别是确定性纯函数：连调两次结果一致，且不写数据', async () => {
  const a = (await API('POST', '/api/fraud/scan')).json.fraud;
  const b = (await API('POST', '/api/fraud/scan')).json.fraud;
  assert.deepEqual(a, b);
  assert.equal(a.flagged, 24);
});

/* ============ 验收 3：界面清楚（服务端渲染数据齐、首页自包含） ============ */

test('A3-1 首页自包含：200、含标题与公式区，没有外链脚本/样式/字体', async () => {
  const r = await API('GET', '/');
  assert.equal(r.status, 200);
  const h = r.text;
  assert.ok(h.includes('互评与信用规则'));
  assert.ok(h.includes('信用分拆解'));
  assert.ok(h.includes('刷分识别'));
  assert.ok(h.includes('信用规则'));
  assert.ok(!/https?:\/\//.test(h), '页面不应出现任何外部链接');
  assert.ok(!/<link[^>]+href=["']https?:/i.test(h));
  assert.ok(!/<script[^>]+src=/i.test(h));
  // 首屏不出现「导出」入口，也不出现对外查询
  assert.ok(!/导出按钮：|下载信用分|信用分导出/.test(h));
});

test('A3-2 state 给页面的数据：榜单字段齐、近期记录带时间与评价', async () => {
  const S = (await API('GET', '/api/state')).json;
  assert.ok(S.totalOrders >= 200);
  assert.equal(S.students.length, 30);
  assert.ok(S.recent.length > 0 && S.recent.length <= 40);
  for (const x of S.lb) for (const k of ['score', 'fulfillRate', 'ratingRate', 'valid', 'abnormal', 'steps']) assert.ok(k in x, `缺字段 ${k}`);
  for (const o of S.recent) { assert.ok(o.id && o.at && o.payer && o.helper); assert.ok('rates' in o && 'flagged' in o); }
});

/* ============ 验收 4：说明完整 + 红线 ============ */

test('A4-1 README 四项齐全（模型 / 许可证 / 自测结果 / 硬件环境），docs 两份存在且可访问', async () => {
  const readme = fs.readFileSync(path.join(ORDER_DIR, 'README.md'), 'utf8');
  for (const k of ['模型', '许可证', '自测结果', '硬件环境']) assert.ok(readme.includes(k), `README 缺「${k}」`);
  for (const f of ['信用规则说明.md', '刷分样本说明.md']) {
    assert.ok(fs.existsSync(path.join(ORDER_DIR, 'docs', f)), `缺 docs/${f}`);
  }
  const doc = fs.readFileSync(path.join(ORDER_DIR, 'docs', '信用规则说明.md'), 'utf8');
  for (const k of ['履约分', '好评分', '活跃分', '手算', '异常单']) assert.ok(doc.includes(k), `信用规则说明缺「${k}」`);
});

test('A4-2 红线：不提供对外查询或导出信用分的接口（统一按 404 处理）', async () => {
  for (const p of ['/api/credit/public', '/api/credit/export', '/api/export/credit', '/api/credit/leaderboard']) {
    const r = await API('GET', p);
    assert.ok(r.status === 404, `${p} 不应可用（实际 ${r.status}）`);
  }
  const post = await API('POST', '/api/credit/public', {});
  assert.equal(post.status, 404);
});

test('E1 运行模式：无 Key 时 health=template、/api/llm/chat 返回 template 占位、未知接口 404、坏 JSON 400', async () => {
  const h = await API('GET', '/api/health');
  assert.equal(h.json.mode, 'template');
  const l = await API('POST', '/api/llm/chat', { messages: [{ role: 'user', content: '你好' }] });
  assert.equal(l.status, 200);
  assert.equal(l.json.mode, 'template');
  assert.equal(l.json.ok, false);
  const n = await API('GET', '/api/nope');
  assert.equal(n.status, 404);
  const bad = await req(port, 'POST', '/api/rate', undefined, '{oops');
  assert.equal(bad.status, 400);
});

test('E2 给一单补评价：非法输入被拒，合法评价写入并重算信用分', async () => {
  await reset();
  // 非法：不存在的单 / 星级越界 / 评价方不对
  assert.equal((await API('POST', '/api/rate', { orderId: 'o9999', stars: 5, by: 'payer' })).status, 404);
  for (const stars of [0, 6, 2.5, '5', null]) {
    const r = await API('POST', '/api/rate', { orderId: 'o0001', stars, by: 'payer' });
    assert.equal(r.status, 400, `stars=${stars} 应被拒`);
  }
  assert.equal((await API('POST', '/api/rate', { orderId: 'o0001', stars: 5, by: 'boss' })).status, 400);

  const S0 = (await API('GET', '/api/state')).json;
  // 从近期记录里挑一条普通单（不涉及 3 个刷分样本），把发单方给跑腿方的星改成 1
  const o = S0.recent.find((x) => x.rates && x.completed && x.rates[x.payer] === 5 && !['s03', 's04', 's07'].includes(x.helper) && x.payer !== x.helper);
  assert.ok(o, '应能找一条 5 星普通单');
  const helper0 = S0.lb.find((x) => x.id === o.helper);
  const r = await API('POST', '/api/rate', { orderId: o.id, stars: 1, by: 'payer' });
  assert.equal(r.status, 200);
  assert.equal(r.json.order.rates[o.payer], 1);
  assert.equal(r.json.rated.from, o.payer);
  assert.equal(r.json.rated.to, o.helper);
  const S1 = (await API('GET', '/api/state')).json;
  const helper1 = S1.lb.find((x) => x.id === o.helper);
  assert.equal(helper1.received, helper0.received, '收到评价数不变');
  assert.equal(helper1.good, helper0.good - 1, '5 星改成 1 星：好评少 1');
  assert.equal(helper1.bad, helper0.bad + 1, '差评多 1');
  const rr = helper1.good / helper1.received;
  assert.equal(helper1.rating, r1(25 * Math.max(0, rr - 0.5) * 2));
  assert.equal(helper1.score, r1(helper1.fulfill + helper1.rating + helper1.active));
  assert.ok(helper1.score < helper0.score, '给差评后信用分应下降');
});