// #18 店主语音记账和备料建议 · 业务纯函数：一句话解析 / 记账 / 日报周报 / 备料建议
// 红线：账目数据只存在店主自己的账户 —— 账本只落本机 data/db.json，不做任何外发请求，不提供对外导出接口。
export const SEED = 20261218;

/** 店铺与商品字典（虚构示例） */
export const SHOP = { name: '陶仙居鱼籽炸酱面（示例店）', owner: '店主本人' };
export const ITEMS = [
  { id: 'i01', name: '鱼籽炸酱面', price: 2200, kind: 'sale', aliases: ['鱼籽炸酱面', '炸酱面', '炸酱'] },
  { id: 'i02', name: '番茄鸡蛋面', price: 1800, kind: 'sale', aliases: ['番茄鸡蛋面', '西红柿鸡蛋面', '番茄面', '番茄鸡蛋'] },
  { id: 'i03', name: '红烧牛肉面', price: 2600, kind: 'sale', aliases: ['红烧牛肉面', '牛肉面', '红烧牛肉'] },
  { id: 'i04', name: '清汤阳春面', price: 1200, kind: 'sale', aliases: ['清汤阳春面', '阳春面', '清汤面'] },
  { id: 'i05', name: '酸辣粉', price: 1400, kind: 'sale', aliases: ['酸辣粉', '酸辣'] },
  { id: 'i06', name: '葱油拌面', price: 1500, kind: 'sale', aliases: ['葱油拌面', '葱油面', '拌面'] },
  { id: 'i07', name: '凉拌黄瓜', price: 600, kind: 'sale', aliases: ['凉拌黄瓜', '拍黄瓜', '黄瓜'] },
  { id: 'i08', name: '卤蛋', price: 300, kind: 'sale', aliases: ['卤蛋', '卤鸡蛋'] },
  { id: 'i09', name: '冰镇酸梅汤', price: 500, kind: 'sale', aliases: ['冰镇酸梅汤', '酸梅汤', '梅汤'] },
  { id: 'i10', name: '豆浆', price: 400, kind: 'sale', aliases: ['豆浆', '热豆浆'] },
  { id: 'i11', name: '面粉', price: 3500, kind: 'purchase', aliases: ['面粉', '高筋面粉'] },
  { id: 'i12', name: '牛腩', price: 4200, kind: 'purchase', aliases: ['牛腩'] },
  { id: 'i13', name: '鸡蛋', price: 650, kind: 'purchase', aliases: ['鸡蛋'] },
  { id: 'i14', name: '黄瓜', price: 380, kind: 'purchase', aliases: ['黄瓜', '鲜黄瓜'] },
  { id: 'i15', name: '番茄', price: 420, kind: 'purchase', aliases: ['番茄', '西红柿'] },
  { id: 'i16', name: '煤球', price: 1200, kind: 'purchase', aliases: ['煤球', '燃气'] },
  { id: 'i17', name: '黄豆', price: 500, kind: 'purchase', aliases: ['黄豆', '大豆'] },
  { id: 'i18', name: '一次性餐盒', price: 900, kind: 'purchase', aliases: ['一次性餐盒', '打包盒', '餐盒'] },
];

/** 中文数字 → 阿拉伯数字（口语「三十五」「两百」「一千二」「两」「十」） */
export function cnToNum(s) {
  if (/^\d+(\.\d+)?$/.test(String(s))) return Number(s);
  const d = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  let total = 0, section = 0, num = 0, seen = false;
  for (const ch of String(s)) {
    if (ch in d) { num = d[ch]; seen = true; }
    else if (ch === '十') { section += (num || 1) * 10; num = 0; seen = true; }
    else if (ch === '百') { section += (num || 1) * 100; num = 0; seen = true; }
    else if (ch === '千') { section += (num || 1) * 1000; num = 0; seen = true; }
    else if (ch === '万') { total += (section + num) * 10000; section = 0; num = 0; seen = true; }
    else return null;
  }
  return seen ? total + section + num : null;
}

