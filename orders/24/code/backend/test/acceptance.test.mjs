// #24 文化活动策划和报名助手 · 验收测试（node --test）
// 四条验收：策划案可执行（时间/地点/人员/物料/预算） · 报名和提醒跑通 · 海报可用 · 说明完整
// 红线：报名信息只用于本活动
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  TODAY, ORG, AIGC_LABEL, PURPOSE, MASK_NOTE, SITE, POSTER, THEMES, FORM,
  themeOf, isBuiltin, buildPlan, renderPoster, auditPoster, checkSignup, makeIcs, csvOf, buildSummary, summaryText, promoText, maskContact, weekdayOf, seed,
} from '../lib/planner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BK = path.join(__dirname, '..');           // code/backend
const CODE = path.join(BK, '..');                // code/
const ORDER = path.join(CODE, '..');             // orders/24/
const read = (rel) => fs.readFileSync(path.join(ORDER, rel), 'utf8');   // README.md / docs/
const src = (rel) => fs.readFileSync(path.join(BK, rel), 'utf8');       // backend/ 内文件
const front = (rel) => fs.readFileSync(path.join(CODE, 'frontend', rel), 'utf8'); // frontend/ 内文件
const rootFile = (rel) => fs.readFileSync(path.join(CODE, rel), 'utf8'); // code/ 根（package.json）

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
function reqRaw(port, method, p, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}
async function waitUp(port, tries = 80) {
  for (let i = 0; i < tries; i++) { try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 等 */ } await sleep(100); }
  return false;
}

let proc, port, dbFile, tmpDir;
const API = (m, p, b, raw) => req(port, m, p, b, raw);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig24-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 19560 + Math.floor(Math.random() * 300);
  proc = spawn(process.execPath, ['backend/server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: 'ignore' });
  assert.ok(await waitUp(port), '服务没起来');
});
after(() => { try { proc.kill(); } catch { /* 已停 */ } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 清不掉 */ } });

/* ===================== 素材与模板：确定性 ===================== */
test('D1 模板确定性：3 套内置主题 + 通用模板，seed 稳定可复现', () => {
  assert.equal(THEMES.length, 3);
  assert.deepEqual(THEMES.map((t) => t.id), ['photowalk', 'sketch', 'oral']);
  assert.equal(TODAY, '2026-12-18');
  assert.equal(POSTER.w, 1080); assert.equal(POSTER.h, 1350);
  const a = seed(), b = seed();
  assert.deepEqual(a.signups.map((r) => r.id), ['r01', 'r02', 'r03']);
  assert.equal(a.reminders.length, 3);
  assert.equal(a.summary, null);
  assert.deepEqual(a, b);
  // 星期换算（UTC 口径，不随本机时区变）
  assert.equal(weekdayOf('2026-12-26'), '周六');
  assert.equal(weekdayOf('2026-12-27'), '周日');
  assert.equal(weekdayOf('2026-12-18'), '周五');
  // 主题识别
  assert.equal(themeOf('photowalk').id, 'photowalk');
  assert.equal(themeOf('老街的窗 · 江岸冬日摄影漫步').id, 'photowalk');
  assert.equal(themeOf('老街灯谜会').id, 'custom');
  assert.equal(isBuiltin('oral'), true);
  assert.equal(isBuiltin('老街灯谜会'), false);
});

