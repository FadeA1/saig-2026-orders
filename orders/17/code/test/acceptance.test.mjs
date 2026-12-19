// #17 扫码点单智能体 · 验收测试（node --test）
// 覆盖 5 条验收：扫码到后厨收单 ≤1 分钟 / 下单金额与菜单价完全一致 / 售罄改价即时生效 / 老人 3 步内下单 / 说明完整 + 红线
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, SEED, MENU, CATS, BANNED, guard, yuan, isAvailable } from '../lib/menu.mjs';
import { priceCart, sumCents, answerMenu, validateOrder, orderView, advance, kdsLine, checkCopy, NEXT } from '../lib/order.mjs';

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
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig17-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 23000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材与红线 ============ */

test('D1 菜单素材：3 品类 15 道菜，价格是整数分，文案过禁词表，确定性可复现', () => {
  const a = seed(), b = seed();
  const strip = (d) => JSON.stringify({ ...d, createdAt: '' });
  assert.equal(strip(a), strip(b));
  assert.equal(CATS.length, 3);
  assert.equal(MENU.length, 15);
  assert.equal(SEED, 20261117);
  for (const m of MENU) {
    assert.ok(Number.isInteger(m.price) && m.price >= 100, `${m.id} 价格应为 ≥1 元的整数分`);
    assert.ok(m.price % 100 === 0, `${m.id} 价格按整元示例设定`);
    assert.ok(!checkCopy(m.name).hits.length, `${m.name} 命中禁词`);
    assert.ok(!checkCopy(m.desc).hits.length, `${m.name} 描述命中禁词`);
    assert.ok(CATS.some((c) => c.id === m.cat));
  }
  // 每个品类至少有 3 道
  for (const c of CATS) assert.ok(MENU.filter((m) => m.cat === c.id).length >= 3, `${c.name} 菜品太少`);
  // 金额全是整数分，不存在 0.1+0.2 的浮点误差来源
  assert.equal(sumCents([{ price: 100, qty: 3 }, { price: 2999, qty: 1 }]), 3299);
  assert.equal(sumCents([{ price: 1999, qty: 3 }]), 5997);
});

test('D2 红线：禁用词表覆盖常见极限词/功效词，guard 命中即兜底；yuan() 输出合法', () => {
  for (const w of ['最正宗', '最好吃', '第一', '最低价', '功效', '疗效', '养生', '滋补', '美容养颜']) assert.ok(BANNED.includes(w), `禁词表缺 ${w}`);
  assert.equal(checkCopy('这是全城最正宗的炸酱面').ok, false);
  assert.equal(checkCopy('吃了能增强免疫').ok, false);
  assert.equal(checkCopy('肉酱拌面，配黄瓜丝').ok, true);
  const g = guard('全网最低价，最好吃', '今天现做');
  assert.equal(g.text, '今天现做');
  assert.ok(g.hits.length >= 2);
  assert.equal(guard('普通描述', '兜底').text, '普通描述');
  assert.equal(yuan(2200), '¥22');
  assert.equal(yuan(1250), '¥12.50');
  assert.equal(yuan(1255), '¥12.55');
});

/* ============ 验收 1：从扫码到后厨收单 ≤1 分钟（30 分） ============ */

