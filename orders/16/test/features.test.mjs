// #16 新功能测试：明暗主题标记 / 日记档案架 / 数据备份下载 / 版本记录展示（不改动 acceptance.test.mjs）
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');

function req(port, method, p, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks); const s = buf.toString('utf8');
        let json = null; try { json = JSON.parse(s); } catch { /* 非 JSON */ }
        resolve({ status: res.statusCode, headers: res.headers, json, text: s, buf });
      });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let proc, port, dbFile, tmpDir;
const API = (m, p, b) => req(port, m, p, b);

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig16x-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 24000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let up = false;
  for (let i = 0; i < 80 && !up; i++) { try { up = (await API('GET', '/api/health')).status === 200; } catch { /* 未起 */ } if (!up) await sleep(100); }
  if (!up) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

test('N1 明暗主题：两套变量齐全、切换按钮与记忆逻辑在页内、无外链', async () => {
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('data-theme="dark"'), '应有暗色变量块');
  assert.ok(html.includes('color-scheme:dark') && html.includes('color-scheme:light'));
  assert.ok(html.includes('btnTheme') && html.includes('夜间模式') && html.includes('日间模式'));
  assert.ok(html.includes('prefers-color-scheme'), '首次应跟随系统偏好');
  assert.ok(html.includes('tuntu-theme'), '选择应可记忆');
  assert.ok(!/https?:\/\//.test(html), '仍不允许外链');
  assert.equal((html.match(/download\s*=/g) || []).length, 1, '图片下载动作仍只有一个');
});

test('N2 档案架：商量自动存档、可回看（只读）、可单篇删除、非法 id 400', async () => {
  await API('POST', '/api/reset');
  let st = (await API('GET', '/api/state')).json;
  assert.deepEqual(st.history, [], '重置后档案架应为空');
  const r1 = await API('POST', '/api/negotiate', { text: '帮我把实验报告送到教学楼', mePersonality: 'lively', peerPersonality: 'steady' });
  assert.equal(r1.status, 200);
  assert.ok(r1.json.savedId, '应返回存档 id');
  const r2 = await API('POST', '/api/negotiate', { text: '帮我取一个快递纸箱', mePersonality: 'concise', peerPersonality: 'lively' });
  st = (await API('GET', '/api/state')).json;
  assert.equal(st.history.length, 2);
  assert.equal(st.history[0].id, r2.json.savedId, '新的在前');
  // 回看第一篇：只读，不改当前日记
  const v = await API('POST', '/api/diary/view', { id: r1.json.savedId });
  assert.equal(v.status, 200);
  st = (await API('GET', '/api/state')).json;
  assert.equal(st.viewingId, r1.json.savedId);
  assert.equal(st.diary.title, r1.json.diary.title, '回看时应展示那一篇');
  assert.equal(st.diaryIsSample, false);
  // 回到当前
  await API('POST', '/api/diary/view', { id: '' });
  st = (await API('GET', '/api/state')).json;
  assert.equal(st.viewingId, null);
  assert.equal(st.diary.title, r2.json.diary.title, '回到当前应是新那篇');
  // 删除第一篇
  const del = await API('POST', '/api/diary/delete', { id: r1.json.savedId });
  assert.equal(del.status, 200);
  st = (await API('GET', '/api/state')).json;
  assert.equal(st.history.length, 1);
  assert.equal(st.diary.title, r2.json.diary.title, '删除历史不影响当前');
  assert.equal((await API('POST', '/api/diary/view', { id: 'nope' })).status, 400);
  assert.equal((await API('POST', '/api/diary/delete', { id: 'nope' })).status, 400);
});

test('N3 档案架上限 30 篇：超出丢旧的，落盘重启后还在', async () => {
  await API('POST', '/api/reset');
  for (let i = 0; i < 32; i++) {
    const r = await API('POST', '/api/negotiate', { text: '第' + i + '件事：帮忙带一份东西' });
    assert.equal(r.status, 200);
  }
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.history.length, 30);
  assert.equal(st.historyCap, 30);
  const onDisk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(onDisk.history.length, 30, '应已落盘');
});

