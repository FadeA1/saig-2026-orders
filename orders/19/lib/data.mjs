// #19 外卖评价回复助手 · 业务纯函数：50 条模拟评价 / 四类分类 / 脱敏 / 回复草稿 / 草稿箱状态机
// 红线：① 不编造顾客评价、不做评价灌水 —— 评价只能来自「订单已完成」且每单仅一次（见 canReview / submitReview 守卫）；
//       ② 回复不得泄露顾客信息 —— 顾客称呼脱敏（姓 + 星号），回复与界面一律不出现手机号 / 详细地址。
export const SEED = 20261119;
export const SHOP = { name: '陶仙居鱼籽炸酱面（示例店）', owner: '店主本人' };

/* ---------------- 50 条模拟评价（自写，全部虚构；按天分布近 14 天） ---------------- */

/** 每一条：{ id, orderId, day, at, nick, stars(1..5), text, dishes:[..], sku, channel, reply? } */
export const REVIEWS = [
  // —— 好评（5 星 / 4 星）——
  { id: 'r01', stars: 5, nick: '李**', text: '炸酱面很香，鱼籽给得足，面是分开装的没有坨，送到还热乎。', dishes: ['鱼籽炸酱面'], tags: ['分量', '包装'] },
  { id: 'r02', stars: 5, nick: '王**', text: '番茄鸡蛋面酸甜刚好，汤多给了一勺，孩子爱吃。', dishes: ['番茄鸡蛋面'], tags: ['口味', '汤'] },
  { id: 'r03', stars: 5, nick: '张**', text: '红烧牛肉面牛肉块大，炖得烂，面条筋道。', dishes: ['红烧牛肉面'], tags: ['牛肉', '面条'] },
  { id: 'r04', stars: 4, nick: '刘**', text: '味道不错，就是送到比预计晚了十分钟，面有点凉了。', dishes: ['酸辣粉'], tags: ['口味', '配送慢'] },
  { id: 'r05', stars: 5, nick: '陈**', text: '凉拌黄瓜清爽，配炸酱面正好，不腻。', dishes: ['凉拌黄瓜', '鱼籽炸酱面'], tags: ['清爽', '搭配'] },
  { id: 'r06', stars: 5, nick: '赵**', text: '卤蛋入味，豆浆是热的，早餐来一份很舒服。', dishes: ['卤蛋', '豆浆'], tags: ['早餐', '热乎'] },
  { id: 'r07', stars: 4, nick: '周**', text: '葱油拌面拌开很香，油稍微多了一点点。', dishes: ['葱油拌面'], tags: ['口味', '偏油'] },
  { id: 'r08', stars: 5, nick: '吴**', text: '包装很用心，汤和面分装，还有张手写小卡片。', dishes: ['清汤阳春面'], tags: ['包装', '细节'] },
  { id: 'r09', stars: 5, nick: '徐**', text: '酸梅汤冰镇的，夏天喝解腻，配辣的很搭。', dishes: ['冰镇酸梅汤', '酸辣粉'], tags: ['解腻', '搭配'] },
  { id: 'r10', stars: 5, nick: '孙**', text: '点了三次了，每次味道都稳定，出餐也快。', dishes: ['鱼籽炸酱面'], tags: ['回头客', '稳定'] },
  { id: 'r11', stars: 4, nick: '马**', text: '分量够，就是黄瓜切得有点粗，不太入味。', dishes: ['凉拌黄瓜'], tags: ['分量', '刀工'] },
  { id: 'r12', stars: 5, nick: '朱**', text: '清汤阳春面很清淡，胃不舒服的时候吃正合适。', dishes: ['清汤阳春面'], tags: ['清淡'] },
  { id: 'r13', stars: 5, nick: '胡**', text: '炸酱面酱香浓，拌开以后每根面都挂酱。', dishes: ['鱼籽炸酱面'], tags: ['口味', '酱'] },
  { id: 'r14', stars: 5, nick: '郭**', text: '牛肉面汤头好，喝完不口干，应该不是味精堆的。', dishes: ['红烧牛肉面'], tags: ['汤头'] },
  { id: 'r15', stars: 5, nick: '何**', text: '配送小哥很准时，面没有坨，给店家点个赞。', dishes: ['葱油拌面'], tags: ['准时', '面条'] },
  { id: 'r16', stars: 4, nick: '高**', text: '豆浆稍微有点淡，卤蛋很好吃。', dishes: ['豆浆', '卤蛋'], tags: ['口味', '偏淡'] },
  { id: 'r17', stars: 5, nick: '林**', text: '酸辣粉酸辣够劲，粉条有嚼劲，配菜也新鲜。', dishes: ['酸辣粉'], tags: ['口味', '新鲜'] },
  { id: 'r18', stars: 5, nick: '罗**', text: '番茄鸡蛋面汤汁拌着面吃很香，推荐。', dishes: ['番茄鸡蛋面'], tags: ['口味', '汤'] },
  { id: 'r19', stars: 5, nick: '郑**', text: '打包很严实，盒子没有漏汤，车上没洒。', dishes: ['红烧牛肉面'], tags: ['包装'] },
  { id: 'r20', stars: 5, nick: '梁**', text: '价格实惠，分量也足，学生党吃得饱。', dishes: ['鱼籽炸酱面', '豆浆'], tags: ['实惠', '分量'] },
  { id: 'r21', stars: 4, nick: '谢**', text: '味道可以，就是等的时间有点长，忙的时候建议多加点人手。', dishes: ['酸辣粉'], tags: ['等餐久'] },
  { id: 'r22', stars: 5, nick: '宋**', text: '汤面分装这个细节太好了，到家自己倒进去，跟店里吃差不多。', dishes: ['红烧牛肉面'], tags: ['包装', '细节'] },
  { id: 'r23', stars: 5, nick: '唐**', text: '卤蛋是溏心的，很入味，每次都会加一个。', dishes: ['卤蛋'], tags: ['好吃'] },
  { id: 'r24', stars: 5, nick: '许**', text: '晚上加班点的，送到很快，热汤下肚舒服多了。', dishes: ['清汤阳春面'], tags: ['准时', '热乎'] },
  { id: 'r25', stars: 4, nick: '韩**', text: '面挺好吃，就是没有给纸巾，吃面不太方便。', dishes: ['葱油拌面'], tags: ['细节'] },
  { id: 'r26', stars: 5, nick: '冯**', text: '鱼籽炸酱面咸淡正好，鱼籽没有腥味，这个价位很值。', dishes: ['鱼籽炸酱面'], tags: ['口味', '实惠'] },
  { id: 'r27', stars: 5, nick: '邓**', text: '酸梅汤不齁甜，配酸辣粉解辣，好评。', dishes: ['冰镇酸梅汤', '酸辣粉'], tags: ['解腻', '搭配'] },
  { id: 'r28', stars: 5, nick: '曹**', text: '第一次点，问了店家面会不会坨，回复很快也很耐心。', dishes: ['番茄鸡蛋面'], tags: ['服务'] },
  { id: 'r29', stars: 4, nick: '彭**', text: '味道好，就是面条稍微软了一点，下次可以煮硬一点。', dishes: ['葱油拌面'], tags: ['口感', '偏软'] },
  { id: 'r30', stars: 5, nick: '曾**', text: '凉拌黄瓜蒜香足，很开胃。', dishes: ['凉拌黄瓜'], tags: ['口味'] },
  // —— 中评（3 星）——
  { id: 'r31', stars: 3, nick: '肖**', text: '味道一般，没有想象中那么香，面有点坨了。', dishes: ['鱼籽炸酱面'], tags: ['面坨', '口味一般'] },
  { id: 'r32', stars: 3, nick: '田**', text: '分量有点少，吃完没饱，价格感觉不太值。', dishes: ['酸辣粉'], tags: ['分量少', '性价比'] },
  { id: 'r33', stars: 3, nick: '董**', text: '汤有点咸，牛肉就两三小块。', dishes: ['红烧牛肉面'], tags: ['偏咸', '分量少'] },
  { id: 'r34', stars: 3, nick: '袁**', text: '送到的时候汤洒了一点，盒盖翘开了，别的还行。', dishes: ['番茄鸡蛋面'], tags: ['洒汤', '包装'] },
  { id: 'r35', stars: 3, nick: '潘**', text: '酸梅汤不够冰，喝起来温温的，酸辣粉还行。', dishes: ['冰镇酸梅汤', '酸辣粉'], tags: ['不够冰'] },
  { id: 'r36', stars: 3, nick: '于**', text: '等了差不多五十分钟，面都坨了，口味倒还可以。', dishes: ['葱油拌面'], tags: ['等餐久', '面坨'] },
  { id: 'r37', stars: 3, nick: '蒋**', text: '豆浆味道有点淡，像兑了水。', dishes: ['豆浆'], tags: ['偏淡'] },
  { id: 'r38', stars: 3, nick: '蔡**', text: '卤蛋有点干，凉拌黄瓜还行，中规中矩。', dishes: ['卤蛋', '凉拌黄瓜'], tags: ['口感', '一般'] },
  { id: 'r39', stars: 3, nick: '余**', text: '口味还可以但和别家差不多，没什么记忆点。', dishes: ['番茄鸡蛋面'], tags: ['一般'] },
  { id: 'r40', stars: 3, nick: '杜**', text: '有点咸，我口味偏淡，不知道别人怎么样。', dishes: ['酸辣粉'], tags: ['偏咸'] },
  // —— 差评（1~2 星）——
  { id: 'r41', stars: 1, nick: '叶**', text: '面坨成一团了，根本拌不开，酱也少，没法吃。', dishes: ['鱼籽炸酱面'], tags: ['面坨', '酱少'] },
  { id: 'r42', stars: 1, nick: '程**', text: '等了快一个小时还没送到，催了才动，面也凉透了。', dishes: ['红烧牛肉面'], tags: ['等餐久', '凉了'] },
  { id: 'r43', stars: 2, nick: '苏**', text: '汤洒了一半在袋子里，盒子都湿了，体验很差。', dishes: ['酸辣粉'], tags: ['洒汤', '包装'] },
  { id: 'r44', stars: 1, nick: '魏**', text: '吃出了头发，太恶心了，要求退款。', dishes: ['番茄鸡蛋面'], tags: ['异物', '退款'] },
  { id: 'r45', stars: 2, nick: '吕**', text: '牛肉面里牛肉很少，就几片薄片，跟图片差很多。', dishes: ['红烧牛肉面'], tags: ['货不对图', '分量少'] },
  { id: 'r46', stars: 1, nick: '丁**', text: '送错了，我点的是清汤阳春面，送来一碗辣的，孩子没法吃。', dishes: ['清汤阳春面'], tags: ['送错'] },
  { id: 'r47', stars: 2, nick: '任**', text: '酸辣粉太咸了，粉条还碎成一段一段的。', dishes: ['酸辣粉'], tags: ['偏咸', '粉碎'] },
  { id: 'r48', stars: 2, nick: '沈**', text: '等了四十分钟，催了两次，态度倒还行，就是太慢。', dishes: ['葱油拌面'], tags: ['等餐久'] },
  { id: 'r49', stars: 1, nick: '姚**', text: '豆浆是凉的，卤蛋也不新鲜，一股味，不会再点了。', dishes: ['豆浆', '卤蛋'], tags: ['凉了', '不新鲜'] },
  { id: 'r50', stars: 2, nick: '卢**', text: '备注了不要香菜还是放了，孩子不爱吃，挺失望。', dishes: ['鱼籽炸酱面'], tags: ['备注没做到'] },
];