/* ===================== 验收 1：策划案可执行（五项齐全） ===================== */
test('A1-1 三个内置主题的策划案五项齐全：时间 / 地点 / 人员 / 物料 / 预算', () => {
  const expect = { photowalk: 1259, sketch: 1599, oral: 1647 };
  for (const t of THEMES) {
    const p = buildPlan(t, []);
    // 时间
    assert.match(p.date, /^2026-12-2[67]$/);
    assert.match(p.week, /^周[六日]$/);
    assert.match(p.timeLabel, /^\d\d:\d\d–\d\d:\d\d$/);
    assert.ok(p.start < p.end);
    // 地点
    assert.ok(p.place.length >= 6 && p.meet.length >= 6);
    // 人员
    assert.ok(p.staff.length >= 3, t.id + ' 人员分工不足 3 类');
    assert.ok(p.staffCount >= 3);
    assert.ok(p.staff.every((s) => s.role && s.count >= 1 && s.note));
    // 物料
    assert.ok(p.materials.length >= 5, t.id + ' 物料不足 5 项');
    assert.ok(p.materials.every((m) => m.item && m.qty > 0 && m.price >= 0));
    assert.equal(p.materialsTotal, p.materials.reduce((n, m) => n + m.qty * m.price, 0));
    // 预算
    assert.equal(p.budget.total, expect[t.id]);
    assert.equal(p.budget.total, p.materialsTotal + p.budget.otherTotal);
    assert.equal(p.budget.perHead, Math.ceil(p.budget.total / p.capacity));
    assert.ok(p.budget.lines.length >= 3);
    // 流程与分场
    assert.ok(p.schedule.length >= 6);
    assert.ok(p.sessions.length >= 1);
    const seats = p.sessions.reduce((n, s) => n + s.seats, 0);
    assert.ok(seats <= p.capacity + p.sessions.length);
    for (const s of p.sessions) { assert.equal(s.taken, 0); assert.equal(s.left, s.seats); }
    // 目标与对象
    assert.ok(p.goal.length >= 10 && p.audience.length >= 4);
    assert.ok(p.promo.slogan && p.promo.body && p.promo.short);
  }
});

test('A1-2 主题自定也能出完整五项；换主题后座位与预算跟着换', () => {
  const p = buildPlan('老街灯谜会', []);
  assert.equal(p.themeId, 'custom');
  assert.equal(p.name, '老街灯谜会');
  assert.ok(p.date && p.week && p.timeLabel && p.place && p.meet);
  assert.ok(p.staff.length >= 3 && p.materials.length >= 5);
  assert.equal(p.budget.total, p.materialsTotal + p.budget.otherTotal);
  assert.ok(p.budget.total > 0 && p.budget.perHead > 0);
  assert.equal(p.capacity, 20);
  // 预置 3 条报名（s1×2、s2×1）→ 分场余位递减
  const s0 = seed();
  const p2 = buildPlan(THEMES[0], s0.signups);
  assert.equal(p2.taken, 3);
  assert.equal(p2.sessions[0].taken, 2);
  assert.equal(p2.sessions[0].left, p2.sessions[0].seats - 2);
  assert.equal(p2.sessions[1].taken, 1);
  // 取消的那条不占名额
  const p3 = buildPlan(THEMES[0], [...s0.signups, { id: 'r09', name: '路人甲', contact: '13700000009', session: 's2', status: 'cancelled' }]);
  assert.equal(p3.taken, 3);
  assert.equal(p3.sessions[1].taken, 1);
  // 写生场 16 人、口述史 12 人
  assert.equal(buildPlan(THEMES[1], []).capacity, 16);
  assert.equal(buildPlan(THEMES[2], []).capacity, 12);
});

/* ===================== 验收 2：报名和提醒跑通 ===================== */
test('A2-1 报名校验：只收 称呼/联系方式/场次，格式、重复、满员都拦住', () => {
  const p = buildPlan(THEMES[0], []);
  assert.equal(FORM.collects.length, 3);
  assert.deepEqual(FORM.collects, ['称呼', '联系方式', '场次']);
  const ok = checkSignup(p, { name: '新朋友', contact: '13700001234', session: 's1' }, []);
  assert.equal(ok.ok, true);
  assert.equal(ok.row.contactKind, '手机');
  assert.equal(checkSignup(p, { name: '新朋友', contact: 'new@example.com', session: 's2' }, []).row.contactKind, '邮箱');
  // 缺项 / 格式
  assert.equal(checkSignup(p, { name: '', contact: '13700001234', session: 's1' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '甲', contact: '13700001234', session: 's1' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '一个名字特别特别长的朋友啊', contact: '13700001234', session: 's1' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '<b>甲</b>', contact: '13700001234', session: 's1' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '新朋友', contact: '', session: 's1' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '新朋友', contact: '12345', session: 's1' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '新朋友', contact: '13700001234', session: 's9' }, []).ok, false);
  assert.equal(checkSignup(p, { name: '新朋友', contact: '13700001234', session: '' }, []).ok, false);
  // 重复（同 contact + 同场次）
  const dup = checkSignup(p, { name: '又来一次', contact: '13800000001', session: 's1' }, seed().signups);
  assert.equal(dup.ok, false); assert.equal(dup.status, 409);
  // 同人换一场可以
  assert.equal(checkSignup(p, { name: '周阿姨', contact: '13800000001', session: 's2' }, seed().signups).ok, true);
  // 单场满员：把 10 条塞进 s1（seats=10）
  const full = Array.from({ length: 10 }, (_, i) => ({ id: 'x' + i, name: '居民' + i, contact: '1370000' + String(1000 + i), session: 's1', status: 'signed' }));
  const r = checkSignup(p, { name: '第十一位', contact: '13700009999', session: 's1' }, full);
  assert.equal(r.ok, false); assert.equal(r.status, 409); assert.match(r.error, /满了/);
  // 换一场还能报
  assert.equal(checkSignup(p, { name: '第十一位', contact: '13700009999', session: 's2' }, full).ok, true);
  // 总满员
  const all = Array.from({ length: 20 }, (_, i) => ({ id: 'y' + i, name: '居民' + i, contact: '1360000' + String(1000 + i), session: i < 10 ? 's1' : 's2', status: 'signed' }));
  const r2 = checkSignup(p, { name: '第二十一位', contact: '13600009999', session: 's2' }, all);
  assert.equal(r2.ok, false); assert.equal(r2.status, 409);
});

