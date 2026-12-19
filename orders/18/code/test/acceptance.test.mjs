// #18 店主语音记账和备料建议 · 验收测试（node --test）
// 覆盖 4 条验收：10 句语音记账准确 ≥9 句 / 日报周报正确 / 备料建议说得出理由 / 说明完整 + 红线「账目只存店主自己账户」
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, SEED, DAYS, DEMO_DAY, WEATHER_BY_DAY } from '../lib/seed.mjs';
import { ITEMS, SHOP, cnToNum, parseUtterance, book, dailyReport, weeklyReport, prepAdvice, bizAdvice, dayKey } from '../lib/ledger.mjs';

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

let proc, port, dbFile, tmpDir;
const API = (m, p, b) => req(port, m, p, b);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig18-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 24000 + Math.floor(Math.random() * 16000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材与红线 ============ */

test('D1 素材：30 天模拟流水确定性生成，条数与序号一致，商品字典 18 项', () => {
  const a = seed(), b = seed();
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(SEED, 20261218);
  assert.equal(DAYS.length, 30);
  assert.equal(DAYS[0], '2026-11-20');
  assert.equal(DAYS[29], DEMO_DAY);
  assert.equal(a.entries.length, a.seq);
  assert.ok(a.entries.length >= 600, '30 天流水应足够撑起日报/周报/备料');
  assert.equal(a.entries.filter((e) => e.day === DEMO_DAY).length > 10, true);
  // id 连续不重号
  const ids = a.entries.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids[0], 'e0001');
  // 全部是合法日期 + 整数分 + 金额 = 份数×单价
  for (const e of a.entries) {
    assert.match(e.day, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isInteger(e.amount) && e.amount > 0, `${e.id} 金额应为整数分`);
    assert.ok(e.entries.length >= 1);
    for (const x of e.entries) {
      assert.ok(ITEMS.some((i) => i.name === x.name), `字典里没有 ${x.name}`);
      assert.equal(x.amount, x.qty * x.unitPrice, `${e.id} ${x.name} 金额不等于份数×单价`);
    }
  }
  assert.equal(ITEMS.length, 18);
  assert.equal(ITEMS.filter((i) => i.kind === 'sale').length, 10);
  assert.equal(ITEMS.filter((i) => i.kind === 'purchase').length, 8);
  assert.equal(SHOP.owner, '店主本人');
});

test('D2 中文数字与金额解析：整十/百/千、块元角分、小数', () => {
  assert.equal(cnToNum('十'), 10);
  assert.equal(cnToNum('两'), 2);
  assert.equal(cnToNum('三十五'), 35);
  assert.equal(cnToNum('一百七十六'), 176);
  assert.equal(cnToNum('两千零五'), 2005);
  assert.equal(cnToNum('108'), 108);
  assert.equal(cnToNum('35.5'), 35.5);
  assert.equal(cnToNum('十块'), null);
  assert.equal(parseUtterance('卖了十碗炸酱面，收了220块').amount, 22000);
  assert.equal(parseUtterance('今天卖了三十五块').amount, 3500);
  assert.equal(parseUtterance('卖了3碗牛肉面，收了78元').amount, 7800);
  assert.equal(parseUtterance('卖了2碗炸酱面，收了44块').entries[0].qty, 2);
  assert.equal(parseUtterance('进了两袋面粉，花了70块').kind, 'purchase');
  assert.equal(parseUtterance('进了两袋面粉，花了70块').entries[0].name, '面粉');
  // 单价的「块」不能盖过总额
  const r = parseUtterance('凉拌黄瓜卖了5份，一份6块，收了30块');
  assert.equal(r.ok, true); assert.equal(r.amount, 3000); assert.equal(r.entries[0].unitPrice, 600);
});

/* ============ 验收 1：10 句语音记账准确 ≥9 句（40 分） ============ */