test('N4 数据备份下载：附件 JSON、与库一致、无密钥字段', async () => {
  const r = await API('GET', '/api/db/download');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-disposition'] || '', /attachment; filename="tuntu-diary-db-\d{4}-\d{2}-\d{2}\.json"/);
  assert.match(r.headers['content-type'] || '', /application\/json/);
  const data = JSON.parse(r.text);
  const onDisk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.deepEqual(data, onDisk, '下载内容应与数据文件一致');
  assert.ok(!/sk-[A-Za-z0-9_-]{16,}/.test(r.text), '备份里不应有密钥');
  assert.ok(!('LLM_API_KEY' in data));
});

test('N5 版本记录：state 带 versions 字段，结构完整且不阻断（无 git 时降级）', async () => {
  const st = (await API('GET', '/api/state')).json;
  assert.ok(st.versions && typeof st.versions.available === 'boolean');
  assert.ok(Array.isArray(st.versions.commits));
  if (st.versions.available) {
    assert.ok(st.versions.commits.length >= 1);
    for (const c of st.versions.commits) { assert.ok(c.hash && c.date && c.subject); }
  } else {
    assert.ok(st.versions.reason, '降级要有说明');
  }
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('代码版本记录') && html.includes('下载数据备份'));
});

test('N6 AI 接入：Key 只存内存（掩码回显、不落盘、不进备份），清除即回模板', async () => {
  await API('POST', '/api/reset');
  const KEY = 'test-key-abcd1234wxyz';
  let st = (await API('GET', '/api/state')).json;
  assert.equal(st.llm.enabled, false, '默认无 Key 应为模板模式');
  const cfg = await API('POST', '/api/llm/config', { baseUrl: 'http://127.0.0.1:9/v1', apiKey: KEY, model: 'test-model' });
  assert.equal(cfg.status, 200);
  assert.equal(cfg.json.llm.enabled, true);
  assert.equal(cfg.json.llm.keyMask, '••••wxyz', '只回显尾 4 位掩码');
  assert.ok(!JSON.stringify(cfg.json).includes(KEY), '响应不得含完整 Key');
  st = (await API('GET', '/api/state')).json;
  assert.ok(!JSON.stringify(st).includes(KEY), 'state 不得含完整 Key');
  const onDisk = fs.readFileSync(dbFile, 'utf8');
  assert.ok(!onDisk.includes(KEY), 'Key 不得落盘 db.json');
  const dl = await API('GET', '/api/db/download');
  assert.ok(!dl.text.includes(KEY), '备份不得含 Key');
  const clr = await API('POST', '/api/llm/clear', {});
  assert.equal(clr.json.llm.enabled, false, '清除后回模板模式');
});

test('N7 AI 输入校验与连通测试：坏地址 400、无 Key 测试 400、有 Key 不可达降级 fallback', async () => {
  assert.equal((await API('POST', '/api/llm/config', { baseUrl: '不是地址' })).status, 400);
  assert.equal((await API('POST', '/api/llm/config', { baseUrl: 'ftp://x' })).status, 400);
  assert.equal((await API('POST', '/api/llm/test', {})).status, 400, '无 Key 测试应 400');
  await API('POST', '/api/llm/config', { baseUrl: 'http://127.0.0.1:9/v1', apiKey: 'test-key-abcd1234wxyz', model: 'test-model' });
  const t = await API('POST', '/api/llm/test', {});
  assert.equal(t.status, 200);
  assert.equal(t.json.result.mode, 'fallback', '不可达应降级不报错');
  // 聊天与商量在 AI 不可达时照常完成（模板兜底），性格自检仍过
  const chat = await API('POST', '/api/chat', { text: '明天帮我带一份午饭', personality: 'steady' });
  assert.equal(chat.status, 200);
  assert.equal(chat.json.reply.tone.ok, true);
  assert.equal(chat.json.reply.mode, 'fallback');
  const neg = await API('POST', '/api/negotiate', { text: '帮我送一份材料到教学楼' });
  assert.equal(neg.status, 200);
  assert.equal(neg.json.aiUsed, 0);
  assert.ok(neg.json.diary.consistency.every((x) => x.ok), '兜底后台词仍不串味');
  await API('POST', '/api/llm/clear', {});
  const chat2 = await API('POST', '/api/chat', { text: '帮我带杯咖啡', personality: 'steady' });
  assert.equal(chat2.json.reply.mode, 'template');
});