test('A2-2 现场报名一人 → 名单立刻出现（脱敏）+ 自动生成确认提醒；到场 / 取消 / 提醒 / 导出 / 小结跑通', async () => {
  await reset();
  let s = await state();
  assert.equal(s.plan.name, '老街的窗 · 江岸冬日摄影漫步');
  assert.equal(s.signups.length, 3);
  assert.equal(s.activeTotal, 3);
  assert.equal(s.reminders.length, 3);
  // 现场报名
  const r = await API('POST', '/api/signup', { name: '陈师傅', contact: '13612345678', session: 's2' });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.row.id, 'r04');
  assert.equal(r.json.row.contact, '136****5678');
  assert.equal(r.json.row.status, 'signed');
  assert.equal(r.json.reminder.kind, 'confirm');
  assert.match(r.json.reminder.text, /已收到「老街的窗/);
  assert.equal(r.json.reminder.text.includes('13612345678'), false);
  assert.equal(r.json.reminder.text.includes('陈师傅'), false); // 提醒发的是站内文本，不回显联系方式
  s = await state();
  assert.equal(s.signups.length, 4);
  assert.equal(s.signups[3].name, '陈师傅');
  assert.equal(s.signups[3].contact, '136****5678');
  assert.equal(s.activeTotal, 4);
  assert.equal(s.plan.sessions[1].taken, 2);
  assert.equal(s.reminders.length, 4);
  assert.equal(s.reminders[0].kind, 'confirm');
  // 名单里任何一处都不出现完整号码
  assert.equal(JSON.stringify(s).includes('13612345678'), false);
  // 重复报名 409
  const dup = await API('POST', '/api/signup', { name: '陈师傅', contact: '13612345678', session: 's2' });
  assert.equal(dup.status, 409);
  // 场次不存在 400
  assert.equal((await API('POST', '/api/signup', { name: '陈师傅', contact: '13612345678', session: 'zz' })).status, 400);
  // 发提醒（单人）：生成 before 提醒 + ics，状态变 reminded
  const rem = await API('POST', '/api/remind', { id: 'r04' });
  assert.equal(rem.status, 200);
  assert.equal(rem.json.sent, 1);
  assert.equal(rem.json.reminders[0].kind, 'before');
  assert.equal(rem.json.reminders[0].to, '陈师傅');
  assert.match(rem.json.reminders[0].text, /12\.26/);
  assert.match(rem.json.reminders[0].text, /第二场/);
  assert.ok(rem.json.reminders[0].ics.includes('BEGIN:VEVENT'));
  // ics 的 UTC 时间：s2 15:15–16:30 (+08:00) → 07:15Z–08:30Z
  assert.ok(rem.json.reminders[0].ics.includes('DTSTART:20261226T071500Z'));
  assert.ok(rem.json.reminders[0].ics.includes('DTEND:20261226T083000Z'));
  s = await state();
  assert.equal(s.signups.find((x) => x.id === 'r04').status, 'reminded');
  assert.equal(s.reminders.length, 5);
  // 重发单人（状态 reminded 仍可再提醒）
  const again = await API('POST', '/api/remind', { id: 'r04' });
  assert.equal(again.status, 200);
  // 全场提醒
  const all = await API('POST', '/api/remind', {});
  assert.equal(all.status, 200);
  assert.equal(all.json.sent, 4);
  s = await state();
  assert.equal(s.reminders.length, 10);
  // 现场签到
  const att = await API('POST', '/api/attend', { id: 'r04' });
  assert.equal(att.status, 200);
  assert.equal(att.json.row.status, 'attended');
  s = await state();
  assert.equal(s.attended, 1);
  // 已到场不能再提醒
  assert.equal((await API('POST', '/api/remind', { id: 'r04' })).status, 404);
  // 签到已到场重复 → unchanged
  const att2 = await API('POST', '/api/attend', { id: 'r04' });
  assert.equal(att2.status, 200); assert.equal(att2.json.unchanged, true);
  // 取消
  const can = await API('POST', '/api/cancel', { id: 'r01' });
  assert.equal(can.json.row.status, 'cancelled');
  s = await state();
  assert.equal(s.activeTotal, 3);
  assert.equal(s.plan.sessions[0].left, s.plan.sessions[0].seats - 1);
  // 已取消不能签到
  assert.equal((await API('POST', '/api/attend', { id: 'r01' })).status, 409);
  // 取消后空出名额，同号码可再报
  assert.equal((await API('POST', '/api/signup', { name: '周阿姨', contact: '13800000001', session: 's1' })).status, 200);
  // ics 接口
  const ics = await API('POST', '/api/ics', { id: 'r02' });
  assert.equal(ics.status, 200);
  assert.ok(ics.json.text.includes('UID:saig24-r02@local'));
  assert.ok(ics.json.text.includes('LOCATION:'));
  assert.ok(!/[\r\n]/.test(ics.json.text.replace(/\r\n/g, '')));
  // 名单 CSV：表头齐全、脱敏、无完整手机号
  const csv = await API('POST', '/api/csv', {});
  assert.equal(csv.status, 200);
  assert.equal(csv.json.masked, true);
  const lines = csv.json.text.replace(/^\ufeff/, '').trim().split('\r\n');
  assert.equal(lines[0], '"编号","称呼","场次","联系方式（脱敏）","状态","报名时间"');
  assert.equal(lines.length, 6); // 表头 + 5 条（3 内置 + 陈师傅 + 二次报名）
  assert.ok(lines.some((l) => l.includes('136****5678')));
  assert.ok(lines.some((l) => l.includes('"已到场"')));
  assert.ok(lines.some((l) => l.includes('"已取消"')));
  assert.equal(/\b1[3-9]\d{9}\b/.test(csv.json.text), false);
  // 宣传文案
  const promo = await API('GET', '/api/promo');
  assert.equal(promo.status, 200);
  assert.ok(promo.json.text.includes('老街的窗'));
  assert.ok(promo.json.text.includes('12.26'));
  // 一页小结
  const sum = await API('POST', '/api/summary', {});
  assert.equal(sum.status, 200);
  const sm = sum.json.summary;
  assert.match(sm.title, /^活动小结 · /);
  assert.equal(sm.stats.signed, 4); // 5 条里 1 条取消
  assert.equal(sm.stats.attended, 1);
  assert.equal(sm.stats.cancelled, 1);
  assert.equal(sm.stats.rate, 25);
  assert.equal(sm.budget.total, 1259);
  assert.ok(sm.highlights.length >= 3 && sm.issues.length >= 2 && sm.next.length >= 2);
  assert.ok(sm.text.includes('一、到场') && sm.text.includes('五、下期沿用'));
  assert.ok(sm.text.includes(AIGC_LABEL));
  s = await state();
  assert.ok(s.summary && s.summary.text.includes('活动小结'));
  // 日志有记录
  assert.ok(s.log.length >= 5);
  assert.ok(s.log.some((x) => x.act === '新报名'));
  await reset();
});