test('A1-1 全流程计时：扫码 → 问菜单 → 点菜 → 下单 → 后厨出现订单，总用时 ≤60 秒', async () => {
  await reset();
  const t0 = Date.now();
  const sc = await API('POST', '/api/scan', { table: 't3' });
  assert.equal(sc.status, 200);
  const ask = await API('POST', '/api/ask', { text: '不辣清淡的' });
  assert.equal(ask.status, 200);
  assert.ok(ask.json.reply.length > 0 && ask.json.picks.length > 0);
  const o = await API('POST', '/api/order', { cart: [{ id: 'm02', qty: 1 }, { id: 'm13', qty: 1 }], mode: 'dine', table: 't3', name: '张女士', note: '面少一点' });
  assert.equal(o.status, 200);
  const order = o.json.order;
  assert.equal(order.id, 'A001');
  assert.equal(order.status, 'new');
  assert.ok(order.timing !== null && order.timing <= 60, `扫码到收单 ${order.timing}s 应 ≤60`);
  const elapsed = (Date.now() - t0) / 1000;
  assert.ok(elapsed < 60, `接口全流程 ${elapsed}s 应远小于 60s`);
  // 后厨端：订单出现在「待接单」列，并有一条后厨消息
  const st = await state();
  assert.equal(st.stats.new, 1);
  assert.ok(st.orders.some((x) => x.id === 'A001' && x.status === 'new'));
  assert.ok(st.kds.length >= 1);
  assert.ok(st.kds[0].text.includes('A001') && st.kds[0].text.includes('3 号桌'));
  assert.ok(st.kds[0].text.includes('番茄鸡蛋面×1'));
  assert.ok(order.timeline[0].text.includes('后厨收单'));
});

test('A1-2 不先扫码也能下单：timing 为 null 不报错；接口本身远快于 1 分钟（批量 3 单 < 3 秒）', async () => {
  await reset();
  const t0 = Date.now();
  for (let i = 0; i < 3; i++) {
    const r = await API('POST', '/api/order', { cart: [{ id: 'm01', qty: 1 }], mode: 'pack', num: String(20 + i) });
    assert.equal(r.status, 200);
    assert.equal(r.json.order.timing, null, '没扫码时 timing 为 null');
  }
  assert.ok(Date.now() - t0 < 3000, '3 单应在 3 秒内完成');
  const st = await state();
  assert.equal(st.stats.new, 3);
  assert.deepEqual(st.orders.map((o) => o.id).sort(), ['A001', 'A002', 'A003']);
});

test('A1-3 订单流转：待接单 → 制作中 → 可取 → 已完成，每步都进时间线和后厨消息；跳步 409', async () => {
  await reset();
  await API('POST', '/api/order', { cart: [{ id: 'm03', qty: 1 }, { id: 'm08', qty: 2 }], mode: 'dine', table: 't5' });
  const skip = await API('POST', '/api/order/status', { id: 'A001', to: 'ready' });
  assert.equal(skip.status, 409, '不能从待接单直接跳到可取');
  for (const [to, stNew] of [['cooking', 1], ['ready', 2], ['done', 3]]) {
    const r = await API('POST', '/api/order/status', { id: 'A001', to });
    assert.equal(r.status, 200);
    assert.equal(r.json.order.status, to);
    const s = await state();
    assert.equal(s.orders.find((x) => x.id === 'A001').timeline.length, stNew + 1);
  }
  const fin = await state();
  assert.equal(fin.stats.done, 1);
  assert.equal(fin.stats.cooking, 0);
  assert.ok(fin.kds.some((k) => k.text.includes('已完成')));
  assert.equal((await API('POST', '/api/order/status', { id: 'A001', to: 'cooking' })).status, 409, '已完成不能再回制作中');
  assert.equal((await API('POST', '/api/order/status', { id: 'A999', to: 'cooking' })).status, 404);
});

/* ============ 验收 2：下单金额与菜单价格完全一致（25 分） ============ */