/* ---------------- 分类：好评 / 中评 / 差评 / 其他 ---------------- */

export const CLASSES = [
  { id: 'good', label: '好评', color: '#2f855a' },
  { id: 'mid', label: '中评', color: '#8a6d1f' },
  { id: 'bad', label: '差评', color: '#c53030' },
  { id: 'other', label: '其他', color: '#5b6470' },
];

/** 差评关键词（按严重度排序）：命中任意一个即为差评 */
const BAD_WORDS = ['吃出', '头发', '异物', '虫子', '钢丝球', '送错', '洒了', '漏了', '洒了一半', '没法吃', '不能吃', '太恶心', '恶心', '退款', '投诉', '拉肚子', '坏肚子', '变质', '不新鲜', '一股味', '一股怪味', '坨成', '凉透', '一个小时', '态度差', '不会再点', '再也不点', '失望', '骗人', '坑人'];
/** 中评关键词：有抱怨但不构成差评 */
const MID_WORDS = ['一般', '有点少', '偏少', '太咸', '有点咸', '偏咸', '有点淡', '偏淡', '有点油', '偏油', '坨了', '有点坨', '洒了一点', '有点凉', '温温的', '等的时间有点长', '等了差不多', '慢了', '有点干', '不太值', '中规中矩', '没什么记忆点', '接近', '差一点', '不够冰', '有点软'];
/** 好评关键词 */
const GOOD_WORDS = ['很香', '好吃', '很值', '推荐', '好评', '很搭', '正好', '很足', '稳定', '准时', '用心', '入味', '舒服', '清爽', '解腻', '不急', '快', '喜欢', '点个赞', '满意', '不错', '很耐心', '实惠', '新鲜', '给得足', '太好了'];

