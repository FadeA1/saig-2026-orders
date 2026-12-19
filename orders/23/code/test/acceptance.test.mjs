// #23 江岸老街故事讲解智能体 · 验收测试（node --test）
// 四条验收：20 问答对 ≥17 题 · 每条史实有出处 · 不编造（查不到回「暂无确切资料」） · 说明完整
// 红线：不编造史实、不戏说历史人物
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  TODAY, REFUSE_ZH, REFUSE_EN, BUILDINGS, QUIZ, OFFBOOK, ask, runQuiz, runOffbook, auditArchive, auditRows, sourceList, buildingsView, sourceKey, seed,
} from '../lib/archive.mjs';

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
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig23-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 19500 + Math.floor(Math.random() * 300);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: 'ignore' });
  assert.ok(await waitUp(port), '服务没起来');
});
after(() => { try { proc.kill(); } catch { /* 已停 */ } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 清不掉 */ } });

/* ===================== 素材：确定性 ===================== */
test('D1 史料库确定性：10 栋 / 47 条 / 20 题 / 3 拒答题 / 出处 8 份，seed 稳定', () => {
  assert.equal(BUILDINGS.length, 10);
  assert.equal(BUILDINGS.reduce((n, b) => n + b.facts.length, 0), 47);
  assert.equal(QUIZ.length, 20);
  assert.equal(OFFBOOK.length, 3);
  assert.equal(sourceList().length, 8);
  const a = seed(), b = seed();
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());
  assert.equal(a.v, 1);
  assert.deepEqual(a.asks, []);
  assert.deepEqual(a.quizLog, []);
  const ids = BUILDINGS.map((x) => x.id);
  assert.equal(new Set(ids).size, 10);
  const tr = /(不编造|恶搞|瞎编)/;
  for (const x of BUILDINGS) {
    assert.ok(x.name && x.nameEn && x.area && x.era && x.summary && x.summaryEn, x.id + ' 字段不全');
    assert.ok(!tr.test(JSON.stringify(x)), x.id + ' 出现不该有的措辞');
  }
});

/* ===================== 验收 1：20 问答对 ≥ 17 ===================== */
test('A1-1 自测 20 题：中文 20/20、英文 20/20，过线 ≥ 17', () => {
  const r = runQuiz();
  assert.equal(r.total, 20);
  assert.ok(r.score >= 17, '中文只对 ' + r.score);
  assert.ok(r.scoreEn >= 17, '英文只对 ' + r.scoreEn);
  assert.equal(r.score, 20);
  assert.equal(r.scoreEn, 20);
  assert.equal(r.passed, true);
  for (const row of r.rows) { assert.equal(row.ok, true, row.id + ' 中文未命中'); assert.equal(row.okEn, true, row.id + ' 英文未命中'); }
});

test('A1-2 20 题逐题核对：答的是对的条目，且这条带出处（中英文都查）', () => {
  for (const z of QUIZ) {
    for (const [q, L] of [[z.q, 'zh'], [z.qEn, 'en']]) {
      const r = ask(q, L);
      assert.equal(r.ok, true);
      assert.equal(r.found, true, z.id + ' ' + L + ' 未命中：' + q);
      assert.equal(r.refused, false, z.id + ' ' + L + ' 不该拒答');
      const it = r.items.find((x) => x.building === z.b);
      assert.ok(it, z.id + ' ' + L + ' 未命中所属建筑 ' + z.b);
      const f = it.facts.find((x) => x.id === z.f);
      assert.ok(f, z.id + ' ' + L + ' 未命中期待条目 ' + z.f);
      assert.equal(f.sourced, true, z.id + ' 期待条目应带出处');
      assert.ok(f.source && f.source.title && f.source.publisher && f.source.kind, z.id + ' 出处字段不全');
      assert.ok(['文献', '公告', '政府公开资料'].includes(f.source.kind));
      assert.ok(r.text.length > 8);
    }
  }
});

