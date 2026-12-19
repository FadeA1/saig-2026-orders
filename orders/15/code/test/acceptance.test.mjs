// #15 需求匹配 · 验收测试（node --test）
// 覆盖 4 条验收：10 条求助平均 ≤3 轮有人接 / 每轮最多问 3 人 / 排序理由可读 / 说明完整 + 红线边界
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, SLOT_LABEL, BUILDING_LIST } from '../lib/seed.mjs';
import { MAX_ASK, WEIGHTS, scoreOne, rankCandidates, distMeters, isFree } from '../lib/match.mjs';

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

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig15-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材与红线：没有任何真实学生信息 ============ */

test('D1 素材：12 位虚构豚豚 + 10 条预置求助，均为化名/虚构楼栋，无手机号/学号/真实姓名', () => {
  const a = seed(), b = seed();
  const strip = (d) => JSON.stringify({ ...d, createdAt: '' });
  assert.equal(strip(a), strip(b), '同一 SEED 两次生成应完全一致');
  assert.equal(a.helpers.length, 12);
  assert.equal(a.requests.length, 10);
  const blob = JSON.stringify(a);
  assert.ok(!/1[3-9]\d{9}/.test(blob), '不应出现 11 位手机号');
  assert.ok(!/学号|身份证|证件号/.test(blob), '不应出现学号/证件字段');
  // 字段白名单：豚豚只有这些字段
  for (const h of a.helpers) for (const k of Object.keys(h)) assert.ok(['id', 'name', 'building', 'tag', 'busy', 'willingness', 'credit', 'capacity', 'taken', 'takenSlots'].includes(k), `多出字段 ${k}`);
  // 豚豚是「豚豚」叫法（糯米/芝麻…），不是人名
  assert.ok(a.helpers.every((h) => h.name.length === 2));
  // 楼栋都在虚构表里
  assert.deepEqual([...new Set(a.helpers.map((h) => h.building))].filter((x) => !BUILDING_LIST.includes(x)), []);
});

/* ============ 验收 1：10 条求助，平均 3 轮内有人接 ============ */

test('A1-1 一键批量：10 条全部有人接，平均轮数 ≤3，全程每轮最多问 3 人', async () => {
  await reset();
  const r = await API('POST', '/api/demo/batch');
  assert.equal(r.status, 200);
  const b = r.json.batch;
  assert.equal(b.total, 10);
  assert.equal(b.assigned, 10, '10 条都应有人接');
  assert.ok(b.avgRounds > 0 && b.avgRounds <= 3, `平均轮数 ${b.avgRounds} 应 ≤3`);
  assert.ok(b.maxRound >= 1 && b.maxRound <= 3);
  assert.ok(b.perRoundMax >= 1 && b.perRoundMax <= 3, `单轮最多问 ${b.perRoundMax} 应 ≤3`);
  // 每条都记了「第几轮」
  for (const row of b.rows) { assert.ok(row.rounds >= 1, `${row.id} 没有轮数`); assert.ok(row.maxAsked <= 3); assert.equal(row.status, 'assigned'); assert.ok(row.acceptor); }
  // 状态已落盘：再取 state 仍有 batch
  const S = (await API('GET', '/api/state')).json;
  assert.equal(S.batch.assigned, 10);
  assert.equal(S.summary.assigned, 10);
  assert.equal(S.requests.filter((x) => x.status === 'assigned').length, 10);
  // 10 条里不是全部一轮就成（数据设计成要问 2~3 个人），但平均仍 ≤3
  assert.ok(b.rows.some((x) => x.maxAsked >= 2), '至少有些求助要问 2 个以上');
});

