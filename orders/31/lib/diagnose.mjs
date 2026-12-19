// 诊断规则引擎：确定性纯函数。只依据 8 个问题的答案出结论，不编造数据、不预测收益。
// 结论 = 现状 + 3 个可落地智能体建议（含工期与价格区间）。
import { QUESTIONS, labelOf } from './questions.mjs';
import { quote, workdays, ROLE_RATES } from './pricing.mjs';

const has = (answers, key, v) => {
  const x = answers[key];
  return Array.isArray(x) ? x.includes(v) : x === v;
};
const pains = (answers) => Array.isArray(answers.pains) ? answers.pains : [];

// 建议库：每条都必须写清 输入 / 流程 / 输出 / 触发 / 依赖 / 验收 / 边界。
const CATALOG = [
  {
    id: 'inquiry', name: '咨询应答助手', pain: '咨询应答',
    scenario: '客户从电话、微信或门店渠道反复问同类问题，靠人工逐条回。',
    input: '历史咨询记录、产品/服务清单、价目表、常见问题答复口径（客户提供，可先给 30–50 条样例）',
    steps: [
      '把价目表与常见问题整理成一份结构化知识表（字段：问题、适用范围、标准答复、是否需人工确认）',
      '咨询进来时先按关键词匹配标准答复，命中不了就转人工，不猜答案',
      '生成回复草稿推给值班人员，人员点「确认」后才发出',
      '未命中的问题每天汇总成待补清单，由客户确认后加入知识表'
    ],
    output: '回复草稿 + 待补问题清单 + 每日咨询分类台账（可导出 CSV）',
    trigger: '微信/表单/后台录入一条咨询后立即触发；值班页面人工确认',
    requires: ['一份可维护的价目表或产品清单', '指定 1 名值班人员负责确认发送', '咨询记录可导出或可复制为文本'],
    acceptance: [
      '用 20 条历史咨询回放，标准问题能给出与既定口径一致的草稿',
      '知识表未覆盖的问题必须转人工，不得自行编造答复',
      '值班人员能在同一页面完成确认发送，且不改变原有沟通渠道'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 3 }, { role: 'integration', days: 1 }],
    boundaries: '不自动对外发消息、不代替报价决策、不接入支付与合同签署。',
    score: (a) => 40 * (pains(a).includes('咨询应答') ? 1 : 0)
      + 18 * (['零售餐饮', '本地服务', '专业服务'].includes(a.industry) ? 1 : 0)
      + 12 * (a.data !== '几乎没有' ? 1 : 0)
      + 10 * (a.it !== '没有' ? 1 : 0)
      + 8 * (a.pace === 'week1' || a.pace === '2to4w' ? 1 : 0)
      + 6 * (a.budget !== 'lt1' ? 1 : 0)
  },
  {
    id: 'entry', name: '单据录入与校对助手', pain: '单据录入',
    scenario: '单据、表格靠人工誊抄进系统，格式不统一、容易漏填。',
    input: '单据扫描件/照片或 Excel 原始表、目标字段清单、必填与校验规则（客户提供）',
    steps: [
      '按目标字段清单定义抽取模板（字段名、类型、必填、取值范围）',
      '读取一份单据，抽取成结构化行；缺字段或超出取值范围的标红',
      '规则引擎做确定性校验（必填、金额、日期、重复单号），模型只负责文字识别与抽取',
      '人工在核对页逐条确认后导出 CSV，导入现有表格或系统'
    ],
    output: '结构化明细表 + 校验异常清单 + 导入用 CSV',
    trigger: '把一批单据放进指定目录后手动点「开始核对」，不自动改写客户原系统',
    requires: ['目标字段清单与校验规则由客户书面确认', '可提供 10 份以上样例单据用于联调', '指定 1 名核对人'],
    acceptance: [
      '10 份样例单据跑完，必填缺失与超范围字段全部被标红',
      '导出 CSV 的字段数、列顺序与约定模板一致',
      '任何写入动作都需人工点确认，程序不自动覆盖原始数据'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 4 }, { role: 'data', days: 2 }, { role: 'integration', days: 1 }],
    boundaries: '不直接改写客户业务系统、不做财务记账、不承担审计责任。',
    score: (a) => 40 * (pains(a).includes('单据录入') ? 1 : 0)
      + 16 * (['制造加工', '零售餐饮', '本地服务'].includes(a.industry) ? 1 : 0)
      + 14 * (a.data === '表格为主' || a.data === '纸质聊天' ? 1 : 0)
      + 10 * (a.pace !== 'week1' ? 1 : 0)
      + 8 * (a.budget === '1to3' || a.budget === '3to8' || a.budget === 'gt8' ? 1 : 0)
  },
  {
    id: 'doc', name: '文档与纪要助手', pain: '文档汇总',
    scenario: '会议纪要、方案、汇报材料反复改写拼装，格式不统一。',
    input: '会议录音转写文本或要点草稿、公司模板（Word/Markdown）、历史成稿 3–5 份',
    steps: [
      '把公司模板固化为章节结构与字段占位',
      '从转写文本抽取结论、待办、责任人、时间点，缺项标「待补」',
      '按模板生成草稿，所有事实性内容附来源句，便于人工核对',
      '人工在编辑页改定后导出为约定格式'
    ],
    output: '结构化纪要草稿 + 待办清单 + 带来源标注的事实项 + 成品文档',
    trigger: '上传一份转写文本后生成一版草稿',
    requires: ['客户给出模板与 3–5 份历史成稿', '指定 1 名审稿人', '事实性内容可回溯到原始文本'],
    acceptance: [
      '同一份输入连跑两次，章节结构与待办条目一致',
      '每个事实项都能点开看到来源原句',
      '导出文件可直接用客户现有模板打开'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 3 }, { role: 'integration', days: 1 }],
    boundaries: '不代替审批签字、不自动对外发送、不生成未经确认的事实陈述。',
    score: (a) => 40 * (pains(a).includes('文档汇总') ? 1 : 0)
      + 18 * (a.industry === '专业服务' ? 1 : 0)
      + 10 * (a.size === '11-50' || a.size === '51-200' ? 1 : 0)
      + 10 * (a.ai !== '没用过' ? 1 : 0)
  },
  {
    id: 'followup', name: '订单跟进与排班提醒助手', pain: '跟进排班',
    scenario: '订单状态、师傅排班、回访提醒靠群消息和记忆，容易漏。',
    input: '订单表（编号、状态、负责人、时间）、人员/班次名单、需要提醒的节点清单',
    steps: [
      '把节点清单转成确定性规则（如「状态未更新超过约定时长 → 提醒」）',
      '每日按规则扫一遍订单表，生成待跟进清单',
      '按负责人分好组，输出提醒文案草稿',
      '人工确认后发送，发送结果记入台账'
    ],
    output: '每日待跟进清单 + 按人分组的提醒草稿 + 处理台账',
    trigger: '每天固定时间跑一次，或点「立即检查」手动触发',
    requires: ['订单表可导出为表格', '节点与时长阈值由客户确认', '指定 1 名负责人处理异常'],
    acceptance: [
      '用一份含已知漏跟进记录的样例表，能被规则挑出并列入清单',
      '提醒文案必须人工确认后才会发送',
      '台账能查到每条提醒的处理状态'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 3 }, { role: 'integration', days: 1 }],
    boundaries: '不自动派单、不改订单状态、不自动给客户发消息。',
    score: (a) => 40 * (pains(a).includes('跟进排班') ? 1 : 0)
      + 18 * (a.industry === '本地服务' || a.industry === '制造加工' ? 1 : 0)
      + 12 * (a.data === '系统可导出' || a.data === '表格为主' ? 1 : 0)
  },
  {
    id: 'reporting', name: '经营数据汇总助手', pain: '数据报表',
    scenario: '各渠道数据分散，做一次汇总要人工拼表。',
    input: '各渠道导出的原始表、指标定义与口径说明、想要的报表样式',
    steps: [
      '把指标定义固化为口径表（字段名、来源、计算方式、统计周期）',
      '读入各渠道导出表，按口径表做确定性聚合，口径不一致的标出',
      '生成固定样式报表与差异清单，差异项不自动填平',
      '人工确认口径后导出，保留本次输入快照便于复核'
    ],
    output: '固定口径报表 + 口径差异清单 + 输入快照',
    trigger: '放好本周期导出文件后点「生成本期报表」',
    requires: ['指标口径由客户书面确认', '各渠道能定期导出结构化表', '指定 1 名复核人'],
    acceptance: [
      '同一批输入重复生成，数值完全一致',
      '口径不一致项被明确列出而不是被静默修正',
      '报表可追溯到本次输入快照'
    ],
    roles: [{ role: 'discovery', days: 2 }, { role: 'build', days: 4 }, { role: 'data', days: 2 }, { role: 'integration', days: 1 }, { role: 'handover', days: 1 }],
    boundaries: '不做经营预测、不给投资建议、不承诺任何经营指标变化。',
    score: (a) => 40 * (pains(a).includes('数据报表') ? 1 : 0)
      + 16 * (a.data === '系统可导出' || a.data === '表格为主' ? 1 : 0)
      + 12 * (a.it !== '没有' ? 1 : 0)
      + 10 * (a.budget === '3to8' || a.budget === 'gt8' ? 1 : 0)
      + 8 * (a.pace !== 'week1' ? 1 : 0)
  },
  {
    id: 'knowledge', name: '内部知识问答助手', pain: '知识查找',
    scenario: '产品资料、制度、历史方案散在各处，新人靠问老员工。',
    input: '内部文档、产品资料、制度文件（PDF/Word/Markdown），可先给 30 份',
    steps: [
      '按目录把文档切成片段并标注来源文件与章节',
      '提问时检索相关片段，只基于检索到的内容作答，附出处',
      '检索不到就明确回答「资料中没有」，并记入待补清单',
      '每月输出一次待补清单与过期文档提醒'
    ],
    output: '带出处的回答 + 待补资料清单 + 文档更新提醒',
    trigger: '内部问答页面输入问题后触发',
    requires: ['资料可批量导出且允许用于内部检索', '指定 1 名资料维护人', '明确哪些资料不可纳入'],
    acceptance: [
      '用 10 个已知答案的问题测试，回答均能给出对应出处',
      '资料中没有的问题必须回答「资料中没有」，不得编造',
      '可一键查看每条回答引用的原文片段'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 3 }, { role: 'data', days: 2 }, { role: 'integration', days: 1 }],
    boundaries: '不接入外部网络资料、不对客户或公众开放、不生成未经资料支持的说法。',
    score: (a) => 40 * (pains(a).includes('知识查找') ? 1 : 0)
      + 16 * (a.industry === '专业服务' || a.size === '51-200' || a.size === '200+' ? 1 : 0)
      + 12 * (a.data !== '几乎没有' ? 1 : 0)
  },
  {
    id: 'quote', name: '报价单生成助手', pain: '咨询应答',
    scenario: '报价靠翻旧单和口头问，口径不统一。',
    input: '价目表、历史报价单、折扣与审批规则（客户确认）',
    steps: [
      '把价目表与折扣规则固化为可核对的计税/计价表',
      '录入客户需求项，按规则逐项算价，超权限的标「需审批」',
      '生成报价单草稿并附计算明细',
      '人工确认后导出，保留版本号与确认人'
    ],
    output: '报价单草稿 + 逐项计算明细 + 审批标记 + 版本记录',
    trigger: '在报价页填完需求项后点「生成草稿」',
    requires: ['价目表与折扣权限规则书面确认', '指定审批人', '报价单模板由客户提供'],
    acceptance: [
      '同一组需求项重复生成，金额完全一致',
      '超出权限的项被标记且不能导出为正式报价',
      '每版草稿有版本号与确认人记录'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 3 }, { role: 'integration', days: 1 }],
    boundaries: '不自动给客户发报价、不改价目表、不代替审批。',
    score: (a) => 26 * (pains(a).includes('咨询应答') ? 1 : 0)
      + 22 * (a.industry === '制造加工' || a.industry === '专业服务' ? 1 : 0)
      + 12 * (a.data === '系统可导出' || a.data === '表格为主' ? 1 : 0)
  },
  {
    id: 'intake', name: '客户需求登记与分派助手', pain: '单据录入',
    scenario: '需求从电话和微信进来，登记格式不一，分派靠喊。',
    input: '需求登记模板、渠道记录、人员/负责范围清单',
    steps: [
      '定义登记字段与必填项',
      '把一条来访需求整理成结构化登记卡，缺项标出待补',
      '按负责范围给出分派建议（确定性规则），人工确认后生效',
      '输出当日登记台账与待补清单'
    ],
    output: '需求登记卡 + 分派建议 + 当日台账',
    trigger: '录入一条来访需求后触发',
    requires: ['登记字段与分派规则书面确认', '指定 1 名登记人'],
    acceptance: [
      '缺必填项时必须列入待补清单而不是自动补齐',
      '分派建议可人工改，改动记入台账',
      '台账可导出 CSV'
    ],
    roles: [{ role: 'discovery', days: 1 }, { role: 'build', days: 2 }, { role: 'integration', days: 1 }],
    boundaries: '不自动联系客户、不自动承诺交付时间。',
    score: (a) => 24 * (pains(a).includes('单据录入') ? 1 : 0)
      + 20 * (a.data === '纸质聊天' ? 1 : 0)
      + 14 * (a.it === '没有' ? 1 : 0)
      + 12 * (a.pace === 'week1' ? 1 : 0)
  }
];