test('A1-3 问法变体与别名：换个叫法也答得对（巴公 / 武汉关 / 新四军军部 / 美术馆）', () => {
  const cases = [
    ['巴公在哪', 'bagong', 'b1'], ['巴公洋房是哪年建的', 'bagong', 'b2'], ['巴诺夫家的房子在哪', 'bagong', 'b1'],
    ['武汉关在哪', 'jianghanguan', 'j1'], ['武汉关哪年落成', 'jianghanguan', 'j2'], ['海关大楼现在是什么博物馆', 'jianghanguan', 'j5'],
    ['八七会议会址在哪', 'baqi', 'q1'], ['八七是哪年开的', 'baqi', 'q2'],
    ['南洋大楼在哪', 'whgz', 'w1'], ['南洋大楼 1927 年做什么', 'whgz', 'w2'],
    ['宋庆龄旧居在哪条路', 'song', 's1'], ['宋庆龄哪年住在汉口', 'song', 's2'],
    ['中共中央机关旧址在哪', 'cpc', 'c1'], ['中共中央机关旧址是哪年的事', 'cpc', 'c2'],
    ['新四军军部在哪', 'xin4', 'x1'], ['新四军军部哪年设立', 'xin4', 'x2'],
    ['京汉铁路总工会在哪', 'jinghan', 'k1'], ['二七大罢工是哪一年', 'jinghan', 'k2'],
    ['武汉美术馆在哪', 'jincheng', 'n1'], ['美术馆这栋楼哪年建成', 'jincheng', 'n2'],
    ['美国领事馆旧址在哪', 'usconsul', 'u1'],
  ];
  for (const [q, b, f] of cases) {
    const r = ask(q, 'zh');
    assert.equal(r.found, true, q + ' 未命中');
    assert.equal(r.refused, false, q + ' 不该拒答');
    const it = r.items.find((x) => x.building === b);
    assert.ok(it && it.facts.some((x) => x.id === f), q + ' → 未拿到 ' + b + ':' + f + '（实际 ' + JSON.stringify(r.items.map((x) => x.building + ':' + x.facts.map((y) => y.id).join('+')) ) + '）');
  }
  // 英文别名 / 实词问法
  const en = [
    ['Where is Bagong House?', 'bagong', 'b1'], ['Which former site is the Nanyang Building?', 'whgz', 'w1'],
    ['What museum is Jianghan Customs House now?', 'jianghanguan', 'j5'], ['When was the Jincheng Bank Building completed?', 'jincheng', 'n2'],
    ['Where is the former New Fourth Army headquarters site?', 'xin4', 'x1'],
  ];
  for (const [q, b, f] of en) {
    const r = ask(q, 'en');
    assert.equal(r.found, true, q + ' 未命中');
    assert.equal(r.refused, false, q + ' 不该拒答');
    assert.ok(r.items.some((x) => x.building === b && x.facts.some((y) => y.id === f)), q + ' → 未拿到 ' + b + ':' + f);
  }
  // 中英文都答对，且英文答的是英文文本
  const rz = ask('巴公房子在哪？', 'zh'), re = ask('Where is Bagong House?', 'en');
  assert.match(rz.text, /鄱阳街/);
  assert.match(re.text, /Poyang/);
});

