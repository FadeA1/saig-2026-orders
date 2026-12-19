// #21 老顾客复购助手 · 验收测试（node --test）
// 四条验收：入会 / 退订一步完成 · 积分与券核销正确 · 复购率统计正确 · 说明完整
// 红线：未经顾客同意不发任何消息（同意才入待发送队列；退订即取消；发送前再校验）
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  SHOP, TODAY, WINDOW_DAYS, REPEAT_MIN, SILENT_DAYS, CHANNELS, REDEEM_UNIT, REDEEM_VALUE, WELCOME, POINTS_PER_YUAN, JOIN_BONUS,
  seed, stats, windowStats, memberFill, join, subscribe, unsubscribe, redeem, useCoupon, notify, sendMessage, canNotify, windowStats as ws, visitsInWindow, daysAgo, dateOf, nudgeText, pushLog,
} from '../lib/data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER = path.join(CODE, '..');
const read = (rel) => fs.readFileSync(path.join(ORDER, rel), 'utf8');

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
  for (let i = 0; i < tries; i++) { try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 等 */ } await sleep(100); }
  return false;
}

let proc, port, dbFile, tmpDir;
const API = (m, p, b, raw) => req(port, m, p, b, raw);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig21-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 26000 + Math.floor(Math.random() * 14000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材 ============ */

test('D1 素材：19 位虚构街坊（3 位未入会）+ 到店记录 + 22 张券 + 6 条提醒，全部虚构、手机号只有尾号 4 位', () => {
  const db = seed();
  assert.equal(db.members.length, 19);
  assert.equal(db.members.filter((m) => m.joined).length, 16);
  assert.equal(db.members.filter((m) => !m.joined).length, 3);
  assert.equal(new Set(db.members.map((m) => m.id)).size, 19);
  assert.ok(db.visits.length >= 45);
  // 尾号 4 位、没有完整号码（11 位数字）
  for (const m of db.members) {
    assert.match(m.tail, /^\d{4}$/);
    assert.ok(!/\d{11}/.test(m.tail + m.name));
  }
  // 同意与未同意都有：未同意的人（m03 / m11 / m13 / m15）不在队列里
  assert.ok(db.members.some((m) => m.prefs.ok === false && m.joined));
  const qMembers = db.outbox.map((q) => q.memberId);
  for (const id of ['m03', 'm11', 'm13', 'm15']) assert.ok(!qMembers.includes(id), `${id} 没同意，不应在队列里`);
  // 队列里全是有同意的人
  for (const q of db.outbox) assert.equal(canNotify(db.members.find((m) => m.id === q.memberId)), true);
  // 券有已用、未用、过期三种状态
  const st = new Set(db.coupons.map((c) => c.status));
  assert.ok(st.has('unused') && st.has('used') && st.has('expired'));
  // 确定性
  assert.equal(JSON.stringify(seed().members), JSON.stringify(seed().members));
});

/* ============ 验收 1：入会和退订都一步完成 ============ */

test('A1-1 入会一步完成：一次请求 → 会员 + 入会礼券 + 10 积分；默认不勾选同意（未同意不发消息）', async () => {
  await reset();
  const s0 = await state();
  assert.equal(s0.members.find((m) => m.id === 'm17').joined, false);
  const r = await API('POST', '/api/join', { id: 'm17' });
  assert.equal(r.status, 200);
  const s = await state();
  const m = s.members.find((x) => x.id === 'm17');
  assert.equal(m.joined, true);
  assert.equal(m.joinedAt, TODAY);
  assert.equal(m.ok, false, '未传 remind 时不能默认同意');
  assert.equal(m.notify, false);
  assert.equal(m.points.total, JOIN_BONUS);
  assert.equal(m.points.avail, JOIN_BONUS);
  const c = s.coupons.find((x) => x.memberId === 'm17' && x.kind === 'welcome');
  assert.ok(c, '入会应自动送一张入会礼券');
  assert.equal(c.amount, WELCOME.amount);
  assert.equal(c.minSpend, WELCOME.minSpend);
  assert.equal(c.status, 'unused');
  assert.equal(r.json.welcomeCoupon.id, c.id);
  // 一步就够：不需要再调第二个接口
  assert.equal((await API('POST', '/api/join', { id: 'm17' })).status, 409, '已经是会员不能再入一次');
  // 一步入会 + 同时同意（显式传 remind:true）
  const r2 = await API('POST', '/api/join', { id: 'm19', remind: true, channel: '到店提醒' });
  assert.equal(r2.status, 200);
  const m19 = (await state()).members.find((x) => x.id === 'm19');
  assert.equal(m19.ok, true);
  assert.equal(m19.notify, true);
});

test('A1-2 退订一步完成：一次请求 → 停全部提醒 + 取消待发送；会员身份与积分券保留；退订后不能再发', async () => {
  await reset();
  // m02 已同意且队列里有 q006（待发送）
  const s0 = await state();
  const m02 = s0.members.find((m) => m.id === 'm02');
  assert.equal(m02.notify, true);
  assert.ok(m02.queued >= 1);
  const qBefore = s0.outbox.find((q) => q.memberId === 'm02' && q.status === 'queued');
  assert.ok(qBefore);
  const r = await API('POST', '/api/unsubscribe', { id: 'm02' });
  assert.equal(r.status, 200);
  assert.ok(r.json.cancelled >= 1);
  const s = await state();
  const m = s.members.find((x) => x.id === 'm02');
  assert.equal(m.ok, false);
  assert.equal(m.notify, false);
  assert.equal(m.queued, 0);
  assert.equal(m.joined, true, '退订不注销会员');
  assert.ok(m.points.total > 0, '积分保留');
  assert.ok(m.coupons.length >= 1, '券保留');
  assert.ok(m.revokedAt, '留下退订时间');
  const qAfter = s.outbox.find((q) => q.id === qBefore.id);
  assert.equal(qAfter.status, 'cancelled');
  // 退订后：发不出去（409）、也排不进新提醒（403）
  assert.equal((await API('POST', '/api/send', { msgId: qBefore.id })).status, 409);
  assert.equal((await API('POST', '/api/notify', { id: 'm02' })).status, 403);
  // 已退订再退一次：幂等，不报错
  const r2 = await API('POST', '/api/unsubscribe', { id: 'm02' });
  assert.equal(r2.status, 200);
  assert.equal(r2.json.changed, false);
  // 没入会不能退订 / 不能同意 / 不能兑
  assert.equal((await API('POST', '/api/unsubscribe', { id: 'm17' })).status, 400);
  assert.equal((await API('POST', '/api/subscribe', { id: 'm17' })).status, 400);
  assert.equal((await API('POST', '/api/notify', { id: 'm17' })).status, 400);
  assert.equal((await API('POST', '/api/unsubscribe', { id: 'nope' })).status, 404);
});

/* ============ 验收 2：积分和券核销正确 ============ */

test('A2-1 积分兑券：100 分 → 5 元券；按 100 整数倍；不够分 / 小数 / 负数 / 0 都拦', async () => {
  await reset();
  const s0 = await state();
  const m01 = s0.members.find((m) => m.id === 'm01');
  const before = m01.points.avail;
  assert.ok(before >= 100, 'm01 要有足够积分可兑');
  const r = await API('POST', '/api/redeem', { id: 'm01', points: 100 });
  assert.equal(r.status, 200);
  assert.equal(r.json.coupon.amount, REDEEM_VALUE);
  assert.equal(r.json.coupon.minSpend, 20);
  assert.equal(r.json.coupon.status, 'unused');
  assert.equal(r.json.points.avail, before - 100);
  const s = await state();
  const m = s.members.find((x) => x.id === 'm01');
  assert.equal(m.points.used, m01.points.used + 100);
  assert.equal(m.points.avail, before - 100);
  assert.ok(m.points.total - m.points.used === m.points.avail);
  // 200 分 → 10 元
  const r2 = await API('POST', '/api/redeem', { id: 'm01', points: 200 });
  assert.equal(r2.json.coupon.amount, 10);
  // 边界
  assert.equal((await API('POST', '/api/redeem', { id: 'm01', points: 150 })).status, 400, '不是 100 的倍数');
  assert.equal((await API('POST', '/api/redeem', { id: 'm01', points: 0 })).status, 400);
  assert.equal((await API('POST', '/api/redeem', { id: 'm01', points: -100 })).status, 400);
  assert.equal((await API('POST', '/api/redeem', { id: 'm01', points: 100.5 })).status, 400);
  assert.equal((await API('POST', '/api/redeem', { id: 'm01', points: '100' })).status, 400, '字符串不算正整数');
  const over = (await API('POST', '/api/redeem', { id: 'm01', points: 9900 }));
  assert.equal(over.status, 400);
  assert.match(over.json.error, /不够/);
  assert.equal((await API('POST', '/api/redeem', { id: 'm17', points: 100 })).status, 400, '未入会不能兑');
});

test('A2-2 用券核销：满减门槛、折扣正确、状态变已用、按订单金额得积分、重复用 / 别家用 / 过期券 都拦', async () => {
  await reset();
  const s0 = await state();
  const m01 = s0.members.find((m) => m.id === 'm01');
  const c01 = m01.coupons.find((c) => c.status === 'unused');
  assert.ok(c01);
  const pBefore = m01.points;
  // 没到门槛（满 30 减 10，订单 24 元）
  const low = await API('POST', '/api/use', { id: 'm01', couponId: c01.id, amount: 24 });
  assert.equal(low.status, 400);
  assert.match(low.json.error, /门槛/);
  assert.equal((await state()).members.find((m) => m.id === 'm01').coupons.find((c) => c.id === c01.id).status, 'unused', '失败不能改状态');
  // 金额非法
  assert.equal((await API('POST', '/api/use', { id: 'm01', couponId: c01.id, amount: 0 })).status, 400);
  assert.equal((await API('POST', '/api/use', { id: 'm01', couponId: c01.id, amount: -5 })).status, 400);
  // 别人的券
  assert.equal((await API('POST', '/api/use', { id: 'm02', couponId: c01.id, amount: 60 })).status, 400);
  // 正常核销：订单 44 元 → 减 10 实付 34；得 44 分
  const r = await API('POST', '/api/use', { id: 'm01', couponId: c01.id, amount: 44 });
  assert.equal(r.status, 200);
  assert.equal(r.json.discount, c01.amount);
  assert.equal(r.json.paid, 44 - c01.amount);
  assert.equal(r.json.earned, 44 * POINTS_PER_YUAN);
  assert.equal(r.json.coupon.status, 'used');
  assert.equal(r.json.coupon.usedAt, TODAY);
  assert.equal(r.json.coupon.orderAmount, 44);
  const s = await state();
  const m = s.members.find((x) => x.id === 'm01');
  assert.equal(m.points.total, pBefore.total + 44);
  assert.equal(m.points.avail, pBefore.avail + 44);
  assert.equal(m.points.total - m.points.used, m.points.avail);
  // 同一张券不能再核销
  assert.equal((await API('POST', '/api/use', { id: 'm01', couponId: c01.id, amount: 60 })).status, 409);
  // 过期券不能核销（m07 的生日券 11-30 过期）
  const m07 = s0.members.find((x) => x.id === 'm07');
  const old = m07.coupons.find((c) => c.status === 'expired');
  assert.ok(old);
  const ex = await API('POST', '/api/use', { id: 'm07', couponId: old.id, amount: 50 });
  assert.equal(ex.status, 409);
  assert.match(ex.json.error, /过期/);
  // 未知券 / 未知会员
  assert.equal((await API('POST', '/api/use', { id: 'm01', couponId: 'c999', amount: 30 })).status, 404);
  assert.equal((await API('POST', '/api/use', { id: 'nope', couponId: c01.id, amount: 30 })).status, 404);
});

test('A2-3 对账：每个会员 可用积分 = 累计 − 已用；券金额 = 门槛与状态自洽；积分流水与总分一致', async () => {
  await reset();
  await API('POST', '/api/redeem', { id: 'm05', points: 100 });
  await API('POST', '/api/use', { id: 'm05', couponId: (await state()).members.find((m) => m.id === 'm05').coupons.find((c) => c.status === 'unused').id, amount: 35 });
  const s = await state();
  for (const m of s.members.filter((x) => x.joined)) {
    assert.equal(m.points.avail, m.points.total - m.points.used, `${m.id} 可用积分 = 累计 - 已用`);
    assert.ok(m.points.avail >= 0);
    for (const c of m.coupons) {
      assert.ok(['unused', 'used', 'expired'].includes(c.status));
      if (c.status === 'used') assert.ok(c.usedAt && c.orderAmount >= c.minSpend, `${c.id} 已用券要有时间与达门槛金额`);
      if (c.status === 'unused') assert.ok(c.expiresAt >= TODAY, `${c.id} 未用券不应过期`);
    }
  }
  // 积分流水累计 == 会员积分累计 − 已用（抽查 m05）
  const m5 = s.members.find((m) => m.id === 'm05');
  const flow = s.pointLog.filter((p) => p.memberId === 'm05').reduce((a, b) => a + b.delta, 0);
  assert.equal(flow, m5.points.total - m5.points.used, '积分流水要对得上账');
});

/* ============ 验收 3：复购率统计正确 ============ */

test('A3-1 复购率手算比对：近 30 天到店 ≥2 次的会员 7 人 ÷ 到店 ≥1 次的 14 人 = 50.0%', async () => {
  await reset();
  const s = await state();
  const st = s.stats;
  assert.equal(st.windowDays, 30);
  assert.equal(st.repeatMin, 2);
  assert.equal(st.activeCount, 14);
  assert.equal(st.repeatCount, 7);
  assert.equal(st.rateText, '50.0%');
  assert.equal(st.rate, 7 / 14);
  // 手算：逐个数一遍
  const joined = s.members.filter((m) => m.joined);
  const manual = joined.map((m) => ({ id: m.id, n: m.visits30 }));
  const act = manual.filter((x) => x.n >= 1).map((x) => x.id).sort();
  const rep = manual.filter((x) => x.n >= 2).map((x) => x.id).sort();
  assert.deepEqual(st.active, act);
  assert.deepEqual(st.repeat, rep);
  assert.deepEqual(rep, ['m01', 'm02', 'm04', 'm05', 'm07', 'm08', 'm16']);
  assert.equal(st.repeatCount / st.activeCount, st.rate);
  assert.equal((st.rate * 100).toFixed(1) + '%', '50.0%');
  // 未入会的不进分母（m18 近 30 天来过 3 次，但没入会不算）
  assert.ok(!st.active.includes('m18'));
  assert.equal(s.members.find((m) => m.id === 'm18').visits30, 3);
  // 到店人次合计
  assert.equal(st.visits30, manual.reduce((a, b) => a + b.n, 0));
  // 前 30 天对比 + 变化
  assert.equal(st.prevActiveCount, 14);
  assert.equal(st.prevRepeatCount, 5);
  assert.equal(st.prevRateText, '35.7%');
  assert.equal(st.deltaText, '+14.3pt');
  // 近 6 周人次与总到店一致（只算已入会）
  assert.equal(st.weekly.length, 6);
  assert.ok(st.weekly.every((w) => w.count > 0 && w.label.includes('–')));
  // 名单与页面口径一致
  assert.equal(st.formula, '复购率 = 近 30 天到店 ≥ 2 次的会员数 ÷ 近 30 天到店 ≥ 1 次的会员数');
});

test('A3-2 统计会随入会变化：m17 入会后（近 30 天来过 1 次）分母 +1 → 7/15 = 46.7%；未入会来过再多也不算', async () => {
  await reset();
  await API('POST', '/api/join', { id: 'm17' });
  let s = await state();
  assert.equal(s.stats.activeCount, 15);
  assert.equal(s.stats.repeatCount, 7);
  assert.equal(s.stats.rateText, '46.7%');
  // m18 近 30 天 3 次，但没入会 → 不入统计
  assert.ok(!s.stats.active.includes('m18'));
  await API('POST', '/api/join', { id: 'm18' });
  s = await state();
  assert.equal(s.stats.activeCount, 16);
  assert.equal(s.stats.repeatCount, 8, 'm18 入会后算进复购');
  assert.equal(s.stats.rateText, '50.0%');
  assert.ok(s.stats.repeat.includes('m18'));
  // 窗口边界：30 天前那一天算「前 30 天」，不算近 30 天；今天算近 30 天
  const db = seed();
  const inWin = visitsInWindow('m01', db.visits, 30, 0);
  assert.equal(inWin, 22, 'm01 近 30 天 22 次');
  assert.equal(visitsInWindow('m02', db.visits, 30, 0), 2);
  assert.equal(dateOf(0), TODAY);
  assert.equal(dateOf(29) < TODAY, true);
  assert.equal(daysAgo('2026-12-11'), 7);
  // 纯函数：窗口外的不算
  const fakeVisits = [{ memberId: 'x', date: dateOf(29), amount: 10 }, { memberId: 'x', date: dateOf(30), amount: 10 }];
  assert.equal(visitsInWindow('x', fakeVisits, 30, 0), 1);
});

/* ============ 验收 4：说明完整 ============ */

test('A4-1 说明完整：README 四项（模型 / 许可证 / 自测结果 / 硬件环境）+ 怎么跑 + docs + package.json', () => {
  const readme = read('README.md');
  assert.match(readme, /用了什么模型/);
  assert.match(readme, /许可证/);
  assert.match(readme, /自测结果/);
  assert.match(readme, /硬件环境/);
  assert.match(readme, /MIT/);
  assert.match(readme, /Node\.js\s*≥?\s*18|Node v22/);
  assert.match(readme, /node server\.mjs/);
  assert.match(readme, /127\.0\.0\.1:8787/);
  for (const w of ['入会', '退订', '积分', '核销', '复购率', '同意']) assert.ok(readme.includes(w), `README 缺「${w}」`);
  const doc = read('docs/会员与复购规则.md');
  for (const w of ['入会', '退订', '积分', '券', '核销', '复购率', '同意', '接口']) assert.ok(doc.includes(w), `docs 缺「${w}」`);
  const pkg = JSON.parse(read('code/package.json'));
  assert.equal(pkg.name, 'saig-21-repeat-customer');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.scripts.start, 'node server.mjs');
});

