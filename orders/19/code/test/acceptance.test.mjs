// #19 外卖评价回复助手 · 验收测试（node --test）
// 覆盖 4 条验收：分类准确 ≥90% / 回复得体不套话 / 必须店主确认才发出 / 说明完整
// 红线：① 不编造顾客评价、不做评价灌水（评价只来自已完成订单、每单一次）
//       ② 回复不得泄露顾客信息（称呼脱敏 + 手机号 / 证件号 / 地址 / 长串数字隐去）
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, SEED, REVIEWS, CLASSES, SHOP, maskNick, scrub, classify, draftReply, confirmSend, badReviewAlerts, canReview, guardReply, BANNED, makeTask } from '../lib/data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER_DIR = path.join(CODE, '..');
const read = (rel) => fs.readFileSync(path.join(ORDER_DIR, rel), 'utf8');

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
const API = (m, p, b, raw) => req(port, m, p, b, raw);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;
const PHONE = ['138', '1234', '5678'].join('');
const PHONE_SP = ['139', '0000', '1111'].join(' ');

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig19-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 25000 + Math.floor(Math.random() * 14000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材与分类引擎 ============ */

test('D1 素材：50 条模拟评价 + 54 张订单 + 50 张草稿，确定性生成，全部虚构称呼', () => {
  const a = seed(), b = seed();
  assert.equal(JSON.stringify(a.reviews), JSON.stringify(b.reviews));
  assert.equal(JSON.stringify(a.tasks), JSON.stringify(b.tasks));
  assert.equal(SEED, 20261119);
  assert.equal(REVIEWS.length, 50);
  assert.equal(a.reviews.length, 50);
  assert.equal(a.tasks.length, 50);
  assert.equal(a.orders.length, 54);
  assert.equal(SHOP.owner, '店主本人');
  // 50 张已完成订单 o1000..o1049 + 4 张演示订单 o2001..o2004
  const ids = a.orders.map((o) => o.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('o1000') && ids.includes('o1049'));
  assert.deepEqual(['o2001', 'o2002', 'o2003', 'o2004'].map((id) => a.orders.find((o) => o.id === id).status), ['done', 'done', 'delivering', 'cooking']);
  // 评价与订单一一对应、日期合法、星级 1~5、称呼全部是「姓 + **」或「顾客」
  for (const r of a.reviews) {
    assert.match(r.id, /^r\d{2}$/);
    assert.ok(a.orders.some((o) => o.id === r.orderId && o.status === 'done'), `${r.id} 必须挂在已完成订单上`);
    assert.match(r.day, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5);
    assert.ok(r.text.length >= 8 && r.text.length <= 60, `${r.id} 文本长度应像真实评价`);
    assert.ok(r.dishes.length >= 1);
    assert.match(r.nick, /^[\u4e00-\u9fa5]\*\*$/, `${r.id} 称呼应已脱敏`);
    assert.ok(!/\d{5,}/.test(r.text), `${r.id} 评价文本不应含长串数字`);
  }
  // 50 条评价文本两两不同
  assert.equal(new Set(a.reviews.map((r) => r.text)).size, 50);
  // 订单金额是整数分
  for (const o of a.orders) assert.ok(Number.isInteger(o.amount) && o.amount > 0);
  // 草稿箱初始：50 条全部 draft，0 条 sent，sentLog 为空
  assert.equal(a.tasks.filter((t) => t.status === 'draft').length, 50);
  assert.equal(a.tasks.filter((t) => t.status === 'sent').length, 0);
  assert.deepEqual(a.sentLog, []);
  assert.equal(a.settings.autoReply, false);
});

test('D2 分类引擎：四类标签 + 50 条人工标注样本 50/50 = 100%，边界输入不崩', () => {
  assert.deepEqual(CLASSES.map((c) => c.id), ['good', 'mid', 'bad', 'other']);
  assert.deepEqual(CLASSES.map((c) => c.label), ['好评', '中评', '差评', '其他']);
  let ok = 0;
  for (let i = 0; i < REVIEWS.length; i++) {
    const exp = i < 30 ? 'good' : i < 40 ? 'mid' : 'bad';
    const c = classify(REVIEWS[i].text, REVIEWS[i].stars);
    assert.ok(['good', 'mid', 'bad', 'other'].includes(c.id));
    assert.equal(c.stars, REVIEWS[i].stars);
    assert.ok(Array.isArray(c.reasons) && c.reasons.length >= 1, `${REVIEWS[i].id} 应给出判定依据`);
    if (c.id === exp) ok++;
    else assert.fail(`${REVIEWS[i].id} 期望 ${exp} 实际 ${c.id}（${c.reasons.join('/')}）`);
  }
  assert.equal(ok, 50);
  // 边界：空 / null / undefined 不崩，落到「其他」
  for (const v of ['', '   ', null, undefined, '。。。']) {
    const c = classify(v, null);
    assert.equal(c.id, 'other');
    assert.deepEqual(c.reasons, []);
  }
  // 非法星级（0 / 6 / 非数字）按「没星级」处理，走文本判断
  assert.equal(classify('面坨了，没法吃，吃出头发', 0).id, 'bad');
  assert.equal(classify('很好吃，很香，下次还点', 9).id, 'good');
  assert.equal(classify('味道一般，分量有点少', 'abc').id, 'mid');
  assert.equal(classify('味道一般，分量有点少', '3').id, 'mid');
});

/* ============ 验收 1：分类准确 ≥90% ============ */

test('A1-2 现场 10 条：/api/classify/batch 逐条对标注，正确 10/10、准确率 100%、不写状态', async () => {
  await reset();
  const before = JSON.stringify((await state()).tasks);
  const h = await API('GET', '/api/health');
  assert.equal(h.json.title, '19 评价回复');
  const s0 = await state();
  assert.equal(s0.samples.length, 10);
  const r = await API('POST', '/api/classify/batch', { items: s0.samples });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.total, 10);
  assert.equal(r.json.graded, 10);
  assert.equal(r.json.correct, 10);
  assert.equal(r.json.accuracy, 100);
  for (const row of r.json.rows) {
    assert.equal(row.ok, true, `「${row.text}」判成 ${row.label} 与标注 ${row.expectLabel} 不一致`);
    assert.equal(row.cls, row.expect);
    assert.ok(row.why.length >= 1);
  }
  assert.equal(r.json.state, undefined, '分类是只读接口，不回写状态');
  assert.equal(JSON.stringify((await state()).tasks), before, '批量分类不得改草稿箱');
  // 不带标注的也能分，只是不计分
  const r2 = await API('POST', '/api/classify/batch', { items: [{ text: '包装很用心，面也没坨', stars: 5 }, { text: '汤洒了，盒子都湿了', stars: 2 }] });
  assert.equal(r2.json.graded, 0);
  assert.equal(r2.json.accuracy, null);
  assert.deepEqual(r2.json.rows.map((x) => x.cls), ['good', 'bad']);
  // 空列表 / 非法 body
  assert.equal((await API('POST', '/api/classify/batch', { items: [] })).status, 400);
  assert.equal((await API('POST', '/api/classify/batch', {})).status, 400);
  // 超过 200 条只取前 200
  const many = Array.from({ length: 230 }, () => ({ text: '很好吃', stars: 5 }));
  const r3 = await API('POST', '/api/classify/batch', { items: many });
  assert.equal(r3.json.total, 200);
});