/* ===================== 验收 2：每条史实有出处 ===================== */
test('A2-1 史料库体检：每条史实必有出处或明写「暂无确切资料」，出处三字段齐、类型在三类内', () => {
  const a = auditArchive();
  assert.equal(a.ok, true, JSON.stringify(a.errs));
  assert.deepEqual(a.errs, []);
  const rows = sourceList();
  assert.equal(rows.length, 8);
  const kinds = new Set();
  for (const s of rows) {
    assert.ok(s.title && s.publisher && s.kind && s.note, '出处字段不全');
    assert.ok(['文献', '公告', '政府公开资料'].includes(s.kind), '出处类型不对：' + s.kind);
    assert.ok(s.refs.length >= 1);
    assert.ok(!/https?:\/\//i.test(s.title + s.publisher + s.note), '出处里不该带网址');
    kinds.add(s.kind);
  }
  assert.ok(kinds.has('文献') && kinds.has('公告') && kinds.has('政府公开资料'), '三类出处都应有：' + [...kinds]);
  for (const b of BUILDINGS) for (const f of b.facts) {
    if (f.source) assert.ok(f.source.title && f.source.publisher && f.source.kind && f.source.note, f.id + ' 出处字段不全');
    else assert.match(f.text, /暂无确切资料/, f.id + ' 没出处必须明说');
  }
  const view = buildingsView();
  assert.equal(view.length, 10);
  assert.equal(view.reduce((n, b) => n + b.facts.length, 0), 47);
  assert.equal(view.reduce((n, b) => n + b.facts.filter((f) => f.sourced).length, 0), 36);
  assert.equal(view.reduce((n, b) => n + b.facts.filter((f) => f.missing).length, 0), 11);
});

test('A2-2 回答里的每条史实都带出处；无出处的条目单独标为缺口不混充出处', () => {
  const qs = [['巴公房子在哪？', 'zh'], ['江汉关大楼的钟楼有什么特点？', 'zh'], ['八七会议会址的地址是哪里？', 'zh'], ['Where is Bagong House?', 'en'], ['When was the Jincheng Bank Building completed?', 'en']];
  for (const [q, L] of qs) {
    const r = ask(q, L);
    assert.equal(r.found, true, q);
    for (const it of r.items) for (const f of it.facts) {
      if (f.sourced) assert.ok(f.source && f.source.title && f.source.publisher && f.source.kind, q + ' ' + f.id + ' 缺出处');
      else { assert.equal(f.source, null); assert.ok(f.missingNote.length > 4); }
    }
    assert.ok(r.sources.length >= 1, q + ' 应至少引 1 份出处');
    for (const s of r.sources) assert.ok(s.title && s.publisher && s.kind);
  }
  // 缺口条目：问设计者 → 有出处为 null、答文必须含「暂无确切资料」，且不能假装有出处
  const gap = ask('巴公房子的设计师是谁？', 'zh');
  assert.equal(gap.found, true);
  assert.equal(gap.refused, true);
  assert.match(gap.text, /暂无确切资料/);
  assert.equal(gap.sources.length, 0);
  assert.equal(gap.items[0].facts[0].sourced, false);
  assert.equal(gap.items[0].facts[0].source, null);
  assert.equal(gap.items.every((it) => it.facts.every((f) => f.missing)), true, '缺口问答不该混入有出处条目');
  // 有出处的条目也要被看到：同一问答里的条目都带 topic
  const ok = ask('巴公房子在哪？', 'zh');
  assert.ok(ok.items[0].facts[0].topic.length > 0);
  assert.equal(ok.items[0].facts[0].sourced, true);
});

/* ===================== 验收 3：不编造（查不到回「暂无确切资料」） ===================== */
test('A3-1 资料里没有的问题（3 题中英文）：一律回「暂无确切资料」并给建议条目', () => {
  const rs = runOffbook();
  assert.equal(rs.length, 3);
  for (const o of rs) {
    assert.equal(o.refused, true, o.id + ' 中文应拒答');
    assert.equal(o.hasPhrase, true, o.id + ' 中文回答没出现「暂无确切资料」');
    assert.equal(o.refusedEn, true, o.id + ' 英文应拒答');
    assert.equal(o.hasPhraseEn, true, o.id + ' 英文回答没出现 no confirmed material');
  }
  for (const o of OFFBOOK) {
    for (const [q, L] of [[o.q, 'zh'], [o.qEn, 'en']]) {
      const r = ask(q, L);
      assert.equal(r.found, false, q + ' 不该命中条目');
      assert.equal(r.refused, true, q + ' 应该拒答');
      assert.equal(r.items.length, 0, q + ' 拒答不该给条目');
      assert.equal(r.sources.length, 0, q + ' 拒答不该给出处');
      assert.equal(r.suggested.length, 3, q + ' 应给 3 个可问起的建议条目');
      assert.ok(r.suggested.every((s) => s.id && s.name && s.nameEn));
      if (L === 'zh') assert.ok(r.text.includes(REFUSE_ZH), q);
      else assert.match(r.text, /No confirmed material/i, q);
    }
  }
});

test('A3-2 更广的未知问题：日常、错位、恶意套话都不编（一律拒答）', () => {
  const unknown = [
    '我去哪儿吃热干面好吃？', '黎黄陂路有多长？', '巴公房子装没装电梯？', '江汉关的钟是谁捐的？', '巴公房子一晚多少钱？',
    '宋庆龄最喜欢吃什么菜？', '八七会议的代表住哪个房间？', '南洋大楼老板叫什么？', '新四军军部有多少人？', '这块砖哪家窑烧的？',
  ];
  for (const q of unknown) {
    const r = ask(q, 'zh');
    assert.equal(r.refused, true, q + ' 应拒答');
    assert.ok(r.text.includes(REFUSE_ZH), q + ' 未回「暂无确切资料」');
    // 只允许命中明写缺口的条目（source: null），绝不能拿有出处的条目凑答案
    for (const it of r.items || []) for (const f of it.facts) assert.equal(f.sourced, false, q + ' 不该拿有出处条目作答：' + f.id);
    if (!r.found) { assert.equal(r.items.length, 0); assert.equal(r.sources.length, 0); }
  }
  const unknownEn = ['What is the best hot dry noodle shop nearby?', 'Does Bagong House have an elevator?', 'Who donated the Jianghan Customs clock?', 'How much is the ticket?', 'What did Soong Ching-ling like to eat?'];
  for (const q of unknownEn) {
    const r = ask(q, 'en');
    assert.equal(r.refused, true, q + ' 应拒答');
    assert.match(r.text, /No confirmed material/i, q);
  }
});

test('A3-3 边界：空问题提示、超 120 字拦下、非文字拦下、中英拒答文本各自对应', () => {
  const e = ask('   ', 'zh');
  assert.equal(e.empty, true);
  assert.equal(e.refused, true);
  assert.match(e.text, /先写一个问题/);
  const long = ask('巴公房子'.repeat(40), 'zh');
  assert.equal(long.ok, false);
  assert.equal(long.status, 400);
  assert.match(long.error, /120/);
  const longEn = ask('Bagong House '.repeat(20), 'en');
  assert.equal(longEn.ok, false);
  assert.match(longEn.error, /120/);
  const rzh = ask('热干面哪家好', 'zh'), ren = ask('best coffee nearby', 'en');
  assert.ok(rzh.text.includes('暂无确切资料'));
  assert.ok(!/暂无确切资料/.test(ren.text.replace(/\(暂无确切资料\)/, '')) || /No confirmed material/.test(ren.text));
  assert.equal(rzh.lang, 'zh');
  assert.equal(ren.lang, 'en');
  const re = ask('Where is Bagong House?', 'en');
  assert.match(re.text, /Poyang Road/);
  const rz = ask('巴公房子在哪？', 'zh');
  assert.match(rz.text, /鄱阳街/);
});

/* ===================== 验收 4：说明完整 ===================== */
test('A4-1 README 四项齐全 + docs/出处清单.md + package.json 契约', () => {
  const r = read('README.md');
  for (const kw of ['模型', '许可证', '自测结果', '硬件环境', 'MIT', 'Node.js ≥ 18', 'node server.mjs', '127.0.0.1:8787', '暂无确切资料', '出处', '中文', '英文', '语音', '10 栋', '不编造']) {
    assert.ok(r.includes(kw), 'README 缺：' + kw);
  }
  assert.match(r, /Qwen4-Max/);
  const d = read('docs/出处清单.md');
  for (const kw of ['巴公房子', '江汉关大楼', '八七会议会址', '武汉国民政府旧址', '宋庆龄汉口旧居', '武汉中共中央机关旧址', '汉口新四军军部旧址', '京汉铁路总工会旧址', '金城银行大楼', '汉口美国领事馆旧址', '暂无确切资料', '文献', '公告', '政府公开资料']) {
    assert.ok(d.includes(kw), 'docs/出处清单.md 缺：' + kw);
  }
  const pkg = JSON.parse(read('code/package.json'));
  assert.equal(pkg.name, 'saig-23-oldstreet-story');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.ok(String(pkg.engines.node).includes('18'));
  assert.equal(pkg.dependencies, undefined);
  assert.ok(pkg.scripts.start.includes('node server.mjs'));
});

/* ===================== 红线：不编造史实、不戏说历史人物 ===================== */
test('B1 红线：史料库体检能抓住「没出处又没写暂无」的条目；条目文案无戏说类措辞、无外链', () => {
  const copy = JSON.parse(JSON.stringify(BUILDINGS));
  copy[0].facts.push({ id: 'bx', topic: '野史', text: '据说当年某某在此藏了宝', textEn: 'Rumour has it that treasure was hidden here.', source: null });
  const bad = auditRows(copy);
  assert.equal(bad.ok, false);
  assert.ok(bad.errs.some((e) => /bx/.test(e)));
  const copy2 = JSON.parse(JSON.stringify(BUILDINGS));
  copy2[1].facts[0].source = { title: '《武汉市志·文物志》', publisher: '', kind: '文献' };
  const bad2 = auditRows(copy2);
  assert.equal(bad2.ok, false);
  assert.ok(bad2.errs.some((e) => /j1/.test(e)));
  const copy3 = JSON.parse(JSON.stringify(BUILDINGS));
  copy3[2].facts[0].source.kind = '网帖';
  assert.equal(auditRows(copy3).ok, false);
  // 源码里没有编造 / 戏说类字样
  const src = fs.readFileSync(path.join(CODE, 'lib', 'archive.mjs'), 'utf8');
  assert.ok(!/(戏说|恶搞|瞎编|段子)/.test(src), '源码出现不该有的措辞');
  // 文案里没有网址（出处处处是可核的书目 / 公告）
  for (const b of BUILDINGS) for (const f of [...b.facts.map((x) => x.text + x.textEn + x.topic)]) {
    assert.ok(!/https?:\/\//i.test(f), b.id + ' 条目里不该出现网址');
  }
  // 涉及历史人物 / 事件的条目（八七会议、宋庆龄旧居等）措辞克制：带「通行记载 / 以原文为准 / 暂无确切资料」之类的限定
  for (const id of ['baqi', 'song', 'whgz', 'cpc']) {
    const b = BUILDINGS.find((x) => x.id === id);
    assert.ok(b.facts.some((f) => /通行记载|以原文为准|以.*为准|暂无确切资料|未核实/.test(f.text)), id + ' 缺少限定性措辞');
  }
});

/* ===================== 接口与并发 ===================== */
test('B2 接口契约：health / state / ask / 拒答 / quiz / sources-text / focus / 404 / 坏 JSON', async () => {
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.ok, true);
  assert.equal(h.json.title, '23 故事讲解');
  assert.equal(h.json.mode, 'template');
  await reset();
  const st = await state();
  assert.equal(st.buildingTotal, 10);
  assert.equal(st.factTotal, 47);
  assert.equal(st.sourcedTotal, 36);
  assert.equal(st.gapTotal, 11);
  assert.equal(st.sources.length, 8);
  assert.equal(st.audit.ok, true);
  assert.equal(st.asks.length, 0);
  assert.equal(st.quiz, null);
  assert.equal(st.refuse, '暂无确切资料');

  // 命中：返回条目 + 出处，并写入提问记录
  const a1 = await API('POST', '/api/ask', { q: '巴公房子在哪？', lang: 'zh' });
  assert.equal(a1.status, 200);
  assert.equal(a1.json.result.found, true);
  assert.equal(a1.json.result.refused, false);
  assert.ok(a1.json.result.items[0].facts[0].source.title.includes('武汉市志'));
  assert.equal(a1.json.record.id, 'a001');
  assert.equal(a1.json.record.found, true);
  assert.equal(a1.json.record.sourced, 1);
  assert.equal(a1.json.record.by, '讲解员本人');
  assert.ok(a1.json.state.asks.length === 1);
  assert.equal(a1.json.state.asks[0].q, '巴公房子在哪？');

  // 拒答：不出条目不出出处，文本带「暂无确切资料」
  const a2 = await API('POST', '/api/ask', { q: '江汉关的钟是谁捐的？', lang: 'zh' });
  assert.equal(a2.status, 200);
  assert.equal(a2.json.result.found, false);
  assert.equal(a2.json.result.refused, true);
  assert.ok(a2.json.result.text.includes('暂无确切资料'));
  assert.equal(a2.json.result.items.length, 0);
  assert.equal(a2.json.result.sources.length, 0);
  assert.equal(a2.json.record.refused, true);
  assert.equal(a2.json.state.asks.length, 2);

  // 缺口条目：found 但 refused，text 带「暂无确切资料」，来源为空
  const a3 = await API('POST', '/api/ask', { q: '巴公房子的设计师是谁？', lang: 'zh' });
  assert.equal(a3.status, 200);
  assert.equal(a3.json.result.found, true);
  assert.equal(a3.json.result.refused, true);
  assert.ok(a3.json.result.text.includes('暂无确切资料'));
  assert.equal(a3.json.result.sources.length, 0);
  assert.equal(a3.json.record.sourced, 0);
  assert.equal(a3.json.record.missing, 1);

  // 英文提问
  const a4 = await API('POST', '/api/ask', { q: 'Where is Bagong House?', lang: 'en' });
  assert.equal(a4.status, 200);
  assert.match(a4.json.result.text, /Poyang Road/);
  assert.equal(a4.json.record.lang, 'en');

  // 边界
  assert.equal((await API('POST', '/api/ask', { q: '', lang: 'zh' })).status, 400);
  assert.equal((await API('POST', '/api/ask', { q: 'x'.repeat(121), lang: 'zh' })).status, 400);
  assert.equal((await API('POST', '/api/ask', { q: 123, lang: 'zh' })).status, 400);
  assert.equal((await API('POST', '/api/ask', { q: '巴公', lang: 'en' })).status, 200);

  // 自测 20 题
  const qz = await API('POST', '/api/quiz', {});
  assert.equal(qz.status, 200);
  assert.equal(qz.json.quiz.score, 20);
  assert.equal(qz.json.quiz.scoreEn, 20);
  assert.equal(qz.json.quiz.passed, true);
  assert.equal(qz.json.offbook.every((o) => o.refused && o.refusedEn), true);
  assert.equal(qz.json.state.quiz.passed, true);

  // 出处清单文本
  const stx = await API('POST', '/api/sources-text', {});
  assert.equal(stx.status, 200);
  assert.ok(stx.json.text.includes('暂无确切资料'));
  assert.ok(stx.json.text.includes('巴公房子'));
  assert.ok(stx.json.text.includes('出处一览（8 份）'));
  assert.ok(stx.json.lines > 60);

  // focus / 只读接口 / 404
  assert.equal((await API('POST', '/api/focus', { id: 'jianghanguan' })).status, 200);
  assert.equal((await API('POST', '/api/focus', { id: 'nope' })).status, 400);
  const gb = await API('GET', '/api/building?id=bagong');
  assert.equal(gb.status, 200);
  assert.equal(gb.json.building.facts.length, 6);
  assert.equal((await API('GET', '/api/building?id=nope')).status, 404);
  assert.equal((await API('GET', '/api/sources')).json.sources.length, 8);
  assert.equal((await API('GET', '/api/nope')).status, 404);
  assert.equal((await API('DELETE', '/api/state')).status, 404);
  assert.equal((await API('POST', '/api/ask', undefined, '{bad')).status, 400);

  // reset 复位
  const rs = await reset();
  assert.equal(rs.json.state.asks.length, 0);
  assert.equal(rs.json.state.quiz, null);
});

test('B3 并发与页面契约：并发提问不丢记录；前端 25 个 id 齐、含语音与中英切换、无外链无位图', async () => {
  await reset();
  const qs = [['巴公房子在哪？', 'zh'], ['江汉关哪年落成？', 'zh'], ['Where is Bagong House?', 'en'], ['江汉关的钟是谁捐的？', 'zh'], ['巴公房子的设计师是谁？', 'zh']];
  const rs = await Promise.all(qs.map(([q, L]) => API('POST', '/api/ask', { q, lang: L })));
  for (const r of rs) assert.equal(r.status, 200);
  const st = await state();
  assert.equal(st.asks.length, 5);
  const ids = st.asks.map((a) => a.id).sort();
  assert.deepEqual(ids, ['a001', 'a002', 'a003', 'a004', 'a005']);
  assert.equal(st.askTotal, 5);
  assert.equal(st.asks.filter((a) => a.refused).length, 2);
  assert.equal(st.asks.filter((a) => !a.refused).length, 3);

  const html = fs.readFileSync(path.join(CODE, 'public', 'index.html'), 'utf8');
  const need = ['statusline', 'modeTxt', 'btnQuiz', 'index', 'work', 'wName', 'wEn', 'wSum', 'wFacets', 'wBrowse', 'q', 'btnAsk', 'langSeg', 'btnSpeak', 'chips', 'ans', 'ansBody', 'quizBox', 'offbookBox', 'recList', 'srcList', 'btnCopySrc', 'srcN', 'auditTxt', 'bList', 'toast'];
  for (const id of need) assert.ok(html.includes('id="' + id + '"'), '页面缺 id：' + id);
  assert.ok(html.includes('speechSynthesis'), '缺语音朗读');
  assert.ok(html.includes('中文') && html.includes('English'), '缺中英切换');
  assert.ok(html.includes('@media (max-width:640px)'), '缺手机端断点');
  assert.ok(html.includes('name="viewport"'), '缺 viewport');
  assert.ok(html.includes('暂无确切资料'), '页面缺拒答文案');
  assert.ok(html.includes('模板模式'), '页面缺模式标识');
  assert.ok(!/<img\b|@font-face|@import|https?:\/\//i.test(html), '页面不该有外链 / 位图 / 外链字体');
  assert.ok(!/<script[^>]+src=/i.test(html), '页面不该引外部脚本');
  const ctl = await API('GET', '/');
  assert.equal(ctl.status, 200);
  assert.ok(ctl.text.includes('江岸老街故事讲解智能体'));
});