test('N8 侧边栏：四块功能收进抽屉、主画面只留聊天与日记、按钮动效与减动效降级在页内', async () => {
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('id="drawer"') && html.includes('id="scrim"') && html.includes('id="btnTools"'), '应有侧边栏与入口按钮');
  for (const id of ['secCustom', 'secAI', 'secShelf', 'secVer']) assert.ok(html.includes(`id="${id}"`), `侧栏缺 ${id}`);
  const drawerStart = html.indexOf('id="drawer"'), drawerEnd = html.indexOf('</aside>');
  assert.ok(drawerStart > 0 && drawerEnd > drawerStart);
  for (const id of ['btnGo', 'aiSave', 'hlist', 'vlist', 'btnDb']) {
    const at = html.indexOf(`id="${id}"`);
    assert.ok(at > drawerStart && at < drawerEnd, `${id} 应在侧边栏内`);
  }
  const mainStart = html.indexOf('<div class="wrap">'), mainEnd = html.indexOf('<footer>');
  for (const id of ['chat', 'tabs', 'page']) {
    const at = html.indexOf(`id="${id}"`);
    assert.ok(at > mainStart && at < mainEnd, `${id} 应留在主画面`);
  }
  assert.ok(html.includes('withBtn') && html.includes('btn.loading') && html.includes('@keyframes spin'), '按钮应有加载动效');
  assert.ok(html.includes('prefers-reduced-motion'), '应尊重减动效偏好');
  assert.ok(!/https?:\/\//.test(html), '仍不允许外链');
  assert.equal((html.match(/download\s*=/g) || []).length, 1, '图片下载动作仍只有一个');
});

test('N9 灵动与真商量：星光/眨眼/心里话/打字中在页内，preview 秒回且台词互相接话', async () => {
  await API('POST', '/api/reset');
  const html = (await API('GET', '/')).text;
  for (const k of ['sparkfly', 'blink', 'hop', 'typing', '心里话', 'negotiate/preview']) assert.ok(html.includes(k), `页面缺「${k}」`);
  const pv = await API('POST', '/api/negotiate/preview', { text: '帮我把社团海报贴到食堂门口', mePersonality: 'lively', peerPersonality: 'steady' });
  assert.equal(pv.status, 200);
  assert.equal(pv.json.diary.lines.length, 7);
  assert.ok(pv.json.diary.consistency.every((x) => x.ok), '预演台词也要不串味');
  // 商量要互相接话：台词里提到对方名字或具体的事，不再是各说各的
  const texts = pv.json.diary.lines.map((l) => l.text).join('');
  assert.ok(texts.includes('阿墨') || texts.includes('海报') || texts.includes('把「'), '台词应提到对方或这件事');
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.diaryIsSample, true, 'preview 不落盘、不改当前日记');
});