test('A1-2 现场发一条新求助并一轮轮问下去，直到有人接或明确「没人接」', async () => {
  await reset();
  let r = await API('POST', '/api/request', { text: '帮我把打印好的简历送到教学楼', building: '教学楼', slot: 3, type: '送文件' });
  assert.equal(r.status, 200);
  const id = r.json.request.id;
  assert.equal(r.json.request.status, 'queued');
  let rounds = 0, accepted = null, guard = 0, last;
  while (!accepted && guard < 10) {
    guard++;
    last = await API('POST', '/api/request/ask', { id });
    if (last.status === 409) break;
    assert.equal(last.status, 200);
    rounds++;
    assert.ok(last.json.asked.length >= 1 && last.json.asked.length <= 3, `第 ${rounds} 轮问了 ${last.json.asked.length} 个`);
    for (const a of last.json.asked) { assert.ok(a.id && a.name && a.outcome === 'accepted' || a.outcome === 'declined'); if (a.outcome === 'declined') assert.ok(a.declineWhy, '没接要有理由'); }
    accepted = last.json.accepted;
  }
  assert.ok(rounds >= 1 && rounds <= 10);
  const S = (await API('GET', '/api/state')).json;
  const req1 = S.requests.find((x) => x.id === id);
  if (accepted) {
    assert.equal(req1.status, 'assigned');
    assert.equal(req1.acceptor, accepted.id);
    assert.equal(req1.rounds.length, rounds);
    // 有人接之后不能再问
    const again = await API('POST', '/api/request/ask', { id });
    assert.equal(again.status, 409);
  } else {
    assert.equal(req1.status, 'exhausted');
    assert.equal(last.status, 409);
  }
});

/* ============ 验收 2：每轮不超过 3 人 ============ */

test('A2-1 硬约束：MAX_ASK === 3；任何一轮问的人数都 ≤3；有人接就不再问后面的人', async () => {
  assert.equal(MAX_ASK, 3);
  await reset();
  const r = await API('POST', '/api/demo/batch');
  assert.equal(r.json.batch.perRoundMax <= 3, true);
  const S = (await API('GET', '/api/state')).json;
  for (const q of S.requests) {
    for (const rd of q.rounds || []) {
      assert.ok(rd.asked.length <= 3, `${q.id} 第 ${rd.round} 轮问了 ${rd.asked.length} 个`);
      // 有人接的那一轮：接的那个人必须是最后一个（后面不再问）
      const ai = rd.asked.findIndex((a) => a.outcome === 'accepted');
      if (ai >= 0) assert.equal(ai, rd.asked.length - 1, '有人接之后不应再问别人');
    }
    // 同一个人不会被同一单问两次
    assert.equal(new Set(q.askedIds || []).size, (q.askedIds || []).length);
  }
});

test('A2-2 边界：非法求助输入被拒（空/超长/无此时段/无此楼栋），坏 JSON 400', async () => {
  await reset();
  const bad = [
    [{ text: '', building: '教学楼', slot: 1 }, 400],
    [{ text: 'a', building: '教学楼', slot: 1 }, 400],
    [{ text: 'x'.repeat(61), building: '教学楼', slot: 1 }, 400],
    [{ text: '正常求助内容', building: '不存在的小区', slot: 1 }, 400],
    [{ text: '正常求助内容', building: '教学楼', slot: 7 }, 400],
    [{ text: '正常求助内容', building: '教学楼', slot: -1 }, 400],
    [{ text: '正常求助内容', building: '教学楼', slot: '1' }, 400],
    [{ text: '正常求助内容', building: '教学楼' }, 400],
  ];
  for (const [body, code] of bad) {
    const r = await API('POST', '/api/request', body);
    assert.equal(r.status, code, JSON.stringify(body).slice(0, 60));
  }
  assert.equal((await API('POST', '/api/request/ask', { id: 'r999' })).status, 404);
  const raw = await req(port, 'POST', '/api/request', undefined, '{oops');
  assert.equal(raw.status, 400);
});

/* ============ 验收 3：排序理由可读 ============ */

test('A3-1 打分可复算：四维权重合计 100，每个候选人 total = 四项之和，且每项都有人话理由', async () => {
  await reset();
  const S = (await API('GET', '/api/state')).json;
  assert.deepEqual(S.weights, { dist: 35, free: 30, will: 20, credit: 15 });
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100);
  const q = S.requests[0];
  assert.ok(q.next.length >= 3);
  for (const c of q.next) {
    assert.equal(c.total, Math.round((c.distScore + c.freeScore + c.willScore + c.creditScore) * 10) / 10, `${c.name} 总分的四项之和不对`);
    assert.ok(c.distScore <= 35 && c.freeScore <= 30 && c.willScore <= 20 && c.creditScore <= 15);
    assert.equal(c.reasons.length, 4);
    for (const x of c.reasons) { assert.ok(x.k && typeof x.txt === 'string' && x.txt.length > 6, '每条理由要有人话说明'); assert.ok(x.txt.includes('分')); }
    assert.ok(c.why.includes('距离') && c.why.includes('空闲') && c.why.includes('意愿') && c.why.includes('信用'));
  }
});

