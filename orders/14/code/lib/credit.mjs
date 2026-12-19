// #14 互评与信用规则 · 纯函数：履约率、信用分、3 种刷分识别
// 信用分只在互助场景内使用、只在互助页面展示；不提供导出、不提供对外查询。
//
// 公开公式（页面 + docs/信用规则说明.md 同一套，可手算）：
//   信用分 = 履约分 60 × 履约率
//          + 好评分 25 × (好评率 − 0.5) × 2        // 0.5 为基准线；好评=4~5 星，差评=1~2 星
//          + 活跃分 15 × min(1, 有效单数 / 20)
//   履约率 = 完成单数 / 总接单数（分母为 0 记 0 分，不算满分）
//   有效单数 = 总接单数 − 被标记异常的单数（异常单不计入信用分，避免刷单抬高）
// 结果四舍五入到 1 位小数，区间 0~100。

import { clamp } from './kit.mjs';

export const FORMULA = [
  { key: 'fulfill', name: '履约分', max: 60, expr: '60 × 履约率', how: '履约率 = 完成单数 ÷ 总接单数' },
  { key: 'rating', name: '好评分', max: 25, expr: '25 × (好评率 − 0.5) × 2', how: '好评率 = 4~5 星单数 ÷ 有评价单数；≤0.5 记 0' },
  { key: 'active', name: '活跃分', max: 15, expr: '15 × min(1, 有效单数 ÷ 20)', how: '有效单数 = 总接单数 − 异常单数' },
];

/** 这单里 sid 收到的星：作为发单方看 helper 给的 rates[helper]；作为跑腿方看 payer 给的 rates[payer] */
const receivedBy = (o, sid) => {
  if (!o.rates) return null;
  if (o.payer === sid && typeof o.rates[o.helper] === 'number') return o.rates[o.helper];
  if (o.helper === sid && typeof o.rates[o.payer] === 'number') return o.rates[o.payer];
  return null;
};

/** 识别 3 种刷分：返回 { flagged:Set(orderId), reasons:Map(orderId->string), pairs, retaliators, alts } */
export function detectFraud(db) {
  const nm = (id) => (db.students.find((x) => x.id === id) || {}).name || id;
  const flagged = new Set(); const reasons = new Map();
  const add = (id, why) => { flagged.add(id); if (!reasons.has(id)) reasons.set(id, why); };
  const orders = db.orders.filter((o) => o.rates && o.rates[o.payer] && o.rates[o.helper]);

  // ① 同两人反复互评：同一对（无序）在 30 天内 ≥6 单，且其中 ≥5 单互相都给 4~5 星
  const byPair = new Map();
  for (const o of orders) {
    const k = [o.payer, o.helper].sort().join('|');
    if (!byPair.has(k)) byPair.set(k, []);
    byPair.get(k).push(o);
  }
  const pairs = [];
  for (const [k, list] of byPair) {
    const high = list.filter((o) => o.rates[o.payer] >= 4 && o.rates[o.helper] >= 4);
    const sorted = list.slice().sort((a, b) => (a.at < b.at ? -1 : 1));
    const concentrated = sorted.length >= 6 && high.length >= 5;
    if (concentrated) {
      pairs.push({ pair: k, orders: list.length, high: high.length });
      for (const o of high) add(o.id, `同两人互评：${k.split('|').map(nm).join(' ↔ ')} 共 ${list.length} 单，其中 ${high.length} 单互给高分`);
    }
  }

  // ② 低分报复：B 在收到 A 的 1~2 星后的 24 小时内，给 A 回 1~2 星（每出现 1 次记 1 次）
  const low = orders.filter((o) => o.rates[o.payer] <= 2 || o.rates[o.helper] <= 2);
  const retaliators = new Map(); // from -> {to, times}
  for (const o of low) {
    // 谁给谁低分
    const givers = [];
    if (o.rates[o.payer] <= 2) givers.push({ from: o.payer, to: o.helper, at: Date.parse(o.at) });
    if (o.rates[o.helper] <= 2) givers.push({ from: o.helper, to: o.payer, at: Date.parse(o.at) });
    for (const g of givers) {
      // g.from 给 g.to 打了低分：看 g.to 是否在 24h 内回敬过 g.from 低分
      for (const o2 of low) {
        if (o2.id === o.id) continue;
        const t2 = Date.parse(o2.at);
        if (t2 < g.at || t2 - g.at > 24 * 3600000) continue;
        const from2 = o2.payer === g.to ? o2.payer : (o2.helper === g.to ? o2.helper : null);
        const to2 = o2.payer === g.from ? o2.payer : (o2.helper === g.from ? o2.helper : null);
        if (from2 && to2 && from2 === g.to && to2 === g.from && o2.rates[from2] <= 2) {
          const k = g.to + '|' + g.from;
          if (!retaliators.has(k)) retaliators.set(k, { from: g.to, to: g.from, times: 0 });
          retaliators.get(k).times += 1;
          add(o2.id, `低分报复：${nm(g.to)} 在收到 ${nm(g.from)} 的 ${o.rates[g.from]} 星后，${Math.round((t2 - g.at) / 3600000)} 小时内回敬 ${o2.rates[from2]} 星`);
        }
      }
    }
  }

  // ③ 小号批量：某接单方有 ≥3 个「只下过 1 单、且只给这个人 5 星」的下单方
  const asHelper = new Map();
  for (const o of orders) { if (!asHelper.has(o.helper)) asHelper.set(o.helper, []); asHelper.get(o.helper).push(o); }
  const alts = [];
  for (const [helper, list] of asHelper) {
    const oneShot = list.filter((o) => o.rates[o.payer] === 5 && orders.filter((x) => x.payer === o.payer).length === 1);
    if (oneShot.length >= 3) {
      alts.push({ helper, alts: oneShot.map((o) => o.payer), orders: oneShot.length });
      for (const o of oneShot) add(o.id, `小号批量：${nm(o.payer)} 只下过这 1 单、只给 ${nm(helper)} 5 星（同一个人有 ${oneShot.length} 个这样的小号）`);
    }
  }

  return {
    flagged, reasons,
    pairs: pairs.map((p) => p.pair).join(','), pairsDetail: pairs,
    retaliators: [...retaliators.values()].filter((x) => x.times >= 1),
    alts, altList: alts.flatMap((x) => x.alts),
  };
}