const CN = '零一二三四五六七八九十百千万两';
const NUM_RE = `([0-9]+(?:\\.[0-9]+)?|[${CN}]+)`;
const UNIT_RE = '(碗|份|杯|个|颗|斤|袋|箱|只|条)';
/** 金额标记词：金额数字前面常见的说法 */
const AMT_CUES = ['一共', '总共', '共', '收了', '卖了', '卖了共', '花了', '付了', '进账', '收入', '合计', '收到'];

/** 从一句话里抽出「金额」token：{ idx, len, num, unit, fen, kind:'amount'|'unitPrice' } */
function moneyTokens(text) {
  const out = [];
  const moneyRe = new RegExp(`${NUM_RE}\\s*([毛角])?(?:\\s*([0-9]+|[${CN}])\\s*(?:毛|角)?)?\\s*(?:块钱|块|元)`, 'g');
  for (const m of text.matchAll(moneyRe)) {
    const y = cnToNum(m[1]); if (y == null || Number.isNaN(y)) continue;
    let fen = Math.round(y * 100);
    if (m[3] !== undefined && m[3] !== '') { const j = cnToNum(m[3]); if (j != null && j < 10) fen += j * 10; }
    if (m[2]) { const j = cnToNum(m[1]); if (j != null) fen = Math.round(j * 10); }
    out.push({ idx: m.index, len: m[0].length, fen, kind: 'amount' });
  }
  // 小数且没跟「块/元」：如「35.5」；只在有金额线索词或孤零零时用
  for (const m of text.matchAll(new RegExp(`(^|[\\s])([0-9]+\\.[0-9]{1,2})(?![0-9])`, 'g'))) {
    const idx = m.index + m[1].length;
    if (out.some((o) => idx >= o.idx && idx < o.idx + o.len)) continue;
    out.push({ idx, len: m[2].length, fen: Math.round(Number(m[2]) * 100), kind: 'amount' });
  }
  return out.sort((a, b) => a.idx - b.idx);
}

/** 份数 token（不含金额位置） */
function qtyTokens(text, money) {
  const out = [];
  for (const m of text.matchAll(new RegExp(`${NUM_RE}\\s*${UNIT_RE}?`, 'g'))) {
    const idx = m.index, len = m[0].length;
    if (money.some((o) => idx < o.idx + o.len && idx + len > o.idx)) continue;     // 与金额重叠
    const n = cnToNum(m[1]); if (n == null || n <= 0 || n > 999) continue;
    out.push({ idx, len, n, unit: m[2] || '' });
  }
  return out;
}

/** 找品名：最长别名优先；返回按出现位置排序的 [{name, kind, pos, len}] */
function findItems(text, preferPurchase = false) {
  // 同名别名在「卖品」和「进货品」里都有（如「黄瓜」既是凉拌黄瓜的别名，也是进货的黄瓜）：按句子语境决定先试哪一类
  const order = ITEMS.slice().sort((x, y) => (preferPurchase ? (x.kind === 'purchase' ? 0 : 1) - (y.kind === 'purchase' ? 0 : 1) : (x.kind === 'sale' ? 0 : 1) - (y.kind === 'sale' ? 0 : 1)));
  const all = order.map((it) => ({ name: it.name, kind: it.kind, alts: it.aliases.slice().sort((a, b) => b.length - a.length) }));
  // 先按别名长度降序占位，保证「凉拌黄瓜」不会被「黄瓜」抢先
  const slots = [];
  let work = text;
  for (const it of all) for (const w of it.alts) {
    const idx = work.indexOf(w);
    if (idx < 0) continue;
    slots.push({ name: it.name, kind: it.kind, pos: idx, len: w.length });
    work = work.slice(0, idx) + '　'.repeat(w.length) + work.slice(idx + w.length);
    break;
  }
  return slots.sort((a, b) => a.pos - b.pos);
}

