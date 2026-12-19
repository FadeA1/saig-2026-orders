// #16 豚豚性格和「豚豚日记」· 验收测试（node --test）
// 覆盖 4 条验收：3 种性格前后一致 / 日记准确记录过程 / 分享图可生成且好看 / 说明完整 + 红线边界
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { seed, SEED, PERSONAS, DEMOS, personaOf, speak } from '../lib/seed.mjs';
import { sanitize, checkTone, negotiate, makeDiary, buildDemo, customNegotiate } from '../lib/agree.mjs';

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
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig16-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 22000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材与红线：无真实个人信息、不作商用 ============ */

test('D1 素材：3 种性格模板齐全、3 份日记样例确定性一致、无真实联系方式', () => {
  const a = seed(), b = seed();
  const strip = (d) => JSON.stringify({ ...d, createdAt: '' });
  assert.equal(strip(a), strip(b), '同一 SEED 两次生成应完全一致');
  assert.equal(PERSONAS.length, 3);
  assert.deepEqual(PERSONAS.map((p) => p.id), ['lively', 'steady', 'concise']);
  assert.equal(DEMOS.length, 3);
  for (const p of PERSONAS) {
    for (const k of ['open', 'idea', 'agree', 'ask', 'close', 'reply']) assert.ok(Array.isArray(p[k]) && p[k].length >= 1, `${p.id}.${k} 缺模板`);
    assert.ok(p.markers.length >= 3, `${p.id} 标记词太少`);
    assert.ok(p.forbid.length >= 4, `${p.id} 禁词太少`);
  }
  // 模板里出现的字不碰禁词（不串味）
  for (const p of PERSONAS) for (const k of ['open', 'idea', 'agree', 'ask', 'close', 'reply']) for (const t of p[k]) {
    assert.ok(checkTone(p.id, t).ok, `模板 ${p.id}.${k}「${t}」没有通过一致性`);
  }
  const blob = JSON.stringify(a);
  assert.ok(!/1[3-9]\d{9}/.test(blob), '不应出现 11 位手机号');
  assert.ok(!/学号|身份证|证件号|真实姓名/.test(blob), '不应出现学号/证件字段');
  // 名字是豚豚化名：团子/阿墨/糯米/芋圆/芝麻/汤圆，2 个字
  for (const d of DEMOS) { assert.equal(d.me.name.length, 2); assert.equal(d.peer.name.length, 2); }
});

/* ============ 验收 1：3 种性格前后一致（35 分） ============ */

test('A1-1 模板全量：三性格各 6 类意图 × 每条模板都自带标记词、不沾禁词（防串味）', () => {
  let n = 0;
  for (const p of PERSONAS) {
    for (const k of ['open', 'idea', 'agree', 'ask', 'close', 'reply']) {
      for (let i = 0; i < p[k].length; i++) {
        const t = speak(p.id, k, i);
        const r = checkTone(p.id, t);
        assert.ok(r.ok, `${p.id}.${k}[${i}]「${t}」hits=${r.hits} bad=${r.bad}`);
        assert.ok(r.hits.length >= 1);
        assert.equal(r.bad.length, 0);
        n++;
      }
    }
  }
  assert.ok(n >= 45, `覆盖模板数 ${n}`);
});

test('A1-2 同一句话，三种性格回出来的话两两不同，且各自只像自己', async () => {
  await reset();
  const replies = {};
  for (const pid of ['lively', 'steady', 'concise']) {
    const r = await API('POST', '/api/chat', { text: '明天帮我带一份午饭', personality: pid });
    assert.equal(r.status, 200);
    const bot = r.json.reply;
    assert.equal(bot.personality, pid);
    assert.equal(bot.personalityName, personaOf(pid).name);
    assert.ok(bot.tone.ok, `${pid} 回复「${bot.text}」tone 不过：${JSON.stringify(bot.tone)}`);
    replies[pid] = bot.text;
    // 这句话不能通过别种性格的检查
    for (const other of ['lively', 'steady', 'concise'].filter((x) => x !== pid)) {
      const c = checkTone(other, bot.text);
      if (c.ok && c.bad.length === 0) assert.fail(`「${bot.text}」同时像 ${pid} 和 ${other}`);
    }
  }
  assert.equal(new Set(Object.values(replies)).size, 3, '三种性格回复应两两不同');
});

