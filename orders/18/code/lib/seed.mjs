// #18 店主语音记账 · 30 天模拟流水 + 10 句语音样本（确定性，可复现）
// 账目数据只存在店主自己的账户：全部由本文件确定性生成后写入本机 data/db.json，不联网、不外发。
import { ITEMS, dayKey } from './ledger.mjs';

export const SEED = 20261218;

/** 固定种子随机（自实现，零依赖） */
function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// 30 天：截至 2026-12-19（演示当天）
export const DEMO_DAY = '2026-12-19';
export const DAYS = (() => { const out = []; const end = new Date(DEMO_DAY + 'T00:00:00'); for (let i = 29; i >= 0; i--) { const d = new Date(end); d.setDate(end.getDate() - i); out.push(dayKey(d)); } return out; })();

// 天气（虚构）：冷/雨/热 对备料有影响；与每天销售额相关
const W_SEQ = ['晴', '多云', '小雨', '阴', '晴', '多云', '多云', '小雨', '晴', '降温'];
export const WEATHER_BY_DAY = (() => {
  const m = {}; const r = rng(SEED + 7);
  DAYS.forEach((d, i) => {
    const t = W_SEQ[i % W_SEQ.length];
    const temp = t === '降温' ? 2 : (t === '晴' ? 14 + (i % 3) : 10);
    m[d] = { text: t, temp, rain: t === '小雨', hot: temp >= 20, cold: temp <= 4 };
  });
  // 明天（演示当天）用本地预设
  return m;
})();

// 每天卖什么：以面为主 + 小菜 + 饮品，雨天略少、周末略多
export const SALE_MIX = [
  ['鱼籽炸酱面', 22], ['番茄鸡蛋面', 18], ['红烧牛肉面', 15], ['清汤阳春面', 12], ['酸辣粉', 10], ['葱油拌面', 9],
  ['凉拌黄瓜', 10], ['卤蛋', 12], ['冰镇酸梅汤', 9], ['豆浆', 6],
];

/** 生成 30 天模拟流水：每天若干笔「收入」（按品名）＋ 1~2 笔「进货」 */
export function seed() {
  const r = rng(SEED);
  const entries = [];
  let seq = 0;
  const push = (day, kind, name, qty, amount, atH) => {
    seq++;
    const at = new Date(`${day}T${String(atH).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}:00`).toISOString();
    entries.push({ id: 'e' + String(seq).padStart(4, '0'), day, at, kind, text: kind === 'sale' ? `今天卖了 ${qty} 份${name}，收了 ${amount / 100} 块` : `进了 ${qty} 份${name}，花了 ${amount / 100} 块`, raw: '', amount, entries: [{ name, qty, unitPrice: Math.round(amount / qty), amount }] });
  };
  for (const day of DAYS) {
    const w = WEATHER_BY_DAY[day];
    const date = new Date(day + 'T00:00:00');
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const weatherFactor = w.rain ? 0.78 : (w.cold ? 0.88 : 1.0);
    const weekFactor = weekend ? 1.12 : 1.0;
    const base = (0.78 + r() * 0.42) * weatherFactor * weekFactor; // 每天客流波动
    for (const [name, baseQty] of SALE_MIX) {
      const qty = Math.max(1, Math.round(baseQty * base + (r() - 0.5) * 4));
      const it = ITEMS.find((x) => x.name === name);
      const sold = Math.min(qty, 2 + Math.floor(r() * 6)); // 当天首单 + 补几单
      push(day, 'sale', name, sold, sold * it.price, 9 + Math.floor(r() * 10));
      if (qty - sold > 0) push(day, 'sale', name, qty - sold, (qty - sold) * it.price, 14 + Math.floor(r() * 5));
    }
    // 进货 1~2 笔
    const buys = [['面粉', 2 + Math.floor(r() * 2)], ['鸡蛋', 8 + Math.floor(r() * 6)]];
    if (weekend) buys.push(['牛腩', 6 + Math.floor(r() * 4)]);
    for (const [name, q] of buys) {
      const it = ITEMS.find((x) => x.name === name);
      push(day, 'purchase', name, q, q * it.price, 8);
    }
  }
  const w = WEATHER_BY_DAY[DEMO_DAY];
  return {
    v: 1, seed: SEED, items: ITEMS.map((x) => ({ ...x })), entries, seq, seedSeq: seq,
    weatherToday: { text: w.text, temp: w.temp, rain: w.rain, hot: w.hot, cold: w.cold },
    // 明天天气（备料建议用，可在页面改）
    weatherTomorrow: { text: '小雨', temp: 8, rain: true, hot: false, cold: false },
    // 冷柜现有库存（虚构）
    stock: { '鱼籽炸酱面': 12, '番茄鸡蛋面': 8, '红烧牛肉面': 5, '清汤阳春面': 10, '酸辣粉': 9, '葱油拌面': 7, '凉拌黄瓜': 10, '卤蛋': 20, '冰镇酸梅汤': 14, '豆浆': 18 },
    answered: 0,
  };
}