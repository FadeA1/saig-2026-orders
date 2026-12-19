// 报告渲染：同一份 diagnose() 结果渲染成 Markdown 与可打印 HTML。
// 两条硬约束：可下载；全文不出现收益数字承诺。
import { QUESTION_COUNT } from './questions.mjs';
import { money, range, INCLUDED, EXCLUDED } from './pricing.mjs';

// 可选 AI 润色：只润色「现状判断」措辞，输出必须过 benefitHits 红线闸，否则回本地原文。
// Key 只存服务端（设置页/环境变量），不进前端与报告。无 Key 全流程照跑。
const AI_CFG = { base: '', key: '', model: '' };
export function setAiConfig(c = {}) {
  if (typeof c.base === 'string') AI_CFG.base = c.base.trim().replace(/\/+$/, '');
  if (typeof c.key === 'string') AI_CFG.key = c.key.trim();
  if (typeof c.model === 'string') AI_CFG.model = c.model.trim();
}
export function aiConfigMask() {
  return { hasKey: !!AI_CFG.key, keyMask: AI_CFG.key ? '****' + AI_CFG.key.slice(-4) : '', base: AI_CFG.base, model: AI_CFG.model };
}
export async function polishNote(note) {
  if (!AI_CFG.key || !AI_CFG.base) return { text: note, mode: 'template' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(AI_CFG.base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + AI_CFG.key },
      body: JSON.stringify({
        model: AI_CFG.model || 'qwen3.8-max', temperature: 0.4, max_tokens: 200,
        messages: [
          { role: 'system', content: '你是企业诊断报告编辑，只把给定的现状判断改得更通顺。严禁出现任何收益、回本、提效、降本、百分比数字承诺；不编造数据；不改变原意。只输出改写后的一句或几句。' },
          { role: 'user', content: note }
        ]
      }),
      signal: ctl.signal
    });
    if (!r.ok) return { text: note, mode: 'fallback' };
    const d = await r.json();
    const out = d?.choices?.[0]?.message?.content?.trim();
    if (out && benefitHits(out).length === 0) return { text: out.slice(0, 300), mode: 'online' };
    return { text: note, mode: 'fallback' };
  } catch { return { text: note, mode: 'fallback' }; } finally { clearTimeout(t); }
}