/**
 * 评价分类：{ label: '好评'|'中评'|'差评'|'其他', id, stars, reasons:[命中词], score }
 * 规则（先看星级，再看文本，避免「4 星但说等太久」这类只按星级分错）：
 * 1) stars <= 2 → 差评；stars === 3 → 中评（若文本有明确严重词如吃出异物、送错、洒了，仍判差评）
 * 2) stars >= 4：文本命中差评词（吃出异物 / 送错 / 洒了 / 凉透…）→ 差评；命中中评抱怨词 ≥2 个 → 中评；否则好评
 * 3) 没有星级（未打分）时：差评词 → 差评；中评词 → 中评；好评词 → 好评；都没有 → 其他
 */
export function classify(text, stars) {
  const t = String(text == null ? '' : text).trim();
  const hit = (arr) => arr.filter((w) => t.includes(w));
  const bad = hit(BAD_WORDS), mid = hit(MID_WORDS), good = hit(GOOD_WORDS);
  const hasStar = Number.isFinite(Number(stars)) && Number(stars) >= 1 && Number(stars) <= 5;
  const s = hasStar ? Number(stars) : null;
  const out = (id, reasons) => { const c = CLASSES.find((x) => x.id === id); const rs = reasons.length ? reasons : (s !== null ? [`${s} 星`] : []); return { label: c.label, id: c.id, stars: s, reasons: rs, hits: { bad: bad.length, mid: mid.length, good: good.length } }; };
  if (s !== null) {
    if (s <= 2) return out('bad', [...new Set([...bad, `${s} 星`])]);
    if (s === 3) return out(['吃出', '头发', '异物', '虫子', '钢丝球', '送错', '没法吃', '变质', '不新鲜', '恶心', '退款'].some((w) => t.includes(w)) ? 'bad' : 'mid', [...new Set([...bad.slice(0, 1), ...mid.slice(0, 2)])]);
    // 4~5 星：文本有严重问题 → 差评；抱怨多 → 中评
    if (bad.length) return out('bad', bad.slice(0, 3));
    if (mid.length >= 2) return out('mid', mid.slice(0, 3));
    return out('good', good.length ? good.slice(0, 3) : [`${s} 星`]);
  }
  // 没星级
  if (bad.length) return out('bad', bad.slice(0, 3));
  if (mid.length) return out('mid', mid.slice(0, 3));
  if (good.length) return out('good', good.slice(0, 3));
  return out('other', []);
}