/* ===================== 验收 3：海报可用 ===================== */
test('A3-1 海报：三主题 + 通用模板，纯矢量 SVG，尺寸与文案过审，带 AI 生成标识', () => {
  for (const t of THEMES.concat([themeOf('老街灯谜会')])) {
    const plan = buildPlan(t, []);
    const r = renderPoster(plan);
    assert.ok(r.svg.startsWith('<svg'));
    assert.ok(r.svg.includes('viewBox="0 0 1080 1350"'));
    assert.equal(r.spec.w, 1080); assert.equal(r.spec.h, 1350);
    assert.equal(r.spec.ratio, '4:5');
    assert.equal(r.spec.format, 'SVG 矢量');
    assert.ok(r.spec.wMm > 0 && r.spec.hMm > 0);
    const au = auditPoster(r.svg, r.spec, plan);
    assert.deepEqual(au.errs, [], t.id + ' 海报不过审：' + au.errs.join('；'));
    assert.equal(au.ok, true);
    // 文案要素都在
    assert.ok(r.svg.includes(plan.dateShort));
    assert.ok(r.svg.includes(plan.week));
    assert.ok(r.svg.includes(plan.timeLabel));
    assert.ok(r.svg.includes(plan.posterL1));
    assert.ok(r.svg.includes(plan.kind));
    assert.ok(r.svg.includes('余位'));
    // AI 标识
    assert.ok(r.svg.includes('AI 生成'));
    assert.ok(r.svg.includes('"aigc":true'));
    assert.ok(r.svg.includes('id="aigc-badge"'));
    // 无外链 / 无位图 / 无内嵌字体
    assert.equal(/<image\b|href="https?:|data:image|@font-face|url\(/i.test(r.svg), false);
    assert.ok(r.svg.length > 4000 && r.svg.length < 20000);
  }
  // 倍率放大只改宽高，走 viewBox 保持清晰
  const p = buildPlan(THEMES[0], []);
  for (const sc of [1, 2, 3]) {
    const r = renderPoster(p, { scale: sc });
    assert.ok(r.svg.includes(`width="${1080 * sc}"`));
    assert.ok(r.svg.includes(`height="${1350 * sc}"`));
    assert.equal(r.svg.includes('viewBox="0 0 1080 1350"'), true);
    assert.equal(auditPoster(r.svg, r.spec, p).ok, true);
  }
  // 满员时海报改成候补文案，仍过审
  const full = Array.from({ length: 10 }, (_, i) => ({ id: 'f' + i, name: '居民' + i, contact: '1370000' + String(1000 + i), session: i < 5 ? 's1' : 's2', status: 'signed' }));
  const pf = buildPlan(THEMES[0], full);
  const rf = renderPoster(pf);
  assert.equal(pf.left, 10);
  assert.ok(rf.svg.includes('余位 10 / 20'));
  const pz = buildPlan(THEMES[2], Array.from({ length: 12 }, (_, i) => ({ id: 'g' + i, name: '居民' + i, contact: '1370000' + String(2000 + i), session: 's1', status: 'signed' })));
  const rz = renderPoster(pz);
  assert.ok(rz.svg.includes('名额已满'));
  assert.equal(auditPoster(rz.svg, rz.spec, pz).ok, true);
});

test('A3-2 海报接口：换倍率出图、非法倍率 400、页面内嵌 SVG 与规格', async () => {
  await reset();
  const s = await state();
  assert.ok(s.poster.svg.includes('viewBox="0 0 1080 1350"'));
  assert.equal(s.poster.audit.ok, true);
  assert.equal(s.posterSize.w, 1080);
  const r2 = await API('POST', '/api/poster', { scale: 2 });
  assert.equal(r2.status, 200);
  assert.ok(r2.json.svg.includes('width="2160"'));
  assert.ok(r2.json.svg.includes('height="2700"'));
  assert.equal(r2.json.audit.ok, true);
  const r3 = await API('POST', '/api/poster', { scale: 3 });
  assert.ok(r3.json.svg.includes('width="3240"'));
  const r4 = await API('POST', '/api/poster', { scale: 4 });
  assert.equal(r4.status, 400);
  const r5 = await API('POST', '/api/poster', { scale: 'x' });
  assert.equal(r5.status, 400);
  // 余位随报名变化
  await API('POST', '/api/signup', { name: '看海报的', contact: '13500001234', session: 's1' });
  const s2 = await state();
  assert.ok(s2.poster.svg.includes('余位 16 / 20')); // 20 - 4
  await reset();
});

/* ===================== 验收 4：说明完整 ===================== */
test('A4 README 与 docs 说明齐全：四项验收 + 启动步骤 + 现场 5 分钟', () => {
  const rm = read('README.md');
  for (const k of ['策划案', '报名', '提醒', '海报', '小结', '时间', '地点', '人员', '物料', '预算', '只用于本活动', '脱敏', 'AI 生成', 'Kimi-K2.7-code', 'MIT', 'Node.js ≥ 18', 'node backend/server.mjs', '127.0.0.1:8787', '5 分钟']) {
    assert.ok(rm.includes(k), 'README 缺：' + k);
  }
  const doc = read('docs/活动策划与报名说明.md');
  for (const k of ['摄影漫步', '写生', '口述史', '老街的窗', '一巷一景', '老街坊', '称呼', '联系方式', '场次', '用途声明', '脱敏', 'ics', '1080', '1350', '4:5', 'AI 生成', '一页小结', '/api/theme', '/api/signup', '/api/remind', '/api/poster', '/api/csv', '/api/summary']) {
    assert.ok(doc.includes(k), 'docs 缺：' + k);
  }
  const pkg = JSON.parse(rootFile('package.json'));
  assert.equal(pkg.name, 'saig-24-culture-event');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.scripts.test, 'node --test backend/test/acceptance.test.mjs');
  assert.equal(pkg.scripts.start, 'node backend/server.mjs');
  assert.ok(String(pkg.engines.node).includes('18'));
  // 目录结构：frontend/ 与 backend/ 分开，各自有 package.json，后端不引用前端文件
  const fe = JSON.parse(front('package.json'));
  const be = JSON.parse(src('package.json'));
  assert.equal(fe.name, 'saig-24-culture-event-frontend');
  assert.equal(be.name, 'saig-24-culture-event-backend');
  assert.ok(fs.existsSync(path.join(CODE, 'frontend', 'index.html')));
  assert.ok(fs.existsSync(path.join(BK, 'server.mjs')));
  assert.ok(fs.existsSync(path.join(BK, 'lib', 'planner.mjs')));
  assert.equal(fs.existsSync(path.join(CODE, 'public')), false);
});