/** 一句话 → 记账条目：{ ok, kind, entries:[{name,qty,unitPrice,amount}], amount, text } */
export function parseUtterance(raw) {
  const text0 = String(raw == null ? '' : raw).trim();
  if (!text0) return { ok: false, error: '没听清，再说一遍。' };
  const text = text0.replace(/[\s，。,.！!？?、；;]+/g, ' ').trim();
  const isPurchase = /(进了|买了|进货|采购|拿货|补了|花了|付了)/.test(text);
  const hits = findItems(text, isPurchase);
  const money = moneyTokens(text);
  const qtyAll = qtyTokens(text, money);
  if (!money.length) return { ok: false, error: '没听到金额，说清楚多少钱（比如「卖了 80 块」）。' };
  const kind = isPurchase || (hits.length && hits.every((h) => h.kind === 'purchase')) ? 'purchase' : 'sale';

  if (!hits.length) {
    // 没品名：取最后一笔带「一共/收了/花了…」线索的金额；没有就用最大的那笔
    const cue = [...money].reverse().find((m) => AMT_CUES.some((c) => text.slice(Math.max(0, m.idx - 4), m.idx).includes(c)));
    const amount = (cue || money.reduce((a, b) => (b.fen > a.fen ? b : a))).fen;
    return { ok: true, kind, entries: [{ name: kind === 'sale' ? '当日杂项收入' : '当日杂项进货', qty: 1, unitPrice: amount, amount }], amount, text, guessed: true };
  }

  // 每道菜：先定份数，再把金额 token 分配给菜
  const entries = hits.map((h) => {
    // 份数：品名「后面」紧跟的数字+单位优先（如「炸酱面 三碗」）；其次是「品名之前」最近的数字+单位（如「三碗炸酱面」）
    const gapOK = (a, b) => { const seg = text.slice(Math.min(a, b), Math.max(a, b)); return seg.length <= 8 && !/[^ ]/.test(seg.replace(/\d|[\u4e00-\u9fa5]/g, '')) === false ? seg.length <= 8 : false; };
    const after = qtyAll.filter((q) => q.unit).find((q) => q.idx >= h.pos + h.len && text.slice(h.pos + h.len, q.idx).trim() === '');
    const before = [...qtyAll.filter((q) => q.unit)].reverse().find((q) => q.idx < h.pos && text.slice(q.idx + q.len, h.pos).trim() === '');
    const pick = after || before || null;
    return { name: h.name, kind: h.kind, pos: h.pos, qty: pick ? pick.n : null, qtyTok: pick };
  });

  // 金额分配：单菜 → 该菜的总金额；多菜 → 按「单价线索」或平均分摊
  // 判断有没有「单价」token（紧跟 一份/一碗/一斤 之类，或位于「品名+份数」之后紧邻）
  const findUnitPrice = (e, i) => {
    const nextItem = entries[i + 1] ? entries[i + 1].pos : text.length;
    const cand = money.filter((m) => m.idx >= e.pos && m.idx < nextItem);
    return cand.length ? cand : null;
  };
  let assign;
  if (entries.length === 1) {
    const e = entries[0];
    const m = money.reduce((a, b) => (b.fen > a.fen ? b : a));
    const q = e.qty || (m.fen % (ITEMS.find((x) => x.name === e.name)?.price || m.fen) === 0 ? m.fen / (ITEMS.find((x) => x.name === e.name)?.price || m.fen) : 1);
    assign = [{ name: e.name, qty: Math.max(1, Math.round(q)), amount: m.fen, unitPrice: Math.round(m.fen / Math.max(1, Math.round(q))) }];
  } else {
    // 每道菜附近若有 2 个金额 token → 前一个是单价，后一个是该菜总额；只有 1 个且带「一共/共/收了」 → 总额；否则按字典价权重分摊总额
    const totalTok = money.reduce((a, b) => (b.fen > a.fen ? b : a));
    const per = entries.map((e, i) => {
      const ms = findUnitPrice(e, i);
      if (ms && ms.length >= 2) {
        const unit = ms[0].fen, amt = ms[1].fen;
        const qty = e.qty || Math.max(1, Math.round(amt / Math.max(1, unit)));
        return { name: e.name, qty, amount: amt, unitPrice: unit, fixed: true };
      }
      if (ms && ms.length === 1 && ms[0].fen !== totalTok.fen && e.qty) {
        // 只给了一个金额且不是总额 → 当作单价
        return { name: e.name, qty: e.qty, amount: ms[0].fen * e.qty, unitPrice: ms[0].fen, fixed: true };
      }
      // 没给份数的品：先占位 qty=0，后面统一按「总额 ÷ 各品字典价之和」反推默认份数
      return { name: e.name, qty: e.qty || 0, amount: 0, unitPrice: 0, fixed: false };
    });
    const fixedSum = per.filter((p) => p.fixed).reduce((a, p) => a + p.amount, 0);
    const rest = entries.map((e) => e.qty || 1).reduce((a, b) => a + b, 0);
    const fixedQty = per.filter((p) => p.fixed).reduce((a, p) => a + p.qty, 0);
    // 剩余总额（总金额 - 已锁定）
    let remain = totalTok.fen - fixedSum;
    const freeIdx = per.map((p, i) => (p.fixed ? -1 : i)).filter((i) => i >= 0);
    if (freeIdx.length) {
      // 没给份数的品：默认份数 = 总额 ÷ 这些品的字典价之和（四舍五入，至少 1 份）
      const dictSum = freeIdx.reduce((a, i) => a + (ITEMS.find((x) => x.name === per[i].name)?.price || 1000), 0) || 1;
      const dq = Math.max(1, Math.round(totalTok.fen / dictSum));
      for (const i of freeIdx) if (!per[i].qty) per[i].qty = dq;
      // 若总金额其实等于「所有菜单价×份数」之和（即 totalTok 可能就是其中一道的单价），兜底：如果 remain <= 0，改用另一个 token
      if (remain <= 0) remain = money.filter((m) => m !== totalTok).reduce((a, b) => a + b.fen, 0);
      const weights = freeIdx.map((i) => (ITEMS.find((x) => x.name === entries[i].name)?.price || 1000) * per[i].qty);
      const sw = weights.reduce((a, b) => a + b, 0) || 1;
      let used = 0;
      freeIdx.forEach((i, k) => {
        const v = k === freeIdx.length - 1 ? remain - used : Math.round((remain * weights[k]) / sw);
        used += v;
        per[i].amount = v; per[i].unitPrice = Math.round(v / Math.max(1, per[i].qty)); per[i].fixed = true;
      });
      if (freeIdx.length === 1) { const q = per[freeIdx[0]].qty; per[freeIdx[0]].unitPrice = Math.round(per[freeIdx[0]].amount / Math.max(1, q)); }
    }
    assign = per.map((p) => ({ name: p.name, qty: p.qty, amount: p.amount, unitPrice: p.unitPrice || Math.round(p.amount / Math.max(1, p.qty)) }));
  }
  const amount = assign.reduce((a, x) => a + x.amount, 0);
  return { ok: true, kind, entries: assign, amount, text };
}

