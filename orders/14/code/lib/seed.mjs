// #14 互评与信用规则 · 虚拟数据生成（确定性种子，可复现）
// 30 位虚构同学 + 220 条模拟互助订单（含 3 种刷分样本，供识别演示）。
import { rng } from './kit.mjs';

export const SEED = 20261219;
export const NAMES = ['周予安', '林知夏', '沈念白', '陈一诺', '许嘉言', '宋清和', '顾南星', '方以宁', '何知远', '唐小满',
  '叶云舒', '程既明', '姜未晞', '陆星河', '白景行', '苏晚晴', '韩松月', '江照野', '温书瑶', '夏听澜',
  '祁青禾', '阮星回', '裴之遥', '谢如晦', '罗景深', '常安宁', '秦朝暮', '贺听白', '柳含烟', '晏河清'];

export function makeStudents() {
  return NAMES.map((name, i) => ({ id: 's' + String(i + 1).padStart(2, '0'), name, building: '松风' + ((i % 4) + 1) + '栋', no: i + 1 }));
}

const DAY = 86400000;
const BASE = Date.parse('2026-11-01T08:00:00Z');

// 三个刷分样本（写死，方便导师现场认）
// A 同两人互评：s03 ↔ s04 连续 14 单互评 5 星
// B 低分报复：s05 连续 3 次在收到 s06 的 2 星后当天下 1 星还回去
// C 小号批量：s07 被 5 个新号（s21–s25，各只有 1 单）刷 5 星
export const FLAGGED = { pair: ['s03', 's04'], retaliator: 's05', target: 's07', alts: ['s21', 's22', 's23', 's24', 's25'] };

export function seed() {
  const r = rng(SEED);
  const students = makeStudents();
  const orders = [];
  let seq = 0;
  const add = (o) => { seq += 1; orders.push({ id: 'o' + String(seq).padStart(4, '0'), ...o }); };
  // 时间：11-01 起 40 天内
  const at = (day, hour) => new Date(BASE + day * DAY + hour * 3600000).toISOString();

  // 1) 220 条普通订单（只在 s01–s20 这 20 位老用户之间发生；s21–s30 是「新号」）
  for (let i = 0; i < 220; i++) {
    const a = 1 + Math.floor(r() * 20), b0 = 1 + Math.floor(r() * 20);
    const payer = 's' + String(a).padStart(2, '0');
    let helper = 's' + String(b0).padStart(2, '0');
    if (helper === payer) helper = 's' + String((b0 % 20) + 1).padStart(2, '0');
    const day = Math.floor(r() * 40), hour = 8 + Math.floor(r() * 14);
    const completed = r() < 0.86;
    const stars = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    // pRate = 发单方给跑腿方的星；hRate = 跑腿方给发单方的星（rates[from] = from 给对方的星）
    const pRate = completed ? (r() < 0.78 ? 4 + Math.floor(r() * 2) : 3) : (r() < 0.5 ? 2 : 3);
    const hRate = completed ? (r() < 0.72 ? 4 + Math.floor(r() * 2) : 3) : (r() < 0.4 ? 1 + Math.floor(r() * 2) : 3);
    add({ at: at(day, hour), payer, helper, completed, price: 4 + Math.floor(r() * 8) * 2,
      rates: { [payer]: pRate, [helper]: hRate },
      note: completed ? '已完成' : '取消/未完成' });
  }

  // 2) 样本 A：同两人互评（s03 ↔ s04，14 单互评 5 星，集中在 11-20~11-26）
  for (let i = 0; i < 14; i++) {
    const payer = i % 2 === 0 ? 's03' : 's04', helper = i % 2 === 0 ? 's04' : 's03';
    add({ at: at(19 + (i >> 1), 10 + (i % 3)), payer, helper, completed: true, price: 6, rates: { [payer]: 5, [helper]: 5 }, note: '已完成', sample: 'pair' });
  }
  // 3) 样本 B：低分报复（s06 三次给 s05 打 2 星；s05 收到后当天回敬 s06 1 星）
  for (let i = 0; i < 3; i++) {
    add({ at: at(8 + i * 3, 12), payer: 's06', helper: 's05', completed: false, price: 8, rates: { s06: 2, s05: 4 }, note: '未完成', sample: 'retaliate' });
    add({ at: at(8 + i * 3, 17), payer: 's05', helper: 's06', completed: false, price: 8, rates: { s05: 1, s06: 4 }, note: '未完成', sample: 'retaliate' });
  }
  // 4) 样本 C：小号批量（s21–s25 各 1 单，全是给 s07 的 5 星）
  FLAGGED.alts.forEach((alt, i) => {
    add({ at: at(30, 9 + i), payer: alt, helper: 's07', completed: true, price: 6, rates: { [alt]: 5, s07: 5 }, note: '已完成', sample: 'alt' });
  });

  orders.sort((x, y) => (x.at < y.at ? -1 : 1));
  return { v: 1, seed: SEED, createdAt: new Date().toISOString(), students, orders, appliedSamples: ['pair', 'retaliate', 'alt'] };
}