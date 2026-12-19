import { analyzeRequirement, buildTimeBox, scoreOrder } from './triage.js';
import { buildStyle } from './style.js';

function trimSentence(s, n = 40) {
  const t = String(s || '').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

function uniqBy(list, keyFn) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = keyFn(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function buildCriteria(plugin, analysis) {
  const base = (plugin.criteria || []).map((c) => ({ text: c.text, weight: Number(c.weight) || 2 }));
  const fromGoals = (analysis.goals || []).slice(0, 2).map((g) => ({
    text: `真实数据验证：${trimSentence(g, 42)}`,
    weight: 2
  }));
  const merged = uniqBy([...base, ...fromGoals], (c) => c.text).slice(0, 9);
  return merged.map((c, i) => ({ id: `c${i + 1}`, text: c.text, weight: c.weight, done: false, evidence: '' }));
}

export function mergeCriteria(existing = [], fresh = []) {
  return fresh.map((c, i) => {
    const old = existing.find((e) => e.text === c.text) || existing[i];
    return old && old.text === c.text ? { ...c, done: Boolean(old.done), evidence: old.evidence || '' } : c;
  });
}

export function defaultDeliverables() {
  return [
    { name: '可现场打开的演示（本地/在线）', done: false },
    { name: '数字员工配置（提示词 + 工具 + 数据）', done: false },
    { name: '评测集与运行记录（至少 3 条）', done: false },
    { name: '验收单（逐条对照 + 证据）', done: false },
    { name: '一页运行手册（怎么启动、怎么换数据）', done: false },
    { name: '甲方脱敏样例数据', done: false }
  ];
}

export function buildQuestions(plugin, analysis) {
  const extra = [];
  if (!analysis.goals.length) extra.push('甲方说的“更快/更好”具体拿什么数字衡量？现在的数字是多少？');
  if (!analysis.dataHints.length) extra.push('有没有一份真实数据（表格 / 单据 / 照片）现在就能给我们看？');
  if (!analysis.roles.length) extra.push('这件事现在具体是谁在做？他每天花多久？');
  return uniqBy([...(plugin.questions || []), ...extra], (q) => q).slice(0, 6);
}

export function buildBlueprint({ order, plugin, analysis, criteria }) {
  const roleName = plugin.roleNames[0] || '数字交付专员';
  const altName = plugin.roleNames[1] || '流程值守员';
  const client = order.client || '甲方';
  const mainPain = analysis.pains[0] || trimSentence(order.raw, 48) || order.title || '把反复手工做的事变成一次确认';
  const tools = (plugin.toolHints || []).map((name) => ({ name }));
  const outScope = plugin.outOfScope.length ? plugin.outOfScope : ['甲方没提的锦上添花功能'];
  const scopeIn = [
    `把「${trimSentence(mainPain, 36)}」做成“一次输入、一次确认”的流程`,
    '用甲方真实（脱敏）样例数据跑通并留下运行记录',
    '异常与低置信情况自动拦截，等人工确认再继续'
  ];
  const systemPrompt = [
    `你是「${roleName}」，${client} 的专属数字员工。`,
    '',
    '【只做这三件事】',
    ...scopeIn.map((s, i) => `${i + 1}. ${s}`),
    '',
    '【明确不做】',
    ...outScope.slice(0, 3).map((s) => `- ${s}`),
    '',
    '【工作流程】',
    '① 收到输入先检查字段是否齐全；不齐就停下来列出缺什么，不猜、不编。',
    '② 按固定步骤处理，每一步输出可核对的中间结果。',
    '③ 给出结论时附上依据（原始行 / 单据号 / 计算口径）。',
    '',
    '【必须停下来问人的情况】',
    '- 数字对不上，或缺少关键字段',
    '- 涉及金额、对外发送、删除或覆盖数据的动作',
    '- 置信度低：列出 2 个可选方案请人拍板',
    '',
    '【输出格式】',
    '- 先给结论一句话，再给明细表，最后列出“需要你确认的 1–3 件事”。',
    '- 用短句，报数字，不用“赋能、闭环、一站式”这类空话。',
    '',
    '【语气】',
    '像坐在甲方旁边干了多年的老同事：直接、具体、不客套。'
  ].join('\n');

  const genericEvals = [
    '输入缺少关键字段时停下来提问，不编造数字',
    '同一份输入重复运行，结果一致可复现'
  ];
  const evals = uniqBy(
    [...(plugin.evals || []), ...(plugin.evals.length >= 3 ? [] : genericEvals.slice(0, 3 - plugin.evals.length))],
    (e) => e
  ).slice(0, 6);

  const pitch = [
    `甲方原话：「${trimSentence(mainPain, 60)}」`,
    `现在能做到：${criteria[0] ? criteria[0].text : scopeIn[0]}；${criteria[1] ? criteria[1].text : scopeIn[1]}`,
    `怎么验收：照着验收单逐条打勾，每条都要有证据（${(plugin.kpis || ['耗时']).slice(0, 2).join('、')}）`
  ];

  return {
    roleName,
    altName,
    mission: `替${client}盯住「${trimSentence(mainPain, 32)}」这件事：原来靠人反复做，现在一次输入、一次确认就完成。`,
    systemPrompt,
    tools,
    dataPlan: `先拿到甲方 1 份真实样例（${(analysis.dataHints || []).join('、') || '表格 / 单据 / 台账'}），脱敏后作为演示数据；没有真实样例不开工。`,
    humanInLoop: [
      '涉及金额、对外发送、删除或覆盖数据 → 必须人工点确认',
      '缺字段或数字对不上 → 停下提问，列出缺什么',
      '置信度低 → 给 2 个选项和各自依据，请人拍板'
    ],
    evals,
    scopeIn,
    outOfScope: outScope,
    risks: plugin.risks || [],
    kpis: plugin.kpis || [],
    stages: buildTimeBox(order.hours),
    demoScript: plugin.demoScript || [],
    pitch
  };
}

export function buildPlan({ order, plugin, pluginScore = 0, existingCriteria = null, styleVariant = 0 }) {
  const analysis = analyzeRequirement(order.raw);
  let criteria = buildCriteria(plugin, analysis);
  if (Array.isArray(existingCriteria) && existingCriteria.length) {
    criteria = mergeCriteria(existingCriteria, criteria);
  }
  const blueprint = buildBlueprint({ order, plugin, analysis, criteria });
  const questions = buildQuestions(plugin, analysis);
  const triage = scoreOrder({ amount: order.amount, hours: order.hours, raw: order.raw, plugin, pluginScore });
  const styleSeed = `${order.client || ''}|${order.title || ''}|${String(order.raw || '').slice(0, 24)}`;
  const style = buildStyle(styleSeed, { variant: styleVariant, roleName: blueprint.roleName });
  return { analysis, criteria, blueprint, questions, triage, style };
}