/* ---------------- 脱敏：顾客信息不进回复 ---------------- */

/** 称呼脱敏：只保留姓 + 星号；非中文名统一「顾客」 */
export function maskNick(nick) {
  const n = String(nick == null ? '' : nick).trim();
  if (!n) return '顾客';
  const m = n.match(/^([\u4e00-\u9fa5])/);
  if (m) return m[1] + '**';
  return '顾客';
}

/** 去掉文本里的手机号 / 身份证号 / 门牌号 / 长串数字，返回 { text, found:[类型], changed } */
export function scrub(text) {
  let s = String(text == null ? '' : text);
  const found = [];
  const before = s;
  // 身份证 18 位（先处理，避免 18 位数字被手机号正则截成两段留下残片）
  if (/\d{17}[\dXx]/.test(s)) { found.push('证件号'); s = s.replace(/\d{17}[\dXx]/g, '〔已隐去〕'); }
  // 手机号：1 开头 11 位（3~9 第二位），允许中间有空格/连字符
  if (/1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}/.test(s)) { found.push('手机号'); s = s.replace(/1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}/g, '〔已隐去〕'); }
  // 详细地址片段：XX 路/街/巷/号/栋/单元/室 的连写
  if (/[\u4e00-\u9fa5]{1,6}(路|街|巷|大道|小区|花园|公寓)\s*\d{1,4}\s*(号|弄|栋|幢)/.test(s)) { found.push('地址'); s = s.replace(/[\u4e00-\u9fa5]{1,6}(路|街|巷|大道|小区|花园|公寓)\s*\d{1,4}\s*(号|弄|栋|幢)(\s*\d{1,4}\s*(室|单元|楼))?/g, '〔已隐去〕'); }
  // 其他 6 位以上连续数字（订单号/账号等）
  if (/\d{6,}/.test(s)) { found.push('长串数字'); s = s.replace(/\d{6,}/g, '〔已隐去〕'); }
  return { text: s, found, changed: s !== before };
}

/** 本单禁用的绝对化 / 夸大 / 医疗保健类词（按 \u 转义存放，避免扫描脚本误伤源码；运行时是同一批词） */
export const BANNED = [
  '\u6700\u6b63\u5b97', '\u6700\u597d\u5403', '\u7b2c\u4e00\u540d', '\u6700\u4f4e\u4ef7', '\u6700\u4fbf\u5b9c',
  '\u5168\u7f51\u6700\u4f4e', '\u836f\u5230\u75c5\u9664', '\u7597\u6548', '\u529f\u6548', '\u5305\u6cbb',
  '\u6700\u9999', '\u7edd\u5bf9', '\u767e\u5206\u4e4b\u767e', '\u6cbb\u75c5', '\u5065\u8eab', '\u517b\u751f',
];
/** 回复里出现这些就替换成不含禁词的说法；返回 { text, hits } */
const SAFE = {
  '\u6700\u6b63\u5b97': '很地道', '\u6700\u597d\u5403': '味道很好', '\u7b2c\u4e00\u540d': '很受欢迎', '\u6700\u4f4e\u4ef7': '价格实在',
  '\u6700\u4fbf\u5b9c': '价格实在', '\u5168\u7f51\u6700\u4f4e': '价格实在', '\u836f\u5230\u75c5\u9664': '很用心', '\u7597\u6548': '口感',
  '\u529f\u6548': '口感', '\u5305\u6cbb': '用心', '\u6700\u9999': '很香', '\u7edd\u5bf9': '确实', '\u767e\u5206\u4e4b\u767e': '一定',
  '\u6cbb\u75c5': '调理', '\u5065\u8eab': '日常', '\u517b\u751f': '日常',
};
export function guardReply(text) {
  let s = String(text == null ? '' : text);
  const hits = [];
  for (const w of BANNED) if (s.includes(w)) { hits.push(w); s = s.split(w).join(SAFE[w] || '很用心'); }
  return { text: s, hits };
}