/* ===================== 红线：报名信息只用于本活动 ===================== */
test('B1 红线自查：只收三项、用途声明固定、所有响应脱敏、导出无完整号码、无第三方外链', async () => {
  // 用途声明字面
  assert.ok(PURPOSE.includes('只用于本场活动'));
  assert.ok(PURPOSE.includes('不用于其他用途'));
  assert.ok(PURPOSE.includes('不做二次推送'));
  assert.ok(PURPOSE.includes('不提供给第三方'));
  assert.ok(PURPOSE.includes('30 天后删除'));
  // 报名表只收三项，不收身份证 / 住址 / 年龄
  assert.deepEqual(FORM.collects, ['称呼', '联系方式', '场次']);
  assert.deepEqual(FORM.fields.map((f) => f.key), ['name', 'contact', 'session']);
  assert.ok(MASK_NOTE.includes('脱敏'));
  // 脱敏规则
  assert.equal(maskContact('13800000001'), '138****0001');
  assert.equal(maskContact('lin@example.com'), 'li***@example.com');
  assert.equal(maskContact('whatever'), '已留联系方式');
  // 源码层面：没有把完整号码放进对外响应 / 没有第三方推送地址
  const srv = src('server.mjs');
  assert.ok(srv.includes('function maskRow'));
  assert.ok(srv.includes('maskContact(r.contact)'));
  assert.equal(/https?:\/\/(?!127\.0\.0\.1|localhost|www\.w3\.org)/.test(srv), false);
  assert.equal(/weixin\.qq\.com|qyapi\.weixin|dingtalk|feishu|pushplus|serverchan|smtp/i.test(srv), false);
  const pl = src('lib/planner.mjs');
  assert.equal(/https?:\/\/(?!127\.0\.0\.1|localhost|www\.w3\.org)/.test(pl), false);
  // 接口层：state / signup / csv / summary 里没有完整号码
  await reset();
  await API('POST', '/api/signup', { name: '红线测试', contact: '13512349876', session: 's1' });
  const s = await state();
  const dump = JSON.stringify(s);
  assert.equal(dump.includes('13512349876'), false);
  assert.equal(dump.includes('13800000001'), false);
  assert.equal(dump.includes('13900000003'), false);
  assert.equal(dump.includes('lin@example.com'), false);
  const csv = await API('POST', '/api/csv', {});
  assert.equal(csv.json.text.includes('13512349876'), false);
  assert.equal(csv.json.text.includes('13800000001'), false);
  // 接口只认三项：多传的字段被忽略，不落库
  const r = await API('POST', '/api/signup', { name: '多传字段', contact: '13722223333', session: 's2', idcard: '420102199001011234', address: '某街 1 号', age: 30 });
  assert.equal(r.status, 200);
  const dbTxt = fs.readFileSync(dbFile, 'utf8');
  assert.equal(dbTxt.includes('420102199001011234'), false);
  assert.equal(dbTxt.includes('某街 1 号'), false);
  assert.equal(JSON.stringify(r.json).includes('420102199001011234'), false);
  // 提醒文案不带任何推广 / 二次利用的措辞
  const rem = await API('POST', '/api/remind', { id: r.json.row.id });
  assert.ok(rem.json.reminders[0].text.includes('来不了请提前告知'));
  assert.equal(/优惠|折扣|转发|集赞|抽奖/.test(rem.json.reminders[0].text), false);
  await reset();
});