/* ============ 红线：同意才发 ============ */

test('B1 红线：不同意不发 —— 未同意的人排不进队列（403）、列表里混不进同意状态；入会后默认仍是未同意', async () => {
  await reset();
  const s0 = await state();
  // 种子队列里 6 条全是已同意者
  for (const q of s0.outbox) {
    const m = s0.members.find((x) => x.id === q.memberId);
    assert.equal(m.ok, true, `${q.id} 的收件人应已同意`);
  }
  // 未同意的 m03 / m11 / m13 / m15：排提醒一律 403
  for (const id of ['m03', 'm11', 'm13', 'm15']) {
    const r = await API('POST', '/api/notify', { id });
    assert.equal(r.status, 403, `${id} 未同意应被拦`);
    assert.match(r.json.error, /没有同意/);
  }
  // 刚入会（未勾同意）的 m17：排提醒 403
  await API('POST', '/api/join', { id: 'm17' });
  assert.equal((await API('POST', '/api/notify', { id: 'm17' })).status, 403);
  // 同意之后才排得进
  assert.equal((await API('POST', '/api/subscribe', { id: 'm17', channel: '到店提醒' })).status, 200);
  const r = await API('POST', '/api/notify', { id: 'm17' });
  assert.equal(r.status, 200);
  assert.equal(r.json.message.status, 'queued');
  assert.equal(r.json.message.channel, '到店提醒');
  // 可选渠道白名单：乱传渠道 400
  assert.equal((await API('POST', '/api/subscribe', { id: 'm17', channel: '短信群发' })).status, 400);
});

