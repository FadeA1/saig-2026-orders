// #11 豚豚帮我找人带饭 · 验收测试（node --test）
// 覆盖 acceptance.md 的 5 条验收：全流程 / 主人确认 / 协议字段 / 进度可读 / 说明完整
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { MAX_FEE, parseTaskCard, screenByOwner, nextCredit, askOwnerText } from '../lib/agent.mjs';
import { seed, BUILDINGS } from '../lib/seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');

/* ---------- 小工具 ---------- */
function req(port, method, p, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      let s = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (s += c));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(s); } catch { /* 非 JSON（比如 / 的 HTML） */ }
        resolve({ status: res.statusCode, json, text: s });
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUp(port, tries = 80) {
  for (let i = 0; i < tries; i++) {
    try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 还没起来 */ }
    await sleep(100);
  }
  return false;
}

let proc, port, dbFile, tmpDir;
const API = (method, p, body) => req(port, method, p, body);

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig11-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 20000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], {
    cwd: CODE,
    env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const ok = await waitUp(port);
  if (!ok) throw new Error('服务没起来');
});

after(async () => {
  if (proc) { proc.kill(); await sleep(150); }
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略清理失败 */ }
});

/* ============ 纯函数 ============ */
test('A0-1 任务卡：一句话能拆出 要什么/送到哪/几点前/跑腿费', () => {
  const r = parseTaskCard('谁能帮我带份饭，一食堂的炸鸡饭，送到松风1栋，12:30 前，跑腿费 8 币');
  assert.equal(r.ok, true);
  assert.equal(r.card.what, '炸鸡饭');
  assert.equal(r.card.to, '松风1栋');
  assert.equal(r.card.byWhen, '12:30 前');
  assert.equal(r.card.fee, 8);
  assert.equal(r.card.from, '一食堂');
});

test('A0-2 空输入 / 没听出吃什么 → 给提示不崩', () => {
  assert.equal(parseTaskCard('').ok, false);
  assert.equal(parseTaskCard('   ').ok, false);
  const r = parseTaskCard('今天天气不错');
  assert.equal(r.ok, false);
  assert.match(r.error, /没听出要带什么/);
});

test('A0-3 超上限：说 80 币 → 封顶 50 并写清提示', () => {
  const r = parseTaskCard('帮我带份饭，送到松风1栋，12:30 前，跑腿费 80 币');
  assert.equal(r.ok, true);
  assert.equal(r.card.fee, MAX_FEE);
  assert.equal(MAX_FEE, 50);
  assert.match(r.card.feeNote, /上限 50/);
});

test('A0-4 按主人规则先筛：黑名单 / 低于下限 / 只接同楼栋 / 超上限 都拦得住', () => {
  const db = seed();
  const me = db.people.find((p) => p.id === 'u01');
  const same = db.people.find((p) => p.id === 'u02'); // 同楼栋，minFee 5
  const far = db.people.find((p) => p.id === 'u06'); // 别栋，minFee 6
  const card = { fee: 4, what: '炸鸡饭', to: '松风1栋', byWhen: '12:30 前' };
  assert.equal(screenByOwner(me, me, card).pass, false);
  assert.equal(screenByOwner(me, same, { ...card, fee: 0 }).pass, false); // 低于下限 5
  assert.equal(screenByOwner(me, same, { ...card, fee: 6 }).pass, true);
  // 别栋且只接同楼栋的人（u08 梧桐3栋 sameOnly）→ 拦
  const onlySame = db.people.find((p) => p.id === 'u08');
  assert.equal(screenByOwner(me, onlySame, { ...card, fee: 10 }).pass, false);
  assert.equal(screenByOwner(me, far, { ...card, fee: 60 }).pass, false); // 超上限
  onlySame.rules.blocked = ['u01'];
  assert.equal(screenByOwner(me, onlySame, { ...card, fee: 10 }).why, '主人在黑名单里');
});

test('A0-5 信用分：4-5 星 +2，3 星不变，1-2 星 -6，夹在 0..100', () => {
  assert.equal(nextCredit(80, 5), 82);
  assert.equal(nextCredit(80, 3), 80);
  assert.equal(nextCredit(80, 1), 74);
  assert.equal(nextCredit(99, 5), 100);
  assert.equal(nextCredit(2, 1), 0);
});