test('A2-1 逐项对账：每种菜 × 数量，下单金额 === 价目表单价 × 数量（按分算，零误差）', async () => {
  await reset();
  const st0 = await state();
  const menu = st0.menu;
  // 每一道菜各下一单 ×1，再挑 5 道 ×3
  let expectSeq = 0;
  for (const it of menu) {
    const r = await API('POST', '/api/order', { cart: [{ id: it.id, qty: 1 }], mode: 'pack', num: String(100 + expectSeq) });
    assert.equal(r.status, 200);
    expectSeq++;
    assert.equal(r.json.order.total, it.price, `${it.name} 金额应等于价目表 ${it.price} 分`);
    assert.equal(r.json.order.totalYuan, (it.price / 100).toFixed(2));
    assert.equal(r.json.order.lines[0].priceYuan, (it.price / 100).toFixed(2));
    assert.equal(r.json.order.lines[0].amountYuan, (it.price / 100).toFixed(2));
  }
  // 多份 + 混搭
  const mix = [{ id: 'm01', qty: 2 }, { id: 'm07', qty: 3 }, { id: 'm12', qty: 2 }, { id: 'm05', qty: 1 }];
  const exp = 2200 * 2 + 600 * 3 + 500 * 2 + 1400 * 1;
  const r = await API('POST', '/api/order', { cart: mix, mode: 'dine', table: 't2' });
  assert.equal(r.status, 200);
  assert.equal(r.json.order.total, exp);
  assert.equal(r.json.order.totalYuan, '86.00');
  assert.equal(r.json.order.lines.reduce((a, l) => a + l.amount, 0), exp);
  for (const l of r.json.order.lines) {
    const it = menu.find((x) => x.id === l.id);
    assert.equal(l.price, it.price, '单价必须等于价目表');
    assert.equal(l.amount, it.price * l.qty);
  }
  const fin = await state();
  const last = fin.orders.find((o) => o.id === r.json.order.id);
  assert.equal(last.total, exp, '落盘后的金额与下单一致');
});

test('A2-2 服务端不信前端传价：cart 里塞 price 字段会被忽略；只传 id+qty 也能算对', async () => {
  await reset();
  const r = await API('POST', '/api/order', { cart: [{ id: 'm01', qty: 1, price: 1, name: 'x' }], mode: 'pack', num: '88' });
  assert.equal(r.status, 200);
  assert.equal(r.json.order.total, 2200, '应按菜单价 2200 分算，不认前端的 price:1');
  assert.equal(r.json.order.lines[0].name, '鱼籽炸酱面');
  assert.equal(priceCart(MENU, [{ id: 'm01', qty: 1, price: 0 }]).total, 2200);
});

test('A2-3 空车 / 非法数量 / 不存在菜 / 未选桌 / 打包无取餐号 → 400，且不产生订单', async () => {
  await reset();
  const bad = [
    { cart: [], mode: 'dine', table: 't1' },
    { cart: [{ id: 'm01', qty: 0 }], mode: 'dine', table: 't1' },
    { cart: [{ id: 'm01', qty: 1.5 }], mode: 'dine', table: 't1' },
    { cart: [{ id: 'm01', qty: 21 }], mode: 'dine', table: 't1' },
    { cart: [{ id: 'nope', qty: 1 }], mode: 'dine', table: 't1' },
    { cart: [{ id: 'm01', qty: 1 }], mode: 'dine', table: 't9' },
    { cart: [{ id: 'm01', qty: 1 }], mode: 'dine' },
    { cart: [{ id: 'm01', qty: 1 }], mode: 'pack', num: '1' },
    { cart: [{ id: 'm01', qty: 1 }], mode: 'pack', num: 'abcd' },
    { cart: [{ id: 'm01', qty: 1 }], mode: 'teleport', table: 't1' },
    { cart: [{ id: 'm01', qty: 1 }] },
  ];
  for (const b of bad) {
    const r = await API('POST', '/api/order', b);
    assert.equal(r.status, 400, `${JSON.stringify(b)} 应 400，实际 ${r.status}`);
    assert.ok(r.json.error);
  }
  const st = await state();
  assert.equal(st.orders.length, 0, '坏单不应落库');
  assert.equal(st.stats.new, 0);
});

/* ============ 验收 3：售罄、改价即时生效（20 分） ============ */