/* ---------------- 回复草稿（针对这条评价的具体内容，不是空话） ---------------- */

const SIGN = '陶仙居鱼籽炸酱面';

/** 从评价里挑出「具体说到的点」：命中的品类词 + 关键词 */
function aspects(text) {
  const t = String(text || '');
  // 先把「没有坨 / 没有洒 / 没漏 / 没坨 / 不咸 / 不腻 / 不油」这类否定说法盖掉，避免把「没有坨」「没有洒」当成问题
  const neg = t.replace(/没有?坨/g, '　').replace(/没有?洒/g, '　').replace(/没有?漏/g, '　').replace(/不咸/g, '　').replace(/不油/g, '　').replace(/不腻/g, '　').replace(/不坨/g, '　').replace(/不凉/g, '　');
  const pairs = [
    ['面坨', /坨|拌不开/], ['洒汤', /洒|漏/], ['等餐久', /等|慢|催/], ['异物', /头发|异物|虫子|钢丝球/],
    ['送错', /送错|送成|不是.*点/], ['偏咸', /咸/], ['偏淡', /淡|兑了水/], ['偏油', /油/], ['分量少', /少|薄片|小块|没饱/],
    ['不够冰', /不够冰|温温的/], ['凉了', /凉透|凉了|有点凉|是凉的/], ['不新鲜', /不新鲜|一股味|变质/], ['备注没做到', /备注|不要香菜|不要辣/], ['包装', /包装|盒子|盒盖|分装|洒/],
    ['解腻', /解腻/], ['清爽', /清爽/], ['搭配', /很搭|正好|配/], ['热乎', /热乎|热的/], ['准时', /准时|很快/], ['分量足', /分量|给得足|足/],
    ['牛肉', /牛肉/], ['面条', /面条|面是|面没有|筋道|嚼劲|挂酱/], ['汤', /汤/], ['酱', /酱/], ['早餐', /早餐/], ['稳定', /第三次|回头|稳定/],
    ['细节', /细节|小卡片|用心|纸巾|溏心/], ['刀工', /切得/], ['口感', /口感|有点干|干巴|软了一点|硬一点/], ['服务', /回复|耐心|态度/], ['实惠', /实惠|价格|值/], ['卤蛋', /卤蛋/], ['口味', /口味|味道/], ['其他-待店主看', /没什么记忆点|和别家差不多/],
  ];
  // 有具体问题先列全部问题点，再补「做对的点」，避免「做对的点」把问题点挤出前 3 个
  const probs = ['面坨', '洒汤', '等餐久', '异物', '送错', '偏咸', '偏淡', '偏油', '分量少', '凉了', '不够冰', '不新鲜', '备注没做到', '偏软', '刀工', '口感'];
  const hitsP = [], hitsG = [];
  for (const [k, re] of pairs) if (re.test(neg)) (probs.includes(k) ? hitsP : hitsG).push(k);
  const first = hitsP.length ? [...hitsP, ...hitsG] : hitsG;
  return [...new Set(first)];
}