test('A1-1 验收 1 · 10 句样本：品名 / 份数 / 金额逐句对账，至少对 9 句', () => {
  const expect = [
    { text: '卖了十碗炸酱面，收了220块', kind: 'sale', amount: 22000, name: '鱼籽炸酱面', qty: 10 },
    { text: '番茄鸡蛋面六碗，收了108块', kind: 'sale', amount: 10800, name: '番茄鸡蛋面', qty: 6 },
    { text: '红烧牛肉面卖了三碗，收了78块', kind: 'sale', amount: 7800, name: '红烧牛肉面', qty: 3 },
    { text: '凉拌黄瓜卖了5份，一份6块，收了30块', kind: 'sale', amount: 3000, name: '凉拌黄瓜', qty: 5 },
    { text: '冰镇酸梅汤卖了9杯，收了45块', kind: 'sale', amount: 4500, name: '冰镇酸梅汤', qty: 9 },
    { text: '进了两袋面粉，花了70块', kind: 'purchase', amount: 7000, name: '面粉', qty: 2 },
    { text: '买了十斤鸡蛋，花了65块', kind: 'purchase', amount: 6500, name: '鸡蛋', qty: 10 },
    { text: '今天卖了三十五块', kind: 'sale', amount: 3500, name: '当日杂项收入', qty: 1 },
    { text: '豆浆和卤蛋一共卖了32块', kind: 'sale', amount: 3200, name: '豆浆', qty: null },
    { text: '葱油拌面卖了四碗，收了60块', kind: 'sale', amount: 6000, name: '葱油拌面', qty: 4 },
  ];
  let correct = 0;
  for (const c of expect) {
    const p = parseUtterance(c.text);
    const e0 = p.entries && p.entries[0];
    const hit = p.ok === true && p.kind === c.kind && p.amount === c.amount && e0 && e0.name === c.name && (c.qty == null || e0.qty === c.qty);
    if (hit) correct++; else console.log('   ✗', c.text, JSON.stringify(p));
  }
  assert.ok(correct >= 9, `10 句只对了 ${correct} 句（要求 ≥9）`);
  assert.equal(correct, 10, '目标是一次全对');
});

test('A1-2 验收 1 · 多品分摊与合计：豆浆和卤蛋一共卖了32块 → 两份合计等于总额，且按字典价权重分', () => {
  const r = parseUtterance('豆浆和卤蛋一共卖了32块');
  assert.equal(r.ok, true);
  assert.equal(r.entries.length, 2);
  assert.deepEqual(r.entries.map((x) => x.name).sort(), ['卤蛋', '豆浆'].sort());
  assert.equal(r.entries.reduce((a, x) => a + x.amount, 0), 3200);
  // 权重 豆浆 4 元×3 + 卤蛋 3 元×3 = 21；21/32 → 豆浆份额大
  const soy = r.entries.find((x) => x.name === '豆浆');
  const egg = r.entries.find((x) => x.name === '卤蛋');
  assert.ok(soy.qty >= 1 && egg.qty >= 1 && soy.qty === egg.qty, '没说份数时按字典价反推默认份数');
  assert.ok(soy.amount > egg.amount);
  // 别名：「西红柿鸡蛋面」也能认成番茄鸡蛋面；「拍黄瓜」认成凉拌黄瓜；「酸梅汤」认成冰镇酸梅汤
  assert.equal(parseUtterance('西红柿鸡蛋面四碗，收了72块').entries[0].name, '番茄鸡蛋面');
  assert.equal(parseUtterance('拍黄瓜三份，收了18块').entries[0].name, '凉拌黄瓜');
  assert.equal(parseUtterance('酸梅汤六杯，收了30块').entries[0].name, '冰镇酸梅汤');
  // 「黄瓜」不会被误认成「凉拌黄瓜」
  assert.equal(parseUtterance('买了五斤黄瓜，花了19块').entries[0].name, '黄瓜');
});

test('A1-3 验收 1 · 边界：空 / 没金额 / 无品名 / 非法输入都不炸，报错文案说人话', () => {
  assert.equal(parseUtterance('').ok, false);
  assert.equal(parseUtterance('   ').ok, false);
  assert.equal(parseUtterance(null).ok, false);
  assert.equal(parseUtterance('今天忙死了').ok, false);
  assert.match(parseUtterance('今天忙死了').error, /金额/);
  const misc = parseUtterance('今天卖了八十块');
  assert.equal(misc.ok, true);
  assert.equal(misc.amount, 8000);
  assert.equal(misc.entries[0].name, '当日杂项收入');
  const miscBuy = parseUtterance('今天进货花了五十块');
  assert.equal(miscBuy.kind, 'purchase');
  const huge = parseUtterance('今天卖了十个鱼籽炸酱面，一共收了二百二十块');
  assert.equal(huge.amount, 22000);
  assert.equal(huge.entries[0].qty, 10);
  // 小数金额 / 元单位
  assert.equal(parseUtterance('卖了2碗酸辣粉，收了28元').amount, 2800);
});

