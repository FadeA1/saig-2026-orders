// 验收用例：逐条对应订单 #31 的 100 分标准与红线。运行：node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { QUESTIONS, QUESTION_COUNT, complete } from '../lib/questions.mjs';
import { diagnose } from '../lib/diagnose.mjs';
import { quote, ROLE_RATES, INCLUDED, EXCLUDED } from '../lib/pricing.mjs';
import { renderMarkdown, renderHtml, benefitHits } from '../lib/report.mjs';
import { CASES } from '../lib/cases.mjs';
import { createApp } from '../server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = CASES[0].answers;

test('30 分 · 20 分钟内出报告：问题数 ≤10，流程可在 20 分钟内完成', () => {
  assert.ok(QUESTION_COUNT <= 10, '问题数必须 ≤10');
  assert.equal(QUESTIONS.length, 8);
  const t0 = Date.now();
  const rep = diagnose(A);
  const md = renderMarkdown(rep, { elapsedSec: 1 });
  assert.ok(Date.now() - t0 < 20 * 60 * 1000);
  assert.match(md, /诊断用时/);
  assert.match(md, /8 个（要求 10 个以内）/);
});

test('35 分 · 建议具体可落地：3 条且字段齐全', () => {
  const rep = diagnose(A);
  assert.equal(rep.agents.length, 3);
  for (const a of rep.agents) {
    assert.ok(a.name && a.scenario && a.input && a.output && a.trigger && a.boundaries);
    assert.ok(a.steps.length >= 3, a.name + ' 流程步骤不足');
    assert.ok(a.requires.length >= 2, a.name + ' 依赖条件不足');
    assert.ok(a.acceptance.length >= 2, a.name + ' 验收用例不足');
    assert.ok(a.workdays.text && a.workdays.personDays > 0);
  }
  assert.equal(new Set(rep.agents.map((a) => a.id)).size, 3, '不得重复建议');
});

test('35 分 · 建议随答案变化（不是固定模板）', () => {
  const x = diagnose(CASES[0].answers).agents.map((a) => a.id).join();
  const y = diagnose(CASES[1].answers).agents.map((a) => a.id).join();
  const z = diagnose(CASES[2].answers).agents.map((a) => a.id).join();
  assert.notEqual(x, y);
  assert.notEqual(y, z);
});

test('15 分 · 价格区间有依据：可逐项复算', () => {
  const rep = diagnose(A);
  assert.ok(rep.pricingBasis.formula.includes('人天'));
  assert.equal(Object.keys(rep.pricingBasis.roleRates).length, Object.keys(ROLE_RATES).length);
  for (const a of rep.agents) {
    assert.ok(a.price.min > 0 && a.price.max >= a.price.min);
    assert.ok(a.price.lines.length >= 2);
    const sumMin = a.price.lines.reduce((s, l) => s + l.min, 0);
    const sumMax = a.price.lines.reduce((s, l) => s + l.max, 0);
    assert.ok(Math.abs(sumMin - a.price.min) <= 200, a.name + ' 下限不可复算');
    assert.ok(Math.abs(sumMax - a.price.max) <= 200, a.name + ' 上限不可复算');
    for (const l of a.price.lines) {
      const r = ROLE_RATES[l.role];
      assert.equal(l.min, Math.round(l.days * r.min / 100) * 100);
      assert.equal(l.max, Math.round(l.days * r.max / 100) * 100);
    }
  }
  assert.equal(quote([{ role: 'build', days: 1 }]).min, 2000);
  const md = renderMarkdown(rep);
  assert.match(md, /价格依据（可逐项复算）/);
  assert.match(md, /报价包含/);
  assert.match(md, /报价不含/);
  INCLUDED.slice(0, 2).forEach((s) => assert.ok(md.includes(s)));
  EXCLUDED.slice(0, 2).forEach((s) => assert.ok(md.includes(s)));
});