const BUDGET_TEXT = {
  lt1: '1 万以内', '1to3': '1–3 万', '3to8': '3–8 万', gt8: '8 万以上 / 先看方案'
};

/** 现状：全部为定性描述并标注题号来源，不编造任何数量或收益数字 */
export function currentState(answers) {
  const lines = QUESTIONS.map((q) => ({ no: q.no, title: q.title, value: labelOf(q.key, answers[q.key]) }));
  const note = [];
  if (answers.data === '纸质聊天' || answers.data === '几乎没有') {
    note.push('数据尚未结构化：建议先做一次资料/字段整理，再上需要读取数据的智能体。');
  }
  if (answers.it === '没有') {
    note.push('无专职 IT：方案按「有人确认即可用」设计，部署与后续维护需外部支持。');
  }
  if (answers.ai === '没用过') {
    note.push('尚未使用 AI 工具：第一版建议从单流程、人工确认环节保留的方案起步。');
  }
  if (!note.length) note.push('具备基本的资料与人员条件，可直接从下列方案中选一个做第一版。');
  // 问题分级：按答案判定优先级（高/中/低），定性描述，不含任何收益数字
  const issues = [];
  const painsList = pains(answers);
  if (painsList.length) {
    issues.push({ level: '高', area: '重复工作占人手', detail: '已选 ' + painsList.length + ' 项重复工作（' + painsList.join('、') + '），是本次诊断优先处理的对象。', from: '第 3 题' });
  }
  if (answers.data === '纸质聊天' || answers.data === '几乎没有') {
    issues.push({ level: '高', area: '数据基础薄弱', detail: '业务数据未结构化，任何需要读取数据的智能体都要先补一次资料整理。', from: '第 4 题' });
  } else if (answers.data === '表格为主') {
    issues.push({ level: '中', area: '数据分散在表格', detail: '数据以表格为主，可用但需统一字段口径后再对接。', from: '第 4 题' });
  }
  if (answers.it === '没有') {
    issues.push({ level: '中', area: '缺专职 IT', detail: '部署与运维需外部支持，方案须保留人工确认环节、降低使用门槛。', from: '第 5 题' });
  }
  if (answers.ai === '没用过') {
    issues.push({ level: '中', area: 'AI 经验空白', detail: '团队尚未用过 AI，第一版宜单流程起步并配一次使用培训。', from: '第 6 题' });
  }
  if (answers.budget === 'lt1') {
    issues.push({ level: '低', area: '预算约束', detail: '预算档为 1 万以内，建议先做 1 项小范围方案验证流程。', from: '第 8 题' });
  }
  if (!issues.length) issues.push({ level: '低', area: '条件较成熟', detail: '资料、人员与预算条件较齐备，可直接选一项做第一版。', from: '综合' });
  return { lines, note, issues };
}