test('A1-4 验收 1 · 接口走一遍：POST /api/voice 记账 → 账本落盘 → 记错删掉 → 日报回落', async () => {
  await reset();
  const s0 = await state();
  assert.equal(s0.total, s0.seq);
  assert.ok(s0.total >= 600);
  assert.equal(s0.seedSeq, s0.total);
  // 记一笔今天的账：卖了十碗炸酱面，收了220块
  const r = await API('POST', '/api/voice', { text: '卖了十碗炸酱面，收了220块' });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.parsed.amount, 22000);
  assert.equal(r.json.entry.day, DEMO_DAY);
  assert.equal(r.json.entry.kind, 'sale');
  assert.equal(r.json.entry.id, 'e' + String(s0.seq + 1).padStart(4, '0'));
  // state 里今天的日报 / 账本马上变
  const s1 = await state();
  assert.equal(s1.total, s0.total + 1);
  assert.equal(s1.daily.income, s0.daily.income + 22000);
  assert.equal(s1.daily.count, s0.daily.count + 1);
  assert.equal(s1.entries[0].id, r.json.entry.id, '最新记的一笔排在最前');
  assert.equal(s1.daysIncome[DEMO_DAY], s0.daysIncome[DEMO_DAY] + 22000);
  // 落盘文件确实多了这一条
  const onDisk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(onDisk.entries.length, s1.total);
  assert.equal(onDisk.entries[onDisk.entries.length - 1].id, r.json.entry.id);
  // 记错删掉
  const del = await API('POST', '/api/voice/del', { id: r.json.entry.id });
  assert.equal(del.status, 200);
  assert.equal(del.json.removed.id, r.json.entry.id);
  const s2 = await state();
  assert.equal(s2.daily.income, s0.daily.income);
  assert.equal(s2.total, s0.total);
  // 删一条不存在的 → 404；坏 JSON → 400；空文本 → 400；没金额 → 400
  assert.equal((await API('POST', '/api/voice/del', { id: 'e9999' })).status, 404);
  assert.equal((await API('POST', '/api/voice', {}, '{bad')).status, 400);
  assert.equal((await API('POST', '/api/voice', { text: '   ' })).status, 400);
  assert.equal((await API('POST', '/api/voice', { text: '今天忙死了' })).status, 400);
  // 进货也要落账，且只影响支出
  const b0 = await state();
  const p = await API('POST', '/api/voice', { text: '进了两袋面粉，花了70块' });
  assert.equal(p.status, 200);
  assert.equal(p.json.entry.kind, 'purchase');
  const b1 = await state();
  assert.equal(b1.daily.expense, b0.daily.expense + 7000);
  assert.equal(b1.daily.income, b0.daily.income);
  await API('POST', '/api/voice/del', { id: p.json.entry.id });
});

test('A1-5 验收 1 · 接口 /api/demo/ten：10 句批量回放，correct=10 且不落账', async () => {
  await reset();
  const before = await state();
  const r = await API('POST', '/api/demo/ten', {});
  assert.equal(r.status, 200);
  assert.equal(r.json.total, 10);
  assert.equal(r.json.correct, 10);
  assert.equal(r.json.noSave, true);
  assert.equal(r.json.rows.length, 10);
  for (const row of r.json.rows) {
    assert.equal(row.ok, true, row.text);
    assert.ok(row.amount > 0);
    assert.ok(row.entries.length >= 1);
  }
  const after = await state();
  assert.equal(after.total, before.total, '回放不能往账本里写东西');
});

/* ============ 验收 2：日报周报正确（25 分） ============ */

test('A2-1 验收 2 · 日报：收入 / 支出 / 净额 / 笔数 / 按品汇总，逐项用原始流水复算', async () => {
  const db = seed();
  const r = dailyReport(db.entries, DEMO_DAY);
  const list = db.entries.filter((e) => e.day === DEMO_DAY);
  const sales = list.filter((e) => e.kind === 'sale');
  const buys = list.filter((e) => e.kind === 'purchase');
  assert.equal(r.day, DEMO_DAY);
  assert.equal(r.count, list.length);
  assert.equal(r.salesCount, sales.length);
  assert.equal(r.purchaseCount, buys.length);
  assert.equal(r.income, sales.reduce((a, e) => a + e.amount, 0));
  assert.equal(r.expense, buys.reduce((a, e) => a + e.amount, 0));
  assert.equal(r.net, r.income - r.expense);
  assert.equal(r.income, 186800);
  assert.equal(r.expense, 44150);
  assert.equal(r.net, 142650);
  assert.equal(r.count, 22);
  assert.equal(r.byItem.length, 10);
  // byItem 按金额降序，且每项数量/金额 = 原始条目同品累加
  assert.equal(r.byItem[0].name, '鱼籽炸酱面');
  assert.equal(r.byItem[0].qty, 21);
  assert.equal(r.byItem[0].amount, 46200);
  for (let i = 1; i < r.byItem.length; i++) assert.ok(r.byItem[i - 1].amount >= r.byItem[i].amount);
  for (const it of r.byItem) {
    const xs = sales.flatMap((e) => e.entries).filter((x) => x.name === it.name);
    assert.equal(it.qty, xs.reduce((a, x) => a + x.qty, 0), `${it.name} 份数汇总错`);
    assert.equal(it.amount, xs.reduce((a, x) => a + x.amount, 0), `${it.name} 金额汇总错`);
  }
  // 收入 = Σ品金额
  assert.equal(r.byItem.reduce((a, x) => a + x.amount, 0), r.income);
  // 空日期：全 0 不炸
  const empty = dailyReport(db.entries, '2020-01-01');
  assert.equal(empty.count, 0); assert.equal(empty.income, 0); assert.equal(empty.net, 0); assert.equal(empty.byItem.length, 0);
});