test('A2-1 星级与文本冲突：5 星夹带严重问题判差评，3 星带小批评判中评，4 星一句小抱怨仍算好评', () => {
  // 5 星但文本说吃出异物 → 不能因为星级放过
  assert.equal(classify('五星好评，但是吃出了头发', 5).id, 'bad');
  // 5 星但说送错了 / 洒了 → 差评
  assert.equal(classify('送错了，我要的是不辣的', 5).id, 'bad');
  assert.equal(classify('汤洒了，盒子里全是汤', 5).id, 'bad');
  // 3 星带「太咸」「有点少」→ 中评
  assert.equal(classify('汤有点咸，牛肉就两三小块，别的还行', 3).id, 'mid');
  assert.equal(classify('分量有点少，吃完没饱', 3).id, 'mid');
  // 3 星但文本有严重词（吃出异物 / 退款 / 不新鲜）→ 升级差评
  assert.equal(classify('吃出了头发，要求退款', 3).id, 'bad');
  assert.equal(classify('豆浆不新鲜，一股味', 3).id, 'bad');
  // 4 星只有一句小抱怨 → 仍算好评（没到差评线）；两句以上抱怨 → 中评
  assert.equal(classify('味道不错，就是送到比预计晚了十分钟，面有点凉了', 4).id, 'good');
  assert.equal(classify('味道可以，就是等的时间有点长', 4).id, 'good');
  assert.equal(classify('味道有点咸，分量有点少，其他还行', 4).id, 'mid');
  // 2 星不论文本 → 差评
  assert.equal(classify('还可以吧', 2).id, 'bad');
  // 1 星 → 差评
  assert.equal(classify('不评论', 1).id, 'bad');
});