test('A3-2 排序正确：可被问的（有空且没问过）按总分降序；同一个人换一条求助分数会变（距离/空闲变了）', async () => {
  await reset();
  const db = (await API('GET', '/api/state')).json;
  // 用纯函数复算 rank：对每条 queued 的 next 前半段（eligible）验证降序
  const q0 = db.requests[0];
  const elig = q0.next.filter((c) => c.eligible);
  for (let i = 1; i < elig.length; i++) assert.ok(elig[i - 1].total >= elig[i].total, '可被问的候选人应按总分降序');
  // 模拟：11:00 送到荷塘2栋 —— 芋圆(荷塘1栋) 距离近分数高；送到教学楼时距离变远、分数变低
  const h = db.helpers.find((x) => x.name === '芋圆');
  const a = scoreOne(h, { building: '荷塘2栋', slot: 2 });
  const b = scoreOne(h, { building: '教学楼', slot: 2 });
  assert.ok(a.dist < b.dist);
  assert.ok(a.total > b.total, '距离变远总分应下降');
  // 同一时段被占 / 有安排 → 空闲分 0
  const h2 = seed().helpers.find((x) => x.name === '糯米');
  const busySlot = h2.busy.findIndex((x) => x);
  if (busySlot >= 0) {
    const s = scoreOne(h2, { building: '松风2栋', slot: busySlot });
    assert.equal(s.free, false);
    assert.equal(s.freeScore, 0);
    assert.ok(s.reasons[1].txt.includes('没空'));
  }
  // 距离函数：同楼 0 米，隔一格 150 米
  assert.equal(distMeters('松风1栋', '松风1栋'), 0);
  assert.equal(distMeters('松风1栋', '松风2栋'), 150);
  // 容量满了之后不算有空
  const hh = { ...h, taken: h.capacity, takenSlots: h.takenSlots.map(() => false), busy: h.busy.map(() => false) };
  assert.equal(isFree(hh, 0), false);
});

/* ============ 验收 4：说明完整 + 运行模式 ============ */

test('A4-1 README 四项齐全（模型 / 许可证 / 自测结果 / 硬件环境）；docs/匹配打分规则.md 存在且含四维与阈值', () => {
  const readme = fs.readFileSync(path.join(ORDER_DIR, 'README.md'), 'utf8');
  for (const k of ['模型', '许可证', '自测结果', '硬件环境']) assert.ok(readme.includes(k), `README 缺「${k}」`);
  const doc = fs.readFileSync(path.join(ORDER_DIR, 'docs', '匹配打分规则.md'), 'utf8');
  for (const k of ['距离', '空闲', '意愿', '信用', '每轮最多', '3', '扩大']) assert.ok(doc.includes(k), `匹配打分规则缺「${k}」`);
});

test('E1 首页自包含（无外链、无外部脚本）、无 Key 时 template 模式、未知 api 404', async () => {
  const h = await API('GET', '/');
  assert.equal(h.status, 200);
  assert.ok(h.text.includes('需求匹配'));
  assert.ok(!/https?:\/\//.test(h.text), '页面不应有外部链接');
  assert.ok(!/<script[^>]+src=/i.test(h.text));
  assert.equal((await API('GET', '/api/health')).json.mode, 'template');
  const l = await API('POST', '/api/llm/chat', { messages: [{ role: 'user', content: '你好' }] });
  assert.equal(l.json.mode, 'template');
  assert.equal((await API('GET', '/api/nope')).status, 404);
});

test('E2 写请求串行化 + 落盘：并发发 4 条求助都进队列、id 不重复，重启后数据还在', async () => {
  await reset();
  const rs = await Promise.all([1, 2, 3, 4].map((i) => API('POST', '/api/request', { text: '并发送达测试 ' + i, building: '松风1栋', slot: i, type: '其它' })));
  for (const r of rs) assert.equal(r.status, 200);
  const ids = rs.map((r) => r.json.request.id);
  assert.equal(new Set(ids).size, 4, '并发请求 id 不应重复');
  const S = (await API('GET', '/api/state')).json;
  assert.equal(S.requests.length, 14);
  // 落盘文件里有新请求
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.requests.length, 14);
});

/* ============ 升级功能：自动匹配 / 换时段重发 / 记录导出 / 全员排序 ============ */