test('A2-2 验收 2 · 周报：截至当天的 7 天，逐日 = 日报，合计 = 逐日相加', async () => {
  const db = seed();
  const w = weeklyReport(db.entries, DEMO_DAY);
  assert.equal(w.start, '2026-12-13');
  assert.equal(w.end, '2026-12-19');
  assert.equal(w.days.length, 7);
  assert.equal(w.income, 1315100);
  assert.equal(w.expense, 162850);
  assert.equal(w.count, 154);
  for (const d of w.days) {
    const r = dailyReport(db.entries, d.day);
    assert.equal(d.income, r.income, `${d.day} 收入`);
    assert.equal(d.expense, r.expense, `${d.day} 支出`);
    assert.equal(d.net, r.net, `${d.day} 净额`);
    assert.equal(d.count, r.count, `${d.day} 笔数`);
  }
  assert.equal(w.income, w.days.reduce((a, d) => a + d.income, 0));
  assert.equal(w.expense, w.days.reduce((a, d) => a + d.expense, 0));
  assert.equal(w.net, w.days.reduce((a, d) => a + d.net, 0));
  assert.equal(w.count, w.days.reduce((a, d) => a + d.count, 0));
  // 7 天按品汇总 = 每日 byItem 相加
  for (const it of w.byItem) {
    const s = w.days.reduce((a, d) => { const x = dailyReport(db.entries, d.day).byItem.find((k) => k.name === it.name); return a + (x ? x.amount : 0); }, 0);
    assert.equal(it.amount, s, `${it.name} 周汇总`);
  }
  // 接口：GET /api/day 查任意一天，格式错 → 400
  await reset();
  const g = await API('GET', '/api/day?day=2026-12-18');
  assert.equal(g.status, 200);
  assert.equal(g.json.report.day, '2026-12-18');
  assert.equal(g.json.report.income, 167200);
  assert.equal(g.json.report.count, 21);
  assert.ok(g.json.weather && typeof g.json.weather.temp === 'number');
  assert.equal((await API('GET', '/api/day?day=2026-12-19')).json.report.income, 186800);
  assert.equal((await API('GET', '/api/day?day=abc')).status, 400);
  const st = await state();
  assert.equal(st.weekly.income, w.income);
});

/* ============ 验收 3：备料建议说得出理由（20 分） ============ */

test('A3-1 验收 3 · 备料建议：每条都带「近 7 天卖了多少 / 昨天怎样 / 天气 / 还剩多少 / 建议备多少」，公式可复算', async () => {
  const db = seed();
  const wx = db.weatherTomorrow;
  const list = prepAdvice(db.entries, { ...wx, stock: db.stock }, DEMO_DAY, db.stock);
  assert.equal(list.length, 10);
  // 按建议量降序
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].suggest >= list[i].suggest);
  for (const it of list) {
    assert.ok(it.reason.includes('近 7 天共卖'), '理由要带 7 天销量');
    assert.ok(it.reason.includes('日均'), '理由要带日均');
    assert.ok(it.reason.includes('冷柜还剩'), '理由要带剩余库存');
    assert.ok(it.reason.includes('建议再备'), '理由要带建议量');
    assert.ok(it.reason.includes('明天'), '理由要带天气/明天');
    // 公式：plan = ceil(avg × factor)；suggest = max(0, plan - stock)
    assert.equal(it.plan, Math.ceil((it.sold7 / 7) * it.why.factor + 1e-9), `${it.name} plan 公式`);
    assert.equal(it.suggest, Math.max(0, it.plan - it.stock), `${it.name} suggest 公式`);
    assert.equal(it.stock, db.stock[it.name]);
    assert.equal(it.why.last6.length, 6);
    assert.ok(it.suggest <= it.plan);
  }
  // 具体数字：鱼籽炸酱面 日均 23.7、小雨 8℃ → 0.85 折 → plan 23、库存 12 → 建议 11
  const top = list.find((x) => x.name === '鱼籽炸酱面');
  assert.equal(top.suggest, 11);
  assert.equal(top.plan, 23);
  assert.equal(top.stock, 12);
  assert.ok(top.sold7 === 166, `7 天共卖应为 166，实际 ${top.sold7}`);
  assert.ok(top.reason.includes('小雨'), '理由里要写明天小雨');
  assert.ok(top.reason.includes('8.5'), '理由里要写按 8.5 折');
  assert.ok(Math.abs(top.why.factor - 0.935) < 1e-6, '因子应为 1.1×0.85=0.935');
});