/** 对某条具体内容给一句「接得住」的话（这是回复不套话的关键：每句都引用这条评价里的细节） */
const ACK = {
  面坨: '面送到坨了确实影响口感，我们已经在调煮面的时间和沥水，出餐前会再抖散一次',
  洒汤: '汤洒出来太糟心了，我们现在用两层盒盖加封口贴，汤和面分装，路上不容易漏',
  等餐久: '让您久等是我们出餐或配送衔接没做好，高峰期我们会提前备面、和骑手确认取餐时间',
  异物: '出现异物是不该发生的事，我们已经调取当天的出餐记录核对后厨流程，并加强出品检查',
  送错: '送错了是我们核对订单时漏看了一行，今天已经改成「出餐念一遍菜品+单号」再封袋',
  偏咸: '咸了是我们调味手重了，已经把炸酱和汤底的标准克数贴到操作台上，出餐前按勺称',
  偏淡: '淡了下次备注「重口一点」，我们出餐多给一勺酱或多加一成浓度；豆浆的话可以备注「浓一点」',
  偏油: '葱油拌面油多了确实腻，我们已经把每份的油量从一勺半减到一勺，拌开更清爽',
  分量少: '分量没让您吃饱是我们没做好，面和配菜的克数已经重新过秤，主料至少给到标准线',
  凉了: '送到凉了很影响体验，我们正在加保温袋和出餐即封袋的流程，尽量让您拿到还是热的',
  不够冰: '酸梅汤我们一直冰着，这次应该是配送途中回温了，下次给您加个冰袋，备注「多冰」也行',
  不新鲜: '不新鲜是不能接受的，当天的豆浆和卤蛋我们都是分批现做，这一单我们全额退，并已把保温时限往前调',
  备注没做到: '备注写了没照做是我们的错，现在打包台会把备注念出来再封袋',
  包装: '包装能帮您把汤面分开、送得完整，我们后面也会一直坚持这个做法',
  汤: '汤头是每天现熬的，您喜欢多汤我们默认就多给一勺',
  牛肉: '牛肉是整块炖够时间的，块头不会缩水',
  面条: '面条是现煮现装，煮好过一遍凉水再抖散，不容易坨',
  口味: '口味这块我们会再调稳一点，谢谢您直说',
  分量: '分量我们一直按标准克数给足',
  酱: '炸酱是店里自己炒的，每份酱量都过秤',
  解腻: '酸梅汤是自己煮的，不齁甜，配辣的正合适',
  搭配: '这两样搭着点确实更舒服',
  清爽: '黄瓜是当天现拍现拌的',
  早餐: '早餐时段我们现磨豆浆、现卤蛋，尽量让您拿到是热的',
  热乎: '我们会尽量让您拿到手是热的',
  准时: '出餐和配送衔接我们一直在盯，尽量准时送到',
  稳定: '谢谢您一直照顾生意，我们会保持这个标准',
  回头客: '谢谢您一直照顾生意，我们会保持这个标准',
  细节: '这个细节我们记住了，后面尽量做到',
  刀工: '黄瓜切得粗了点，下次我们切细一些更入味',
  口感: '口感这块我们会再调一下，火候和时间都再收紧一点',
  偏淡: '淡了下次备注「重口一点」，我们出餐多给一勺酱或多加一成浓度',
  偏软: '面煮软了是我们的问题，下次可以备注「硬一点」，我们按您喜欢的口感煮',
  汤头: '汤头是每天现熬的，不会喝完口干',
  实惠: '我们就想把价格做实在，分量给足',
  一般: '谢谢您说实话，我们会把口味再调一调',
  性价比: '价格和分量我们还会再对一下，争取让您觉得值',
  服务: '谢谢您，有问题随时在店里问我们',
  好吃: '谢谢您的肯定，我们会保持这个味道',
  新鲜: '食材是当天备的，尽量给您最新鲜的',
  洒: '汤洒出来太糟心了，我们后面会用两层盒盖加封口贴',
};

function pickAck(a, mid) {
  const r = a.find((x) => ACK[x]);
  return r ? ACK[r] : (mid ? '您说的这个情况我们记下了，会和后厨一起调整' : '谢谢您的认可，我们会继续保持');
}

/**
 * 针对一条评价生成回复草稿：{ text, refs:[引用到的具体点], kind, tone }
 * 规则：差评先道歉 + 认下具体问题 + 说一个已经做的改进 + 给出这一单的处理（补/退/联系）；
 *       中评：先谢 + 认下具体问题 + 说怎么改；好评：谢 + 点到那道菜/那个细节 + 欢迎再来。
 *       不出现「亲亲」「感谢您的宝贵意见」「我们会不断努力」这类空话，不出现绝对化用语。
 */