export const dayKey = (d = new Date()) => {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** 写进账本（本机文件，店主单账户） */
export function book(db, parsed, at = new Date()) {
  const day = dayKey(at);
  db.seq = (db.seq || 0) + 1;
  const id = 'e' + String(db.seq).padStart(4, '0');
  const row = { id, day, at: at.toISOString(), kind: parsed.kind, text: parsed.text || parsed.raw || '', amount: parsed.amount, entries: parsed.entries };
  db.entries.push(row);
  return row;
}

/** 日报（按某天） */
export function dailyReport(entries, day) {
  const list = entries.filter((e) => e.day === day);
  const sales = list.filter((e) => e.kind === 'sale');
  const buys = list.filter((e) => e.kind === 'purchase');
  const byItem = {};
  for (const e of sales) for (const x of e.entries) { byItem[x.name] = byItem[x.name] || { name: x.name, qty: 0, amount: 0 }; byItem[x.name].qty += x.qty; byItem[x.name].amount += x.amount; }
  const income = sales.reduce((a, e) => a + e.amount, 0);
  const expense = buys.reduce((a, e) => a + e.amount, 0);
  return { day, count: list.length, salesCount: sales.length, purchaseCount: buys.length, income, expense, net: income - expense, byItem: Object.values(byItem).sort((a, b) => b.amount - a.amount), entries: list };
}

/** 周报：截至 endDay 的 7 天（含当天） */
export function weeklyReport(entries, endDay) {
  const end = new Date(endDay + 'T00:00:00');
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(end); d.setDate(end.getDate() - i); days.push(dayKey(d)); }
  const rows = days.map((d) => { const r = dailyReport(entries, d); return { day: d, income: r.income, expense: r.expense, net: r.net, count: r.count, salesCount: r.salesCount }; });
  const byItem = {};
  for (const d of days) for (const it of dailyReport(entries, d).byItem) { byItem[it.name] = byItem[it.name] || { name: it.name, qty: 0, amount: 0 }; byItem[it.name].qty += it.qty; byItem[it.name].amount += it.amount; }
  return { start: days[0], end: days[6], days: rows, income: rows.reduce((a, r) => a + r.income, 0), expense: rows.reduce((a, r) => a + r.expense, 0), net: rows.reduce((a, r) => a + r.net, 0), count: rows.reduce((a, r) => a + r.count, 0), byItem: Object.values(byItem).sort((a, b) => b.amount - a.amount) };
}