test('A3-2 验收 3 · 天气 / 库存 / 昨日销量变化会改建议，并且理由跟着变', async () => {
  const db = seed();
  const base = prepAdvice(db.entries, { ...db.weatherTomorrow, stock: db.stock }, DEMO_DAY, db.stock);
  const b0 = base.find((x) => x.name === '鱼籽炸酱面');
  // 1) 天气：小雨 → 高温 30℃：factor 变（0.93 → 1.1×1.15）→ 建议变多，理由里写「热天」
  const hot = prepAdvice(db.entries, { text: '晴', temp: 30, rain: false, hot: true, cold: false }, DEMO_DAY, db.stock).find((x) => x.name === '鱼籽炸酱面');
  assert.ok(hot.suggest > b0.suggest, '热天应多备');
  assert.ok(hot.reason.includes('热天'), '热天理由');
  assert.ok(Math.abs(hot.why.factor - 1.265) < 1e-6, '因子应为 1.1×1.15=1.265');
  // 2) 冷柜余量：库存加到 100 → 建议 0，且不会为负
  const rich = prepAdvice(db.entries, { ...db.weatherTomorrow }, DEMO_DAY, { ...db.stock, '鱼籽炸酱面': 100 }).find((x) => x.name === '鱼籽炸酱面');
  assert.equal(rich.suggest, 0);
  assert.equal(rich.plan, hot.plan === 0 ? 1 : rich.plan);
  assert.ok(rich.reason.includes('还剩 100 份'));
  assert.ok(rich.reason.includes('建议再备 0 份'));
  // 3) 昨日销量：现造 7 天数据，昨天卖爆 vs 昨天卖不动 → 因子不同
  const mk = (day, qty) => ({ id: 'x', day, at: day + 'T10:00:00.000Z', kind: 'sale', text: '', amount: qty * 2200, entries: [{ name: '鱼籽炸酱面', qty, unitPrice: 2200, amount: qty * 2200 }] });
  const days = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'];
  const even = days.map((d) => mk(d, 10));                      // 日均 10，昨天 10 → 不触发昨日因子
  const boom = [...days.slice(0, 5).map((d) => mk(d, 10)), mk('2026-12-18', 18), mk('2026-12-19', 10)]; // 5 天各 10 + 昨天 18 + 今天 10 = 78，日均 11.1，昨天 18 ≥ 13.9
  const a1 = prepAdvice(even, { text: '多云', temp: 15, rain: false, hot: false, cold: false }, DEMO_DAY, {})[0];
  const a2 = prepAdvice(boom, { text: '多云', temp: 15, rain: false, hot: false, cold: false }, DEMO_DAY, {})[0];
  assert.ok(a2.why.factor > a1.why.factor, '昨天卖得多，备料因子应更高');
  assert.ok(a2.reason.includes('昨天卖了 18 份'), '理由要写昨天卖了多少');
  assert.ok(a1.why.factor < a2.why.factor);
  // 接口：POST /api/weather 改明天天气 → state.advice 理由重算；非法 → 400
  await reset();
  const s0 = await state();
  const r = await API('POST', '/api/weather', { text: '晴', temp: 30, rain: false });
  assert.equal(r.status, 200);
  assert.equal(r.json.weatherTomorrow.hot, true);
  const s1 = await state();
  const d0 = s0.advice.find((x) => x.name === '鱼籽炸酱面');
  const d1 = s1.advice.find((x) => x.name === '鱼籽炸酱面');
  assert.ok(d1.suggest > d0.suggest);
  assert.ok(d1.reason.includes('热天'));
  assert.equal(r.json.weatherTomorrow.cold, false);
  assert.equal((await API('POST', '/api/weather', { text: '', temp: 20 })).status, 400);
  assert.equal((await API('POST', '/api/weather', { text: '晴', temp: 'abc' })).status, 400);
  assert.equal((await API('POST', '/api/weather', { text: '晴', temp: 99 })).status, 400);
  // 降温 → cold 因子
  const cold = await API('POST', '/api/weather', { text: '阴', temp: 3, rain: false });
  assert.equal(cold.json.weatherTomorrow.cold, true);
  const s2 = await state();
  assert.ok(s2.advice.find((x) => x.name === '鱼籽炸酱面').reason.includes('天冷'));
});