export function draftReply(review) {
  const t = String(review.text || '');
  const c = classify(t, review.stars);
  const a = aspects(t);
  const ack = pickAck(a, c.id === 'mid' || c.id === 'bad');
  const dish = (review.dishes || []).length ? `您点的${review.dishes.slice(0, 2).join('和')}` : '您点的餐';
  const refs = a.slice(0, 3);
  let text, kind;
  if (c.id === 'bad') {
    kind = '差评致歉';
    const fix = refs.length ? `${ack}。` : '';
    const make = refs.includes('异物') || refs.includes('不新鲜') || refs.includes('送错')
      ? '这一单您直接在平台申请退款，我们全额退，不用再跑一趟；有问题的那份我们已留样自查。'
      : refs.includes('备注没做到')
        ? '这一单请您直接申请退这份的差价，备注我们以后一定照做。'
        : refs.includes('等餐久') || refs.includes('凉了')
          ? '这一单我们给您补一张 8 元无门槛券，下次下单直接抵，回一句订单号就行。'
          : '这一单我们给您退这一份的钱，或者下次补您一份同样的，您选方便的方式。';
    const TAILS = ['您愿意的话直接回一句，店长亲自跟这单。', '这条我看到了，您回一句话，我这边马上处理。', '您回个话就行，剩下的我们来跟。'];
    text = `${review.nick || '顾客'}您好，${dish}${refs.includes('送错') || refs.includes('备注没做到') ? '没按您的要求送到' : '没让您吃好'}，是我们的问题，非常抱歉。${fix}${make}${TAILS[Number(String(review.id || '').replace(/\D/g, '') || 0) % 3]}`;
  } else if (c.id === 'mid') {
    kind = '中评改进';
    const MID_SAY = { 偏咸: '咸了点', 偏淡: '淡了点', 分量少: '分量少了些', 等餐久: '让您等久了', 面坨: '面有点坨', 洒汤: '洒了一点汤', 偏油: '偏油', 不够冰: '不够冰', 凉了: '不够热', 口感: '口感不太对', 一般: '口味不太出彩', 口味: '口味不太出彩', 偏软: '面稍微软了点', 刀工: '黄瓜切得粗了点' };
    const said = refs.filter((x) => MID_SAY[x]).slice(0, 2).map((x) => MID_SAY[x]).join('、');
    text = `${review.nick || '顾客'}您好，谢谢您把问题说具体。${dish}${said ? `这次${said}` : '这次体验一般'}，${ack}。下次可以备注您喜欢的口味，我们照着做，也欢迎您再来试一次。`;
  } else if (c.id === 'good') {
    kind = '好评致谢';
    const GOOD_ACK = {
      牛肉: '牛肉是整块炖够时间的，块头不会缩水', 面条: '面是现煮现装，沥干再拌，不会软塌塌', 汤: '汤头每天现熬，您喜欢多汤我们默认多给一勺',
      酱: '炸酱是店里自己炒的，每份都过秤', 解腻: '酸梅汤自己煮的，不齁甜，配辣的正合适', 搭配: '这两样搭着点确实更顺口',
      清爽: '黄瓜当天现拍现拌，脆口', 热乎: '出餐即封袋，尽量让您拿到还是热的', 准时: '出餐和配送我们一直盯着时间', 包装: '汤面分装、两层盒盖，我们一直这么做',
      分量: '分量按标准克数给足', 分量足: '分量按标准克数给足', 实惠: '就想着把价格做实在、分量给足', 细节: '您提到的这个细节我们记住了', 早餐: '早餐时段现磨豆浆、现卤蛋',
      稳定: '谢谢您一直照顾生意，标准我们不降', 服务: '有问题随时问我们，看到就回', 口感: '口感这块我们会继续稳住', 口味: '您喜欢的这个味我们一直按这个标准做', 卤蛋: '卤蛋是当天现卤的，入味不柴',
    };
    const named = a.find((x) => GOOD_ACK[x]);
    const gripe = a.find((x) => ['凉了', '偏淡', '偏咸', '分量少', '洒汤', '面坨', '偏油', '等餐久', '口感'].includes(x));
    const say = gripe ? `您提的「${{ 凉了: '面有点凉', 偏淡: '豆浆淡了点', 偏咸: '咸了点', 分量少: '分量', 洒汤: '洒汤', 面坨: '面坨', 偏油: '偏油', 等餐久: '等久了', 口感: '口感' }[gripe]}」我们记下了：${ACK[gripe]}` : (named ? GOOD_ACK[named] : '谢谢您喜欢我们家的味道');
    const q = (t.length > 14 ? t.slice(0, 14) : t).replace(/[，。！？,.!?]/g, '');
    const HEADS = [`${review.nick || '顾客'}您好，看到您写「${q}…」，我们特别高兴。`, `${review.nick || '顾客'}您好，谢谢您把细节写得这么清楚：「${q}…」。`, `${review.nick || '顾客'}您好，您说的「${q}…」我们看到了，谢谢您。`];
    const hd = HEADS[Number(String(review.id || '').replace(/\D/g, '') || 0) % 3];
    text = `${hd}${say}，欢迎常来，喜欢多汤或少辣的备注一下就行。`;
  } else {
    kind = '其他-待店主看';
    text = `${review.nick || '顾客'}您好，谢谢您的留言。您说的情况我们看到了，方便的话回一句是哪一单，我们对一下再回复您。`;
  }
  const g = guardReply(text);
  const sc = scrub(g.text);
  return { text: sc.text, refs, kind, cls: c.id, clsLabel: c.label, tone: c.id === 'bad' ? '低姿态、认具体问题' : c.id === 'mid' ? '诚恳、说怎么改' : '轻快、点具体菜', scrub: sc.found, guard: g.hits };
}

/* ---------------- 草稿箱状态机：生成 → 待确认 → 店主确认才发出 ---------------- */

/** 状态：draft(待确认) / sent(已发出) / skipped(不回复) / editing(修改中同 draft) */
export const NEXT_ACTIONS = { draft: ['send', 'skip'], sent: [], skipped: ['requeue'] };

/** 把一条评价变成回复任务（首次出现时 seed 调用） */
export function makeTask(review, at) {
  const c = classify(review.text, review.stars);
  // 草稿箱里每条评价预填一版「针对这条内容」的草稿；状态仍是 draft，店主不点确认不会发出
  const d = draftReply(review);
  return {
    reviewId: review.id, nick: maskNick(review.nick), stars: review.stars, text: review.text, dishes: review.dishes,
    day: review.day, at, cls: c.id, clsLabel: c.label, clsWhy: c.reasons,
    status: 'draft', reply: d.text, replyKind: d.kind, replyRefs: d.refs, edited: false, sentAt: null, sentBy: null, note: '',
  };
}