/** 经营建议：围绕「收工没精力记账 / 备料凭感觉」的痛点，每条都带数字依据（纯本地规则） */
export function bizAdvice(db, day) {
  const w = weeklyReport(db.entries, day);
  const today = dailyReport(db.entries, day);
  const out = [];
  const stock = db.stock || {};
  const advice = prepAdvice(db.entries, db.weatherTomorrow, day, stock);
  // 1) 压货提醒：冷柜剩得多、明天却卖不动
  for (const a of advice) {
    if (a.stock > 0 && a.plan > 0 && a.stock >= a.plan * 1.5 && a.avgPerDay > 0) {
      out.push({ kind: 'stock', name: a.name, text: `${a.name}冷柜还剩 ${a.stock} 份，明天预计只卖 ${a.plan} 份（近 7 天日均 ${a.avgPerDay} 份）——先卖存货，明天可以不备。`, why: { stock: a.stock, plan: a.plan, avg: a.avgPerDay } });
    }
  }
  // 2) 进货占收入比：本周进货花掉收入的多少
  if (w.income > 0) {
    const pct = Math.round((w.expense / w.income) * 100);
    const level = pct >= 35 ? 'warn' : 'ok';
    out.push({ kind: 'cost', name: '进货成本', text: `近 7 天收入 ${fmtY(w.income)}，进货花了 ${fmtY(w.expense)}，占收入 ${pct}%。${pct >= 35 ? '偏高：先核对进货单价和用量，再决定要不要压一压进货量。' : '在正常范围（低于 35%），照现在的节奏进货即可。'}`, why: { income: w.income, expense: w.expense, pct } , level });
  }
  // 3) 周末备货：明天是不是周末 + 30 天里周末 vs 平日的日均
  const end = new Date(day + 'T00:00:00'); const tm = new Date(end); tm.setDate(tm.getDate() + 1);
  const tmWeekend = tm.getDay() === 0 || tm.getDay() === 6;
  const wkEnd = [], wkDay = [];
  for (let i = 1; i <= 28; i++) {
    const d = new Date(end); d.setDate(d.getDate() - i);
    const r = dailyReport(db.entries, dayKey(d));
    (d.getDay() === 0 || d.getDay() === 6 ? wkEnd : wkDay).push(r.income);
  }
  if (wkEnd.length && wkDay.length) {
    const avgE = wkEnd.reduce((a, b) => a + b, 0) / wkEnd.length;
    const avgD = wkDay.reduce((a, b) => a + b, 0) / wkDay.length;
    const lift = Math.round(((avgE - avgD) / Math.max(1, avgD)) * 100);
    if (tmWeekend && lift > 0) out.push({ kind: 'weekend', name: '周末备货', text: `明天是周末：近 4 周周末日均收入 ${fmtY(Math.round(avgE))}，比平日 ${fmtY(Math.round(avgD))} 高 ${lift}%——主料按建议量上限备，别按平日的量。`, why: { avgWeekend: Math.round(avgE), avgWeekday: Math.round(avgD), lift } });
    else if (!tmWeekend) out.push({ kind: 'weekend', name: '明日客流', text: `明天是平日：近 4 周平日日均收入 ${fmtY(Math.round(avgD))}，周末才高 ${lift}%——按建议量备即可，不用多囤。`, why: { avgWeekday: Math.round(avgD), lift } });
  }
  // 4) 收工小结：今天说了几笔、净额多少（给「收工一键结账」用）
  out.push({ kind: 'close', name: '收工小结', text: `今天记了 ${today.count} 笔：收入 ${fmtY(today.income)}、进货 ${fmtY(today.expense)}、净额 ${fmtY(today.net)}。${today.count ? '账已记齐，明天备料照右列建议走。' : '今天还没记账，收工前把卖了的、进了的各说一句。'}`, why: { count: today.count, income: today.income, expense: today.expense, net: today.net } });
  return out;
}