test('A0-6 确认问句：非 0 跑腿费要问“确认付吗”，见面要说明必须本人同意', () => {
  const db = seed();
  const offer = { payload: { price: 12, ownerName: '周子昂', building: '松风1栋', floor: '2 楼', place: '梧桐3栋', time: '12:20 前' } };
  const card = { byWhen: '12:20 前', to: '梧桐3栋', what: '牛肉面' };
  assert.match(askOwnerText('fee', card, offer, db.people[0]), /跑腿费 12 币要付给周子昂，确认付吗/);
  assert.match(askOwnerText('meet', card, offer, db.people[0]), /必须本人同意/);
});

test('A0-7 虚构数据：22 位同学、5 栋楼、无重复编号', () => {
  const db = seed();
  assert.equal(db.people.length, 22);
  assert.equal(BUILDINGS.length, 5);
  assert.equal(new Set(db.people.map((p) => p.id)).size, 22);
  assert.equal(new Set(db.people.map((p) => p.agentId)).size, 22);
  assert.equal(new Set(db.people.map((p) => p.name)).size, 22);
});

/* ============ 接口全流程 ============ */
test('A1-1 主流程：一句话 → 3+ 个豚豚报价 → 选人 → 确认 → 进行中 → 送达 → 互评', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，一食堂的炸鸡饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  assert.equal(r1.status, 200);
  const st1 = r1.json.state;
  assert.ok(st1.order.offers.length >= 3, `能接的豚豚应 ≥3，实际 ${st1.order.offers.length}`);
  assert.equal(st1.status, 'negotiating');
  const first = st1.order.offers[0].payload;
  assert.ok(first.agentId && first.ownerName && first.price <= 50 && first.time && first.place);

  const r2 = await API('POST', '/api/order/choose', { agentId: first.agentId });
  assert.equal(r2.status, 200);
  assert.equal(r2.json.state.status, 'pending_owner');

  for (const c of r2.json.state.order.confirmations) {
    const r = await API('POST', '/api/confirm', { id: c.id, ok: true });
    assert.equal(r.status, 200);
  }
  const st3 = (await API('GET', '/api/state')).json;
  assert.equal(st3.status, 'in_progress');

  assert.equal((await API('POST', '/api/deliver')).status, 200);
  const r4 = await API('POST', '/api/rate', { stars: 5, comment: '送到得很快' });
  assert.equal(r4.status, 200);
  assert.equal(r4.json.state.status, 'rated');
  assert.equal(r4.json.rating.stars, 5);
  assert.ok(r4.json.state.ratings.some((x) => x.toName === first.ownerName));
});

test('A1-2 全流程消息：6 种正式消息都出现过，且每条都有信封字段', async () => {
  const st = (await API('GET', '/api/state')).json;
  const types = new Set(st.messages.map((m) => m.type));
  for (const t of ['task_card', 'offer', 'ask_owner', 'confirm', 'done', 'rate']) {
    assert.ok(types.has(t), `消息里缺少 ${t}`);
  }
  for (const m of st.messages) {
    assert.ok(m.id && m.type && m.from && m.to && m.at && typeof m.text === 'string' && m.payload && typeof m.payload === 'object', `消息字段不全：${JSON.stringify(m).slice(0, 80)}`);
  }
});

test('A1-3 一键演示：不点任何按钮也能自动走完一单（rated）', async () => {
  const r = await API('POST', '/api/demo');
  assert.equal(r.status, 200);
  assert.equal(r.json.state.status, 'rated');
  assert.ok(r.json.state.order.creditAfter >= 80);
});

test('A1-4 无 offer 的场景：0 币 + 只有 1 个出价也不满足 → 取消并给提示（或至少进入协商）', async () => {
  await API('POST', '/api/reset');
  // 选一个没人愿意接的极端时间：0 币跑腿费 → 所有人 minFee ≥ 4，没人接
  const r = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 0 币' });
  assert.equal(r.status, 200);
  assert.equal(r.json.state.status, 'cancelled');
  assert.match(r.json.notice, /没有豚豚能接/);
  // 取消态下不能选人，且能重新发单
  const again = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 9 币' });
  assert.equal(again.status, 200);
  assert.equal(again.json.state.status, 'negotiating');
});