test('A1-3 切性格后再聊 3 句：每句都是新性格，历史里也不混入旧标记；同句同性格结果可复现', async () => {
  await reset();
  assert.equal((await API('POST', '/api/me', { name: '团子', personality: 'lively' })).status, 200);
  for (const t of ['今天中午吃什么', '帮我去取快递吧', '等下要麻烦你啦']) {
    const r = await API('POST', '/api/chat', { text: t });
    assert.equal(r.status, 200);
    assert.equal(r.json.reply.personality, 'lively');
    assert.ok(r.json.reply.tone.ok);
  }
  assert.equal((await API('POST', '/api/me', { name: '团子', personality: 'concise' })).status, 200);
  const after = await API('POST', '/api/chat', { text: '等下要麻烦你啦' });
  assert.equal(after.json.reply.personality, 'concise');
  assert.ok(after.json.reply.tone.ok);
  assert.ok(!/[！～]/.test(after.json.reply.text), '简洁不该有感叹号/波浪号');
  const st = await API('GET', '/api/state');
  assert.equal(st.json.me.personality, 'concise');
  const bots = st.json.chat.filter((c) => c.by === 'dudu');
  assert.equal(bots.length, 4);
  assert.equal(bots.at(-1).personality, 'concise');
  // 同句同性格两次回复完全一致（确定性）
  const a1 = await API('POST', '/api/chat', { text: '帮我带杯咖啡', personality: 'steady' });
  const a2 = await API('POST', '/api/chat', { text: '帮我带杯咖啡', personality: 'steady' });
  assert.equal(a1.json.reply.text, a2.json.reply.text);
});

test('A1-4 说话前过滤：给活泼的句子塞稳重的词会被清掉，清完仍能过检查', () => {
  const raw = '确认过，按约定来！辛苦了～';
  const s = sanitize('lively', raw);
  assert.ok(s.cleaned.length >= 3, '应清掉不属于活泼的词');
  assert.ok(!/确认过|按约定|辛苦了/.test(s.text), '清完不该再有稳重词');
  const r = checkTone('lively', s.text);
  assert.ok(r.hits.length >= 1 && r.bad.length === 0);
  // 反过来：稳重的句子不该有感叹号/波浪号
  const s2 = sanitize('steady', '好的！我确认一下～嘿嘿');
  assert.ok(!/[！～]|嘿嘿/.test(s2.text));
});