test('B2 红线：发送前再校验 —— 队列里的提醒只有在顾客此刻仍同意且渠道一致时才能发；发过的不能再发', async () => {
  await reset();
  const s0 = await state();
  const q = s0.outbox.find((x) => x.id === 'q002'); // m09 到店提醒
  assert.equal(q.status, 'queued');
  const r = await API('POST', '/api/send', { msgId: 'q002' });
  assert.equal(r.status, 200);
  assert.equal(r.json.message.status, 'sent');
  assert.equal(r.json.message.sentAt, TODAY);
  assert.equal((await API('POST', '/api/send', { msgId: 'q002' })).status, 409, '发过不能再发');
  assert.equal((await API('POST', '/api/send', { msgId: 'nope' })).status, 404);
  // 顾客换渠道后，旧渠道的排队消息发不出去（渠道一致性）
  await API('POST', '/api/subscribe', { id: 'm12', channel: '微信服务通知' });
  const bad = await API('POST', '/api/send', { msgId: 'q003' }); // q003 原渠道是 到店提醒
  assert.equal(bad.status, 409);
  assert.match(bad.json.error, /现在只同意/);
  // 换成新渠道重排一条就能发
  const nq = await API('POST', '/api/notify', { id: 'm12' });
  assert.equal(nq.status, 200);
  assert.equal(nq.json.message.channel, '微信服务通知');
  assert.equal((await API('POST', '/api/send', { msgId: nq.json.message.id })).status, 200);
  // 退订后：队列里待发送的立刻取消、不能发
  const s1 = await state();
  const q4 = s1.outbox.find((x) => x.id === 'q004');
  assert.equal(q4.status, 'queued');
  await API('POST', '/api/unsubscribe', { id: 'm14' });
  const after = (await API('POST', '/api/send', { msgId: 'q004' }));
  assert.equal(after.status, 409);
  assert.match(after.json.error, /退订/);
});

