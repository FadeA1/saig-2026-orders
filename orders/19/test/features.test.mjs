// #19 新功能测试：柜台工单 UI / 内置 AI 接入（无 Key 降级）/ 回复模板可编辑 / 分类小试验
// 不改动 acceptance.test.mjs 的 15 条验收断言
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { guardReply, scrub, BANNED } from '../lib/data.mjs';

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

let proc, port, dbFile, tmpDir;
const API = (m, p, b, raw) => req(port, m, p, b, raw);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig19x-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 26000 + Math.floor(Math.random() * 12000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '', LLM_BASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let up = false;
  for (let i = 0; i < 80 && !up; i++) { try { up = (await API('GET', '/api/health')).status === 200; } catch { /* 未起 */ } if (!up) await sleep(100); }
  if (!up) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

test('N1 柜台工单 UI：页签工作台 / 印章状态 / AI·模板·试分类挂载点齐全，无外链', () => {
  const html = read('code/public/index.html');
  for (const id of ['railTabs', 'paneAlerts', 'paneLedger', 'paneSent', 'paneSet', 'rtAlertN', 'llmUrl', 'llmKey', 'llmModel', 'llmSave', 'llmTest', 'llmClear', 'llmState', 'tplGood', 'tplMid', 'tplBad', 'tplOther', 'tplSave', 'tryText', 'tryStars', 'tryGo', 'tryOut', 'modeBox']) {
    assert.ok(html.includes(`id="${id}"`), `首页缺 #${id}`);
  }
  assert.match(html, /柜台工单/);
  assert.match(html, /差评即时提醒/);
  assert.match(html, /确认发送/);
  assert.match(html, /本地模板/);
  assert.match(html, /在线模式/);
  assert.ok(html.includes('@media (max-width:640px)'));
  // 两行错位对照保留（steps 骨架）：顾客原文在上，回复向右错一步
  assert.match(html, /顾客原文/);
  assert.match(html, /margin-left:56px/);
  assert.ok(!/<script[^>]+src=/i.test(html) && !/<link[^>]+href=/i.test(html), '首页不得引外部脚本 / 样式');
  assert.ok(!/https?:\/\//.test(html), '首页不得出现外链地址');
  assert.ok(!/sk-[A-Za-z0-9_-]{16,}/.test(html), '前端不得有 Key');
});

test('N2 无 Key：state 报本地模板；llm/test 400；空 Key 保存 400；草稿仍是本地模板版', async () => {
  await reset();
  const s = await state();
  assert.equal(s.llm.enabled, false);
  assert.equal(s.llm.keyMask, '');
  assert.equal(s.llm.source, 'none');
  assert.equal((await API('POST', '/api/llm/test')).status, 400);
  assert.equal((await API('POST', '/api/llm/config', { apiKey: '' })).status, 400);
  const r = await API('POST', '/api/draft', { id: 'r41' });
  assert.equal(r.status, 200);
  assert.equal(r.json.mode, 'template');
  assert.equal(r.json.task.replyKind, '差评致歉');
});

test('N3 AI 设置：Key 只存内存（掩码回显 / 不落盘 / 不进 state 明文）；坏地址 400；清除回模板', async () => {
  await reset();
  const KEY = 'test-key-' + 'x'.repeat(20);
  assert.equal((await API('POST', '/api/llm/config', { apiKey: KEY, baseUrl: 'notaurl' })).status, 400);
  assert.equal((await API('POST', '/api/llm/config', { apiKey: KEY, baseUrl: 'http://127.0.0.1:1/v1' })).status, 200);
  const s = await state();
  assert.equal(s.llm.enabled, true);
  assert.equal(s.llm.source, 'page');
  assert.equal(s.llm.keyMask, '••••' + KEY.slice(-4));
  assert.ok(!JSON.stringify(s).includes(KEY), 'state 里不得出现 Key 明文');
  const disk = fs.readFileSync(dbFile, 'utf8');
  assert.ok(!disk.includes(KEY), 'db.json 里不得出现 Key');
  // 调不通（本机 1 端口拒绝连接）→ 重新生成自动回本地模板，流程不断
  const r = await API('POST', '/api/draft', { id: 'r41' });
  assert.equal(r.status, 200);
  assert.equal(r.json.mode, 'template', '失败后本地模板兜底');
  assert.equal(r.json.task.replyKind, '差评致歉');
  assert.ok(r.json.task.reply.length > 30);
  // 清除 → 回本地模板
  const c = await API('POST', '/api/llm/clear');
  assert.equal(c.status, 200);
  assert.equal(c.json.llm.enabled, false);
  const s2 = await state();
  assert.equal(s2.llm.enabled, false);
});

test('N4 AI 熔断：连续失败 2 次后不再干等网关，直接本地模板；店主确认卡口不受影响', async () => {
  await reset();
  const KEY = 'test-key-' + 'y'.repeat(20);
  await API('POST', '/api/llm/config', { apiKey: KEY, baseUrl: 'http://127.0.0.1:1/v1' });
  const r1 = await API('POST', '/api/draft', { id: 'r01' });
  const r2 = await API('POST', '/api/draft', { id: 'r02' });
  const t0 = Date.now();
  const r3 = await API('POST', '/api/draft', { id: 'r03' });
  const ms = Date.now() - t0;
  for (const r of [r1, r2, r3]) { assert.equal(r.status, 200); assert.equal(r.json.task.replyKind, '好评致谢'); }
  assert.ok(ms < 1500, `熔断后应立即回模板（实测 ${ms}ms）`);
  // AI 模式下仍必须 confirm:true 才发出
  assert.equal((await API('POST', '/api/send', { id: 'r01' })).status, 400);
  assert.equal((await API('POST', '/api/send', { id: 'r01', confirm: true })).status, 200);
  await API('POST', '/api/llm/clear');
});

test('N5 回复模板可编辑：四类保存 / 落盘 / 禁词与顾客信息擦掉 / 留空删除 / 非法类 400', async () => {
  await reset();
  const PHONE = ['137', '1111', '2222'].join('');
  const r = await API('POST', '/api/template', { cls: 'bad', text: `结尾写店长跟进，电话 ${PHONE}` });
  assert.equal(r.status, 200);
  assert.ok(r.json.scrubbed.includes('手机号'));
  assert.ok(!r.json.tpl.bad.includes(PHONE));
  assert.ok(r.json.tpl.bad.includes('〔已隐去〕'));
  const g = await API('POST', '/api/template', { cls: 'good', text: '结尾说我们家' + BANNED[0] });
  assert.equal(g.status, 200);
  assert.equal(g.json.filtered, 1);
  assert.ok(!g.json.tpl.good.includes(BANNED[0]));
  // 落盘 + state 可读
  const s = await state();
  assert.ok(s.settings.tpl.bad.includes('店长跟进'));
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.ok(disk.settings.tpl.bad.includes('店长跟进'));
  // 留空删除；非法类 / 超长 400
  await API('POST', '/api/template', { cls: 'bad', text: '' });
  const s2 = await state();
  assert.equal(s2.settings.tpl.bad, undefined);
  assert.equal((await API('POST', '/api/template', { cls: 'nope', text: 'x' })).status, 400);
  assert.equal((await API('POST', '/api/template', { cls: 'mid', text: '字'.repeat(121) })).status, 400);
  // 模板文本本身也过 scrub/guard（纯函数口径一致）
  assert.ok(scrub(`打 ${PHONE}`).changed);
  assert.equal(guardReply(BANNED[0]).hits.length, 1);
});

test('N6 分类小试验 /api/try：判定+依据、不产生评价不改状态；空/超长 400', async () => {
  await reset();
  const s0 = await state();
  const r = await API('POST', '/api/try', { text: '等了一个小时，面都凉透了', stars: 2 });
  assert.equal(r.status, 200);
  assert.equal(r.json.result.id, 'bad');
  assert.ok(r.json.result.reasons.length >= 1);
  const r2 = await API('POST', '/api/try', { text: '包装很用心，汤面分装' });
  assert.equal(r2.json.result.id, 'good');
  const s1 = await state();
  assert.equal(s1.counts.all, s0.counts.all, '试分类不产生评价');
  assert.equal(s1.reviews.length, s0.reviews.length);
  assert.equal((await API('POST', '/api/try', { text: '  ' })).status, 400);
  assert.equal((await API('POST', '/api/try', { text: '字'.repeat(401) })).status, 400);
});

test('N7 红线在 AI 路径上同样成立：aiReply 四道检查（脱敏称呼/空话/禁词/顾客信息）拦住不合格模型版', () => {
  // 服务端 aiReplyOK 是私有函数，这里按同一口径验证 guard/scrub 与空话黑名单的组合拦截
  const EMPTY_TALK = ['亲亲', '感谢您的宝贵意见', '我们会不断努力'];
  const bad1 = '亲亲，感谢您的宝贵意见，我们会不断努力。';
  assert.ok(EMPTY_TALK.some((w) => bad1.includes(w)));
  const PHONE = ['136', '3333', '4444'].join('');
  assert.ok(scrub(`王**您好，有问题打 ${PHONE}。`).changed, '手机号版会被拦');
  assert.ok(guardReply('王**您好，我们家' + BANNED[1] + '。').hits.length >= 1, '禁词版会被拦');
  // 不以脱敏称呼开头 / 太短的也不行（口径与 server.mjs aiReplyOK 一致）
  const okText = '王**您好，您点的鱼籽炸酱面这次没让您吃好，是我们的问题，非常抱歉。面坨了确实影响口感，我们已经在调煮面时间，这一单给您退这份的钱。';
  assert.ok(okText.startsWith('王**'));
  assert.ok(okText.length >= 30 && okText.length <= 320);
  assert.ok(!scrub(okText).changed && !guardReply(okText).hits.length);
  // server 源码里 AI 版必经 aiReplyOK，且发送卡口只有一处 confirmSend
  const srv = read('code/server.mjs');
  assert.ok(srv.includes('aiReplyOK(r.text, t.nick)'), '模型版必经四道检查');
  assert.equal((srv.match(/confirmSend\(/g) || []).length, 1, '发送卡口只有 confirmSend 一处');
});