import { checkAiFlavor } from './style.js';

export function computeProgress(order = {}) {
  const criteria = Array.isArray(order.criteria) ? order.criteria : [];
  const totalW = criteria.reduce((s, c) => s + (Number(c.weight) || 1), 0);
  let weighted = 0;
  let doneCount = 0;
  let evidenceMissing = 0;
  for (const c of criteria) {
    const w = Number(c.weight) || 1;
    if (c.done) {
      doneCount += 1;
      const hasEvidence = Boolean(String(c.evidence || '').trim());
      if (!hasEvidence) evidenceMissing += 1;
      weighted += w * (hasEvidence ? 1 : 0.7);
    }
  }
  const critPct = totalW ? weighted / totalW : 0;
  const deliverables = Array.isArray(order.deliverables) ? order.deliverables : [];
  const doneDeliverables = deliverables.filter((d) => d.done).length;
  const delivPct = deliverables.length ? doneDeliverables / deliverables.length : 0;
  const health = Math.round((critPct * 0.75 + delivPct * 0.25) * 100);
  const grade = health >= 85 ? '可交付' : health >= 60 ? '接近可交付' : health >= 30 ? '在轨' : '刚起步';
  const blockers = criteria
    .filter((c) => !c.done)
    .sort((a, b) => (Number(b.weight) || 1) - (Number(a.weight) || 1))
    .slice(0, 3)
    .map((c) => c.text);
  return {
    health,
    grade,
    critPct: Math.round(critPct * 100),
    delivPct: Math.round(delivPct * 100),
    doneCriteria: doneCount,
    totalCriteria: criteria.length,
    doneDeliverables,
    totalDeliverables: deliverables.length,
    evidenceMissing,
    blockers
  };
}

export function orderAiFlavor(order = {}) {
  const bp = order.blueprint || {};
  const parts = [
    ...(bp.pitch || []),
    bp.mission || '',
    ...(order.notes ? [order.notes] : [])
  ];
  return checkAiFlavor(parts.join('\n'));
}

function box(done) {
  return done ? 'x' : ' ';
}

export function buildHandover(order, plugin) {
  const bp = order.blueprint || {};
  const style = order.style || {};
  const progress = computeProgress(order);
  const criteria = order.criteria || [];
  const deliverables = order.deliverables || [];
  const lines = [];
  const push = (...xs) => lines.push(...xs);

  push(`# 交付包 · ${order.title || '未命名订单'}`, '');
  push(
    `> 票据编号 ${order.no || '—'} ｜ 甲方：${order.client || '—'} ｜ 报价：¥${order.amount ?? 0} ｜ 预计工时：${order.hours ?? '—'}h ｜ 场景包：${plugin ? plugin.name : '—'}`
  );
  push(`> 当前交付健康度：${progress.health} / 100（${progress.grade}）｜ 验收项 ${progress.doneCriteria}/${progress.totalCriteria} ｜ 交付物 ${progress.doneDeliverables}/${progress.totalDeliverables}`, '');

  push('## 一、30 秒讲清楚', '');
  for (const p of bp.pitch || []) push(`- ${p}`);
  push('');

  push('## 二、数字员工', '');
  push(`- 名称：**${bp.roleName || '—'}**（备选：${bp.altName || '—'}）`);
  push(`- 使命：${bp.mission || '—'}`, '');

  if (bp.scopeIn?.length) {
    push('**本次做：**', '');
    bp.scopeIn.forEach((s, i) => push(`${i + 1}. ${s}`));
    push('');
  }
  if (bp.outOfScope?.length) {
    push('**本次不做（写进验收单，防止范围膨胀）：**', '');
    bp.outOfScope.forEach((s) => push(`- ${s}`));
    push('');
  }

  push('## 三、验收对照表', '');
  push('| 完成 | 验收项 | 权重 | 证据（截图/数据/文件） |', '| :---: | --- | :---: | --- |');
  for (const c of criteria) {
    push(`| [${box(c.done)}] | ${String(c.text).replace(/\|/g, '\\|')} | ${c.weight ?? 1} | ${String(c.evidence || '').replace(/\|/g, '\\|') || '—'} |`);
  }
  if (!criteria.length) push('| [ ] | （暂无验收项，请重新分析需求） | — | — |');
  push('');

  if (progress.blockers.length) {
    push('**还没过关的高权重项：**', '');
    progress.blockers.forEach((b) => push(`- [ ] ${b}`));
    push('');
  }

  push('## 四、交付物清单', '');
  for (const d of deliverables) push(`- [${box(d.done)}] ${d.name}`);
  if (!deliverables.length) push('- （暂无）');
  push('');

  if (bp.tools?.length) {
    push('## 五、数字员工配置', '');
    push('**工具清单：**', '');
    for (const t of bp.tools) push(`- ${t.name}`);
    push('');
    if (bp.dataPlan) push(`**数据接入：** ${bp.dataPlan}`, '');
    if (bp.humanInLoop?.length) {
      push('**人机协同规则（必须人工确认的情况）：**', '');
      bp.humanInLoop.forEach((r) => push(`- ${r}`));
      push('');
    }
    push('**系统提示词（可直接粘贴到智能体平台）：**', '');
    push('```text', bp.systemPrompt || '', '```', '');
  }

  if (bp.evals?.length) {
    push('## 六、评测集（交付前逐条跑）', '');
    bp.evals.forEach((e, i) => push(`${i + 1}. ${e}`));
    push('');
  }

  if (bp.stages?.length) {
    push('## 七、时间盒', '');
    push('| 阶段 | 占比 | 小时 |', '| --- | :---: | :---: |');
    for (const s of bp.stages) push(`| ${s.name} | ${s.pct}% | ${s.hours}h |`);
    push('');
  }

  if (bp.demoScript?.length) {
    push('## 八、现场演示脚本', '');
    bp.demoScript.forEach((s, i) => push(`${i + 1}. ${s}`));
    push('');
  }

  if (bp.risks?.length) {
    push('## 九、风险与应对', '');
    for (const r of bp.risks) push(`- ${r}`);
    push('');
  }

  if (style.motif) {
    push('## 十、去同质化风格卡', '');
    push(`- 风格母题：**${style.motif.name}** —— ${style.motif.idea}`);
    push(`- 配色：${(style.motif.palette || []).join(' / ')}`);
    push(`- 字体：${style.motif.fonts}`);
    push(`- 母题元素：${(style.motif.motifs || []).join('、')}`);
    push(`- 避开：${(style.motif.avoid || []).join('、')}`);
    if (style.signatureMoves?.length) {
      push('- 签名动作：');
      style.signatureMoves.forEach((m) => push(`  - ${m}`));
    }
    if (style.namingRule) push(`- 命名规则：${style.namingRule}`);
    push('');
  }

  push('## 十一、甲方原话（留档）', '');
  push(order.raw ? `> ${String(order.raw).replace(/\n+/g, '\n> ')}` : '> （未填写）', '');
  push('---', `本交付包由 SAIG 接单交付工作台生成 ｜ 票据 ${order.no || '—'} ｜ 按验收单逐条核对后再交付。`);
  return lines.join('\n');
}
