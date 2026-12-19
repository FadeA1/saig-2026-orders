export const BANNED_WORDS = [
  '赋能', '一站式', '全链路', '闭环', '颠覆', '引领', '领先', '无缝', '极致', '重新定义',
  '未来已来', '全方位', '深度赋能', '智能高效', '打造', '助力', '开箱即用', '黑科技', '降本增效', '数智化'
];

const MOTIFS = [
  {
    id: 'lifen-dossier',
    name: '里份档案',
    idea: '把交付物做成一沓有编号的档案：牛皮纸、红色骑缝章、手写批注，每份文件都能追到经手人和日期。',
    palette: ['#efe6d2', '#1f2933', '#b6402a', '#3f5b4e', '#c9a24b'],
    fonts: '标题用宋体/思源宋体，数字与编号用等宽字体',
    motifs: ['牛皮纸底', '骑缝红章', '编号戳', '手写批注', '双线表格'],
    avoid: ['紫色渐变', '毛玻璃卡片', '霓虹发光边框']
  },
  {
    id: 'workshop-blackboard',
    name: '车间黑板',
    idea: '像班组交接黑板：粉笔手写标题、工位编号、白板草图箭头，粗粝但一眼看懂。',
    palette: ['#21352c', '#f1efe6', '#e8c04a', '#d96c3b', '#8fa79a'],
    fonts: '标题用粗黑体，正文用干净等线，禁止细体',
    motifs: ['粉笔圈注', '工位编号贴', '手绘箭头', '交接班时间戳'],
    avoid: ['圆角胶囊标签', '渐变色按钮']
  },
  {
    id: 'dock-manifest',
    name: '码头货单',
    idea: '像老码头的货单与复写纸：铅印表头、骑缝章、联单编号，强调“这单货已交付”。',
    palette: ['#d9c7a3', '#2b2b2b', '#8c2f24', '#2f4f6f', '#6b8f71'],
    fonts: '表头用仿宋加粗，正文用等宽，数字右对齐',
    motifs: ['三联单', '骑缝编号', '复写蓝印', '勾选方框'],
    avoid: ['3D 立体图标', '渐变光晕']
  },
  {
    id: 'ledger-ink',
    name: '老账本',
    idea: '像一本被翻旧的手写账本：竖线分栏、朱砂批注、算珠点记，重点在“每笔都对得上”。',
    palette: ['#f4ecd9', '#2a2622', '#a63b2a', '#4d6a53', '#b98a2f'],
    fonts: '标题用楷体/宋体，正文用宋体，数字用等宽',
    motifs: ['朱砂批注', '分栏细线', '核对戳', '手写序号'],
    avoid: ['科技蓝渐变', '玻璃拟态']
  },
  {
    id: 'toolbelt-cards',
    name: '工具卡',
    idea: '像师傅腰间的一排工具卡：硬纸卡、打孔、标签机字体，一卡一事，抽出来就能用。',
    palette: ['#e7dfcc', '#1c1c1c', '#d4552d', '#2c5d63', '#e3b23c'],
    fonts: '标题用标签机式等宽粗体，正文用黑体',
    motifs: ['打孔圆点', '索引标签', '编号卡脊', '一行步骤条'],
    avoid: ['大圆角', '柔和阴影堆叠']
  },
  {
    id: 'broadcast-post',
    name: '广播站',
    idea: '像街区广播站的值班播报：大喇叭、值班表、到点播报条，强调“按时把话说清楚”。',
    palette: ['#efe3c8', '#23262b', '#c23a2b', '#2d6a5a', '#e0a72e'],
    fonts: '标题用超粗黑体压扁，正文用黑体，时间用等宽',
    motifs: ['值班播报条', '喇叭图标(线条)', '整点时间戳', '波形线'],
    avoid: ['渐变大标题', 'emoji 图标墙']
  }
];

const MOVES_POOL = [
  '开场第一句引用甲方原话，并写出说话人和场合',
  '每个关键数字后面带出处（单据号 / 截图 / 第几行）',
  '演示时故意触发一次“停下来问人”，让人机边界看得见',
  '交付物里放一张可打印的纸质验收单，现场逐条打勾',
  '首屏直接放“前后对比”：原来多久、现在多久',
  '界面里只出现甲方行业自己的词，不出现“AI / 大模型 / 智能体”等术语',
  '用一个只有本地才有的细节做锚点（街区名、店名、当天日期）',
  '把“不做什么”写进作品第一屏，反而更像真交付'
];

export function hashString(input) {
  const s = String(input ?? '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildStyle(seed = 'saig', { variant = 0, roleName = '数字交付专员' } = {}) {
  const h = hashString(seed);
  const motif = MOTIFS[(h + variant) % MOTIFS.length];
  const start = ((h >>> 5) + variant * 3) % MOVES_POOL.length;
  const moves = [];
  for (let i = 0; i < 3; i += 1) {
    const move = MOVES_POOL[(start + i * 2) % MOVES_POOL.length];
    if (!moves.includes(move)) moves.push(move);
  }
  return {
    motif,
    signatureMoves: moves,
    namingRule: `数字员工起“动作 + 对象”的名字，例如「${roleName}」；不要叫“小X / XX助手 / XX宝”`,
    origin: '同一份需求，别人用通用模板；你用甲方的原话、真实数据、本地细节做锚点，风格从这些素材里长出来。'
  };
}

function countOccurrences(text, word) {
  let count = 0;
  let idx = text.indexOf(word);
  while (idx !== -1) {
    count += 1;
    idx = text.indexOf(word, idx + word.length);
  }
  return count;
}

export function checkAiFlavor(text = '') {
  const t = String(text || '');
  const hits = [];
  for (const word of BANNED_WORDS) {
    const count = countOccurrences(t, word);
    if (count > 0) hits.push({ word, count });
  }
  const exclam = (t.match(/[!！]/g) || []).length;
  let score = 100;
  for (const hit of hits) score -= Math.min(18, 6 * hit.count);
  if (exclam > 2) score -= Math.min(20, (exclam - 2) * 5);
  score = Math.max(0, Math.round(score));

  const advice = [];
  if (hits.length) {
    const list = hits.slice(0, 6).map((h) => `「${h.word}」`).join('');
    advice.push(`删掉或替换空泛词：${list}——换成甲方原话、具体数字或一个具体动作`);
  }
  if (exclam > 2) advice.push(`感叹号有 ${exclam} 个，留 1 个就够，其余改成句号`);
  if (!hits.length && exclam <= 2) advice.push('没有检测到套话。再补一句甲方原话或一个带出处的数字会更稳');
  return { score, hits, exclam, advice };
}