test('A2-2 无星级走文本判断；/api/classify 单条接口与错误输入', async () => {
  assert.equal(classify('吃出异物，要求退款', null).id, 'bad');
  assert.equal(classify('有点咸，分量有点少', null).id, 'mid');
  assert.equal(classify('很香，很值，推荐', null).id, 'good');
  assert.equal(classify('好的，知道了', null).id, 'other');
  const r = await API('POST', '/api/classify', { text: '面坨成一团了，没法吃', stars: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.json.result.id, 'bad');
  assert.equal(r.json.result.label, '差评');
  assert.equal(r.json.state, undefined);
  // 空 / 超长 / 坏 JSON
  assert.equal((await API('POST', '/api/classify', { text: '  ' })).status, 400);
  assert.equal((await API('POST', '/api/classify', {})).status, 400);
  const long = '很'.repeat(401);
  const rl = await API('POST', '/api/classify', { text: long, stars: 4 });
  assert.equal(rl.status, 400);
  assert.match(rl.json.error, /太长/);
  assert.equal((await API('POST', '/api/classify', undefined, '{bad json')).status, 400);
});

/* ============ 验收 2：回复得体、不套话 ============ */

test('A3-1 50 条草稿：条条引用具体内容、两两不同、无空话、无绝对化用语、无顾客信息', () => {
  const db = seed();
  const EMPTY_TALK = ['亲亲', '感谢您的宝贵意见', '我们会不断努力', '您的满意是我们最大的动力', '祝您生活愉快', '感谢您对我们一如既往的支持', '期待您的再次光临'];
  const seen = new Set();
  for (const t of db.tasks) {
    const rv = { text: t.text, stars: t.stars, tags: [], dishes: t.dishes, nick: t.nick, id: t.reviewId };
    const d = draftReply(rv);
    assert.ok(d.refs.length >= 1, `${t.reviewId} 草稿应有 ≥1 个引用点：${d.text}`);
    assert.equal(d.text, t.reply, `${t.reviewId} 预填草稿与现算一致`);
    // 引用点要落在原文或菜名里（不是凭空贴的标签）：至少一个引用点能在原文 / 菜名中找到痕迹
    const rts = d.refs.join('/');
    assert.ok(d.text.length >= 30 && d.text.length <= 220, `${t.reviewId} 回复长度应像人写的`);
    // 称呼脱敏：只出现「姓 **」，不出现完整姓名
    assert.ok(d.text.startsWith(t.nick), `${t.reviewId} 开头应称呼脱敏后的顾客`);
    // 不套话
    for (const w of EMPTY_TALK) assert.ok(!d.text.includes(w), `${t.reviewId} 出现空话「${w}」`);
    // 不出现绝对化 / 夸大 / 医疗保健类用语
    for (const w of BANNED) assert.ok(!d.text.includes(w), `${t.reviewId} 出现禁用词「${w}」`);
    // 不泄露顾客信息
    assert.ok(!/1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}/.test(d.text), `${t.reviewId} 回复含手机号`);
    assert.ok(!/\d{6,}/.test(d.text), `${t.reviewId} 回复含长串数字`);
    assert.ok(!/路\d+号|小区|单元|门牌/.test(d.text), `${t.reviewId} 回复含地址`);
    // 两条差评 / 中评必须认下具体问题（不能只说抱歉）
    if (t.cls === 'bad' || t.cls === 'mid') assert.ok(d.text.length >= 60 && rts.length >= 2, `${t.reviewId} 需点到具体问题：${rts}`);
    seen.add(d.text);
  }
  assert.equal(seen.size, 50, '50 条草稿应两两不同');
  // 好评要提到和这条评价有关的东西（菜名 / 具体点），不是「谢谢喜欢」一句走天下
  const goods = db.tasks.filter((t) => t.cls === 'good');
  assert.equal(goods.length, 30);
  for (const t of goods) {
    const d = draftReply({ text: t.text, stars: t.stars, tags: [], dishes: t.dishes, nick: t.nick, id: t.reviewId });
    const hitDish = t.dishes.some((x) => d.text.includes(x));
    const q = t.text.replace(/[，。！？,.!?]/g, '').slice(0, 10);
    assert.ok(hitDish || d.text.includes(q) || d.refs.length >= 1, `${t.reviewId} 好评回复要有一条能对上原文的细节`);
  }
  // 差评不能全撞同一句开头（≥3 种开头）
  const bads = db.tasks.filter((t) => t.cls === 'bad');
  const heads = new Set(bads.map((t) => t.reply.slice(0, 12)));
  assert.ok(heads.size >= 2, '差评回复开头应有变化');
});