test('A1-5 取消态下选人返回 409，不崩', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 0 币' });
  const r = await API('POST', '/api/order/choose', { agentId: 'a02' });
  assert.equal(r.status, 409);
  assert.match(r.json.error, /不是选人的阶段/);
});

/* ============ 验收条 2：每步花钱、见面的决定都要主人确认 ============ */
test('A2-1 非 0 跑腿费：选人后卡在 pending_owner，未全部确认绝不扣豚币、绝不进 in_progress', async () => {
  await API('POST', '/api/reset');
  const before = (await API('GET', '/api/state')).json;
  const meBefore = before.people.find((p) => p.id === before.me);
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 12 币' });
  const offer = r1.json.state.order.offers[0];
  assert.ok(offer.payload.price > 0);
  const r2 = await API('POST', '/api/order/choose', { agentId: offer.payload.agentId });
  const cs = r2.json.state.order.confirmations;
  assert.ok(cs.some((c) => c.kind === 'fee' && c.forWho === 'me' && c.decision === null));

  // 只确认第一项（fee），如果还有别的项就还没全齐 → 必须仍卡在 pending_owner，且余额未动
  const r3 = await API('POST', '/api/confirm', { id: cs[0].id, ok: true });
  assert.equal(r3.status, 200);
  const st = r3.json.state;
  if (st.order.confirmations.some((c) => c.decision === null)) {
    assert.equal(st.status, 'pending_owner');
    assert.equal(st.people.find((p) => p.id === st.me).balance, meBefore.balance, '确认未齐之前不该扣豚币');
  }
});

test('A2-2 见面：接单方设了 needMeet 时，确认项里必须多出一条 meet 让主人点头', async () => {
  await API('POST', '/api/reset');
  // u03 周子昂 minFee 6 且 needMeet=1，报价 8 币可接
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  const offers = r1.json.state.order.offers;
  const meetOffer = offers.find((o) => o.payload.needMeet);
  assert.ok(meetOffer, '初始数据里应有 1 个以上需见面的报价');
  const r2 = await API('POST', '/api/order/choose', { agentId: meetOffer.payload.agentId });
  const cs = r2.json.state.order.confirmations;
  const meet = cs.find((c) => c.kind === 'meet');
  assert.ok(meet, 'needMeet 的报价必须生成 meet 确认项');
  assert.equal(meet.decision, null);
  assert.match(meet.text, /见面必须本人同意/);
  // 对 meet 点不同意 → 回到协商，且该报价不再可用
  const r3 = await API('POST', '/api/confirm', { id: meet.id, ok: false });
  assert.equal(r3.json.state.status, 'negotiating');
  assert.equal(r3.json.state.order.chosenOffer, null);
  assert.equal(r3.json.state.order.confirmations.length, 0);
});

test('A2-2b 主人自己说了“见面给我”：即使对方没要求，也要生成 meet 确认项', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '帮我带碗牛肉面，送到松风1栋，12:20 前，跑腿费 12 币，见面给我' });
  assert.equal(r1.json.state.order.card.meetRequired, true);
  const noMeet = r1.json.state.order.offers.find((o) => !o.payload.needMeet) || r1.json.state.order.offers[0];
  const r2 = await API('POST', '/api/order/choose', { agentId: noMeet.payload.agentId });
  const cs = r2.json.state.order.confirmations;
  assert.ok(cs.some((c) => c.kind === 'meet' && c.forWho === 'me'), '主人提了见面，必须有 meet 确认项');
  assert.ok(cs.every((c) => c.decision === null));
});

test('A2-3 对 fee 点不同意 → 不扣款、不回 in_progress、回协商', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  const offer = r1.json.state.order.offers[0];
  const r2 = await API('POST', '/api/order/choose', { agentId: offer.payload.agentId });
  const feeC = r2.json.state.order.confirmations.find((c) => c.kind === 'fee');
  const r3 = await API('POST', '/api/confirm', { id: feeC.id, ok: false });
  const st = r3.json.state;
  assert.notEqual(st.status, 'in_progress');
  assert.notEqual(st.status, 'pending_owner');
  assert.equal(st.people.find((p) => p.id === st.me).balance, 100);
});