test('N10 聊天直通商量：托付一句→聊天里留商量现场→日记自动写好，刷新不丢', async () => {
  await API('POST', '/api/reset');
  const chat = await API('POST', '/api/chat', { text: '帮我带一份午饭', personality: 'lively' });
  assert.equal(chat.status, 200);
  const neg = await API('POST', '/api/negotiate', { text: '帮我带一份午饭', mePersonality: 'lively', peerPersonality: 'steady', fromChat: true });
  assert.equal(neg.status, 200);
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.diaryIsSample, false, '日记应已生成');
  assert.equal(st.diary.title, neg.json.diary.title);
  const negMsgs = st.chat.filter((m) => m.by === 'neg');
  assert.equal(negMsgs.length, 1, '聊天流里应有一条商量现场');
  assert.equal(negMsgs[0].lines.length, 7);
  assert.equal(negMsgs[0].decisions.length, 4);
  assert.ok(st.chat.some((m) => m.by === 'owner'), '之前的聊天不应被清掉');
  // 不带 fromChat（侧栏自由商量）不往聊天里写
  const neg2 = await API('POST', '/api/negotiate', { text: '帮我取一个快递纸箱' });
  assert.equal(neg2.status, 200);
  const st2 = (await API('GET', '/api/state')).json;
  assert.equal(st2.chat.filter((m) => m.by === 'neg').length, 1);
  const html = (await API('GET', '/')).text;
  for (const k of ['negblock', 'isTask', 'chatNegotiate', 'data-see-diary']) assert.ok(html.includes(k), `页面缺「${k}」`);
});

test('N11 聊天节奏可调：三档节奏在页内、可记忆、播放间隔随档位变化', async () => {
  const html = (await API('GET', '/')).text;
  for (const k of ['paceSel', 'tuntu-pace', '轻快', '适中', '慢慢聊', 'pace().turn', 'pace().think']) assert.ok(html.includes(k), `页面缺「${k}」`);
  assert.ok(!/await sleep\(260\)|await sleep\(230\)/.test(html), '播放间隔不应再是写死的快值');
  assert.ok(!/https?:\/\//.test(html), '仍不允许外链');
});

test('N12 先问细节再商量：托付→追问→回答→出发，商量现场是独立对话页', async () => {
  await API('POST', '/api/reset');
  const c1 = await API('POST', '/api/chat', { text: '帮我带一份午饭', personality: 'lively' });
  assert.equal(c1.status, 200);
  assert.ok(c1.json.pending && c1.json.pending.task === '帮我带一份午饭', '没说时间应先追问细节');
  assert.ok(/[？?]/.test(c1.json.reply.text), '追问应是个问句');
  assert.equal(c1.json.reply.tone.ok, true);
  let st = (await API('GET', '/api/state')).json;
  assert.ok(st.pending, 'state 应带 pending');
  const c2 = await API('POST', '/api/chat', { text: '中午十二点' });
  assert.equal(c2.json.goNegotiate, true, '答完细节应出发去商量');
  assert.equal(c2.json.task, '帮我带一份午饭');
  assert.equal(c2.json.slot, '中午十二点');
  assert.ok(['steady', 'concise'].includes(c2.json.peerPersonality), '对方应是另一种性格');
  st = (await API('GET', '/api/state')).json;
  assert.equal(st.pending, null, '出发后 pending 应清掉');
  const neg = await API('POST', '/api/negotiate', { text: c2.json.task, slot: c2.json.slot, mePersonality: 'lively', peerPersonality: c2.json.peerPersonality, fromChat: true });
  assert.equal(neg.status, 200);
  assert.ok(neg.json.diary.decisions.some((d) => d.includes('中午十二点')), '答应的时间应带进商量结果');
  // 「都行」也放行（用默认安排）；句子里已带时间则不追问
  await API('POST', '/api/reset');
  await API('POST', '/api/chat', { text: '帮我取一个快递', personality: 'concise' });
  const c3 = await API('POST', '/api/chat', { text: '都行，你安排' });
  assert.equal(c3.json.goNegotiate, true);
  assert.equal(c3.json.slot, '');
  await API('POST', '/api/reset');
  const c4 = await API('POST', '/api/chat', { text: '明天帮我带一份午饭', personality: 'steady' });
  assert.ok(!c4.json.pending, '已说时间就不追问');
  const html = (await API('GET', '/')).text;
  for (const k of ['negPage', 'npChat', 'openNegPage', 'data-open-neg', 'pendHint', 'goNegotiate']) assert.ok(html.includes(k), `页面缺「${k}」`);
  assert.ok(!/https?:\/\//.test(html), '仍不允许外链');
  assert.equal((html.match(/download\s*=/g) || []).length, 1, '图片下载动作仍只有一个');
});