test('U1 自动匹配：现场发一条 → auto 一路问到有人接，每轮 ≤3、有人接后不能再问', async () => {
  await reset();
  const created = await API('POST', '/api/request', { text: '帮我把雨伞从快递驿站带到教学楼', building: '教学楼', slot: 4, type: '取快递' });
  assert.equal(created.status, 200);
  const id = created.json.request.id;
  assert.ok(created.json.request.createdAt, '现场新发的求助要记发送时间');
  const r = await API('POST', '/api/request/auto', { id });
  assert.equal(r.status, 200);
  assert.ok(['assigned', 'exhausted'].includes(r.json.reqStatus));
  assert.ok(r.json.roundCount >= 1);
  for (const rd of r.json.rounds) {
    assert.ok(rd.asked.length <= 3, `auto 第 ${rd.round} 轮问了 ${rd.asked.length} 个`);
    const ai = rd.asked.findIndex((a) => a.outcome === 'accepted');
    if (ai >= 0) assert.equal(ai, rd.asked.length - 1);
  }
  if (r.json.reqStatus === 'assigned') {
    assert.ok(r.json.acceptor);
    assert.equal((await API('POST', '/api/request/auto', { id })).status, 409);
    assert.equal((await API('POST', '/api/request/ask', { id })).status, 409);
  }
  assert.equal((await API('POST', '/api/request/auto', { id: 'r999' })).status, 404);
});

test('U2 换时段重发：只有「没人接」能重发；重发保留原轮次记录、清空已问名单、回到待派', async () => {
  await reset();
  // 待派的单不能重发
  assert.equal((await API('POST', '/api/request/repost', { id: 'r01', slot: 0 })).status, 409);
  // 20:00–22:00 送到教学楼：该时段有空的人都会拒（确定性哈希），会问尽。
  // 先发 6 条占位求助（不跑匹配，不占容量），让目标单拿到 r17 这个编号。
  for (let i = 0; i < 6; i++) {
    const p = await API('POST', '/api/request', { text: '占位求助 ' + (i + 1) + ' 号', building: '教学楼', slot: 3, type: '其它' });
    assert.equal(p.status, 200);
  }
  const created = await API('POST', '/api/request', { text: '夜里帮我把台灯从荷塘3栋送到教学楼', building: '教学楼', slot: 6, type: '借东西' });
  const id = created.json.request.id;
  assert.equal(id, 'r17');
  let last, guard = 0;
  do { last = await API('POST', '/api/request/ask', { id }); guard++; } while (last.status === 200 && !last.json.accepted && guard < 12);
  assert.equal(last.status, 409, '应问到没人可问');
  let S = (await API('GET', '/api/state')).json;
  let q = S.requests.find((x) => x.id === id);
  assert.equal(q.status, 'exhausted');
  assert.ok(q.exhaustedWhy, '问尽要有说明');
  const beforeRounds = q.rounds.length;
  // 非法时段 / 同时段被拒
  assert.equal((await API('POST', '/api/request/repost', { id, slot: 99 })).status, 400);
  assert.equal((await API('POST', '/api/request/repost', { id, slot: 6 })).status, 400);
  const rp = await API('POST', '/api/request/repost', { id, slot: 2 });
  assert.equal(rp.status, 200);
  S = rp.json.state;
  q = S.requests.find((x) => x.id === id);
  assert.equal(q.status, 'queued');
  assert.equal(q.slot, 2);
  assert.deepEqual(q.askedIds, []);
  assert.equal(q.rounds.length, beforeRounds + 1, '重发要追加一条记录而不是抹掉历史');
  assert.ok(q.rounds[q.rounds.length - 1].note.includes('重发'));
  // 重发后能继续问
  const again = await API('POST', '/api/request/ask', { id });
  assert.ok([200, 409].includes(again.status));
});

test('U3 记录导出：report 文本含每条求助、轮次与接单结果；批量后含汇总行；只读不改数据', async () => {
  await reset();
  await API('POST', '/api/demo/batch');
  const before = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  const r = await API('POST', '/api/report', {});
  assert.equal(r.status, 200);
  const t = r.json.text;
  assert.ok(t.includes('#15 需求匹配记录'));
  for (const row of before.requests) assert.ok(t.includes(`[${row.id}]`), `导出缺 ${row.id}`);
  assert.ok(t.includes('第 1 轮'));
  assert.ok(t.includes('接了'));
  assert.ok(t.includes('批量结果：10/10'));
  const after = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.deepEqual(after, before, 'report 应只读不落盘');
});