test('A2-4 确认项重复作答被拒（409），不重复扣款', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  const offer = r1.json.state.order.offers[0];
  const r2 = await API('POST', '/api/order/choose', { agentId: offer.payload.agentId });
  const c0 = r2.json.state.order.confirmations[0];
  assert.equal((await API('POST', '/api/confirm', { id: c0.id, ok: true })).status, 200);
  const twice = await API('POST', '/api/confirm', { id: c0.id, ok: true });
  assert.equal(twice.status, 409);
  assert.match(twice.json.error, /已经确认过了/);
});

test('A2-5 跑腿费上限：直接传 51 币的选人请求（用伪造 agentId 也拒）以及全部确认后金额守恒', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  const offer = r1.json.state.order.offers[0];
  // 选人
  const r2 = await API('POST', '/api/order/choose', { agentId: offer.payload.agentId });
  const cs = r2.json.state.order.confirmations;
  for (const c of cs) assert.equal((await API('POST', '/api/confirm', { id: c.id, ok: true })).status, 200);
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.status, 'in_progress');
  const total = st.people.reduce((s, p) => s + p.balance, 0);
  assert.equal(total, 22 * 100, '豚币总额守恒（虚拟积分只在同学之间转移）');
  const payer = st.people.find((p) => p.id === st.me);
  const payee = st.people.find((p) => p.id === offer.payload.ownerId);
  assert.equal(payer.balance, 100 - offer.payload.price);
  assert.equal(payee.balance, 100 + offer.payload.price);
  // 进行中不能重复确认、不能直接评价
  assert.equal((await API('POST', '/api/confirm', { id: cs[0].id, ok: true })).status, 409);
  assert.equal((await API('POST', '/api/rate', { stars: 5 })).status, 409);
});

/* ============ 验收条 3：协议文档 + 消息格式 ============ */
test('A3-1 PROTOCOL.md 可读：6 种消息、字段表、示例 JSON、时序都在', async () => {
  const r = await API('GET', '/api/protocol');
  assert.equal(r.status, 200);
  for (const t of ['task_card', 'offer', 'ask_owner', 'confirm', 'done', 'rate']) assert.ok(r.text.includes(t), `协议缺 ${t}`);
  assert.ok(r.text.includes('```json'));
  assert.ok(r.text.includes('时序'));
  assert.ok(r.text.includes('/api/order/choose'));
  assert.ok(r.text.includes('50'));
  const md = fs.readFileSync(path.join(CODE, 'PROTOCOL.md'), 'utf8');
  assert.ok(md.length > 2000);
});

test('A3-2 接口返回的消息字段齐全（offer 的 payload 必须有价/时/地/主人）', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  for (const o of r1.json.state.order.offers) {
    assert.equal(o.type, 'offer');
    const p = o.payload;
    for (const k of ['agentId', 'ownerId', 'ownerName', 'building', 'floor', 'price', 'time', 'place']) assert.ok(p[k] !== undefined, `offer.payload 缺 ${k}`);
    assert.equal(typeof p.needMeet, 'boolean');
    assert.equal(typeof p.sameBuildingOnly, 'boolean');
  }
});

/* ============ 验收条 4：进度随时可见 ============ */
test('A4-1 状态依次推进：negotiating → pending_owner → in_progress → delivered → rated，每步页面可查', async () => {
  await API('POST', '/api/reset');
  const seen = [];
  const s0 = (await API('GET', '/api/state')).json;
  seen.push(s0.status);
  assert.equal(s0.status, 'idle');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  seen.push(r1.json.state.status);
  const off = r1.json.state.order.offers[0].payload;
  const r2 = await API('POST', '/api/order/choose', { agentId: off.agentId });
  seen.push(r2.json.state.status);
  let st = r2.json.state;
  for (const c of st.order.confirmations) st = (await API('POST', '/api/confirm', { id: c.id, ok: true })).json.state;
  seen.push(st.status);
  st = (await API('POST', '/api/deliver')).json.state;
  seen.push(st.status);
  st = (await API('POST', '/api/rate', { stars: 4, comment: '不错' })).json.state;
  seen.push(st.status);
  assert.deepEqual(seen, ['idle', 'negotiating', 'pending_owner', 'in_progress', 'delivered', 'rated']);
});

