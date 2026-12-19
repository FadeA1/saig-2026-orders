// 计价口径：本项目内部估算口径，可逐项复算。
// 重要：单价是「服务方投入的人天成本估算」，不是市场均价，也不是客户收益预测。
// 报告里禁止出现任何收益/回本/提效百分比的承诺，见 lib/report.mjs 与 test/。

export const ROLE_RATES = {
  discovery:  { name: '需求与流程梳理', min: 1500, max: 2000 },
  build:      { name: '智能体搭建与提示词配置', min: 2000, max: 2800 },
  data:       { name: '数据整理与结构化', min: 1200, max: 1800 },
  integration:{ name: '联调、验收测试与培训', min: 1500, max: 2000 },
  handover:   { name: '部署与运维交接', min: 1500, max: 2000 }
};

export const INCLUDED = [
  '需求梳理与流程确认（含 1 次书面范围确认）',
  '智能体搭建、提示词配置与规则逻辑实现',
  '用客户提供的样例数据做联调',
  '验收用例、测试记录与操作文档',
  '一次线上使用培训',
  '交付后 2 周内的问题修复'
];

export const EXCLUDED = [
  '模型 / API 调用费（按实际用量结算）',
  '云主机、存储、短信等第三方资源费',
  '客户历史数据的批量清洗外包',
  '与现有 ERP / 财务系统的深度对接开发',
  '交付范围外的二次定制与新增功能',
  '发票税费（以双方约定为准）'
];

const round100 = (n) => Math.round(n / 100) * 100;

/** roles: [{ role: 'build', days: 3 }, ...] → 可复算的价格区间 */
export function quote(roles = []) {
  const lines = roles.map((r) => {
    const rate = ROLE_RATES[r.role];
    if (!rate) throw new Error('未知角色：' + r.role);
    const days = Number(r.days) || 0;
    return {
      role: r.role, name: rate.name, days,
      rateMin: rate.min, rateMax: rate.max,
      min: round100(days * rate.min), max: round100(days * rate.max)
    };
  });
  const min = round100(lines.reduce((s, l) => s + l.min, 0));
  const max = round100(lines.reduce((s, l) => s + l.max, 0));
  return { min, max, lines, formula: 'Σ(各角色人天 × 该角色日单价区间)，四舍五入到百元' };
}

export function money(n) {
  return '¥' + Number(n || 0).toLocaleString('zh-CN');
}

export function range(q) {
  return money(q.min) + ' – ' + money(q.max);
}

/** 工期：人天合计按并行系数折成工作日，给出区间 */
export function workdays(roles = []) {
  const total = roles.reduce((s, r) => s + (Number(r.days) || 0), 0);
  const lo = Math.max(3, Math.round(total / 2));   // 2 人并行
  const hi = Math.max(lo + 2, Math.round(total / 1.2));
  return { min: lo, max: hi, text: lo + ' – ' + hi + ' 个工作日', personDays: total };
}