/** 整改路线图：把一条建议拆成 4 个阶段，每阶段给具体动作 / 负责角色 / 时间窗 / 交付物 / 风险与应对。
 *  全部为投入侧动作描述，不含任何收益数字。时间窗按该建议工期区间分摊。 */
function remediation(a) {
  const lo = a.workdays.min, hi = a.workdays.max;
  const span = (f1, f2) => {
    const s = Math.max(1, Math.round(lo * f1));
    const e = Math.max(s, Math.round(hi * f2));
    return '第 ' + s + '–' + e + ' 个工作日';
  };
  return [
    {
      phase: '准备', window: span(0, 0.25), owner: '需求与流程梳理（服务方）+ 客户业务负责人',
      actions: ['书面确认本建议的范围与验收用例', '客户备齐输入数据样例（按「输入数据」清单）', '指定确认人/核对人/审稿人等关键角色'],
      deliverable: '范围确认书 + 样例数据包 + 角色名单',
      risk: '客户资料不齐 → 先给模板与字段清单，资料整理人天已计入报价；资料未到位不进入搭建。'
    },
    {
      phase: '搭建', window: span(0.25, 0.6), owner: '智能体搭建与提示词配置（服务方）',
      actions: ['按处理流程逐步实现规则与提示词', '用样例数据跑通主流程', '保留人工确认环节，未命中/缺项一律转人工'],
      deliverable: '可运行的智能体第一版 + 提示词与规则文档',
      risk: '样例覆盖不足 → 补充边界样例；模型输出不稳定 → 用确定性规则兜底，关键动作人工确认。'
    },
    {
      phase: '联调', window: span(0.6, 0.85), owner: '联调验收测试（服务方）+ 客户确认人',
      actions: ['按验收用例逐条联调并记录', '客户确认人在真实页面走一遍确认流程', '修正异常项，补操作文档'],
      deliverable: '验收记录（逐条勾选）+ 操作文档',
      risk: '验收用例未过 → 不进入交付，回到搭建修正；客户侧审批时间不计入本工期。'
    },
    {
      phase: '交付', window: span(0.85, 1), owner: '部署运维交接（服务方）+ 客户接手人',
      actions: ['部署到约定环境并做一次使用培训', '交接运维文档与账号', '进入交付后 2 周问题修复期'],
      deliverable: '上线环境 + 运维交接文档 + 培训记录',
      risk: '无专职 IT → 提供运维交接文档与外部支持联系方式；后续维护按约定另计。'
    }
  ];
}