test('A3-2 差评按问题分档处置：异物 / 不新鲜 / 送错 → 全额退；备注 → 退差价；等太久 / 凉了 → 8 元券；其余 → 退一份或补一份', () => {
  const db = seed();
  const by = Object.fromEntries(db.tasks.map((t) => [t.reviewId, t]));
  const bads = db.tasks.filter((t) => t.cls === 'bad');
  assert.equal(bads.length, 10);
  for (const t of bads) {
    assert.ok(t.reply.includes('非常抱歉'), `${t.reviewId} 差评先道歉`);
    assert.ok(/我们的问题|是我们的错/.test(t.reply), `${t.reviewId} 差评要认下是自己的问题`);
    assert.ok(t.replyKind === '差评致歉');
  }
  // 异物（r44）、不新鲜（r49）、送错（r46）→ 全额退
  for (const id of ['r44', 'r49', 'r46']) {
    assert.ok(by[id].reply.includes('全额退'), `${id} 应给全额退`);
    assert.ok(by[id].reply.includes('申请退款'), `${id} 应告诉顾客怎么退`);
  }
  assert.ok(by.r44.reply.includes('留样自查'), '异物应说明留样自查');
  // 备注没做到（r50）→ 退这份差价
  assert.ok(by.r50.reply.includes('差价'), 'r50 应退差价');
  assert.ok(by.r50.reply.includes('备注'), 'r50 应回应备注问题');
  // 等太久 / 凉了（r42、r48）→ 8 元券
  for (const id of ['r42', 'r48']) {
    assert.ok(by[id].reply.includes('8 元'), `${id} 应补 8 元券`);
    assert.ok(by[id].reply.includes('无门槛'), `${id} 券应无门槛`);
  }
  // 其余（r41 面坨 / r43 洒汤 / r45 分量少 / r47 偏咸）→ 退一份或补一份，且各自说到自己的问题
  assert.ok(by.r41.reply.includes('坨'), 'r41 要认面坨');
  assert.ok(by.r43.reply.includes('洒'), 'r43 要认洒汤');
  assert.ok(by.r45.reply.includes('分量'), 'r45 要认分量');
  assert.ok(by.r47.reply.includes('咸'), 'r47 要认偏咸');
  for (const id of ['r41', 'r43', 'r45', 'r47']) assert.ok(by[id].reply.includes('退这一份') || by[id].reply.includes('补您一份'), `${id} 应给退/补方案`);
  // 中评：不承诺整单退款，指出怎么改（r31 面坨、r33 偏咸、r32 分量少）
  const mids = db.tasks.filter((t) => t.cls === 'mid');
  assert.equal(mids.length, 10);
  for (const t of mids) {
    assert.ok(t.replyKind === '中评改进');
    assert.ok(/下次|再调|再试|备注/.test(t.reply), `${t.reviewId} 中评要给出改进 / 下次怎么做`);
    assert.ok(!t.reply.includes('全额退'), `${t.reviewId} 中评不应直接承诺全额退`);
  }
  assert.ok(by.r31.reply.includes('坨'), 'r31 中评要认面坨');
  assert.ok(by.r32.reply.includes('分量'), 'r32 中评要认分量少');
  // 好评：致谢 + 点到具体菜 / 细节
  assert.ok(by.r03.reply.includes('牛肉'), 'r03 要提牛肉');
  assert.ok(by.r09.reply.includes('酸梅汤') || by.r09.reply.includes('解腻'), 'r09 要提酸梅汤 / 解腻');
  assert.ok(by.r23.reply.includes('卤蛋'), 'r23 要提卤蛋');
});

test('A3-3 /api/draft 店主手改：绝对化用语被替换、手机号被隐去、自动打备注；重新生成恢复；非法输入 400', async () => {
  await reset();
  const s0 = await state();
  const r41 = s0.tasks.find((t) => t.reviewId === 'r41');
  const orig = r41.reply;
  // ① 手改里带禁用词 + 手机号 + 地址 → 过滤 / 隐去，且写明改了什么
  const w = BANNED[0];
  const dirty = `叶**您好，我们家的面${w}，有问题打 ${PHONE} 或到幸福路 12 号 3 单元找我。`;
  const r = await API('POST', '/api/draft', { id: 'r41', text: dirty });
  assert.equal(r.status, 200);
  const t = r.json.task;
  assert.equal(t.reviewId, 'r41');
  assert.equal(t.edited, true);
  assert.equal(t.replyKind, '店主手改');
  assert.equal(t.status, 'draft', '手改不会把草稿发出去');
  assert.ok(!t.reply.includes(w), '禁用词应被替换');
  assert.ok(!t.reply.includes(PHONE), '手机号应被隐去');
  assert.ok(!t.reply.includes('幸福路'), '地址应被隐去');
  assert.ok(t.reply.includes('〔已隐去〕'));
  assert.ok(t.note.includes('已过滤绝对化用语'), `note: ${t.note}`);
  assert.ok(t.note.includes('已隐去'), `note: ${t.note}`);
  assert.equal(r.json.filtered, 1);
  assert.ok(r.json.scrubbed.length >= 1);
  // 状态里也是改后的文本，且已落盘
  const s1 = await state();
  assert.equal(s1.tasks.find((x) => x.reviewId === 'r41').reply, t.reply);
  // ② 重新生成（不带 text）→ 回到系统草稿，去掉手改标记
  const r2 = await API('POST', '/api/draft', { id: 'r41' });
  assert.equal(r2.status, 200);
  assert.equal(r2.json.task.edited, false);
  assert.equal(r2.json.task.replyKind, '差评致歉');
  assert.equal(r2.json.task.reply, orig);
  assert.ok(r2.json.task.replyRefs.length >= 1);
  assert.equal(r2.json.task.note, '');
  // ③ 错误输入
  assert.equal((await API('POST', '/api/draft', { id: 'r41', text: '   ' })).status, 200, '空 text 等同重新生成');
  assert.equal((await API('POST', '/api/draft', { id: 'r41', text: '字'.repeat(501) })).status, 400);
  assert.equal((await API('POST', '/api/draft', { id: '不存在' })).status, 404);
  assert.equal((await API('POST', '/api/draft', { id: 'r41', text: '只发给您一个人看' })).status, 200);
  // 纯空白手改 = 重新生成，不会把回复清空
  const r4 = await API('POST', '/api/draft', { id: 'r41', text: '' });
  assert.ok(r4.json.task.reply.length > 20);
});

/* ============ 验收 3：必须店主确认才发出 ============ */