test('A3-1 店主标售罄 → 顾客端立刻看到「售罄」，下单该菜 400；恢复在售 → 又能点', async () => {
  await reset();
  const off = await API('POST', '/api/menu/item', { id: 'm04', sold: false });
  assert.equal(off.status, 200);
  assert.equal(off.json.item.sold, false);
  // 顾客端重新取 state：立刻是售罄
  let st = await state();
  assert.equal(st.menu.find((x) => x.id === 'm04').sold, false);
  assert.equal(st.stats.soldOut, 1);
  // 问菜单的推荐里也不再出现售罄菜
  const ans = await API('POST', '/api/ask', { text: '不辣清淡的' });
  assert.ok(!ans.json.picks.includes('m04'), '售罄菜不该再被推荐');
  assert.ok(!ans.json.reply.includes('清汤阳春面'));
  // 下单该菜被拒，且不产生订单
  const rej = await API('POST', '/api/order', { cart: [{ id: 'm04', qty: 1 }], mode: 'pack', num: '66' });
  assert.equal(rej.status, 400);
  assert.ok(rej.json.error.includes('售罄'));
  // 购物车里混了售罄菜：整单拒
  const mix = await API('POST', '/api/order', { cart: [{ id: 'm01', qty: 1 }, { id: 'm04', qty: 1 }], mode: 'pack', num: '66' });
  assert.equal(mix.status, 400);
  // 恢复在售
  await API('POST', '/api/menu/item', { id: 'm04', sold: true });
  st = await state();
  assert.equal(st.menu.find((x) => x.id === 'm04').sold, true);
  const okNow = await API('POST', '/api/order', { cart: [{ id: 'm04', qty: 1 }], mode: 'pack', num: '66' });
  assert.equal(okNow.status, 200);
  // 操作记录里有一条「标为售罄」
  const logs = st.log.map((l) => l.diff.join(','));
  assert.ok(logs.includes('sold'));
});

test('A3-2 店主改价 → 顾客端立刻按新价；旧价格的下单金额自动变新价', async () => {
  await reset();
  const r0 = await API('POST', '/api/order', { cart: [{ id: 'm06', qty: 1 }], mode: 'pack', num: '11' });
  assert.equal(r0.json.order.total, 1500);
  const up = await API('POST', '/api/menu/item', { id: 'm06', price: 1800 });
  assert.equal(up.status, 200);
  assert.equal(up.json.item.price, 1800);
  const st = await state();
  assert.equal(st.menu.find((x) => x.id === 'm06').price, 1800);
  // 新单按新价
  const r1 = await API('POST', '/api/order', { cart: [{ id: 'm06', qty: 2 }], mode: 'pack', num: '12' });
  assert.equal(r1.json.order.total, 3600);
  // 已下的旧单金额不被追改
  const old = st.orders.find((o) => o.id === r0.json.order.id);
  assert.equal(old.total, 1500, '已成交的旧单不追改');
  // 操作记录有价格变更前后
  const lg = st.log.find((l) => l.diff.includes('price'));
  assert.equal(lg.before.price, 1500);
  assert.equal(lg.after.price, 1800);
  // 降价
  await API('POST', '/api/menu/item', { id: 'm06', price: 1200 });
  const r2 = await API('POST', '/api/order', { cart: [{ id: 'm06', qty: 1 }], mode: 'pack', num: '13' });
  assert.equal(r2.json.order.total, 1200);
});