test('U4 候选人列表完整：queued 求助的 next 覆盖全部 12 位豚豚，每人四维理由齐全、排序号可复算', async () => {
  await reset();
  const S = (await API('GET', '/api/state')).json;
  const q = S.requests.find((x) => x.status === 'queued');
  assert.equal(q.next.length, S.helpers.length, 'next 不应截断，12 位都要给出理由');
  assert.equal(new Set(q.next.map((c) => c.id)).size, 12);
  for (const c of q.next) {
    assert.equal(c.reasons.length, 4);
    assert.equal(c.total, Math.round((c.distScore + c.freeScore + c.willScore + c.creditScore) * 10) / 10);
    assert.ok(c.why.includes('合计'));
  }
  const elig = q.next.filter((c) => c.eligible);
  for (let i = 1; i < elig.length; i++) assert.ok(elig[i - 1].total >= elig[i].total);
  // 不可问的（已问过/没空）全部排在可问的后面
  const firstInelig = q.next.findIndex((c) => !c.eligible);
  if (firstInelig >= 0) assert.ok(q.next.slice(firstInelig).every((c) => !c.eligible));
});

/* ============ 数据版本管理 + 明暗主题 ============ */

test('U5 数据版本：写操作自动留版；手动存档/查看/回滚可用，回滚前自动存档、数据还原', async () => {
  await reset();
  const s0 = (await API('GET', '/api/state')).json;
  assert.ok(Array.isArray(s0.versions), 'state 要带版本列表');
  // 手动留一版（此时 10 条全待派）
  const sv = await API('POST', '/api/version/save', { label: '演示前存档' });
  assert.equal(sv.status, 200);
  const baseN = sv.json.saved;
  assert.ok(baseN >= 1);
  // 改动数据：跑批量（10 条全接）
  await API('POST', '/api/demo/batch');
  let S = (await API('GET', '/api/state')).json;
  assert.equal(S.summary.assigned, 10);
  assert.ok(S.versions.length >= 2, '写操作应自动留版');
  assert.ok(S.versions[0].n > baseN, '最新版本号应递增');
  assert.ok(S.versions.some((v) => v.label === '演示前存档'));
  // 查看基础版：只读，10 条待派
  const got = await API('POST', '/api/version/get', { n: baseN });
  assert.equal(got.status, 200);
  assert.equal(got.json.data.requests.length, 10);
  assert.ok(got.json.data.requests.every((q) => q.status === 'queued'));
  // 回滚到基础版
  const rp = await API('POST', '/api/version/restore', { n: baseN });
  assert.equal(rp.status, 200);
  S = rp.json.state;
  assert.equal(S.summary.assigned, 0, '回滚后应回到全待派');
  assert.equal(S.summary.queued, 10);
  assert.ok(S.versions.some((v) => v.label === '回滚前自动存档'), '回滚前要先把当前状态留版');
  // 落盘一致
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.requests.filter((q) => q.status === 'assigned').length, 0);
  // 边界：非法版本号 / 不存在的版本
  assert.equal((await API('POST', '/api/version/get', { n: 0 })).status, 400);
  assert.equal((await API('POST', '/api/version/get', { n: 'x' })).status, 400);
  assert.equal((await API('POST', '/api/version/restore', { n: 99999 })).status, 404);
  assert.equal((await API('POST', '/api/version/restore', { n: -1 })).status, 400);
});

test('U6 明暗主题：页面带主题切换控件与两套色板，初始脚本防闪烁，无外链', async () => {
  const h = await API('GET', '/');
  assert.equal(h.status, 200);
  assert.ok(h.text.includes('id="btnTheme"'), '要有主题切换按钮');
  assert.ok(h.text.includes('data-theme="dark"'), '要有深色色板');
  assert.ok(h.text.includes('color-scheme:dark') && h.text.includes('color-scheme:light'));
  assert.ok(h.text.includes('saig15-theme'), '主题选择要持久化');
  assert.ok(h.text.includes('prefers-color-scheme'), '要支持跟随系统');
  assert.ok(!/https?:\/\//.test(h.text), '页面不应有外部链接');
});