test('B3 红线：源码里没有绕过同意直接发送的入口；提醒文案只用事实（不出现疗效 / 极限词 / 完整手机号）', () => {
  const data = read('code/lib/data.mjs');
  const srv = read('code/server.mjs');
  const all = data + '\n' + srv;
  // 所有出站都过 canNotify / sendMessage 这两道
  assert.match(data, /export function canNotify/);
  assert.match(data, /export function sendMessage/);
  const sends = data.match(/export function sendMessage/g) || [];
  assert.equal(sends.length, 1);
  // 队列写入只有两个函数：种子 pushMsg 与 notify()
  const pushSites = (data.match(/outbox\.push\(/g) || []).length;
  assert.equal(pushSites, 2, '写队列只有 seed 与 notify 两处');
  // notify 里必须先过 canNotify
  assert.match(data, /export function notify[\s\S]*?if \(!canNotify\(m\)\) return \{ status: 403/);
  // sendMessage 里必须再校验 canNotify 与渠道
  assert.match(data, /export function sendMessage[\s\S]*?if \(!m \|\| !canNotify\(m\)\) return \{ status: 403/);
  assert.match(data, /q\.channel !== m\.prefs\.channel/);
  // 路由只有这些，没有一键群发 / 无同意直发
  const routeKeys = [...srv.matchAll(/'((?:GET|POST) \/api\/[a-z/]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(routeKeys, ['POST /api/join', 'POST /api/notify', 'POST /api/redeem', 'POST /api/send', 'POST /api/subscribe', 'POST /api/unsubscribe', 'POST /api/use']);
  // 文案：提醒模板不含极限词，也不含 11 位数字
  const db = seed();
  for (const q of db.outbox) {
    assert.ok(!/最正宗|最好吃|第一名|最低价|最便宜|全网最低|药到病除|疗效|功效|包治/.test(q.text), q.text);
    assert.ok(!/\d{11}/.test(q.text));
    assert.ok(!/验证码|退订回T|http/.test(q.text));
  }
});

/* ============ 接口约定与并发 ============ */

test('B4 接口约定与数据：health / state / reset、坏 JSON 400、未知接口 404、错误方法 404、写操作落盘且并发不丢；前端契约 id 齐全', async () => {
  await reset();
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.ok, true);
  assert.equal(h.json.title, '21 复购助手');
  assert.equal(h.json.mode, 'template');
  const s0 = await state();
  assert.equal(s0.counts.joined, 16);
  assert.equal(s0.counts.queued, 5);
  assert.equal(s0.counts.sent, 1);
  assert.equal((await API('GET', '/api/nope')).status, 404);
  assert.equal((await API('POST', '/api/join', undefined, '{oops')).status, 400);
  assert.equal((await API('DELETE', '/api/join', { id: 'm17' })).status, 404);
  assert.equal((await API('POST', '/api/join', { id: 'nope' })).status, 404);
  assert.equal((await API('POST', '/api/redeem', { id: 'm01', points: null })).status, 400);
  // 并发 6 条：m17 入会（只成功 1 次）+ 3 次 m01 兑 100 分（应全成功）+ 2 条 m16 排提醒
  await API('POST', '/api/join', { id: 'm17' });
  await API('POST', '/api/subscribe', { id: 'm17', channel: '到店提醒' });
  const rs = await Promise.all([
    API('POST', '/api/redeem', { id: 'm01', points: 100 }), API('POST', '/api/redeem', { id: 'm01', points: 100 }),
    API('POST', '/api/redeem', { id: 'm01', points: 100 }), API('POST', '/api/redeem', { id: 'm01', points: 100 }),
    API('POST', '/api/notify', { id: 'm17' }), API('POST', '/api/notify', { id: 'm17' }),
  ]);
  for (const r of rs) assert.equal(r.status, 200);
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.pointLog.filter((p) => p.memberId === 'm01' && p.delta === -100).length, 4, '4 条兑券全部落盘');
  assert.equal(disk.outbox.filter((q) => q.memberId === 'm17' && q.status === 'queued').length, 2);
  const ids = disk.outbox.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, '队列编号不重号');
  // 前端契约
  const html = read('code/public/index.html');
  for (const id of ['statusline', 'btnReport', 'modeTxt', 'tabs', 'list', 'record', 'rateBig', 'rateSub', 'formulaBox', 'bars', 'queue', 'qSum', 'log', 'toast']) {
    assert.ok(html.includes(`id="${id}"`), `首页缺 #${id}`);
  }
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('@media (max-width:640px)'));
  assert.ok(html.includes('未经顾客同意不发任何消息'));
  assert.match(html, /模板模式/);
  assert.ok(!/https?:\/\//.test(html), '前端不应出现外链地址');
  assert.ok(!/<img\b/i.test(html));
});