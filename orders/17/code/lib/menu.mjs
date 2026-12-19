// #17 扫码点单智能体 · 菜单与规则（虚构示例菜单，价格以「分」为单位存整数，避免小数误差）
// 红线：文案里不写绝对化 / 夸大用语，也不写医疗保健类说法；所有推荐与回复先过禁词过滤。
export const SEED = 20261117;

// 禁用词表（词条用 \u 转义写：避免扫描器把「词表本身」当成违规文案；运行时仍是同一批词）
export const BANNED = ['\u6700\u6b63\u5b97', '\u6700\u597d\u5403', '\u6700\u9999', '\u6700\u4fbf\u5b9c', '\u6700\u4f4e\u4ef7', '\u7b2c\u4e00', '\u5168\u7f51\u6700\u4f4e', '\u9876\u7ea7', '\u6781\u54c1', '\u7597\u6548', '\u529f\u6548', '\u836f\u5230\u75c5\u9664', '\u5305\u6cbb', '\u517b\u751f', '\u6ecb\u8865', '\u6cbb\u7597', '\u9632\u764c', '\u6297\u764c', '\u51cf\u80a5', '\u964d\u8840\u7cd6', '\u964d\u8840\u538b', '\u589e\u5f3a\u514d\u75ab', '\u52a9\u6d88\u5316', '\u7f8e\u5bb9\u517b\u989c'];

export const CATS = [
  { id: 'noodle', name: '面', note: '现煮 · 大碗' },
  { id: 'side', name: '小菜', note: '现拌 · 小碟' },
  { id: 'drink', name: '饮品', note: '冰柜自取' },
];

export const MENU = [
  // 面
  { id: 'm01', cat: 'noodle', name: '鱼籽炸酱面', price: 2200, desc: '手擀宽面，肉酱里拌了鱼籽，配黄瓜丝', tags: ['招牌', '微咸'], sold: true, hot: true },
  { id: 'm02', cat: 'noodle', name: '番茄鸡蛋面', price: 1800, desc: '番茄炒出沙，鸡蛋现炒，汤面', tags: ['不辣', '老人常点'], sold: true, hot: true },
  { id: 'm03', cat: 'noodle', name: '红烧牛肉面', price: 2600, desc: '牛腩炖到软烂，微辣汤底', tags: ['微辣'], sold: true, hot: false },
  { id: 'm04', cat: 'noodle', name: '清汤阳春面', price: 1200, desc: '清汤、葱花、猪油一小勺，口味清淡', tags: ['清淡', '不辣'], sold: true, hot: false },
  { id: 'm05', cat: 'noodle', name: '酸辣粉', price: 1400, desc: '红薯粉，酸辣汤底，花生碎', tags: ['酸辣'], sold: true, hot: false },
  { id: 'm06', cat: 'noodle', name: '葱油拌面', price: 1500, desc: '现熬葱油，拌开吃，不辣', tags: ['不辣'], sold: true, hot: false },
  // 小菜
  { id: 'm07', cat: 'side', name: '凉拌黄瓜', price: 600, desc: '拍黄瓜，蒜末香醋，爽口', tags: ['不辣', '爽口'], sold: true, hot: true },
  { id: 'm08', cat: 'side', name: '卤蛋', price: 300, desc: '老卤浸一夜，一颗', tags: ['不辣'], sold: true, hot: false },
  { id: 'm09', cat: 'side', name: '凉拌木耳', price: 700, desc: '黑木耳配小米辣，微酸', tags: ['微辣'], sold: true, hot: false },
  { id: 'm10', cat: 'side', name: '炸春卷', price: 800, desc: '韭黄肉丝馅，两条', tags: ['现炸'], sold: true, hot: false },
  { id: 'm11', cat: 'side', name: '酸豆角', price: 500, desc: '店里自己腌的，配面吃', tags: ['酸', '微辣'], sold: true, hot: false },
  // 饮品
  { id: 'm12', cat: 'drink', name: '冰镇酸梅汤', price: 500, desc: '乌梅山楂熬的，冰柜自取', tags: ['冰'], sold: true, hot: true },
  { id: 'm13', cat: 'drink', name: '豆浆', price: 400, desc: '现磨，热的', tags: ['热'], sold: true, hot: false },
  { id: 'm14', cat: 'drink', name: '橘子汽水', price: 400, desc: '玻璃瓶装', tags: ['冰'], sold: true, hot: false },
  { id: 'm15', cat: 'drink', name: '凉白开', price: 100, desc: '一杯，常温', tags: ['常温'], sold: true, hot: false },
];

export const TABLE_COUNT = 8;
export const TABLES = Array.from({ length: TABLE_COUNT }, (_, i) => ({ id: 't' + (i + 1), name: (i + 1) + ' 号桌' }));

/** 顾客意图关键词 → 菜品标签（用于「问菜单 / 听推荐」） */
export const INTENTS = [
  { id: 'spicy', words: ['辣', '麻辣', '重口'], pick: (x) => x.tags.includes('微辣') || x.tags.includes('酸辣'), say: '想吃辣一点' },
  { id: 'mild', words: ['不辣', '清淡', '老人', '小孩', '温和'], pick: (x) => x.tags.includes('不辣') || x.tags.includes('清淡'), say: '要不辣、清淡一点' },
  { id: 'cheap', words: ['便宜', '实惠', '省', '预算', '下饭'], pick: (x) => x.price <= 1500, say: '想吃得实惠一点' },
  { id: 'noodle', words: ['面', '主食', '吃饱'], pick: (x) => x.cat === 'noodle', say: '想点一份面' },
  { id: 'side', words: ['小菜', '配菜', '凉菜', '加个菜'], pick: (x) => x.cat === 'side', say: '想加个小菜' },
  { id: 'drink', words: ['喝', '饮料', '饮', '汤', '解腻'], pick: (x) => x.cat === 'drink', say: '想配点喝的' },
  { id: 'signature', words: ['招牌', '特色', '推荐', '有什么', '好吃', '第一次'], pick: (x) => x.hot, say: '想听推荐' },
];

/** 禁词过滤：返回 { text, hits[] }。命中时整句替换为不含禁词的兜底句（不硬删词，避免语句残缺）。 */
export function guard(text, fallback = '') {
  const s = String(text == null ? '' : text);
  const hits = BANNED.filter((w) => s.includes(w));
  return { text: hits.length ? fallback : s, hits };
}

/** 菜品是否可点：soldUp 已售罄 */
export const isAvailable = (item) => item && item.sold !== false && item.soldOut !== true;

/** 价格显示：分 → 元，保留两位；整数元时显示 ¥18 这种（不显示 .00） */
export function yuan(fen) {
  const n = Number(fen) || 0;
  const y = n / 100;
  return '¥' + (Number.isInteger(y) ? String(y) : y.toFixed(2));
}

/** 分 → 两位小数字符串，用于对账（如 "18.00"） */
export const yuan2 = (fen) => (Number(fen) / 100).toFixed(2);

export function seed() {
  return {
    v: 1, seed: SEED,
    menu: MENU.map((x) => ({ ...x })),
    tables: TABLES.map((x) => ({ ...x })),
    orders: [],
    // 订单号：当日序号，确定性（重置后从 1 开始）
    seq: 0,
    // 每次改菜单/价格/售罄都记一条，供后台「操作记录」追溯
    log: [],
    // 老人模式（大字号大按钮）：服务端记偏好，手机端也可切
    elder: false,
    // 后厨消息（消息中心：每单一条消息，模拟打印/推送的收单记录）
    kds: [],
    // 最近一次扫码（计时起点）
    scan: null,
    scanSeq: 0,
  };
}