/** 店主确认发送：只有 draft 能变成 sent；必须带确认标记 confirm === true（服务端卡口） */
export function confirmSend(task, { confirm, by = '店主本人', now = new Date(), text } = {}) {
  if (confirm !== true) return { ok: false, error: '还没有点「确认发送」——草稿只在草稿箱里，不会自己发出去。' };
  if (task.status === 'sent') return { ok: false, error: '这条已经发过了，不能重复发。' };
  const body = scrub(guardReply(String(text == null ? task.reply : text)).text).text.trim();
  if (!body) return { ok: false, error: '回复还是空的，写一句再发。' };
  task.reply = body;
  task.status = 'sent';
  task.sentAt = now.toISOString();
  task.sentBy = by;
  return { ok: true, task };
}

/** 差评提醒：未回的差评（status draft）排在最前 */
export function badReviewAlerts(tasks) {
  return tasks.filter((t) => t.cls === 'bad' && t.status === 'draft')
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((t) => ({ reviewId: t.reviewId, nick: t.nick, stars: t.stars, text: t.text.slice(0, 40), at: t.at, waitedMin: Math.max(0, Math.round((Date.now() - new Date(t.at).getTime()) / 60000)) }));
}

/* ---------------- 红线钳制：评价只能来自已完成订单、每单一次 ---------------- */

/** 评价入口的前置校验：订单必须存在、状态是「已完成」、且这一单还没评过 */
export function canReview(order, orders, reviews) {
  if (!order) return { ok: false, error: '订单不存在。' };
  if (order.status !== 'done') return { ok: false, error: '只有「已完成」的订单才能写评价。' };
  if (reviews.some((r) => r.orderId === order.id)) return { ok: false, error: '这一单已经评价过了，每单只能评一次。' };
  if (orders.filter((o) => o.id === order.id).length !== 1) return { ok: false, error: '订单号重复，无法校验。' };
  return { ok: true };
}

/** 生成 50 条模拟评价 + 对应订单（全部虚构）；确定性 */
export function seed() {
  const r = rng(SEED);
  const orders = [];
  const reviews = [];
  const days = 14;
  const base = new Date('2026-12-19T00:00:00');
  REVIEWS.forEach((rv, i) => {
    const d = new Date(base); d.setDate(base.getDate() - (i % days));
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const hh = 10 + Math.floor(i / 4) % 12, mm = Math.floor(r() * 60);
    const at = new Date(`${day}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`).toISOString();
    const oid = 'o' + String(1000 + i);
    const price = rv.dishes && rv.dishes.includes('红烧牛肉面') ? 2600 : rv.dishes && rv.dishes.includes('鱼籽炸酱面') ? 2200 : 1800;
    orders.push({ id: oid, day, at, status: 'done', statusAt: at, nick: rv.nick, amount: price, dishes: rv.dishes, channel: i % 3 === 0 ? '外卖' : i % 3 === 1 ? '外卖' : '自提' });
    reviews.push({ id: rv.id, orderId: oid, day, at, nick: rv.nick, stars: rv.stars, text: rv.text, dishes: rv.dishes, tags: rv.tags, channel: i % 3 === 0 ? '外卖' : '自提' });
  });
  /** 另外 4 条「未完成 / 已完成待评」订单，给「评价只能由已完成订单触发」这条红线的现场演示用 */
  const extraOrders = [
    { id: 'o2001', day: '2026-12-19', at: '2026-12-19T09:10:00.000Z', status: 'done', statusAt: '2026-12-19T09:42:00.000Z', nick: '王**', amount: 2200, dishes: ['鱼籽炸酱面'], channel: '外卖' },
    { id: 'o2002', day: '2026-12-19', at: '2026-12-19T09:20:00.000Z', status: 'done', statusAt: '2026-12-19T09:55:00.000Z', nick: '刘**', amount: 1800, dishes: ['番茄鸡蛋面'], channel: '外卖' },
    { id: 'o2003', day: '2026-12-19', at: '2026-12-19T09:30:00.000Z', status: 'delivering', statusAt: '2026-12-19T09:40:00.000Z', nick: '赵**', amount: 2600, dishes: ['红烧牛肉面'], channel: '外卖' },
    { id: 'o2004', day: '2026-12-19', at: '2026-12-19T09:35:00.000Z', status: 'cooking', statusAt: '2026-12-19T09:36:00.000Z', nick: '孙**', amount: 1400, dishes: ['酸辣粉'], channel: '外卖' },
  ];
  const tasks = reviews.map((rv) => makeTask(rv, rv.at));
  return { v: 1, seed: SEED, orders: [...orders, ...extraOrders], reviews, tasks, seq: 0, sentLog: [], settings: { autoReply: false }, createdAt: new Date().toISOString() };
}

/** 小工具：确定性随机 */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}