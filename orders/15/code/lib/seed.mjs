// #15 需求匹配 · 虚拟数据（确定性种子，可复现）
// 12 位虚构「豚豚」（AI 小助手）+ 10 条预置求助 + 虚构楼栋坐标；不使用任何真实学生信息。
import { rng } from './kit.mjs';

export const SEED = 20261215;
export const SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00']; // 每格 2 小时，08:00–22:00
export const SLOT_LABEL = ['08:00–10:00', '10:00–12:00', '12:00–14:00', '14:00–16:00', '16:00–18:00', '18:00–20:00', '20:00–22:00'];

// 虚构楼栋（坐标单位=150 米；布局纯属虚构，不对应任何真实校园）
export const BUILDINGS = {
  '松风1栋': [0, 0], '松风2栋': [1, 0], '松风3栋': [2, 0], '松风4栋': [3, 0],
  '梧桐1栋': [0, 1], '梧桐2栋': [1, 1], '梧桐3栋': [2, 1], '梧桐4栋': [3, 1],
  '荷塘1栋': [0, 2], '荷塘2栋': [1, 2], '荷塘3栋': [2, 2],
  '一食堂': [2, 3], '快递驿站': [1, 3], '图书馆': [3, 2], '教学楼': [3, 3],
};
export const BUILDING_LIST = Object.keys(BUILDINGS);

// 12 位虚构豚豚：称呼 + 化名楼栋（不出现真实姓名/学号/手机号）
export const HELPERS = [
  { id: 'h01', name: '糯米', building: '松风2栋', tag: '爱顺路' },
  { id: 'h02', name: '芝麻', building: '松风4栋', tag: '手速快' },
  { id: 'h03', name: '团子', building: '梧桐1栋', tag: '午休有空' },
  { id: 'h04', name: '豆包', building: '梧桐3栋', tag: '晚课结束晚' },
  { id: 'h05', name: '芋圆', building: '荷塘1栋', tag: '早八在' },
  { id: 'h06', name: '桃酥', building: '松风1栋', tag: '周末常在' },
  { id: 'h07', name: '年糕', building: '荷塘2栋', tag: '爱跑腿' },
  { id: 'h08', name: '米糕', building: '梧桐2栋', tag: '图书馆党' },
  { id: 'h09', name: '春卷', building: '松风3栋', tag: '夜猫子' },
  { id: 'h10', name: '汤圆', building: '荷塘3栋', tag: '饭点方便' },
  { id: 'h11', name: '粽子', building: '梧桐4栋', tag: '午后才起' },
  { id: 'h12', name: '凉粉', building: '教学楼', tag: '课间顺路' },
];

// 10 条预置求助（导师也可现场自己发）
export const PRESET_REQUESTS = [
  { text: '帮我把一食堂的午饭带到荷塘2栋楼下', building: '荷塘2栋', slot: 2, type: '带饭' },
  { text: '快递驿站有个小包裹，帮我取到梧桐3栋', building: '梧桐3栋', slot: 5, type: '取快递' },
  { text: '下午两点前把打印好的材料从图书馆送到教学楼', building: '教学楼', slot: 3, type: '送文件' },
  { text: '晚上帮我从松风1栋带一杯热豆浆到图书馆', building: '图书馆', slot: 6, type: '带饭' },
  { text: '早上帮我把落在松风4栋的课本带到梧桐1栋', building: '梧桐1栋', slot: 0, type: '送文件' },
  { text: '帮我从圆通驿站取两箱书到松风3栋', building: '松风3栋', slot: 4, type: '取快递' },
  { text: '中午帮我去一食堂排份牛肉面带回来', building: '梧桐4栋', slot: 1, type: '带饭' },
  { text: '帮我借一下图书馆三楼的那本参考书，送到松风3栋', building: '松风3栋', slot: 3, type: '借东西' },
  { text: '傍晚下班前帮我打印一叠表格送到教学楼', building: '教学楼', slot: 5, type: '送文件' },
  { text: '帮我从快递驿站带个雨伞到梧桐2栋', building: '梧桐2栋', slot: 4, type: '取快递' },
];

export function seed() {
  const r = rng(SEED);
  const helpers = HELPERS.map((h) => ({
    ...h,
    // 固定安排：30% 概率某时段不在；意愿/信用/容量为虚拟模拟值
    busy: SLOTS.map(() => r() < 0.3),
    willingness: 42 + Math.floor(r() * 54), // 42–95
    credit: 62 + Math.floor(r() * 38), // 62–99
    capacity: 1 + Math.floor(r() * 4), // 1–4 单/天
    taken: 0,
    takenSlots: SLOTS.map(() => false),
  }));
  const requests = PRESET_REQUESTS.map((q, i) => ({
    ...q,
    id: 'r' + String(i + 1).padStart(2, '0'),
    status: 'queued',
    acceptor: null,
    rounds: [], // [{ round, asked:[{id,name,accept,reason}], note }]
    askedIds: [],
    createdAt: null, // 预置求助无发送时间；现场新发的会记 ISO 时间
  }));
  return { v: 1, seed: SEED, createdAt: new Date().toISOString(), helpers, requests };
}