/* ============ 验收 4：说明完整（15 分） + 红线 ============ */

test('A4-1 验收 4 · README 四项齐全（模型 / 许可证 / 自测结果 / 硬件环境）+ 一页说清怎么演', () => {
  const rd = fs.readFileSync(path.join(ORDER_DIR, 'README.md'), 'utf8');
  assert.ok(rd.length > 600);
  for (const k of ['模型', '许可证', '自测', '硬件环境']) assert.ok(rd.includes(k), `README 缺「${k}」`);
  for (const k of ['语音', '日报', '周报', '备料', '理由']) assert.ok(rd.includes(k), `README 缺「${k}」`);
  assert.ok(/MIT/.test(rd), 'README 要写许可证');
  assert.ok(/node\s*server\.mjs/.test(rd), 'README 要写启动命令');
  // docs 规则文档存在且写明解析/日报周报/备料公式
  const docs = fs.readdirSync(path.join(ORDER_DIR, 'docs')).filter((f) => f.endsWith('.md'));
  assert.ok(docs.length >= 1);
  const dd = docs.map((f) => fs.readFileSync(path.join(ORDER_DIR, 'docs', f), 'utf8')).join('\n');
  for (const k of ['语音', '日报', '周报', '备料']) assert.ok(dd.includes(k), `docs 缺「${k}」`);
});

