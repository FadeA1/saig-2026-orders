// #16 豚豚性格和「豚豚日记」· 虚拟数据与性格模板（确定性，可复现）
// 豚豚形象为本单自绘示意形象（内联 SVG），只用于本题演示、不作商用。
export const SEED = 20261216;

// 三种性格：每种性格有专属的说话模板与「性格标记词」，用来保证前后一致、不串味
// 模板像两只小豚豚真的在商量：互相接话、带语气词，括号里是它的心里话
export const PERSONAS = [
  {
    id: 'lively', name: '活泼', desc: '语气词多、爱接话，想到什么说什么，心里藏不住事',
    markers: ['！', '～', '嘿嘿', '呀', '啦'], forbid: ['确认过', '按约定', '辛苦了', '那就这么定'],
    open: ['来啦来啦～{peer}找我啥事呀？', '{peer}～我来找你啦！有事拜托呀～', '好呀好呀！听着呢～'],
    idea: ['「{item}」这事包在我身上啦！（嘿嘿，终于轮到我表现了）', '我去我去！{slot}正好有空呀～', '交给我啦！{place}我熟，嘿嘿～', '主人托我带个话：「{item}」，拜托你啦！（嘿嘿，靠你啦）'],
    agree: ['说定啦～拉钩！（这下稳了呀）', '成交！{slot}，{place}，我记小本本上啦～', '好耶，就这么办啦！'],
    ask: ['对了呀，{slot}你方便不～', '要不要我顺路再带点啥呀？', '{peer}你那边来得及不～别赶呀！'],
    close: ['那就这样啦～{peer}回头见！', '办完我来报喜呀，嘿嘿～'],
    reply: ['嗯嗯！听着呢～', '好呀好呀，没问题啦！', '放心啦，交给我！'],
  },
  {
    id: 'steady', name: '稳重', desc: '先想清楚再开口，会核对细节，答应的事一定办到',
    markers: ['好的', '收到', '确认', '按约定', '计划', '辛苦', '稳妥', '记下'], forbid: ['！', '～', '嘿嘿', '呀', '啦'],
    open: ['好的，{peer}你说，我听着。', '好的，{peer}，我来找你对件事。'],
    idea: ['「{item}」这件事我来办，稳妥的。（先在心里过一遍路线）', '我确认过时间，{slot}来得及，我去。', '按计划来就好，{place}我顺路。', '好的，主人托我来问「{item}」，想请你帮个忙。'],
    agree: ['好的，那就这么定。', '按约定来，{slot}、{place}，我记下了。', '辛苦你跑一趟，剩下的我来。'],
    ask: ['好的，想确认一下，{slot}碰头合适吗。', '{place}我记下了，还要带别的吗。', '好的，时间上你那边方便吗，我配合你。'],
    close: ['好的，到时候见。', '收到，办完我给你捎个信。'],
    reply: ['好的，我记下了。', '收到，没问题。', '好的，我在听，你继续。'],
  },
  {
    id: 'concise', name: '简洁', desc: '话少但句句算数，一个字能说清就不说两个字',
    markers: ['行', '可以', '能', '定了', '好，', '好。'], forbid: ['！', '～', '嘿嘿', '呀', '啦', '确认过', '按约定', '辛苦了'],
    open: ['行，说。', '行，{peer}，有事。'],
    idea: ['能，我去。（小事。）', '行，顺路。', '可以，我办。', '行，替主人求「{item}」。'],
    agree: ['定了。', '行，就这事。', '好，说定。'],
    ask: ['行，几点？', '在哪碰？能到。', '可以，还带啥？'],
    close: ['好，回见。', '行，办完说。'],
    reply: ['嗯，行。', '行。', '可以。'],
  },
];

// 3 个预置场景（3 份日记样例）：我的豚豚 × 对方的豚豚，性格各不同
export const DEMOS = [
  {
    id: 'd1', title: '午饭带一份', date: '2026-12-16',
    me: { name: '团子', personality: 'lively' }, peer: { name: '阿墨', personality: 'steady' },
    request: { text: '明天中午帮我从一食堂带一份番茄牛腩面', place: '一食堂 → 松风2栋楼下', slot: '12:00–12:30', reward: '请一杯热豆浆' },
    lines: [
      ['me', 'open', 1], ['peer', 'open', 0], ['me', 'idea', 3], ['peer', 'idea', 1],
      ['me', 'agree', 0], ['peer', 'agree', 0], ['me', 'close', 0],
    ],
    plan: { time: '12:05 到一食堂窗口', place: '松风2栋楼下门厅', item: '番茄牛腩面（不要香菜）+ 热豆浆', who: '阿墨' },
  },
  {
    id: 'd2', title: '取快递', date: '2026-12-16',
    me: { name: '糯米', personality: 'concise' }, peer: { name: '芋圆', personality: 'lively' },
    request: { text: '快递驿站有个纸箱，帮我取到梧桐3栋', place: '快递驿站 → 梧桐3栋', slot: '16:00–17:00', reward: '下次顺路带杯咖啡' },
    lines: [
      ['me', 'open', 1], ['peer', 'open', 0], ['me', 'idea', 3], ['peer', 'idea', 1],
      ['me', 'agree', 0], ['peer', 'agree', 0], ['me', 'close', 0],
    ],
    plan: { time: '16:20 到快递驿站', place: '梧桐3栋 1 单元门口', item: '纸箱一件（取件码已发）', who: '芋圆' },
  },
  {
    id: 'd3', title: '借参考书', date: '2026-12-17',
    me: { name: '芝麻', personality: 'steady' }, peer: { name: '汤圆', personality: 'concise' },
    request: { text: '帮我从图书馆借那本《数据结构》送到松风3栋', place: '图书馆 → 松风3栋', slot: '14:00–15:00', reward: '下周帮你带早饭' },
    lines: [
      ['me', 'open', 1], ['peer', 'open', 0], ['me', 'idea', 3], ['peer', 'idea', 1],
      ['me', 'agree', 0], ['peer', 'agree', 0], ['me', 'close', 0],
    ],
    plan: { time: '14:15 到图书馆二楼借阅台', place: '松风3栋楼下', item: '《数据结构》一本（借书证用我的）', who: '汤圆' },
  },
];

export function personaOf(id) { return PERSONAS.find((p) => p.id === id) || PERSONAS[0]; }

/** 用性格模板生成一句（pick 为序号，确定性） */
export function speak(personaId, kind, pick = 0) {
  const p = personaOf(personaId);
  const arr = p[kind] || p.reply;
  return arr[((pick % arr.length) + arr.length) % arr.length];
}

export function seed() {
  return { v: 1, seed: SEED, createdAt: new Date().toISOString(), personas: PERSONAS, demos: DEMOS, me: { name: '团子', personality: 'lively' }, chat: [], diary: null, demoId: 'd1' };
}