test('A3-3 改价/改名的边界：非整数元、超范围、空名、极限词/功效词 → 400 且价格不变', async () => {
  await reset();
  const bad = [
    { id: 'm01', price: 2250 },        // 不是整元（以元填、必须是整数元 → 2250 元？不，这里是分：price 以「分」为单位传）
  ];
  // 约定：/api/menu/item 的 price 单位是「分」，且必须是 100 的整数倍（整元）
  assert.equal((await API('POST', '/api/menu/item', { id: 'm01', price: 2250 })).status, 400, '非整元应 400');
  assert.equal((await API('POST', '/api/menu/item', { id: 'm01', price: 99 })).status, 400);
  assert.equal((await API('POST', '/api/menu/item', { id: 'm01', price: 99900 + 100 })).status, 400);
  assert.equal((await API('POST', '/api/menu/item', { id: 'm01', price: '2200' })).status, 400, '字符串价格应 400');
  assert.equal((await API('POST', '/api/menu/item', { id: 'm01', name: ' ' })).status, 400);
  const banName = await API('POST', '/api/menu/item', { id: 'm01', name: '全城最正宗的炸酱面' });
  assert.equal(banName.status, 400);
  assert.ok(banName.json.error.includes('最正宗'));
  const banDesc = await API('POST', '/api/menu/item', { id: 'm01', desc: '吃了能增强免疫' });
  assert.equal(banDesc.status, 400);
  const st = await state();
  assert.equal(st.menu.find((x) => x.id === 'm01').price, 2200, '非法请求不应改价');
  assert.equal(st.menu.find((x) => x.id === 'm01').name, '鱼籽炸酱面');
  assert.equal((await API('POST', '/api/menu/item', { id: 'nope', price: 500 })).status, 404);
  // 新增一道菜：合法名字才行
  const add = await API('POST', '/api/menu/new', { cat: 'noodle', name: '酸汤水饺', price: 1600, desc: '手工包，酸汤底' });
  assert.equal(add.status, 200);
  assert.equal(add.json.item.price, 1600);
  assert.equal((await API('POST', '/api/menu/new', { cat: 'noodle', name: '最好吃的水饺', price: 1600 })).status, 400);
  assert.equal((await API('POST', '/api/menu/new', { cat: 'nope', name: '水饺', price: 1600 })).status, 400);
  assert.equal((await state()).menu.length, 16);
});

/* ============ 验收 4：老人也会用（15 分） ============ */

test('A4-1 老人模式：服务端记偏好、前端放大字号与按钮；下单只需 3 步（点菜→选桌→下单）', async () => {
  await reset();
  const on = await API('POST', '/api/prefs', { elder: true });
  assert.equal(on.status, 200);
  assert.equal((await state()).elder, true);
  // 老人模式下的最短路径：点 1 个「+」（进购物车）→ 点桌号 → 点下单 = 3 步，全部用既有接口
  const step1 = await API('POST', '/api/order', { cart: [{ id: 'm02', qty: 1 }], mode: 'dine', table: 't1' });
  assert.equal(step1.status, 200, '老人模式不改变接口，只放大界面');
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('body.elder'), '应有老人模式样式');
  assert.ok(html.includes('老人模式'), '应有老人模式开关');
  assert.ok(/body\.elder .*font-size:(1[89]|2[0-9])px/.test(html), '老人模式应放大字号');
  // 下单按钮只有一个主操作，且在手机端可见
  assert.ok(html.includes('id="btnOrder"'));
  assert.ok(html.includes('id="btnElder"'));
});

test('A4-2 手机端适配：viewport 设置、单列布局、点击区 ≥34px；不引入外链资源', async () => {
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('@media (max-width:900px)'));
  assert.ok(/\.qty button\{[^}]*width:34px;height:34px/.test(html), '加减按钮点击区 34px');
  assert.ok(/\.tables button\{[^}]*padding:8px 0/.test(html));
  assert.ok(!/https?:\/\//.test(html), '首页不应有任何外链');
  assert.ok(!/<script[^>]+src=/.test(html), '不应有外链脚本');
  assert.ok(!/<link[^>]+href=/.test(html), '不应有外链样式');
});

/* ============ 验收 5：说明完整（10 分） ============ */