const fmtY = (fen) => { const y = fen / 100; return '¥' + (Number.isInteger(y) ? y : y.toFixed(2)); };

/**
 * 备料建议：按最近 7 天销量 + 明天天气 + 冷柜余量 → 每样备多少份，每条都带「因为…」
 * 返回 [{name, sold7, avgPerDay, yesterday, stock, plan, suggest, reason, why}]，按建议量降序
 */
export function prepAdvice(entries, weather, day, stock = {}) {
  const w = weeklyReport(entries, day);
  const yq = (d, nm) => { const r = dailyReport(entries, d); const x = r.byItem.find((k) => k.name === nm); return x ? x.qty : 0; };
  const yDay = (() => { const d = new Date(day + 'T00:00:00'); d.setDate(d.getDate() - 1); return dayKey(d); })();
  const out = w.byItem.map((it) => {
    const avg = it.qty / 7;
    const yesterday = yq(yDay, it.name);
    let factor = 1.1; const extra = [];
    if (avg > 0 && yesterday >= avg * 1.25) { factor *= 1.18; extra.push(`昨天卖了 ${yesterday} 份，比这 7 天日均 ${avg.toFixed(1)} 份多`); }
    else if (avg > 0 && yesterday > 0 && yesterday <= avg * 0.6) { factor *= 0.9; extra.push(`昨天只卖了 ${yesterday} 份，比日均 ${avg.toFixed(1)} 份少`); }
    if (weather && weather.rain) { factor *= 0.85; extra.push(`明天${weather.text}（${weather.temp}℃），到店的人会少，按 8.5 折备`); }
    else if (weather && weather.hot) { factor *= 1.15; extra.push(`明天${weather.text} ${weather.temp}℃，热天吃面的人多，多备 15%`); }
    else if (weather && weather.cold) { factor *= 0.92; extra.push(`明天${weather.text} ${weather.temp}℃，天冷客流略少，按 9.2 折备`); }
    else extra.push(`明天${weather ? weather.text : '天气平稳'}，按日均 ×1.1 带一点富余`);
    const plan = Math.max(1, Math.ceil(avg * factor));
    const have = Number(stock[it.name]) || 0;
    const suggest = Math.max(0, plan - have);
    const last6 = w.days.slice(0, 6).map((d) => yq(d.day, it.name));
    return {
      name: it.name, sold7: it.qty, avgPerDay: Number(avg.toFixed(1)), yesterday,
      stock: have, plan, suggest, unit: '份',
      reason: `近 7 天共卖 ${it.qty} 份（日均 ${avg.toFixed(1)} 份）；${extra.join('；')}。明天预计要 ${plan} 份，冷柜还剩 ${have} 份，所以建议再备 ${suggest} 份。`,
      why: { sold7: it.qty, avg: Number(avg.toFixed(1)), yesterday, weather: weather ? weather.text : '—', factor: Number(factor.toFixed(4)), plan, stock: have, last6 },
    };
  });
  return out.sort((a, b) => b.suggest - a.suggest || b.sold7 - a.sold7);
}