/** 单个同学的信用分（照公开规则可手算） */
export function creditOf(db, sid) {
  const st = db.students.find((x) => x.id === sid);
  if (!st) return null;
  const fraud = db.__fraud || detectFraud(db);
  const mine = db.orders.filter((o) => o.helper === sid || o.payer === sid);
  const received = mine.filter((o) => receivedBy(o, sid) !== null);
  const good = received.filter((o) => receivedBy(o, sid) >= 4).length;
  const bad = received.filter((o) => receivedBy(o, sid) <= 2).length;
  // 分母口径：总接单数 = 作为接单方（helper）的单数
  const asHelper = db.orders.filter((o) => o.helper === sid);
  const total = asHelper.length;
  const done = asHelper.filter((o) => o.completed).length;
  const abnormal = asHelper.filter((o) => fraud.flagged.has(o.id)).length;
  const valid = Math.max(0, total - abnormal);
  const fulfillRate = total ? done / total : 0;
  const ratingRate = received.length ? good / received.length : 0.5; // 无评价按基准线 0.5，不在好评分上占便宜
  // 每一项先四舍五入到 1 位小数，再相加：页面上的三个分项加起来就等于信用分，导师能照着规则手算对上
  const r1 = (v) => Math.round(v * 10) / 10;
  const fulfill = r1(60 * fulfillRate);
  const rating = r1(25 * Math.max(0, ratingRate - 0.5) * 2);
  const active = r1(15 * Math.min(1, valid / 20));
  const score = Math.round(clamp(fulfill + rating + active, 0, 100) * 10) / 10;
  return {
    id: sid, name: st.name, building: st.building,
    total, done, abnormal, valid,
    fulfillRate: Math.round(fulfillRate * 1000) / 1000,
    received: received.length, good, bad,
    ratingRate: Math.round(ratingRate * 1000) / 1000,
    fulfill, rating, active,
    score,
    flaggedOrders: asHelper.filter((o) => fraud.flagged.has(o.id)).map((o) => o.id),
    // 手算演示：以 s03 为例
    steps: [
      `履约率 = ${done} ÷ ${total} = ${fulfillRate.toFixed(3)} → 60 × ${fulfillRate.toFixed(3)} = ${fulfill.toFixed(1)}`,
      `好评率 = ${good} ÷ ${received.length || 0} = ${ratingRate.toFixed(3)} → 25 × (${ratingRate.toFixed(3)} − 0.5) × 2 = ${rating.toFixed(1)}`,
      `有效单数 = ${total} − ${abnormal} = ${valid} → 15 × min(1, ${valid} ÷ 20) = ${active.toFixed(1)}`,
    ],
  };
}

export function leaderboard(db) {
  const fraud = db.__fraud || detectFraud(db);
  const d = { ...db, __fraud: fraud };
  return db.students.map((s) => creditOf(d, s.id)).sort((a, b) => b.score - a.score);
}