export function diagnose(answers = {}) {
  const picked = CATALOG
    .map((c) => ({ c, s: c.score(answers) }))
    .sort((a, b) => b.s - a.s || a.c.id.localeCompare(b.c.id))
    .slice(0, 3)
    .map(({ c, s }) => {
      const price = quote(c.roles);
      const days = workdays(c.roles);
      const blockers = [];
      if ((answers.data === '纸质聊天' || answers.data === '几乎没有') && c.roles.some((r) => r.role === 'data')) {
        blockers.push('需先完成一次资料/字段整理（对应数据整理人天已计入工期与报价）');
      }
      if (answers.it === '没有' && c.roles.length >= 4) {
        blockers.push('部署与后续维护需外部支持，交付时提供运维交接文档');
      }
      return {
        id: c.id, name: c.name, fitScore: s, scenario: c.scenario,
        input: c.input, steps: c.steps, output: c.output, trigger: c.trigger,
        requires: c.requires, acceptance: c.acceptance, boundaries: c.boundaries,
        blockers, roles: c.roles, price, workdays: days,
        remediation: remediation({ workdays: days })
      };
    });

  const totalMin = picked.reduce((s, a) => s + a.price.min, 0);
  const totalMax = picked.reduce((s, a) => s + a.price.max, 0);
  const budgetNote = answers.budget === 'lt1' && totalMin > 10000
    ? '所选预算档为「' + BUDGET_TEXT[answers.budget] + '」，而三项方案合计起点高于该档。建议先做其中 1 项，或缩小范围后再定；本报告不替客户做预算决定。'
    : '三项方案为并列候选，不是必须一次性全做；可先选 1 项做第一版，再按实际使用情况决定是否继续。';

  return {
    answers,
    state: currentState(answers),
    agents: picked,
    pricingBasis: {
      roleRates: ROLE_RATES,
      formula: 'Σ(各角色人天 × 该角色日单价区间)，四舍五入到百元',
      note: '单价为服务方投入的人天成本估算口径，不是市场均价；报价不含模型/API 调用与云资源费用。'
    },
    total: { min: totalMin, max: totalMax, note: budgetNote },
    priceCriteria: {
      basis: '日单价按角色技能档位估算（非市场均价、非收益预测）：需求梳理/联调/交接 1500–2000，搭建 2000–2800，数据整理 1200–1800（单位：元/人天）。',
      effort: '人天按建议复杂度估算：单流程问答类约 4–5 人天，含数据抽取/校验类约 7–8 人天，含报表/知识类约 6–7 人天；可逐项复算。',
      parallel: '工期 = 角色人天合计 ÷ 并行系数（2 人并行取 ÷2，单人取 ÷1.2），向下取整为工作日区间下限、上限留 2 天缓冲。',
      judge: '判断标准：① 每个角色人天 × 对应日单价区间 = 小计，逐项相加 = 该建议价格区间；② 三项合计为并列候选总和，非必须一次性全做；③ 预算档低于合计起点时提示先做 1 项。'
    },
    scheduleAnalysis: {
      criticalPath: '关键路径为「准备 → 搭建 → 联调 → 交付」串行；搭建与数据整理可部分并行，已在并行系数中折算。',
      parallelNote: '可并行项：数据整理与提示词配置可同时进行；联调须待搭建完成，交付须待联调通过。',
      excluded: '客户侧资料准备、内部审批、样例数据提供时间不计入本工期；这部分由客户在准备阶段自行安排。'
    },
    assumptions: [
      '本报告仅依据 8 个问题的回答生成，未做现场调研，未核验客户实际数据。',
      '样例企业为虚构，仅用于演示诊断流程与报告格式。',
      '价格区间是投入成本的估算口径，可逐项复算；不构成正式报价单。',
      '工期按「角色人天 ÷ 并行系数」折算为工作日，未计入客户侧资料准备与内部审批时间。'
    ],
    boundaries: [
      '不对任何经营结果、效率变化或投入回收做数字预测或承诺。',
      '不替客户做采购或预算决定；三项建议为并列候选。',
      '不直接改写客户业务系统，所有对外动作保留人工确认。'
    ]
  };
}