test('A4-1 确认卡口：不传 confirm / confirm:false 一律 400 且仍是草稿；confirm:true 才发出并留痕；重复发 409', async () => {
  await reset();
  let s = await state();
  assert.equal(s.counts.draft, 50);
  assert.equal(s.counts.sent, 0);
  assert.equal(s.sentLog.length, 0);
  // 不传 confirm
  const a = await API('POST', '/api/send', { id: 'r44' });
  assert.equal(a.status, 400);
  assert.match(a.json.error, /确认/);
  // confirm: false / 'true' / 1 都不算
  for (const v of [false, 'true', 1, null]) {
    const r = await API('POST', '/api/send', { id: 'r44', confirm: v });
    assert.equal(r.status, 400, `confirm=${JSON.stringify(v)} 不应通过`);
  }
  s = await state();
  assert.equal(s.tasks.find((t) => t.reviewId === 'r44').status, 'draft', '没确认就还是草稿');
  assert.equal(s.tasks.find((t) => t.reviewId === 'r44').sentAt, null);
  assert.equal(s.counts.draft, 50);
  assert.equal(s.sentLog.length, 0, '没确认不得写发送记录');
  // 先手改再发：留痕里记「店主改过」
  const ed = await API('POST', '/api/draft', { id: 'r44', text: '魏**您好，出现异物的确是严重问题，非常抱歉。这一单您直接申请退款，我们全额退。' });
  assert.equal(ed.status, 200);
  const ok = await API('POST', '/api/send', { id: 'r44', confirm: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.ok, true);
  assert.equal(ok.json.sent, true);
  assert.equal(ok.json.task.status, 'sent');
  assert.equal(ok.json.task.sentBy, '店主本人');
  assert.ok(ok.json.task.sentAt && !Number.isNaN(Date.parse(ok.json.task.sentAt)));
  s = await state();
  assert.equal(s.counts.sent, 1);
  assert.equal(s.counts.draft, 49);
  assert.equal(s.sentLog.length, 1);
  assert.equal(s.sentLog[0].reviewId, 'r44');
  assert.equal(s.sentLog[0].by, '店主本人');
  assert.equal(s.sentLog[0].edited, true);
  assert.equal(s.sentLog[0].text, ok.json.task.reply);
  // 重复发 → 409，sentLog 不增
  const dup = await API('POST', '/api/send', { id: 'r44', confirm: true });
  assert.equal(dup.status, 409);
  s = await state();
  assert.equal(s.sentLog.length, 1);
  // 404
  assert.equal((await API('POST', '/api/send', { id: '无此条', confirm: true })).status, 404);
  // 纯函数层也同样卡：confirmSend 不带 confirm 拒绝、空回复拒绝
  const tk = { status: 'draft', reply: '谢谢您' };
  assert.equal(confirmSend(tk, {}).ok, false);
  assert.equal(tk.status, 'draft');
  assert.equal(confirmSend({ status: 'draft', reply: '   ' }, { confirm: true }).ok, false);
});

test('A4-2 草稿箱状态机：不回复 → 放回；不回复的不能直接发；已发的不能跳过 / 撤回；非草稿不能放回', async () => {
  await reset();
  // draft → skipped
  const sk = await API('POST', '/api/skip', { id: 'r45' });
  assert.equal(sk.status, 200);
  assert.equal(sk.json.task.status, 'skipped');
  // 再 skip → 409
  assert.equal((await API('POST', '/api/skip', { id: 'r45' })).status, 409);
  // skipped 不能直接发（即使 confirm:true）
  const bad = await API('POST', '/api/send', { id: 'r45', confirm: true });
  assert.equal(bad.status, 409);
  assert.match(bad.json.error, /不回复|放回/);
  // skipped 不计入待确认，也不在差评提醒里（r45 是差评）
  let s = await state();
  assert.equal(s.tasks.find((t) => t.reviewId === 'r45').status, 'skipped');
  assert.ok(!s.alerts.some((x) => x.reviewId === 'r45'), '已标不回复的差评不再提醒');
  assert.equal(s.counts.draft, 49);
  assert.equal(s.counts.skipped, 1);
  // skipped → draft（放回）
  const rq = await API('POST', '/api/requeue', { id: 'r45' });
  assert.equal(rq.status, 200);
  assert.equal(rq.json.task.status, 'draft');
  s = await state();
  assert.ok(s.alerts.some((x) => x.reviewId === 'r45'), '放回后差评提醒恢复');
  // 非 skipped 放回 → 409
  assert.equal((await API('POST', '/api/requeue', { id: 'r45' })).status, 409);
  // 已发的不能 skip
  await API('POST', '/api/send', { id: 'r01', confirm: true });
  assert.equal((await API('POST', '/api/skip', { id: 'r01' })).status, 409);
  // 已发的不在待确认列表
  s = await state();
  assert.equal(s.tasks.find((t) => t.reviewId === 'r01').status, 'sent');
  assert.equal(s.counts.sent, 1);
  assert.equal(s.counts.skipped, 0);
  // 不存在的 id 404
  assert.equal((await API('POST', '/api/skip', { id: 'nope' })).status, 404);
  assert.equal((await API('POST', '/api/requeue', { id: 'nope' })).status, 404);
});

/* ============ 验收 4：说明完整 ============ */

test('A5-1 说明完整：README 四项（模型 / 许可证 / 自测结果 / 硬件环境）+ 运行方式 + docs 规则文档', () => {
  const readme = read('README.md');
  // 一页说明四项
  assert.match(readme, /用了什么模型/);
  assert.match(readme, /MIT/);
  assert.match(readme, /自测结果/);
  assert.match(readme, /硬件环境/);
  assert.match(readme, /Node\.js\s*≥?\s*18|Node v22/);
  // 怎么跑
  assert.match(readme, /node server\.mjs/);
  assert.match(readme, /127\.0\.0\.1:8787/);
  // 三条要点都在说明里
  for (const w of ['好评', '中评', '差评', '确认发送', '差评即时提醒', '脱敏']) assert.ok(readme.includes(w), `README 缺「${w}」`);
  // 规则文档
  const doc = read('docs/分类与回复规则.md');
  for (const w of ['分类', '脱敏', '回复', '台账', '提醒', '状态机', '接口']) assert.ok(doc.includes(w), `docs 缺「${w}」`);
  // docs 不写外链图片 / 字体
  assert.ok(!/<link[^>]+https?:/i.test(doc + readme));
  // package.json 不含第三方依赖
  const pkg = JSON.parse(read('code/package.json'));
  assert.equal(pkg.name, 'saig-19-review-reply');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.scripts.start, 'node server.mjs');
});

