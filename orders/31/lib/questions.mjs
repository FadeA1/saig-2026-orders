// 诊断对话：共 8 个问题（要求 ≤10）。全部为选择/多选题，可键盘完成，20 分钟内可跑完。
// 字段名与 diagnose.mjs 的 answers 一一对应。

export const QUESTIONS = [
  {
    key: 'industry', no: 1, title: '贵公司主要做哪一类业务？', type: 'single',
    options: [
      { v: '制造加工', label: '制造 / 加工' },
      { v: '零售餐饮', label: '零售 / 餐饮 / 门店' },
      { v: '本地服务', label: '本地生活服务（家政、维修、美业等）' },
      { v: '专业服务', label: '专业服务（咨询、设计、财税、律所等）' },
      { v: '其他', label: '其他 / 综合' }
    ]
  },
  {
    key: 'size', no: 2, title: '团队大概多少人？', type: 'single',
    options: [
      { v: '1-10', label: '1–10 人' },
      { v: '11-50', label: '11–50 人' },
      { v: '51-200', label: '51–200 人' },
      { v: '200+', label: '200 人以上' }
    ]
  },
  {
    key: 'pains', no: 3, title: '目前最占人手的重复工作是哪些？（可多选，最多 3 项）', type: 'multi', max: 3,
    options: [
      { v: '咨询应答', label: '客户咨询、报价、预约应答' },
      { v: '单据录入', label: '单据 / 表格录入与整理' },
      { v: '文档汇总', label: '文档、纪要、材料撰写与汇总' },
      { v: '跟进排班', label: '订单跟进、排班、提醒' },
      { v: '数据报表', label: '经营数据汇总与报表' },
      { v: '知识查找', label: '内部资料、产品知识查找' }
    ]
  },
  {
    key: 'data', no: 4, title: '业务数据现在是什么状态？', type: 'single',
    options: [
      { v: '系统可导出', label: '有业务系统，能导出结构化数据' },
      { v: '表格为主', label: '主要靠 Excel / 表格' },
      { v: '纸质聊天', label: '纸质单据 + 微信聊天记录为主' },
      { v: '几乎没有', label: '基本没有沉淀下来的数据' }
    ]
  },
  {
    key: 'it', no: 5, title: '公司里有人负责 IT / 数据这块吗？', type: 'single',
    options: [
      { v: '专职', label: '有专职人员或团队' },
      { v: '兼职', label: '有人兼职管' },
      { v: '没有', label: '完全没有，靠外部支持' }
    ]
  },
  {
    key: 'ai', no: 6, title: '目前用过 AI 工具吗？', type: 'single',
    options: [
      { v: '没用过', label: '基本没用过' },
      { v: '个人偶尔', label: '个人员工偶尔用' },
      { v: '部门试点', label: '某个部门在试点' },
      { v: '已在业务', label: '已经在业务里跑起来了' }
    ]
  },
  {
    key: 'budget', no: 7, title: '这次愿意投入的预算大概在哪个档？', type: 'single',
    options: [
      { v: 'lt1', label: '1 万以内' },
      { v: '1to3', label: '1–3 万' },
      { v: '3to8', label: '3–8 万' },
      { v: 'gt8', label: '8 万以上 / 先看方案' }
    ]
  },
  {
    key: 'pace', no: 8, title: '希望多久看到第一版能用？', type: 'single',
    options: [
      { v: 'week1', label: '1 周内' },
      { v: '2to4w', label: '2–4 周' },
      { v: '1to3m', label: '1–3 个月' },
      { v: 'flex', label: '不急，先理清方向' }
    ]
  }
];

export const QUESTION_COUNT = QUESTIONS.length;

export function labelOf(key, value) {
  const q = QUESTIONS.find((x) => x.key === key);
  if (!q) return String(value ?? '');
  const vals = Array.isArray(value) ? value : [value];
  return vals.map((v) => (q.options.find((o) => o.v === v) || {}).label || String(v)).join('、');
}

export function emptyAnswers() {
  return Object.fromEntries(QUESTIONS.map((q) => [q.key, q.type === 'multi' ? [] : null]));
}

export function complete(answers = {}) {
  return QUESTIONS.every((q) => {
    const v = answers[q.key];
    return q.type === 'multi' ? Array.isArray(v) && v.length > 0 : Boolean(v);
  });
}