/* ===================== 接口契约与并发 ===================== */
test('B2 接口契约：health / state / theme / 坏请求 / 404 / reset / 并发报名', async () => {
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.ok, true);
  assert.equal(h.json.title, '24 活动策划');
  assert.equal(h.json.mode, 'template');
  await reset();
  let s = await state();
  for (const k of ['today', 'org', 'site', 'aigcLabel', 'purpose', 'maskNote', 'theme', 'builtin', 'themes', 'posterSize', 'plan', 'poster', 'promoText', 'form', 'signups', 'signupTotal', 'activeTotal', 'attended', 'reminders', 'reminderTotal', 'summary', 'log', 'seq']) {
    assert.ok(k in s, 'state 缺 ' + k);
  }
  assert.equal(s.themes.length, 3);
  // 换主题：写生
  const t1 = await API('POST', '/api/theme', { name: '一巷一景' });
  assert.equal(t1.status, 200);
  assert.equal(t1.json.kind, '写生');
  s = await state();
  assert.equal(s.plan.name, '一巷一景 · 黎黄陂路老街写生');
  assert.equal(s.plan.budget.total, 1599);
  assert.equal(s.builtin, true);
  // 同名 unchanged
  const t2 = await API('POST', '/api/theme', { name: '一巷一景' });
  assert.equal(t2.json.unchanged, true);
  // 自定主题
  const t3 = await API('POST', '/api/theme', { name: '老街灯谜会' });
  assert.equal(t3.json.custom, true);
  s = await state();
  assert.equal(s.plan.name, '老街灯谜会');
  assert.equal(s.builtin, false);
  // 非法主题
  assert.equal((await API('POST', '/api/theme', { name: '' })).status, 400);
  assert.equal((await API('POST', '/api/theme', { name: '一'.repeat(21) })).status, 400);
  assert.equal((await API('POST', '/api/theme', { name: '<script>' })).status, 400);
  assert.equal((await API('POST', '/api/theme', { name: 123 })).status, 400);
  // 切回摄影漫步
  assert.equal((await API('POST', '/api/theme', { name: 'photowalk' })).json.ok, true);
  // 坏请求
  assert.equal((await API('POST', '/api/signup', {}, '{bad')).status, 400);
  assert.equal((await API('POST', '/api/signup')).status, 400);
  assert.equal((await API('POST', '/api/attend', { id: 'nope' })).status, 404);
  assert.equal((await API('POST', '/api/cancel', { id: 'nope' })).status, 404);
  assert.equal((await API('POST', '/api/remind', { id: 'nope' })).status, 404);
  assert.equal((await API('POST', '/api/ics', { id: 'nope' })).status, 404);
  assert.equal((await API('GET', '/api/nope')).status, 404);
  assert.equal((await API('DELETE', '/api/nope')).status, 404);
  assert.equal((await API('POST', '/api/nope', {})).status, 404);
  assert.equal((await API('DELETE', '/')).status, 405);
  // 并发 3 条报名：编号连续、不丢单
  await reset();
  const rs = await Promise.all([
    API('POST', '/api/signup', { name: '并发甲', contact: '13100000001', session: 's1' }),
    API('POST', '/api/signup', { name: '并发乙', contact: '13100000002', session: 's1' }),
    API('POST', '/api/signup', { name: '并发丙', contact: '13100000003', session: 's2' }),
  ]);
  assert.ok(rs.every((x) => x.status === 200));
  const ids = rs.map((x) => x.json.row.id).sort();
  assert.deepEqual(ids, ['r04', 'r05', 'r06']);
  s = await state();
  assert.equal(s.signups.length, 6);
  assert.equal(s.seq, 6);
  assert.equal(s.reminders.length, 6);
  // 并发重复报名：同一人同场只进一条
  const dup = await Promise.all([
    API('POST', '/api/signup', { name: '并发丁', contact: '13100000004', session: 's2' }),
    API('POST', '/api/signup', { name: '并发丁', contact: '13100000004', session: 's2' }),
  ]);
  assert.deepEqual(dup.map((x) => x.status).sort(), [200, 409]);
  s = await state();
  assert.equal(s.signups.filter((x) => x.contact === '131****0004').length, 1);
  // 并发签到 + 取消不互相踩
  const ca = await Promise.all([API('POST', '/api/attend', { id: 'r04' }), API('POST', '/api/cancel', { id: 'r05' })]);
  assert.ok(ca.every((x) => x.status === 200));
  // reset 复位
  const z = await reset();
  assert.equal(z.status, 200);
  s = await state();
  assert.equal(s.signups.length, 3);
  assert.equal(s.summary, null);
  assert.equal(s.seq, 3);
});