export const BENEFIT_PATTERNS = [
  /\d+(\.\d+)?\s*%/, /(节省|降低|提升|增加|减少|缩短)\s*\d/, /回本/, /ROI/i,
  /投资回报/, /提效/, /增效/, /降本/, /增收/, /(预计|承诺|保证).{0,8}(收益|回报|见效)/
];
export function benefitHits(text) {
  // 只检查文案，剥离 CSS/JS 与标签属性（样式里的 100% 不算收益承诺）
  const t = String(text)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return BENEFIT_PATTERNS.filter((r) => r.test(t)).map(String);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => (n < 10 ? '0' + n : '' + n);
const fmtTime = (iso) => {
  const d = new Date(iso);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
};
const elapsedText = (sec) => Math.floor(sec / 60) + ' 分 ' + pad(sec % 60) + ' 秒';

function metaOf(meta) {
  return {
    reportId: meta.reportId || 'DX-0000',
    company: meta.company || '未填写企业名称',
    caseNote: meta.caseNote || '',
    startedAt: meta.startedAt || new Date().toISOString(),
    finishedAt: meta.finishedAt || new Date().toISOString(),
    elapsedSec: Number(meta.elapsedSec || 0),
    questionCount: meta.questionCount || QUESTION_COUNT
  };
}

export function renderMarkdown(report, meta = {}) {
  const m = metaOf(meta);
  const L = [];
  L.push('# 企业 AI 转型快速诊断报告', '');
  L.push('| 项 | 内容 |', '| --- | --- |');
  L.push('| 报告编号 | ' + m.reportId + ' |');
  L.push('| 企业名称 | ' + m.company + ' |');
  L.push('| 生成时间 | ' + fmtTime(m.finishedAt) + ' |');
  L.push('| 诊断用时 | ' + elapsedText(m.elapsedSec) + ' |');
  L.push('| 对话问题数 | ' + m.questionCount + ' 个（要求 10 个以内） |');
  if (m.caseNote) L.push('| 样例说明 | ' + m.caseNote + ' |');
  L.push('', '> 本报告只描述现状与可执行的投入方案，**不对收益数字做任何预测或承诺**。', '');

  L.push('## 一、现状', '');
  L.push('以下描述仅来自 ' + m.questionCount + ' 个问题的回答，未做现场调研，未核验实际数据。', '');
  L.push('| 题号 | 问题 | 回答 |', '| --- | --- | --- |');
  report.state.lines.forEach((x) => L.push('| ' + x.no + ' | ' + x.title + ' | ' + x.value + ' |'));
  L.push('', '**判断**');
  report.state.note.forEach((n) => L.push('- ' + n));
  L.push('', '**问题分级**（按答案判定优先级，定性描述）', '');
  L.push('| 优先级 | 问题领域 | 说明 | 来源 |', '| --- | --- | --- | --- |');
  (report.state.issues || []).forEach((x) => L.push('| ' + x.level + ' | ' + x.area + ' | ' + x.detail + ' | ' + x.from + ' |'));
  L.push('');

  L.push('## 二、3 个可落地的智能体建议', '');
  report.agents.forEach((a, i) => {
    L.push('### 建议 ' + (i + 1) + '：' + a.name, '');
    L.push('**适用场景**：' + a.scenario, '');
    L.push('**输入数据**：' + a.input, '');
    L.push('**处理流程**');
    a.steps.forEach((s, k) => L.push((k + 1) + '. ' + s));
    L.push('');
    L.push('**输出物**：' + a.output, '');
    L.push('**触发方式**：' + a.trigger, '');
    L.push('**依赖条件**：' + a.requires.map((r) => '- ' + r).join('；'), '');
    L.push('**验收用例**');
    a.acceptance.forEach((s) => L.push('- [ ] ' + s));
    L.push('');
    L.push('**工期**：' + a.workdays.text + '（合计 ' + a.workdays.personDays + ' 人天，按并行折算）', '');
    L.push('**价格区间**：' + range(a.price), '');
    L.push('价格依据（可逐项复算）：', '');
    L.push('| 角色 | 人天 | 日单价区间 | 小计 |', '| --- | --- | --- | --- |');
    a.price.lines.forEach((l) => L.push('| ' + l.name + ' | ' + l.days + ' | ' + money(l.rateMin) + ' – ' + money(l.rateMax) + ' | ' + money(l.min) + ' – ' + money(l.max) + ' |'));
    L.push('', '> ' + a.price.formula, '');
    if (a.blockers.length) L.push('**前置事项**：' + a.blockers.join('；'), '');
    L.push('**边界**：' + a.boundaries, '');
    L.push('**整改路线图**（分阶段动作 / 负责角色 / 时间窗）', '');
    L.push('| 阶段 | 时间窗 | 负责角色 | 交付物 |', '| --- | --- | --- | --- |');
    (a.remediation || []).forEach((r) => L.push('| ' + r.phase + ' | ' + r.window + ' | ' + r.owner + ' | ' + r.deliverable + ' |'));
    L.push('');
    (a.remediation || []).forEach((r) => {
      L.push('**' + r.phase + '阶段动作**');
      r.actions.forEach((s) => L.push('- ' + s));
      L.push('风险与应对：' + r.risk, '');
    });
  });

  L.push('## 三、工期与价格总表', '');
  L.push('| 建议 | 工期 | 价格区间 |', '| --- | --- | --- |');
  report.agents.forEach((a) => L.push('| ' + a.name + ' | ' + a.workdays.text + ' | ' + range(a.price) + ' |'));
  L.push('| 三项合计（并列候选） | — | ' + money(report.total.min) + ' – ' + money(report.total.max) + ' |', '');
  L.push(report.total.note, '');
  L.push('**计价口径**：' + report.pricingBasis.formula + '。' + report.pricingBasis.note, '');
  L.push('| 角色 | 日单价区间 |', '| --- | --- |');
  Object.values(report.pricingBasis.roleRates).forEach((r) => L.push('| ' + r.name + ' | ' + money(r.min) + ' – ' + money(r.max) + ' |'));
  L.push('', '**报价包含**');
  INCLUDED.forEach((s) => L.push('- ' + s));
  L.push('', '**报价不含**');
  EXCLUDED.forEach((s) => L.push('- ' + s));
  L.push('', '**价格判断标准**');
  if (report.priceCriteria) {
    L.push('- 日单价口径：' + report.priceCriteria.basis);
    L.push('- 人天估算：' + report.priceCriteria.effort);
    L.push('- 并行折算：' + report.priceCriteria.parallel);
    L.push('- 复算判断：' + report.priceCriteria.judge);
  }
  L.push('', '**工期合理性分析**');
  if (report.scheduleAnalysis) {
    L.push('- 关键路径：' + report.scheduleAnalysis.criticalPath);
    L.push('- 可并行项：' + report.scheduleAnalysis.parallelNote);
    L.push('- 不计入项：' + report.scheduleAnalysis.excluded);
  }
  L.push('');

  L.push('## 四、假设与边界', '');
  L.push('**假设**');
  report.assumptions.forEach((s) => L.push('- ' + s));
  L.push('', '**边界**');
  report.boundaries.forEach((s) => L.push('- ' + s));
  L.push('');
  L.push('## 五、下一步', '');
  L.push('1. 客户确认上述现状描述与依赖条件是否属实，并书面确认先做哪一项。');
  L.push('2. 客户提供样例数据，按该建议的验收用例逐条联调。');
  L.push('3. 联调通过后按报价包含项交付，并留一份验收记录。');
  L.push('');
  L.push('---', '报告由「企业 AI 转型快速诊断智能体」生成 · 订单 #31 交付物 · 离线运行', '');
  return L.join('\n');
}

const CSS = `
:root{--paper:#f3f0e8;--ink:#1c1a17;--mute:#6b655a;--line:#c9c3b5;--accent:#b4452d}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif;font-size:14px;line-height:1.8}
.page{max-width:860px;margin:0 auto;padding:38px 40px 70px}
h1,h2,h3{font-family:"Noto Serif SC","Songti SC","SimSun",serif;font-weight:600}
h1{font-size:26px;letter-spacing:.05em;margin:0 0 4px}h2{font-size:18px;margin:34px 0 12px;border-top:1px solid var(--line);padding-top:14px}
h3{font-size:16px;margin:24px 0 8px;color:var(--accent)}
.head{border-bottom:2px solid var(--ink);padding-bottom:14px;margin-bottom:16px}
.sub{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:var(--mute);letter-spacing:.04em}
table{border-collapse:collapse;width:100%;margin:10px 0 16px;font-size:13px}
th,td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}
th{background:#e7e3d8;font-weight:600}td.num{font-family:ui-monospace,Consolas,monospace}
.callout{border-left:2px solid var(--accent);padding:8px 14px;margin:12px 0;background:#ebe7dc;font-size:13px}
ol,ul{padding-left:22px;margin:8px 0 14px}li{margin-bottom:4px}
.agent{border:1px solid var(--line);padding:0 20px 18px;margin:16px 0;background:#f7f5ee}
.agent h3{margin-top:18px}
.tag{display:inline-block;font-family:ui-monospace,Consolas,monospace;font-size:11px;border:1px solid var(--ink);padding:1px 7px;margin-left:8px;vertical-align:2px}
.foot{border-top:2px solid var(--ink);margin-top:36px;padding-top:12px;font-size:12px;color:var(--mute)}
.check{list-style:none;padding-left:2px}.check li:before{content:"□ ";color:var(--accent)}
.lv{display:inline-block;font-size:12px;font-weight:600;padding:1px 8px;border-radius:3px}
.lv-hi{background:#f3d9d2;color:#a83a22}.lv-mid{background:#f0e6cf;color:#8a6a1f}.lv-lo{background:#dde8dd;color:#3f6b4a}
@media print{body{background:#fff}.page{padding:0;max-width:none}.agent{break-inside:avoid}@page{margin:14mm}}
`;

export function renderHtml(report, meta = {}) {
  const m = metaOf(meta);
  const P = [];
  P.push('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">');
  P.push('<meta name="viewport" content="width=device-width,initial-scale=1">');
  P.push('<title>' + esc(m.company) + ' · 企业 AI 转型快速诊断报告</title><style>' + CSS + '</style></head><body><div class="page">');
  P.push('<div class="head"><h1>企业 AI 转型快速诊断报告</h1>');
  P.push('<div class="sub">' + esc(m.reportId) + ' · ' + fmtTime(m.finishedAt) + ' · 诊断用时 ' + elapsedText(m.elapsedSec) + ' · ' + m.questionCount + ' 个问题</div></div>');
  P.push('<table><tr><th>企业名称</th><td>' + esc(m.company) + '</td><th>生成时间</th><td>' + fmtTime(m.finishedAt) + '</td></tr>');
  P.push('<tr><th>开始时间</th><td>' + fmtTime(m.startedAt) + '</td><th>问题数</th><td class="num">' + m.questionCount + '（要求 ≤10）</td></tr>');
  if (m.caseNote) P.push('<tr><th>样例说明</th><td colspan="3">' + esc(m.caseNote) + '</td></tr>');
  P.push('</table>');
  P.push('<div class="callout">本报告只描述现状与可执行的投入方案，<b>不对收益数字做任何预测或承诺</b>。</div>');

  P.push('<h2>一、现状</h2><p>以下描述仅来自 ' + m.questionCount + ' 个问题的回答，未做现场调研，未核验实际数据。</p>');
  P.push('<table><tr><th>题号</th><th>问题</th><th>回答</th></tr>');
  report.state.lines.forEach((x) => P.push('<tr><td class="num">' + x.no + '</td><td>' + esc(x.title) + '</td><td>' + esc(x.value) + '</td></tr>'));
  P.push('</table><p><b>判断</b></p><ul>');
  report.state.note.forEach((n) => P.push('<li>' + esc(n) + '</li>'));
  P.push('</ul>');
  if (report.state.issues && report.state.issues.length) {
    P.push('<p><b>问题分级</b>（按答案判定优先级，定性描述）</p>');
    P.push('<table><tr><th>优先级</th><th>问题领域</th><th>说明</th><th>来源</th></tr>');
    report.state.issues.forEach((x) => P.push('<tr><td><span class="lv lv-' + (x.level === '高' ? 'hi' : x.level === '中' ? 'mid' : 'lo') + '">' + esc(x.level) + '</span></td><td>' + esc(x.area) + '</td><td>' + esc(x.detail) + '</td><td class="num">' + esc(x.from) + '</td></tr>'));
    P.push('</table>');
  }

  P.push('<h2>二、3 个可落地的智能体建议</h2>');
  report.agents.forEach((a, i) => {
    P.push('<div class="agent"><h3>建议 ' + (i + 1) + '：' + esc(a.name) + '<span class="tag">' + a.workdays.text + '</span><span class="tag">' + range(a.price) + '</span></h3>');
    P.push('<p><b>适用场景</b>：' + esc(a.scenario) + '</p>');
    P.push('<p><b>输入数据</b>：' + esc(a.input) + '</p>');
    P.push('<p><b>处理流程</b></p><ol>');
    a.steps.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
    P.push('</ol><p><b>输出物</b>：' + esc(a.output) + '</p>');
    P.push('<p><b>触发方式</b>：' + esc(a.trigger) + '</p>');
    P.push('<p><b>依赖条件</b>：' + a.requires.map((r) => esc(r)).join('；') + '</p>');
    P.push('<p><b>验收用例</b></p><ul class="check">');
    a.acceptance.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
    P.push('</ul><p><b>价格依据（可逐项复算）</b></p>');
    P.push('<table><tr><th>角色</th><th>人天</th><th>日单价区间</th><th>小计</th></tr>');
    a.price.lines.forEach((l) => P.push('<tr><td>' + esc(l.name) + '</td><td class="num">' + l.days + '</td><td class="num">' + money(l.rateMin) + ' – ' + money(l.rateMax) + '</td><td class="num">' + money(l.min) + ' – ' + money(l.max) + '</td></tr>'));
    P.push('</table><p class="sub">' + esc(a.price.formula) + '</p>');
    if (a.blockers.length) P.push('<div class="callout"><b>前置事项</b>：' + a.blockers.map(esc).join('；') + '</div>');
    P.push('<p><b>边界</b>：' + esc(a.boundaries) + '</p>');
    if (a.remediation && a.remediation.length) {
      P.push('<p><b>整改路线图</b>（分阶段动作 / 负责角色 / 时间窗）</p>');
      P.push('<table><tr><th>阶段</th><th>时间窗</th><th>负责角色</th><th>交付物</th></tr>');
      a.remediation.forEach((r) => P.push('<tr><td><b>' + esc(r.phase) + '</b></td><td class="num">' + esc(r.window) + '</td><td>' + esc(r.owner) + '</td><td>' + esc(r.deliverable) + '</td></tr>'));
      P.push('</table>');
      a.remediation.forEach((r) => {
        P.push('<p class="sub"><b>' + esc(r.phase) + '阶段动作</b></p><ul>');
        r.actions.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
        P.push('</ul><div class="callout">风险与应对：' + esc(r.risk) + '</div>');
      });
    }
    P.push('</div>');
  });

  P.push('<h2 id="price">三、工期与价格总表</h2>');
  P.push('<table><tr><th>建议</th><th>工期</th><th>价格区间</th></tr>');
  report.agents.forEach((a) => P.push('<tr><td>' + esc(a.name) + '</td><td class="num">' + a.workdays.text + '</td><td class="num">' + range(a.price) + '</td></tr>'));
  P.push('<tr><th>三项合计（并列候选）</th><td>—</td><td class="num">' + money(report.total.min) + ' – ' + money(report.total.max) + '</td></tr></table>');
  P.push('<div class="callout">' + esc(report.total.note) + '</div>');
  P.push('<p><b>计价口径</b>：' + esc(report.pricingBasis.formula) + '。' + esc(report.pricingBasis.note) + '</p>');
  P.push('<table><tr><th>角色</th><th>日单价区间</th></tr>');
  Object.values(report.pricingBasis.roleRates).forEach((r) => P.push('<tr><td>' + esc(r.name) + '</td><td class="num">' + money(r.min) + ' – ' + money(r.max) + '</td></tr>'));
  P.push('</table><p><b>报价包含</b></p><ul>');
  INCLUDED.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
  P.push('</ul><p><b>报价不含</b></p><ul>');
  EXCLUDED.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
  P.push('</ul>');
  if (report.priceCriteria) {
    P.push('<p><b>价格判断标准</b></p><ul>');
    P.push('<li>日单价口径：' + esc(report.priceCriteria.basis) + '</li>');
    P.push('<li>人天估算：' + esc(report.priceCriteria.effort) + '</li>');
    P.push('<li>并行折算：' + esc(report.priceCriteria.parallel) + '</li>');
    P.push('<li>复算判断：' + esc(report.priceCriteria.judge) + '</li></ul>');
  }
  if (report.scheduleAnalysis) {
    P.push('<p><b>工期合理性分析</b></p><ul>');
    P.push('<li>关键路径：' + esc(report.scheduleAnalysis.criticalPath) + '</li>');
    P.push('<li>可并行项：' + esc(report.scheduleAnalysis.parallelNote) + '</li>');
    P.push('<li>不计入项：' + esc(report.scheduleAnalysis.excluded) + '</li></ul>');
  }

  P.push('<h2>四、假设与边界</h2><p><b>假设</b></p><ul>');
  report.assumptions.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
  P.push('</ul><p><b>边界</b></p><ul>');
  report.boundaries.forEach((s) => P.push('<li>' + esc(s) + '</li>'));
  P.push('</ul>');
  P.push('<h2>五、下一步</h2><ol><li>客户确认上述现状描述与依赖条件是否属实，并书面确认先做哪一项。</li><li>客户提供样例数据，按该建议的验收用例逐条联调。</li><li>联调通过后按报价包含项交付，并留一份验收记录。</li></ol>');
  P.push('<div class="foot">报告由「企业 AI 转型快速诊断智能体」生成 · 订单 #31 交付物 · 离线运行 · 样例企业为虚构</div>');
  P.push('</div></body></html>');
  return P.join('\n');
}