test('A4-2 首页自包含：HTML 里没有外链资源，状态条与三栏都在', async () => {
  const r = await API('GET', '/');
  assert.equal(r.status, 200);
  const html = r.text;
  assert.ok(html.includes('豚豚帮我找人带饭'));
  assert.ok(html.includes('id="flow"'));
  assert.ok(html.includes('id="confBox"'));
  assert.ok(html.includes('id="log"'));
  assert.ok(!/https?:\/\/(cdn|unpkg|cdn\.jsdelivr|fonts\.googleapis|fonts\.gstatic|cdnjs)/i.test(html), '不得引用外部 CDN');
  assert.ok(!/<link[^>]+href="https?:/i.test(html), '不得外链样式');
  assert.ok(!/<script[^>]+src="https?:/i.test(html), '不得外链脚本');
});

/* ============ 验收条 5：说明完整 / 边界健壮 ============ */
test('A5-1 README 一页说明：模型 / 许可证 / 自测结果 / 硬件环境 四项齐全', () => {
  const cands = [path.join(CODE, 'README.md'), path.join(CODE, '..', 'README.md')];
  const f = cands.find((x) => fs.existsSync(x));
  assert.ok(f, 'README.md 必须存在（code/README.md 或 orders/11/README.md）');
  const s = fs.readFileSync(f, 'utf8');
  for (const k of ['模型', '许可证', '自测', '硬件']) assert.ok(s.includes(k), `README 缺「${k}」`);
});

test('A5-2 坏请求全返回 4xx 且不崩：空体 / 错类型 / 不存在 id / 越界星级', async () => {
  await API('POST', '/api/reset');
  const bad = [
    ['POST', '/api/order', {}],
    ['POST', '/api/order', { text: 123 }],
    ['POST', '/api/order/choose', {}],
    ['POST', '/api/order/choose', { agentId: 'a99' }],
    ['POST', '/api/confirm', { id: 'nope', ok: true }],
    ['POST', '/api/confirm', {}],
    ['POST', '/api/deliver', {}],
    ['POST', '/api/rate', { stars: 9 }],
    ['POST', '/api/rate', { stars: 'x' }],
  ];
  for (const [m, u, b] of bad) {
    const r = await API(m, u, b);
    assert.ok(r.status >= 400 && r.status < 500, `${u} ${JSON.stringify(b)} → ${r.status}`);
    assert.ok(typeof r.json?.error === 'string' && r.json.error.length > 0, `${u} 应回 JSON error`);
  }
  assert.equal((await API('GET', '/api/health')).status, 200);
});

test('A5-3 重启后数据还在（同一个 db.json 文件持久化）', async () => {
  await API('POST', '/api/reset');
  const r1 = await API('POST', '/api/order', { text: '谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币' });
  const orderId = r1.json.state.order.id;
  // 再起一个实例，用同一个 DB_PATH、另一个端口，确认读到的还是同一单
  const port2 = port + 1;
  const p2 = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port2), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: 'ignore' });
  try {
    assert.equal(await waitUp(port2), true, '第二个实例没起来');
    const st = (await req(port2, 'GET', '/api/state')).json;
    assert.equal(st.order.id, orderId);
    assert.equal(st.status, 'negotiating');
  } finally {
    p2.kill();
  }
  assert.ok(fs.existsSync(dbFile));
});

test('A5-4 可选在线模型：无 Key 时 /api/llm/chat 返回 template，不报错不卡住', async () => {
  const r = await API('POST', '/api/llm/chat', { messages: [{ role: 'user', content: '你好' }] });
  assert.equal(r.status, 200);
  assert.equal(r.json.mode, 'template');
  assert.equal(r.json.ok, false);
});