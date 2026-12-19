// 订单#31 增强测试（Qoder）：整改路线图 / 问题分级 / 价格判断标准 / 工期分析 / AI设置 / 红线
// 旧 acceptance.test.mjs 的 9 条断言不改。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagnose, currentState } from '../lib/diagnose.mjs';
import { renderMarkdown, renderHtml, benefitHits, setAiConfig, aiConfigMask, polishNote } from '../lib/report.mjs';
import { CASES } from '../lib/cases.mjs';

const A = CASES[0].answers;

test('X1 每条建议含整改路线图：4阶段，每阶段有动作/负责角色/时间窗/交付物/风险', () => {
  const r = diagnose(A);
  assert.equal(r.agents.length, 3);
  for (const a of r.agents) {
    assert.ok(Array.isArray(a.remediation) && a.remediation.length === 4, a.name + ' 应有4阶段');
    const phases = a.remediation.map(x => x.phase);
    assert.deepEqual(phases, ['准备', '搭建', '联调', '交付']);
    for (const p of a.remediation) {
      assert.ok(p.window && /第 \d+–\d+ 个工作日/.test(p.window), '时间窗格式');
      assert.ok(p.owner && p.owner.length > 0, '负责角色');
      assert.ok(Array.isArray(p.actions) && p.actions.length >= 2, '动作');
      assert.ok(p.deliverable && p.risk, '交付物与风险');
    }
  }
});

test('X2 现状含问题分级：高/中/低，定性描述带题号来源，无收益数字', () => {
  const r = diagnose(A);
  assert.ok(Array.isArray(r.state.issues) && r.state.issues.length >= 1);
  for (const x of r.state.issues) {
    assert.ok(['高', '中', '低'].includes(x.level));
    assert.ok(x.area && x.detail && x.from);
    assert.deepEqual(benefitHits(x.detail), [], '问题分级含收益数字');
  }
});

test('X3 数据薄弱企业判高级问题；条件成熟企业无高级问题', () => {
  const weak = diagnose({ ...A, data: '几乎没有', it: '没有', ai: '没用过' });
  assert.ok(weak.state.issues.some(x => x.level === '高' && x.area === '数据基础薄弱'));
  const strong = diagnose({ ...A, data: '系统可导出', it: '专职', ai: '已在业务', pains: [], budget: 'gt8' });
  assert.ok(!strong.state.issues.some(x => x.level === '高'));
});

test('X4 价格判断标准与工期分析齐全且无收益数字', () => {
  const r = diagnose(A);
  assert.ok(r.priceCriteria && r.priceCriteria.basis && r.priceCriteria.effort && r.priceCriteria.parallel && r.priceCriteria.judge);
  assert.ok(r.scheduleAnalysis && r.scheduleAnalysis.criticalPath && r.scheduleAnalysis.parallelNote && r.scheduleAnalysis.excluded);
  const all = JSON.stringify(r.priceCriteria) + JSON.stringify(r.scheduleAnalysis);
  assert.deepEqual(benefitHits(all), []);
});

test('X5 报告 Markdown/HTML 含整改路线图、问题分级、价格判断标准、工期分析', () => {
  const r = diagnose(A);
  const meta = { reportId: 'DX-TEST', company: '测试企业', elapsedSec: 30, questionCount: 8 };
  const md = renderMarkdown(r, meta);
  const html = renderHtml(r, meta);
  for (const kw of ['整改路线图', '问题分级', '价格判断标准', '工期合理性分析', '准备阶段动作', '风险与应对']) {
    assert.ok(md.includes(kw), 'MD 缺 ' + kw);
    assert.ok(html.includes(kw), 'HTML 缺 ' + kw);
  }
});

test('X6 增强后三份样例报告全文仍零收益数字（红线）', () => {
  for (const c of CASES) {
    const r = diagnose(c.answers);
    const meta = { reportId: c.reportId, company: c.company, elapsedSec: 10, questionCount: 8, caseNote: c.note };
    assert.deepEqual(benefitHits(renderMarkdown(r, meta)), [], c.reportId + ' MD 红线');
    assert.deepEqual(benefitHits(renderHtml(r, meta)), [], c.reportId + ' HTML 红线');
  }
});

test('X7 整改路线图时间窗与该建议工期区间一致（不超工期）', () => {
  const r = diagnose(A);
  for (const a of r.agents) {
    const last = a.remediation[a.remediation.length - 1];
    const m = last.window.match(/第 (\d+)–(\d+) 个工作日/);
    assert.ok(m, '末阶段时间窗');
    assert.ok(Number(m[2]) <= a.workdays.max + 1, a.name + ' 整改超出工期');
  }
});

test('X8 AI 设置：默认无 Key 模板模式；setAiConfig 掩码回显；无 Key polish 回本地', async () => {
  setAiConfig({ base: '', key: '', model: '' });
  const mask = aiConfigMask();
  assert.equal(mask.hasKey, false);
  assert.equal(mask.keyMask, '');
  const r = await polishNote('数据尚未结构化，建议先整理资料。');
  assert.equal(r.mode, 'template');
  assert.ok(r.text.includes('数据'));
  setAiConfig({ base: 'https://example.com/v1', key: 'sk-test-1234567890abcd', model: 'm' });
  const m2 = aiConfigMask();
  assert.equal(m2.hasKey, true);
  assert.equal(m2.keyMask, '****abcd');
  assert.ok(!JSON.stringify(m2).includes('sk-test-1234567890abcd'), '掩码不得泄露完整Key');
  setAiConfig({ base: '', key: '', model: '' });
});

test('X9 AI 润色红线闸：含收益数字的输出被拒回本地（模拟）', async () => {
  // 无 Key 时直接回本地，验证 benefitHits 能拦住收益承诺
  const bad = '预计可节省 30% 人力成本，半年回本。';
  assert.ok(benefitHits(bad).length > 0, '应识别收益承诺');
  const good = '数据尚未结构化，建议先做一次资料整理。';
  assert.deepEqual(benefitHits(good), []);
});

test('X10 价格仍可逐项复算：角色人天×日单价=小计，合计=区间', () => {
  const r = diagnose(A);
  for (const a of r.agents) {
    let min = 0, max = 0;
    for (const l of a.price.lines) {
      assert.ok(l.min <= l.days * l.rateMax && l.max >= l.days * l.rateMin);
      min += l.min; max += l.max;
    }
    assert.ok(Math.abs(min - a.price.min) <= 100, a.name + ' 下限复算');
    assert.ok(Math.abs(max - a.price.max) <= 100, a.name + ' 上限复算');
  }
});