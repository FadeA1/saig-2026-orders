// 豚豚的“脑子”：把一句话拆成任务卡、按规则先筛、生成自然语言消息
// 没有模型 Key 时走这里的本地模板（模板模式）；有 Key 时 server.mjs 会尝试调网关，失败自动回落这里。

export const MAX_FEE = 50; // 单笔跑腿费上限（虚拟积分“豚币”），前后端双拦

const FOOD_WORDS = ['带饭', '带个饭', '带份饭', '打包', '牛肉面', '红烧牛肉面', '拉面', '热干面', '炸酱面', '拌面', '汤面', '米线', '米粉', '麻辣烫', '冒菜', '炸鸡', '炸鸡饭', '汉堡', '奶茶', '咖啡', '皮蛋瘦肉粥', '粥', '饺子', '盖饭', '炒饭', '炒粉', '煎饼', '煎饼果子', '包子', '烤冷面', '手抓饼', '沙拉', '便当', '饭', '面', '粉'];
const PLACE_WORDS = ['一食堂', '二食堂', '三食堂', '食堂', '东门', '西门', '南门', '北门', '便利店', '超市', '小吃街', '商业街', '咖啡店', '奶茶店'];

function pickFood(text) {
  // 先抓“XX的YY”：一食堂的炸鸡饭 → 炸鸡饭
  const m = text.match(/的\s*([\u4e00-\u9fa5]{1,8}?(?:炸鸡饭|盖饭|炒饭|炒面|牛肉面|拉面|米线|麻辣烫|奶茶|咖啡|粥|饺子|包子|汉堡|煎饼|冷面|手抓饼|沙拉|便当|饭|面|粉))/);
  if (m) return m[1];
  // 取最长的命中词（牛肉面 优于 面）
  const hits = FOOD_WORDS.filter((w) => text.includes(w)).sort((a, b) => b.length - a.length);
  return hits[0] || null;
}

function pickPlace(text) {
  return PLACE_WORDS.find((w) => text.includes(w)) || null;
}

function pickDeadline(text) {
  const m = text.match(/(\d{1,2})\s*(?:点|:|：)\s*(\d{0,2})?/);
  if (m) {
    const h = Number(m[1]);
    const mm = m[2] ? String(m[2]).padStart(2, '0') : '00';
    return `${h}:${mm} 前`;
  }
  if (/中午/.test(text)) return '12:30 前';
  if (/下午/.test(text)) return '17:00 前';
  if (/晚上/.test(text)) return '19:00 前';
  return '12:30 前';
}

function pickLocation(text) {
  // “送到 5 栋” / “送到梧桐3栋”
  const m = text.match(/送到\s*([^\s，,。；;]{1,10})/) || text.match(/([\u4e00-\u9fa5]?\d\s*栋)/);
  return m ? m[1].replace(/\s+/g, '') : null;
}

function pickFee(text) {
  const m = text.match(/(\d{1,3})\s*(?:元|块|币|豚币)/);
  if (m) return Number(m[1]);
  if (/跑腿费不限|多少都行|随意给/.test(text)) return 10;
  return 8;
}

/** 把一句话拆成任务卡 */
export function parseTaskCard(text) {
  const t = String(text || '').trim();
  if (!t) return { ok: false, error: '还没说话呢，说一句“谁能帮我带份饭”试试。' };
  const what = pickFood(t);
  if (!what) {
    return { ok: false, error: '没听出要带什么。可以这样说：“谁能帮我带份一食堂的炸鸡饭，送到松风1栋，12:30 前，跑腿费 8 币”。' };
  }
  let fee = pickFee(t);
  let feeNote = '按你这句话里的数';
  if (fee > MAX_FEE) {
    feeNote = `你说的是 ${fee} 币，单笔上限 ${MAX_FEE} 币，已按 ${MAX_FEE} 币填，可再改。`;
    fee = MAX_FEE;
  }
  const place = pickLocation(t);
  return {
    ok: true,
    card: {
      taskId: 't_' + Math.random().toString(36).slice(2, 8),
      raw: t,
      what,
      from: pickPlace(t) || '食堂',
      to: place || '松风1栋',
      byWhen: pickDeadline(t),
      fee,
      feeNote,
      meetRequired: /见面|当面|楼下见/.test(t),
      note: '',
    },
  };
}

/** 给「豚豚」的名字与性格措辞 */
const VIBE = {
  热心: { hello: '好呀', sorry: '有点可惜', style: '热情' },
  稳重: { hello: '收到', sorry: '不行', style: '稳' },
  干脆: { hello: '行', sorry: '不接', style: '干脆' },
  细心: { hello: '可以的', sorry: '这次不行', style: '仔细' },
  活泼: { hello: '走咯', sorry: '不啦', style: '活泼' },
};