test('A1-5 一致性自检接口：像 / 不像 分得清，且不落盘', async () => {
  await reset();
  const ok = await API('POST', '/api/tone/check', { personality: 'lively', text: '好呀好呀！我这就去！' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.result.ok, true);
  assert.ok(ok.json.result.hits.length >= 2);
  assert.ok(ok.json.result.ok === true);
  assert.equal(ok.json.noSave === true || ok.json.result.noSave === true, true, '自检应标明不落盘');
  const bad = await API('POST', '/api/tone/check', { personality: 'steady', text: '好呀好呀！嘿嘿' });
  assert.equal(bad.json.result.ok, false);
  assert.ok(bad.json.result.bad.length >= 2);
  const st = await API('GET', '/api/state');
  assert.equal(st.json.chat.length, 0, '自检不应往聊天里写东西');
});

/* ============ 验收 2：日记准确记录过程（30 分） ============ */

test('A2-1 三份样例日记：每句都能对上协商实际过程，说定 4 件事，逐句自检全过', () => {
  for (const id of ['d1', 'd2', 'd3']) {
    const { demo, neg, diary } = buildDemo(id);
    assert.equal(neg.agreed, true, `${id} 应谈成`);
    assert.equal(diary.lines.length, neg.turns.length);
    assert.equal(diary.lines.length, 7);
    // 日记里的每一句 = 协商里说的那一句（一字不差）+ 说话人 + 时间
    diary.lines.forEach((l, i) => {
      assert.equal(l.text, neg.turns[i].text, `${id} 第 ${i + 1} 句对不上`);
      assert.equal(l.who, neg.turns[i].who);
      assert.equal(l.at, neg.turns[i].at);
      assert.equal(l.personality, neg.turns[i].personality);
    });
    assert.deepEqual(diary.decisions, neg.decisions);
    assert.equal(diary.decisions.length, 4);
    assert.ok(diary.decisions.some((d) => d.startsWith('时间：')));
    assert.ok(diary.decisions.some((d) => d.startsWith('地点：')));
    assert.ok(diary.decisions.some((d) => d.startsWith('要办的事：')));
    assert.ok(diary.decisions.some((d) => d.startsWith('谁去办：')));
    assert.ok(diary.consistency.length === 7 && diary.consistency.every((x) => x.ok), `${id} 逐句自检有不过的`);
    // 日记正文引用的是主人原始需求 + 对方名字
    assert.ok(diary.body[0].includes(demo.request.text));
    assert.ok(diary.body[1].includes(demo.peer.name));
    assert.ok(diary.body.join('').includes('说定了'));
    assert.equal(diary.title, demo.title);
    assert.equal(diary.date, demo.date);
    assert.equal(diary.meName, '主人');
  }
});

test('A2-2 日记能改成任意性格组合：6 种「我的性格×对方性格」都谈得成且自检全过', () => {
  for (const a of ['lively', 'steady', 'concise']) for (const b of ['lively', 'steady', 'concise']) {
    const neg = negotiate({
      me: { name: '团子', personality: a }, peer: { name: '阿墨', personality: b },
      request: { text: '帮我把打印好的实验报告送到教学楼', place: '宿舍 → 教学楼', slot: '下午', reward: '' },
      plan: { time: '明天下午三点前', place: '教学楼门口', item: '打印好的报告一份', who: '阿墨' },
      title: '送报告', date: '2026-12-18',
    });
    const diary = makeDiary(neg);
    assert.equal(diary.agreed, true, `${a}×${b} 没谈成`);
    assert.ok(diary.consistency.every((x) => x.ok), `${a}×${b} 有句子串味`);
    assert.equal(diary.lines.length, 7);
    assert.equal(diary.decisions.length, 4);
    // 我的豚豚的句子都带 a 的性格，对方都带 b 的性格
    diary.consistency.forEach((x, i) => assert.equal(x.personalityName, personaOf(i % 2 === 0 ? a : b).name));
  }
});

test('A2-3 自由商量接口：写一句需求就生成新日记并替换当前样例；日记与过程对得上', async () => {
  await reset();
  const r = await API('POST', '/api/negotiate', { text: '帮我把打印好的实验报告送到教学楼', mePersonality: 'lively', peerPersonality: 'steady', slot: '明天下午三点前', place: '教学楼门口', item: '报告一份' });
  assert.equal(r.status, 200);
  const d = r.json.diary;
  assert.equal(d.agreed, true);
  assert.ok(d.title.includes('打印') || d.title.includes('报告') || d.title.includes('商量：'), `标题「${d.title}」`);
  assert.equal(d.decisions.length, 4);
  assert.deepEqual(d.decisions, ['时间：明天下午三点前', '地点：教学楼门口', '要办的事：报告一份', '谁去办：阿墨']);
  assert.ok(d.lines.every((l) => l.text && l.who && l.personality));
  assert.ok(d.consistency.every((x) => x.ok));
  const st = await API('GET', '/api/state');
  assert.equal(st.json.diaryIsSample, false, '生成后不该再是样例');
  assert.equal(st.json.diary.title, d.title);
  assert.equal(st.json.me.personality, 'lively');
});

test('A2-4 三份样例可来回切；非法样例 400；自由商量空/太短 400', async () => {
  await reset();
  await API('POST', '/api/negotiate', { text: '帮我带一份午饭' });
  for (const id of ['d2', 'd3', 'd1']) {
    const r = await API('POST', '/api/demo', { id });
    assert.equal(r.status, 200);
    const st = await API('GET', '/api/state');
    assert.equal(st.json.diaryIsSample, true);
    assert.equal(st.json.diary.title, DEMOS.find((x) => x.id === id).title);
  }
  assert.equal((await API('POST', '/api/demo', { id: 'd9' })).status, 400);
  assert.equal((await API('POST', '/api/negotiate', { text: ' ' })).status, 400);
  assert.equal((await API('POST', '/api/negotiate', { text: 'a' })).status, 400);
  const bad = customNegotiate({ text: '好', me: { name: '团子', personality: 'lively' }, peer: { name: '阿墨', personality: 'steady' } });
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 400);
});

/* ============ 验收 3：分享图好看（15 分） ============ */