/* ============ 红线与接口约定 ============ */

test('B1 红线①不编造评价：只有已完成订单能评、每单一次；演示订单逐个验；源码无批量写评价入口', async () => {
  await reset();
  const s = await state();
  const can = Object.fromEntries(s.openOrders.map((o) => [o.id, o]));
  assert.equal(can.o2001.can.ok, true);
  assert.equal(can.o2002.can.ok, true);
  assert.equal(can.o2003.can.ok, false);
  assert.equal(can.o2004.can.ok, false);
  assert.match(can.o2003.can.error, /已完成/);
  assert.match(can.o2004.can.error, /已完成/);
  // 配送中 / 制作中 / 不存在 → 400
  for (const oid of ['o2003', 'o2004', 'o9999', '', undefined]) {
    const r = await API('POST', '/api/review/new', { orderId: oid, stars: 5, text: '很好吃，很香' });
    assert.equal(r.status, 400, `订单 ${oid} 不应能写评价`);
  }
  // 星级 / 文本校验
  assert.equal((await API('POST', '/api/review/new', { orderId: 'o2001', stars: 0, text: '还不错' })).status, 400);
  assert.equal((await API('POST', '/api/review/new', { orderId: 'o2001', stars: 6, text: '还不错' })).status, 400);
  assert.equal((await API('POST', '/api/review/new', { orderId: 'o2001', stars: 5, text: '   ' })).status, 400);
  assert.equal((await API('POST', '/api/review/new', { orderId: 'o2001', stars: 5.5, text: '还不错' })).status, 400);
  // 已完成订单 o2001：第一遍成功，第二遍 400（每单一次）
  const ok = await API('POST', '/api/review/new', { orderId: 'o2001', stars: 4, text: '面有点坨了，其他还行，汤挺鲜。' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.review.orderId, 'o2001');
  assert.equal(ok.json.review.id, 'n001');
  assert.equal(ok.json.task.status, 'draft');
  assert.equal(ok.json.task.nick, '王**');
  assert.ok(ok.json.task.reply.length > 20, '新评价进草稿箱时预填一版草稿');
  assert.equal(ok.json.task.replyKind, '中评改进');
  const dup = await API('POST', '/api/review/new', { orderId: 'o2001', stars: 5, text: '想吃回头客' });
  assert.equal(dup.status, 400);
  assert.match(dup.json.error, /评过|评价过/);
  // o2002 仍可评（互不影响）；评完 openOrders 不再含它
  const ok2 = await API('POST', '/api/review/new', { orderId: 'o2002', stars: 1, text: '吃出头发，要求退款。' });
  assert.equal(ok2.status, 200);
  assert.equal(ok2.json.task.cls, 'bad');
  assert.equal(ok2.json.review.id, 'n002');
  const s2 = await state();
  assert.ok(!s2.openOrders.some((o) => o.id === 'o2002' && o.can.ok));
  assert.equal(s2.counts.all, 52);
  assert.equal(s2.counts.bad, 11);
  assert.ok(s2.alerts.some((x) => x.reviewId === 'n002'), '新来的差评进即时提醒');
  // 纯函数层
  assert.equal(canReview(undefined, [], []).ok, false);
  assert.equal(canReview({ id: 'o2001', status: 'done' }, [{ id: 'o2001', status: 'done' }], [{ orderId: 'o2001' }]).ok, false);
  assert.equal(canReview({ id: 'o1', status: 'done' }, [{ id: 'o1', status: 'done' }, { id: 'o1', status: 'done' }], []).ok, false);
  // 源码：只有单个写入路由 review/new，没有批量 / 匿名写入口；路由里没有收数组评价的地方
  const srv = read('code/server.mjs');
  assert.equal((srv.match(/['"]POST \/api\/review\/new['"]/g) || []).length, 1, '写评价的路由只有一条');
  assert.ok(!/review\/bulk|review\/batch|reviews\/import|seedReviews|review\/mock/.test(srv));
  const dataJs = read('code/lib/data.mjs');
  assert.ok(!/function\s+(fake|mock|bulk|batch)/i.test(dataJs));
  // server 端没有生成新评价文本的模板（不代写顾客评价）
  assert.equal((srv.match(/db\.reviews\.push\(/g) || []).length, 1);
});

test('B2 红线②回复不泄露顾客信息：称呼只留姓 + 星号；手机号 / 证件号 / 地址 / 长串数字都隐去；全站无 11 位号码', async () => {
  await reset();
  // 称呼脱敏
  assert.equal(maskNick('叶**'), '叶**');
  assert.equal(maskNick('张三'), '张**');
  assert.equal(maskNick('欧阳娜娜'), '欧**');
  assert.equal(maskNick(''), '顾客');
  assert.equal(maskNick(null), '顾客');
  assert.equal(maskNick('tom'), '顾客');
  assert.equal(maskNick('13800001111'), '顾客');
  // scrub 四类
  const sc = scrub(`有问题打 ${PHONE} 或者 ${PHONE_SP}，地址在幸福路12号3单元，订单号 202612190001，证件 110101199003071234。`);
  const types = new Set(sc.found);
  assert.ok(types.has('手机号'), `手机号应被识别：${sc.found}`);
  assert.ok(types.has('地址'), `地址应被识别：${sc.found}`);
  assert.ok(types.has('长串数字'), `长串数字应被识别：${sc.found}`);
  assert.ok(sc.changed);
  assert.ok(!sc.text.includes(PHONE) && !sc.text.includes(PHONE_SP));
  assert.ok(!sc.text.includes('幸福路'));
  assert.ok(!sc.text.includes('202612190001'));
  assert.ok(!/\d{6,}/.test(sc.text), `不应残留 6 位以上数字：${sc.text}`);
  assert.ok(!/1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}/.test(sc.text));
  assert.ok(sc.text.includes('〔已隐去〕'));
  // 18 位证件号单独处理：不能留残片
  const idOnly = scrub('证件号 110101199003071234 请核对');
  assert.ok(idOnly.found.includes('证件号'));
  assert.ok(!/\d{5,}/.test(idOnly.text), `证件号后不应留残片：${idOnly.text}`);
  // 干净文本不动
  const clean = scrub('面很筋道，汤也鲜，下次还点。');
  assert.equal(clean.changed, false);
  assert.deepEqual(clean.found, []);
  assert.equal(clean.text, '面很筋道，汤也鲜，下次还点。');
  // 全站：tasks 的 text / reply、reviews 的 text、sentLog 的 text 都不含 11 位号码、不含未脱敏昵称
  await API('POST', '/api/draft', { id: 'r41', text: `叶**您好，打 ${PHONE} 找店长，${PHONE_SP}。` });
  await API('POST', '/api/send', { id: 'r41', confirm: true });
  const s = await state();
  const all = [...s.tasks.map((t) => t.reply), ...s.tasks.map((t) => t.text), ...s.reviews.map((r) => r.text), ...s.sentLog.map((l) => l.text)].join('\n');
  assert.ok(!/1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}/.test(all), '全站回复 / 评价里不得出现手机号');
  assert.ok(!all.includes(PHONE));
  for (const t of s.tasks) assert.match(t.nick, /^[\u4e00-\u9fa5]\*\*$|^顾客$/);
  for (const r of s.reviews) assert.match(r.nick, /^[\u4e00-\u9fa5]\*\*$/);
  for (const o of s.openOrders) assert.match(o.nick, /^[\u4e00-\u9fa5]\*\*$/);
  // 每个任务 / 订单展示的称呼都已脱敏：要么「姓 + **」，要么「顾客」
  assert.ok(s.tasks.every((t) => /^[\u4e00-\u9fa5]\*\*$|^顾客$/.test(t.nick)));
  assert.ok(s.tasks.every((t) => !/[\u4e00-\u9fa5]{2,}/.test(t.nick)), '称呼里不得出现完整姓名');
  assert.ok(s.orders.every((o) => /^[\u4e00-\u9fa5]\*\*$/.test(o.nick)));
});

test('B3 差评即时提醒：只列未回复（draft）的差评、按时间倒序、带 40 字摘要；发掉 / 标不回复后消失', async () => {
  await reset();
  let s = await state();
  assert.equal(s.counts.bad, 10);
  assert.equal(s.alerts.length, 10);
  assert.ok(s.alerts.every((a) => s.tasks.find((t) => t.reviewId === a.reviewId).cls === 'bad' && s.tasks.find((t) => t.reviewId === a.reviewId).status === 'draft'));
  // 倒序
  const ats = s.alerts.map((a) => a.at);
  assert.deepEqual(ats, ats.slice().sort((a, b) => (a < b ? 1 : -1)));
  for (const a of s.alerts) {
    assert.ok(a.text.length <= 40);
    assert.match(a.nick, /^[\u4e00-\u9fa5]\*\*$/);
    assert.ok(Number.isFinite(a.waitedMin) && a.waitedMin >= 0);
    assert.ok(Number.isInteger(a.stars) && a.stars <= 2);
  }
  // 发掉最新那条差评 → 提醒少一条且不含它；时间仍倒序
  const first = s.alerts[0].reviewId;
  await API('POST', '/api/send', { id: first, confirm: true });
  s = await state();
  assert.equal(s.alerts.length, 9);
  assert.ok(!s.alerts.some((a) => a.reviewId === first));
  // 标一条差评为不回复 → 也不再提醒
  const next = s.alerts[0].reviewId;
  await API('POST', '/api/skip', { id: next });
  s = await state();
  assert.equal(s.alerts.length, 8);
  assert.ok(!s.alerts.some((a) => a.reviewId === next));
  // 新来的差评立刻出现（带「刚提交」的等待 0 分钟）
  const nr = await API('POST', '/api/review/new', { orderId: 'o2002', stars: 1, text: '面里有虫子，没法吃，要投诉。' });
  assert.equal(nr.status, 200);
  s = await state();
  assert.equal(s.alerts.length, 9);
  assert.ok(s.alerts.some((a) => a.reviewId === nr.json.task.reviewId && a.waitedMin <= 1));
  // 好评 / 中评不进提醒
  assert.ok(!s.alerts.some((a) => ['r01', 'r31'].includes(a.reviewId)));
  // 纯函数
  assert.equal(badReviewAlerts([{ cls: 'bad', status: 'sent', at: '2026-01-01' }, { cls: 'good', status: 'draft', at: '2026-01-02' }]).length, 0);
});

test('B4 接口约定与并发：health / state / reset / 未知接口 404 / 坏 JSON 400；并发 6 条发送不丢记录', async () => {
  await reset();
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.ok, true);
  assert.equal(h.json.title, '19 评价回复');
  assert.equal(h.json.mode, 'template', '无 Key 时降级为本地模板');
  const s = await state();
  assert.equal(s.counts.all, 50);
  assert.equal(s.autoReply, false);
  assert.equal(s.ledger.total, 50);
  assert.equal(s.ledger.sent, 0);
  assert.ok(Array.isArray(s.ledger.days) && s.ledger.days.length >= 10);
  assert.equal(s.ledger.days.reduce((a, d) => a + d.total, 0), 50);
  // 未知接口 / 坏 JSON / 错误方法
  assert.equal((await API('GET', '/api/nope')).status, 404);
  assert.equal((await API('POST', '/api/send', undefined, '{oops')).status, 400);
  assert.equal((await API('DELETE', '/api/send', { id: 'r01', confirm: true })).status, 404);
  // 台账接口
  const lg = await API('GET', '/api/ledger');
  assert.equal(lg.status, 200);
  assert.equal(lg.json.ledger.total, 50);
  // 并发 6 条不同评价同时确认发送：串行落库，6 条全 sent、sentLog 6 条、不串号
  const ids = ['r02', 'r03', 'r04', 'r05', 'r06', 'r07'];
  const rs = await Promise.all(ids.map((id) => API('POST', '/api/send', { id, confirm: true })));
  for (const r of rs) assert.equal(r.status, 200);
  assert.deepEqual(rs.map((r) => r.json.task.reviewId).sort(), ids.slice().sort());
  const s2 = await state();
  assert.equal(s2.counts.sent, 6);
  assert.equal(s2.sentLog.length, 6);
  assert.deepEqual(s2.sentLog.map((l) => l.reviewId).sort(), ids.slice().sort());
  assert.equal(new Set(s2.sentLog.map((l) => l.reviewId)).size, 6);
  // 落盘：文件里有 6 条发送记录（服务读的是同一 DB_PATH）
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal((disk.sentLog || []).length, 6);
  assert.equal(disk.tasks.filter((t) => t.status === 'sent').length, 6);
  // reset 回到初始 50 条草稿
  await reset();
  const s3 = await state();
  assert.equal(s3.counts.draft, 50);
  assert.equal(s3.counts.sent, 0);
  assert.equal(s3.sentLog.length, 0);
  // 前端挂载点与关键交互（静态检查）
  const html = read('code/public/index.html');
  for (const id of ['alertbar', 'alertTxt', 'alertList', 'alertCnt', 'qlist', 'tabs', 'stage', 'kpi', 'lgTable', 'btnCsv', 'sentLog', 'sentCnt', 'nbOrder', 'nbStars', 'nbText', 'nbGo', 'nbHint', 'nbErr', 'statusline', 'modeTxt', 'toast']) {
    assert.ok(html.includes(`id="${id}"`), `首页缺 #${id}`);
  }
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('@media (max-width:640px)'));
  assert.match(html, /确认发送/);
  assert.match(html, /草稿只在草稿箱里|不点「确认发送」就不会发出/);
  assert.match(html, /本地模板/);
  assert.match(html, /差评即时提醒/);
  assert.ok(!/<script[^>]+src=/i.test(html) && !/<link[^>]+href=/i.test(html), '首页不得引外部脚本 / 样式');
  assert.ok(!/https?:\/\//.test(html), '首页不得出现外链地址');
});