test('A4-2 红线「账目数据只存在店主自己的账户」：只写本机文件；无对外导出、无外发请求、无外链', async () => {
  const html = fs.readFileSync(path.join(CODE, 'public', 'index.html'), 'utf8');
  // 页面不发任何外部请求：不能有 http(s) 外链 / 外链 script / link / fetch 外网
  assert.equal(/https?:\/\//.test(html), false, '页面里不能出现任何 http(s) 地址');
  assert.equal(/<script[^>]+src=/.test(html), false, '不能引外部脚本');
  assert.equal(/<link[^>]+href=/.test(html), false, '不能引外部样式');
  // 后端：不导入 http/https 客户端做外发，不调 fetch；不提供导出接口
  // 说明（优化棒修订）：server 允许 import node:http，但只许打本机回环（把一句话转给 kit 的 /api/llm/chat，
  // 由 kit 统一把守网关与 Key）；除 127.0.0.1/localhost 外不许出现任何 host。原断言「一律不许 import http」
  // 过宽，会把本机回环调用也误杀，故改为「只许回环」并加断言守住。
  const srv = fs.readFileSync(path.join(CODE, 'server.mjs'), 'utf8');
  const hosts = [...srv.matchAll(/host:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.ok(hosts.every((h) => h === '127.0.0.1' || h === 'localhost'), 'server 只许请求本机回环，不许外发');
  assert.equal(/https?:\/\/(?!127\.0\.0\.1|localhost)/.test(srv), false, 'server 里不能有外网地址');
  assert.equal(/\bfetch\s*\(/.test(srv), false, 'server 不能调 fetch 外发');
  const kit = fs.readFileSync(path.join(CODE, 'lib', 'kit.mjs'), 'utf8');
  assert.equal(/https?:\/\/(?!127\.0\.0\.1|localhost|www\.w3\.org)/.test(kit), false, 'kit 里不能有外网地址');
  // 没有导出接口 / 下载文件：排除 kit 自带的 /api/llm/chat 网关（#18 不用在线模型）
  for (const p of ['/api/export', '/api/download', '/api/share', '/api/upload', '/api/sync']) {
    assert.equal(srv.includes(p), false, `不应存在 ${p} 接口`);
  }
  // 账本只落 DB_PATH（本机 data/db.json）：写完只在本机文件里能读到
  await reset();
  const r = await API('POST', '/api/voice', { text: '卖了十碗炸酱面，收了220块' });
  assert.equal(r.status, 200);
  const onDisk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.ok(onDisk.entries.some((e) => e.id === r.json.entry.id));
  assert.equal(onDisk.owner === undefined || onDisk.owner === '店主本人' || onDisk.shop === undefined, true);
  // 页面脚注写明「只存在本机 / 店主自己的账户」
  assert.ok(/店主自己的账户|只存在本机/.test(html), '页面要写明账目只存本机/店主自己账户');
  // 账本文案里的隐私声明
  assert.ok(/本页为 SAIG 比赛演示/.test(html));
});

test('A4-3 接口约定：/api/health 报 title 与 template 模式；未知 /api 404；并发写不互相踩', async () => {
  await reset();
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.ok, true);
  assert.equal(h.json.mode, 'template', '无 Key 默认模板模式，全流程可跑');
  assert.equal(h.json.title, '18 语音记账');
  assert.equal((await API('GET', '/api/nope')).status, 404);
  const s0 = await state();
  // 并发记 6 笔：seq 连续、不丢、不重号
  const texts = ['卖了十碗炸酱面，收了220块', '番茄鸡蛋面六碗，收了108块', '红烧牛肉面卖了三碗，收了78块', '冰镇酸梅汤卖了9杯，收了45块', '进了两袋面粉，花了70块', '买了十斤鸡蛋，花了65块'];
  const rs = await Promise.all(texts.map((text) => API('POST', '/api/voice', { text })));
  assert.equal(rs.every((x) => x.status === 200), true);
  const ids = rs.map((x) => x.json.entry.id);
  assert.equal(new Set(ids).size, 6, '并发写不能重号');
  const s1 = await state();
  assert.equal(s1.total, s0.total + 6);
  assert.equal(s1.seq, s0.seq + 6);
  const onDisk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(onDisk.entries.length, s1.total);
  // 新记的 6 笔按提示词能清掉（页面「清掉今天新记的」用 seedSeq 判断）
  assert.ok(ids.every((id) => Number(id.slice(1)) > s1.seedSeq), '新记的序号必须在样本序号之后');
});

test('A4-4 页面契约：首页含输入框 / 10 句回放 / 时间轴 / 备料 / 日报周报 的挂载点，移动端有媒体查询', () => {
  const html = fs.readFileSync(path.join(CODE, 'public', 'index.html'), 'utf8');
  for (const id of ['sayIn', 'btnPlay', 'btnMic', 'frameBig', 'bars', 'dayList', 'wkTable', 'advList', 'demoList', 'samples']) {
    assert.ok(html.includes(`id="${id}"`), `首页缺 #${id}`);
  }
  assert.ok(html.includes('viewport'));
  assert.ok(/@media\s*\(\s*max-width/.test(html), '要有手机断点');
  assert.ok(/SpeechRecognition|webkitSpeechRecognition/.test(html), '要有浏览器语音识别 + 文本回退');
  assert.ok(html.includes('TEMPLATE') || html.includes('本地规则') || html.includes('只存本机'), '要显示运行模式/隐私标识');
  // 不能批量导出（一次性把账本导走）；下载/导出按钮不存在
  assert.equal(/exportAll|downloadAll|导出全部|一键导出/.test(html), false);
});
/* ============ 优化棒新增（2026-12-19）：经营建议 / 只解析不落账 / 设置与动效契约 ============ */

test('U1 经营建议：每条带数字依据（压货 / 成本占比 / 周末客流 / 收工小结），可复算', async () => {
  const db = seed();
  const list = bizAdvice(db, DEMO_DAY);
  assert.ok(list.length >= 3);
  for (const b of list) { assert.ok(b.text && b.why && b.kind, '每条要有 kind/text/why'); }
  // 成本占比 = 周报 expense/income
  const cost = list.find((b) => b.kind === 'cost');
  const w = weeklyReport(db.entries, DEMO_DAY);
  assert.equal(cost.why.pct, Math.round((w.expense / w.income) * 100));
  assert.ok(cost.text.includes(`${cost.why.pct}%`));
  // 压货：库存 ≥ 明天计划 ×1.5 才提醒，且理由里带库存与计划数
  const advice = prepAdvice(db.entries, db.weatherTomorrow, DEMO_DAY, db.stock);
  for (const b of list.filter((x) => x.kind === 'stock')) {
    const a = advice.find((x) => x.name === b.name);
    assert.ok(a.stock >= a.plan * 1.5);
    assert.ok(b.text.includes(`还剩 ${a.stock} 份`) && b.text.includes(`只卖 ${a.plan} 份`));
  }
  // 收工小结与当天日报一致
  const close = list.find((b) => b.kind === 'close');
  const today = dailyReport(db.entries, DEMO_DAY);
  assert.equal(close.why.count, today.count);
  assert.equal(close.why.net, today.net);
  // state 里带 biz
  await reset();
  const s = await state();
  assert.ok(Array.isArray(s.biz) && s.biz.length >= 3);
});

test('U2 /api/parse：只解析不落账；无 Key 时 online 请求也走本地；空句 400', async () => {
  await reset();
  const s0 = await state();
  const r = await API('POST', '/api/parse', { text: '卖了十碗炸酱面，收了220块' });
  assert.equal(r.status, 200);
  assert.equal(r.json.mode, 'local');
  assert.equal(r.json.parsed.amount, 22000);
  assert.equal(r.json.parsed.entries[0].name, '鱼籽炸酱面');
  const r2 = await API('POST', '/api/parse', { text: '卖了十碗炸酱面，收了220块', online: true });
  assert.equal(r2.status, 200);
  assert.equal(r2.json.mode, 'local', '无 Key 时即使勾选在线也只走本地');
  assert.equal((await API('POST', '/api/parse', { text: '  ' })).status, 400);
  const bad = await API('POST', '/api/parse', { text: '今天忙死了' });
  assert.equal(bad.status, 200);
  assert.equal(bad.json.parsed.ok, false);
  const s1 = await state();
  assert.equal(s1.total, s0.total, '解析预览绝不能写账本');
  assert.equal(s0.llmReady, false, '无 Key 时 llmReady=false');
});

test('U3 /api/voice 采信在线解析结果前必须服务端校验：金额=Σ明细、正整数，否则回落本地', async () => {
  await reset();
  const good = { kind: 'sale', amount: 22000, entries: [{ name: '鱼籽炸酱面', qty: 10, unitPrice: 2200, amount: 22000 }] };
  const r = await API('POST', '/api/voice', { text: '卖了十碗炸酱面，收了220块', parsed: good });
  assert.equal(r.status, 200);
  assert.equal(r.json.parsed.amount, 22000);
  await API('POST', '/api/voice/del', { id: r.json.entry.id });
  // 金额对不上明细 → 忽略传入，回落本地规则（仍能按原句记对）
  const bad = { kind: 'sale', amount: 99999, entries: [{ name: '鱼籽炸酱面', qty: 10, unitPrice: 2200, amount: 22000 }] };
  const r2 = await API('POST', '/api/voice', { text: '卖了十碗炸酱面，收了220块', parsed: bad });
  assert.equal(r2.status, 200);
  assert.equal(r2.json.parsed.amount, 22000, '非法在线结果必须被服务端拒绝并回落本地');
  await API('POST', '/api/voice/del', { id: r2.json.entry.id });
  // 负数份数 / 空品名 / 非整数金额都不采信
  for (const p of [
    { kind: 'sale', amount: 100, entries: [{ name: 'x', qty: -1, amount: 100 }] },
    { kind: 'sale', amount: 100, entries: [{ name: '', qty: 1, amount: 100 }] },
    { kind: 'sale', amount: 100.5, entries: [{ name: 'x', qty: 1, amount: 100.5 }] },
    { kind: 'hack', amount: 100, entries: [{ name: 'x', qty: 1, amount: 100 }] },
  ]) {
    const rr = await API('POST', '/api/voice', { text: '卖了十碗炸酱面，收了220块', parsed: p });
    assert.equal(rr.json.parsed.amount, 22000);
    await API('POST', '/api/voice/del', { id: rr.json.entry.id });
  }
});

test('U4 设置与动效契约：小齿轮按钮 / 主题三态 / 朗读与动效开关 / 在线解析开关 / reduced-motion', () => {
  const html = fs.readFileSync(path.join(CODE, 'public', 'index.html'), 'utf8');
  for (const id of ['btnGear', 'setPanel', 'segTheme', 'swSpeak', 'swMotion', 'swOnline', 'bizList', 'btnClose', 'btnCommit', 'micState']) {
    assert.ok(html.includes(`id="${id}"`), `首页缺 #${id}`);
  }
  assert.ok(html.includes('data-th="light"') && html.includes('data-th="dark"') && html.includes('data-th="auto"'), '主题三态');
  assert.ok(html.includes('saig18-theme'), '主题要持久化');
  assert.ok(/html\[data-theme="dark"\]/.test(html), '要有深色色板');
  assert.ok(/prefers-reduced-motion/.test(html), '要尊重系统减弱动效');
  assert.ok(/prefers-color-scheme/.test(html), '跟随系统要监听系统偏好');
  assert.ok(html.includes('speechSynthesis'), '朗读回执用本机 speechSynthesis');
  assert.ok(/interimResults\s*=\s*true/.test(html), '语音要有实时回显');
  assert.ok(html.includes('在听') && html.includes('正在转写'), '话筒三态文案要写下一个动作');
  assert.ok(html.includes('撤销这一笔'), '记完可一键撤销');
  assert.ok(html.includes('收工一键结账'), '收工小结入口');
  // 动效有业务含义：金额飞入 / 播放头滑动 / 数字滚动
  assert.ok(html.includes('flyAmount') && html.includes('countUp') && html.includes('playhead'));
});