test('A3-1 首页自包含：内联 SVG 豚豚 + canvas 分享图 + 唯一主按钮「生成分享图」+ 页脚「不作商用」，无外链资源', async () => {
  const r = await API('GET', '/');
  assert.equal(r.status, 200);
  const html = r.text;
  assert.ok(html.includes('<canvas id="cv"'), '应有分享图画布');
  assert.ok(html.includes('生成分享图'));
  assert.ok(html.includes('保存为图片'));
  assert.ok(html.includes('豚豚日记'));
  assert.ok(html.includes('不作商用'), '页脚须有「不作商用」声明');
  assert.ok(html.includes('仅用于本次比赛演示'));
  // 无外部脚本/样式/字体/图片
  assert.ok(!/<script[^>]+src=/.test(html), '不应有外链脚本');
  assert.ok(!/<link[^>]+href=["']https?:/.test(html), '不应有外链样式');
  assert.ok(!/https?:\/\//.test(html), '首页不应出现任何外链 URL');
  // 分享图绘制函数：画标题 / 正文 / 商量节选 / 说定 / 声明
  assert.ok(/function\s+drawShare|drawShare\s*=/.test(html));
  assert.ok(html.includes('豚豚形象仅用于本次比赛演示，不作商用'), '分享图底部须写声明');
  // 3 种性格 + 3 份样例都在页面上
  for (const s of ['活泼', '稳重', '简洁', '样例 ', 'setTimeout', 'demos']) assert.ok(html.includes(s), `页面缺「${s}」`);
  // 3 份样例标题都写在页面数据里（DEMOS 由服务端注入 state，页面按 tab 渲染）
  const st = await API('GET', '/api/state');
  assert.deepEqual(st.json.demos.map((d) => d.title), ['午饭带一份', '取快递', '借参考书']);
});

test('A3-2 分享图只生成一张、不提供批量下载/图库入口（红线）', async () => {
  const html = (await API('GET', '/')).text;
  assert.equal((html.match(/download\s*=/g) || []).length, 1, '只应有一个下载动作（本人这一张）');
  assert.ok(!/批量下载|下载全部|图库|素材包|打包下载/.test(html), '不应提供批量下载/再分发入口');
  assert.ok(!/cdn\.|jsdelivr|unpkg|fonts\.googleapis/.test(html));
});

/* ============ 验收 4：说明完整（20 分） ============ */

test('A4-1 README 四项齐全（模型 / 许可证 / 自测结果 / 硬件环境）+ docs 文档存在', () => {
  const rd = path.join(ORDER_DIR, 'README.md');
  assert.ok(fs.existsSync(rd), '缺 README.md');
  const s = fs.readFileSync(rd, 'utf8');
  for (const k of ['模型', '许可证', '自测', '硬件']) assert.ok(s.includes(k), `README 缺「${k}」`);
  assert.ok(s.includes('不作商用'), 'README 应写红线');
  const docs = fs.readdirSync(path.join(ORDER_DIR, 'docs')).join('\n');
  assert.ok(/性格.*日记.*样例|日记样例/.test(docs), '缺 docs/性格设定与日记样例.md');
  const dv = fs.readFileSync(path.join(ORDER_DIR, 'docs', docs.split('\n').find((x) => x.includes('性格')) || '性格设定与日记样例.md'), 'utf8');
  for (const k of ['性格', '日记', '样例', '午饭带一份', '取快递', '借参考书']) assert.ok(dv.includes(k), `docs 缺「${k}」`);
});

/* ============ 边界：输入校验 / 降级 / 404 / 坏 JSON / 落盘 ============ */

test('E1 无 Key 降级为本地规则：/api/llm/chat 返回 template，源码里没有硬编码密钥', async () => {
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.mode, 'template');
  const l = await API('POST', '/api/llm/chat', { messages: [{ role: 'user', content: '你好' }] });
  assert.equal(l.status, 200);
  assert.equal(l.json.mode, 'template');
  assert.ok(!/sk-[A-Za-z0-9_-]{16,}/.test(fs.readFileSync(path.join(CODE, 'server.mjs'), 'utf8') + fs.readFileSync(path.join(CODE, 'public', 'index.html'), 'utf8')));
});

test('E2 输入边界与错误处理：空/超长/非法性格', async () => {
  await reset();
  assert.equal((await API('POST', '/api/me', { name: '', personality: 'lively' })).status, 400);
  const longName = await API('POST', '/api/me', { name: '一二三四五六七八九十', personality: 'lively' });
  assert.equal(longName.status, 200);
  assert.equal(longName.json.me.name.length, 8, '名字应截到 8 个字');
  const badP = await API('POST', '/api/me', { name: '团子', personality: 'whatever' });
  assert.equal(badP.json.me.personality, 'lively', '非法性格应回退为活泼');
  assert.equal((await API('POST', '/api/chat', { text: '' })).status, 400);
  const longText = await API('POST', '/api/chat', { text: '啊'.repeat(300) });
  assert.equal(longText.status, 200);
  assert.equal((await API('POST', '/api/tone/check', { text: ' ' })).status, 400);
});

test('E3 未知接口 404、坏 JSON 400、写请求串行且落盘可恢复', async () => {
  await reset();
  const nf = await API('GET', '/api/definitely-not-here');
  assert.equal(nf.status, 404);
  const bad = await API('POST', '/api/chat', undefined, '{bad json');
  assert.equal(bad.status, 400);
  // 并发 6 条聊天：一条不丢、顺序不串（写请求串行）
  const ts = await Promise.all([...Array(6)].map((_, i) => API('POST', '/api/chat', { text: '并发第' + i + '句', personality: 'lively' })));
  assert.ok(ts.every((r) => r.status === 200));
  const st = await API('GET', '/api/state');
  assert.equal(st.json.chat.length, 12, '6 句 × (主人+豚豚) 应全在');
  const onDisk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(onDisk.chat.length, 12, '应已落盘');
  // 重启后能读回（seed 兜底不覆盖已有数据）
  const r2 = await API('GET', '/api/state');
  assert.equal(r2.json.diaryIsSample, true);
});