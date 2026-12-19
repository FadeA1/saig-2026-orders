// 3 家虚构企业（订单要求「不提供素材，自己虚构 3 家企业」）。
// 预置答案覆盖不同行业、规模、数据成熟度、IT 条件与预算档，用于验证同一诊断引擎的分支。
export const CASES = [
  {
    id: 'case-01', company: '江岸里·老街卤味（虚构）', reportId: 'DX-0001',
    note: '虚构企业，仅用于演示；由同一诊断引擎按预置答案生成',
    answers: {
      industry: '零售餐饮', size: '11-50',
      pains: ['咨询应答', '单据录入', '跟进排班'],
      data: '表格为主', it: '兼职', ai: '个人偶尔', budget: '1to3', pace: '2to4w'
    }
  },
  {
    id: 'case-02', company: '汉正机械配件厂（虚构）', reportId: 'DX-0002',
    note: '虚构企业，仅用于演示；由同一诊断引擎按预置答案生成',
    answers: {
      industry: '制造加工', size: '51-200',
      pains: ['单据录入', '数据报表', '知识查找'],
      data: '系统可导出', it: '专职', ai: '部门试点', budget: '3to8', pace: '1to3m'
    }
  },
  {
    id: 'case-03', company: '邻里修·社区维修服务（虚构）', reportId: 'DX-0003',
    note: '虚构企业，仅用于演示；由同一诊断引擎按预置答案生成',
    answers: {
      industry: '本地服务', size: '1-10',
      pains: ['咨询应答', '跟进排班', '文档汇总'],
      data: '纸质聊天', it: '没有', ai: '没用过', budget: 'lt1', pace: 'week1'
    }
  }
];