test('A5-1 README 四项齐全（模型/许可证/自测结果/硬件环境）+ docs 文档 + 三端说明', () => {
  const rd = path.join(ORDER_DIR, 'README.md');
  assert.ok(fs.existsSync(rd), '缺 README.md');
  const s = fs.readFileSync(rd, 'utf8');
  for (const k of ['模型', '许可证', '自测', '硬件']) assert.ok(s.includes(k), `README 缺「${k}」`);
  assert.ok(s.includes('红线'));
  assert.ok(s.includes('后厨') && s.includes('扫码'));
  const docs = fs.readdirSync(path.join(ORDER_DIR, 'docs'));
  assert.ok(docs.some((f) => /菜单|点单|价目/.test(f)), '缺 docs 菜单/点单说明');
});

/* ============ 边界：降级 / 404 / 坏 JSON / 并发 / 落盘 ============ */

test('E1 无 Key 时 /api/llm/chat 返回 template；源码无硬编码密钥', async () => {
  const h = await API('GET', '/api/health');
  assert.equal(h.json.mode, 'template');
  const l = await API('POST', '/api/llm/chat', { messages: [{ role: 'user', content: '你好' }] });
  assert.equal(l.status, 200);
  assert.equal(l.json.mode, 'template');
  const src = fs.readFileSync(path.join(CODE, 'server.mjs'), 'utf8') + fs.readFileSync(path.join(CODE, 'public', 'index.html'), 'utf8');
  assert.ok(!/sk-[A-Za-z0-9_-]{16,}/.test(src));
});

test('E2 未知接口 404、坏 JSON 400、问菜单空 400', async () => {
  await reset();
  assert.equal((await API('GET', '/api/nope')).status, 404);
  assert.equal((await API('POST', '/api/order', undefined, '{bad')).status, 400);
  assert.equal((await API('POST', '/api/ask', { text: '  ' })).status, 400);
  assert.equal((await API('POST', '/api/ask', { text: '' })).status, 400);
});

test('E3 并发下单不丢单、订单号不重复；落盘可读回；菜单问答 7 类意图都对得上菜', async () => {
  await reset();
  const rs = await Promise.all([...Array(6)].map((_, i) => API('POST', '/api/order', { cart: [{ id: 'm01', qty: 1 }], mode: 'pack', num: String(50 + i) })));
  assert.ok(rs.every((r) => r.status === 200));
  const ids = rs.map((r) => r.json.order.id);
  assert.equal(new Set(ids).size, 6, '并发下单订单号不应重复');
  const st = await state();
  assert.equal(st.orders.length, 6);
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.orders.length, 6);
  assert.equal(disk.seq, 6);
  // 问菜单：各意图都能给出对应菜
  const qa = await Promise.all([
    ['不辣清淡的', (p) => p.every((id) => { const m = MENU.find((x) => x.id === id); return m.tags.includes('不辣') || m.tags.includes('清淡'); })],
    ['想吃辣的', (p) => p.every((id) => { const m = MENU.find((x) => x.id === id); return m.tags.includes('微辣') || m.tags.includes('酸辣'); })],
    ['有什么喝的', (p) => p.every((id) => MENU.find((x) => x.id === id).cat === 'drink')],
    ['配个小菜', (p) => p.every((id) => MENU.find((x) => x.id === id).cat === 'side')],
    ['实惠一点的', (p) => p.every((id) => MENU.find((x) => x.id === id).price <= 1500)],
    ['有什么招牌', (p) => p.every((id) => MENU.find((x) => x.id === id).hot)],
    ['想点一份面', (p) => p.every((id) => MENU.find((x) => x.id === id).cat === 'noodle')],
  ]);
  for (const [text, ok] of qa) {
    const r = await API('POST', '/api/ask', { text });
    assert.equal(r.status, 200);
    assert.ok(r.json.picks.length > 0, `「${text}」没给出菜`);
    assert.ok(ok(r.json.picks), `「${text}」推荐不合意图：${r.json.picks.join(',')} — ${r.json.reply}`);
    assert.ok(!BANNED.some((w) => r.json.reply.includes(w)), '回复命中禁词');
  }
});