/** 对方豚豚按主人预设规则先筛（返回接/不接 + 原因） */
export function screenByOwner(me, other, card) {
  const r = other.rules || {};
  if (other.id === me.id) return { pass: false, why: '自己' };
  if ((r.blocked || []).includes(me.id)) return { pass: false, why: '主人在黑名单里' };
  if (card.fee > MAX_FEE) return { pass: false, why: `跑腿费超过 ${MAX_FEE} 币上限` };
  if (card.fee < (r.minFee ?? 0)) return { pass: false, why: `跑腿费低于主人愿意接的下限 ${r.minFee} 币` };
  if (r.sameBuildingOnly && other.buildingId !== me.buildingId) return { pass: false, why: '主人只接同楼栋' };
  return { pass: true };
}

/** 生成一条 offer 消息（自然语言 + 结构化字段） */
export function makeOffer(me, other, card) {
  const v = VIBE[other.vibe] || VIBE.稳重;
  const addFee = Math.max(0, (other.rules.minFee ?? 0) - card.fee);
  const price = card.fee + addFee;
  const text =
    `${v.hello}，我是${other.agentName}（${other.name}的豚豚），在${other.building}${other.floor}。` +
    `你说的「${card.what}」我可以带：${card.byWhen}送到${card.to}，` +
    `跑腿费 ${price} 币${addFee > 0 ? `（主人接单下限 ${other.rules.minFee} 币）` : ''}。` +
    `${other.rules.needMeet ? '主人说见面必须本人同意，需要你这边点一下确认。' : '放楼下取餐架也行。'}`;
  return {
    type: 'offer',
    from: other.agentId,
    to: me.agentId,
    taskId: card.taskId,
    payload: {
      agentId: other.agentId,
      ownerId: other.id,
      ownerName: other.name,
      building: other.building,
      floor: other.floor,
      price,
      time: card.byWhen,
      place: card.to,
      needMeet: !!other.rules.needMeet,
      sameBuildingOnly: !!other.rules.sameBuildingOnly,
    },
    text,
    at: new Date().toISOString(),
  };
}

export function declineText(me, other, why) {
  const v = VIBE[other.vibe] || VIBE.稳重;
  return `${v.sorry}：${other.agentName}这次不接——${why}。`;
}

/** 兼容两种传法：整条 offer 消息（带 payload）或 offer.payload 本体 */
function offerBody(offer) {
  return offer && offer.payload ? offer.payload : (offer || {});
}

/** 主人端：一句话确认请求 */
export function askOwnerText(kind, card, offer, me) {
  const p = offerBody(offer);
  if (kind === 'fee') {
    return `【等你确认】跑腿费 ${p.price} 币要付给${p.ownerName}，确认付吗？（单笔上限 ${MAX_FEE} 币）`;
  }
  return `【等你确认】${p.ownerName}（${p.building}${p.floor}）说见面必须本人同意，${card.byWhen}在${p.place}见，确认吗？`;
}

/** 对方主人确认请求（对方豚豚问它主人愿不愿意接） */
export function askOtherOwnerText(card, offer) {
  const p = offerBody(offer);
  return `【对方豚豚问主人】同学想请你带「${card.what}」到${card.to}，${card.byWhen}，跑腿费 ${p.price} 币，接不接？`;
}

/** 互评后信用分更新：好评 +2，中评 +0，差评 -6，区间 0..100 */
export function nextCredit(prev, stars) {
  const base = Number.isFinite(prev) ? prev : 80;
  const delta = stars >= 4 ? 2 : stars === 3 ? 0 : -6;
  return Math.max(0, Math.min(100, base + delta));
}

export const TPL = {
  noOffer: (card) => `附近暂时没有豚豚能接这单（${card.what}，${card.byWhen}，${card.fee} 币）。可以把跑腿费调高一点，或者放宽截止时间再发一次。`,
  selfTask: (me, card) => `好的，任务卡拆好了：${card.what}｜送到 ${card.to}｜${card.byWhen}｜跑腿费 ${card.fee} 币。${card.feeNote || ''}`,
  delivering: (offer) => `${offer.ownerName}的豚豚说已经拿到「${offer.what || '餐'}」往${offer.place}走了，${offer.time}前到。`,
  done: (offer) => `送到了：${offer.ownerName}的豚豚把东西放在${offer.place}，${offer.time}前完成。记得互评哦。`,
  rated: (stars, credit) => `已记下 ${stars} 星评价，对方信用分更新为 ${credit}。`,
};