/* ===================== 前端契约 ===================== */
test('B3 前端：playbill 节目单结构、关键节点齐全、手机端适配、无外链资源', async () => {
  const html = front('index.html');
  const ids = ['statusline', 'modeTxt', 'btnMain', 'bill', 'billKind', 'dateBig', 'weekTxt', 'timeTxt', 'feeTxt', 'billTitle', 'billL2', 'billSub', 'placeTxt', 'meetTxt', 'themeInput', 'btnTheme', 'themeChips', 'plan', 'pTime', 'pPlace', 'pStaff', 'pMat', 'pBudget', 'sched', 'promoSlogan', 'promoBody', 'promoShort', 'btnCopyPromo', 'sign', 'signHint', 'seatTxt', 'purposeTxt', 'formName', 'formContact', 'btnSignup', 'sessHint', 'sessPick', 'rosterN', 'btnRemindAll', 'btnCsv', 'rosterBody', 'maskNote', 'remN', 'remList', 'posterBox', 'posterSpec', 'posterAudit', 'btnSvg1', 'btnSvg2', 'btnSvg3', 'sumN', 'btnSummary', 'sumBox', 'logList', 'toast'];
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), '页面缺 id：' + id);
  assert.ok(html.includes('文化活动策划和报名助手'));
  assert.ok(html.includes('@media (max-width:640px)'));
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('只用于本场活动') || html.includes('用途声明'));
  assert.ok(html.includes('AI 生成'));
  assert.ok(html.includes('spine'));
  // 无外链、无位图、无外链脚本、无外链字体
  assert.equal(/<img\b|<script[^>]+src=|@font-face|@import|<link[^>]+href="https?:/i.test(html), false);
  assert.equal(/https?:\/\/(?!127\.0\.0\.1|localhost|www\.w3\.org)/.test(html), false);
  // 内联脚本语法自检：括号/引号不配平会在浏览器里静默失败，这里做一次抓取
  const m = html.match(/<script>([\s\S]*)<\/script>/);
  assert.ok(m && m[1].length > 4000, '没抓到内联脚本');
  assert.ok(m[1].includes("api('/api/state')") || m[1].includes('api("/api/state")'));
  for (const fn of ['renderBill', 'renderPlan', 'renderSign', 'renderRoster', 'renderRems', 'renderPoster', 'renderSummary', 'doSignup', 'remindAll', 'exportCsv', 'makeSummary', 'posterDownload', 'copyForm']) {
    assert.ok(m[1].includes('function ' + fn), '脚本缺函数 ' + fn);
  }
  // 页面能打开
  const home = await API('GET', '/');
  assert.equal(home.status, 200);
  assert.ok(home.text.includes('文化活动策划和报名助手'));
  const css = await API('GET', '/index.html');
  assert.equal(css.status, 200);
  // 源码包下载：页面有下载链接（经 /api/source.zip 通道，避开网关对静态 .zip 的拦截），GET 得到真实 zip（PK 头）
  assert.ok(html.includes('saig-24-culture-event-source.zip'));
  assert.ok(html.includes('/api/source.zip'));
  const zip = await reqRaw(port, 'GET', '/api/source.zip');
  assert.equal(zip.status, 200);
  assert.equal(zip.headers['content-type'], 'application/zip');
  assert.ok(String(zip.headers['content-disposition']).includes('saig-24-culture-event-source.zip'));
  assert.equal(zip.buf.subarray(0, 2).toString('latin1'), 'PK');
  assert.ok(zip.buf.length > 50000);
});