test('20 分 · 说明完整：五个章节 + 现状 + 假设 + 边界 + 下一步', () => {
  const md = renderMarkdown(diagnose(A));
  ['## 一、现状', '## 二、3 个可落地的智能体建议', '## 三、工期与价格总表', '## 四、假设与边界', '## 五、下一步'].forEach((s) => assert.ok(md.includes(s), '缺章节 ' + s));
  assert.match(md, /未做现场调研/);
  assert.match(md, /样例企业为虚构/);
  assert.match(md, /不构成正式报价单/);
});

test('红线 · 不承诺收益数字（源码报告 + 3 份样例报告全部扫描）', () => {
  for (const c of CASES) {
    const rep = diagnose(c.answers);
    assert.deepEqual(benefitHits(renderMarkdown(rep)), [], c.reportId + ' md');
    assert.deepEqual(benefitHits(renderHtml(rep)), [], c.reportId + ' html');
    for (const ext of ['md', 'html']) {
      const f = path.join(ROOT, 'reports', c.reportId + '.' + ext);
      assert.ok(fs.existsSync(f), '缺样例报告 ' + f);
      assert.deepEqual(benefitHits(fs.readFileSync(f, 'utf8')), [], f);
    }
  }
});

test('3 份样例报告由同一引擎生成，内容与当前引擎一致', () => {
  for (const c of CASES) {
    const rep = diagnose(c.answers);
    const file = fs.readFileSync(path.join(ROOT, 'reports', c.reportId + '.md'), 'utf8');
    assert.ok(file.includes('### 建议 1：' + rep.agents[0].name));
    assert.ok(file.includes('### 建议 2：' + rep.agents[1].name));
    assert.ok(file.includes('### 建议 3：' + rep.agents[2].name));
  }
});

test('端到端：对话 → 出报告 → 下载（含 20 分钟计时字段）', async (t) => {
  const server = http.createServer(createApp());
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  t.after(() => new Promise((r) => server.close(r)));
  const get = async (p) => (await fetch(base + p));
  const post = async (p, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) });

  const cfg = await (await get('/api/config')).json();
  assert.equal(cfg.questionCount, 8);
  const s = (await (await post('/api/session', { company: '验收演示企业' })).json()).session;
  assert.ok(s.startedAt);
  for (const q of cfg.questions) {
    const r = await post('/api/session/' + s.id + '/answer', { key: q.key, value: A[q.key] });
    assert.equal(r.status, 200);
  }
  const g = await post('/api/session/' + s.id + '/report', {});
  const out = await g.json();
  assert.ok(out.meta.elapsedSec >= 0 && out.meta.elapsedSec < 20 * 60, '用时应远小于 20 分钟');
  assert.equal(out.report.agents.length, 3);
  assert.ok(complete(out.report.answers));

  const md = await get('/api/session/' + s.id + '/report.md');
  assert.match(md.headers.get('content-disposition'), /attachment/);
  assert.match(await md.text(), /企业 AI 转型快速诊断报告/);
  const html = await get('/api/session/' + s.id + '/report.html');
  assert.match(html.headers.get('content-disposition'), /attachment/);
  const view = await get('/api/session/' + s.id + '/report.view');
  assert.ok(!(view.headers.get('content-disposition') || '').includes('attachment'));
  assert.match(await view.text(), /一、现状/);

  for (const c of CASES) {
    const d = await get('/api/cases/' + c.id + '/report.md');
    assert.match(d.headers.get('content-disposition'), /attachment/);
  }
  const audit = await (await get('/api/audit')).json();
  assert.ok(audit.audit.some((x) => x.event === 'report'));
});

test('边界：未答完不许出报告；无效选项被拒', async (t) => {
  const server = http.createServer(createApp());
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  t.after(() => new Promise((r) => server.close(r)));
  const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) });
  const s = (await (await post('/api/session', {})).json()).session;
  const bad = await post('/api/session/' + s.id + '/answer', { key: 'industry', value: '不存在的选项' });
  assert.equal(bad.status, 400);
  const early = await post('/api/session/' + s.id + '/report', {});
  assert.equal(early.status, 400);
});
