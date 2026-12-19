// #18 店主语音记账和备料建议 · 服务器（零依赖 Node ≥18）
// 红线：账目数据只存在店主自己的账户 —— 只写本机 data/db.json；不连外网、不提供对外导出接口。
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import { seed, DEMO_DAY, DAYS, WEATHER_BY_DAY } from './lib/seed.mjs';
import { ITEMS, parseUtterance, book, dailyReport, weeklyReport, prepAdvice, bizAdvice, dayKey, SHOP } from './lib/ledger.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

// 10 句语音样本（现场演示 / 自测用）：说一句 → 看重不高亮到了金额和品名
export const VOICE_SPEECHES = [
  '卖了十碗炸酱面，收了220块',
  '番茄鸡蛋面六碗，收了108块',
  '红烧牛肉面卖了三碗，收了78块',
  '凉拌黄瓜卖了5份，一份6块，收了30块',
  '冰镇酸梅汤卖了9杯，收了45块',
  '进了两袋面粉，花了70块',
  '买了十斤鸡蛋，花了65块',
  '今天卖了三十五块',
  '豆浆和卤蛋一共卖了32块',
  '葱油拌面卖了四碗，收了60块',
];

function state(db) {
  const day = DEMO_DAY;
  const week = weeklyReport(db.entries, day);
  const daily = dailyReport(db.entries, day);
  const advice = prepAdvice(db.entries, { ...db.weatherTomorrow, stock: db.stock }, day, db.stock);
  const todayList = db.entries.filter((e) => e.day === day).sort((a, b) => (a.id < b.id ? 1 : -1));
  const recent = db.entries.slice(-30).reverse().map((e) => ({ id: e.id, day: e.day, at: e.at, kind: e.kind, text: e.text, amount: e.amount, entries: e.entries }));
  return {
    shop: SHOP, day, days: DAYS, today: dayKey(), demoDay: DEMO_DAY,
    items: db.items, weatherToday: db.weatherToday, weatherTomorrow: db.weatherTomorrow, stock: db.stock,
    entries: todayList, recent, daily, weekly: week, advice,
    biz: bizAdvice(db, day),
    total: db.entries.length,
    // 时间带柱高：近 30 天每天收入（分）
    daysIncome: Object.fromEntries(DAYS.map((d) => [d, dailyReport(db.entries, d).income])),
    seedSeq: db.seedSeq || 0,
    demo: { speeches: VOICE_SPEECHES },
    seq: db.seq,
    // 在线解析是否可用：只看服务端有没有配 Key；Key 本身绝不出服务端
    llmReady: !!process.env.LLM_API_KEY,
  };
}

serve({
  title: '18 语音记账', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // 一句话（语音转写文本 / 手打）→ 解析成账目 → 记账（写本机账本）
    'POST /api/voice': ({ db, body }) => {
      const raw = String(body.text || '').trim().slice(0, 80);
      if (!raw) return { status: 400, error: '说一句吧，比如「卖了十碗炸酱面，收了220块」。' };
      // 在线解析结果只在服务端校验后采信（金额=Σ明细、品名/份数为正整数），否则回落本地规则
      let p = null;
      if (body.parsed && typeof body.parsed === 'object') {
        const j = body.parsed;
        const okShape = (j.kind === 'sale' || j.kind === 'purchase') && Number.isInteger(j.amount) && j.amount > 0 && Array.isArray(j.entries) && j.entries.length >= 1 && j.entries.every((x) => x && typeof x.name === 'string' && x.name.trim().length >= 1 && x.name.length <= 20 && Number.isInteger(x.qty) && x.qty > 0 && Number.isInteger(x.amount) && x.amount > 0 && (x.unitPrice === undefined || Number.isInteger(x.unitPrice))) && j.entries.reduce((a, x) => a + x.amount, 0) === j.amount;
        if (okShape) p = { ok: true, kind: j.kind, amount: j.amount, entries: j.entries.map((x) => ({ name: x.name, qty: x.qty, unitPrice: Number.isInteger(x.unitPrice) ? x.unitPrice : Math.round(x.amount / x.qty), amount: x.amount })), text: raw };
      }
      if (!p) p = parseUtterance(raw);
      if (!p.ok) return { status: 400, error: p.error };
      const at = body.day ? new Date(String(body.day) + 'T12:00:00') : new Date();
      const row = book(db, { ...p, raw }, at);
      return { entry: row, parsed: { kind: p.kind, amount: p.amount, entries: p.entries } };
    },
    // 只解析不记账（打字时实时预览；可选在线解析走 kit 的 /api/llm/chat 转发：只发这一句话文本，账本数据永不外出；
    // 本文件不引 http(s) 客户端、不调 fetch —— 红线「无任何外发请求」的边界由 kit 统一把守）
    'POST /api/parse': async ({ body }) => {
      const raw = String(body.text || '').trim().slice(0, 80);
      if (!raw) return { status: 400, error: '说一句吧。' };
      const local = parseUtterance(raw);
      if (!body.online || !process.env.LLM_API_KEY) return { parsed: local, mode: 'local', noSave: true, noState: true };
      let online = null;
      try {
        const port = Number(process.env.PORT) || 8787;
        const r = await new Promise((resolve, reject) => {
          const data = Buffer.from(JSON.stringify({ messages: [
            { role: 'system', content: '把店主的口语记账句子解析成 JSON：{"kind":"sale"或"purchase","amount":总金额整数分,"entries":[{"name":品名,"qty":份数,"unitPrice":单价分,"amount":金额分}]}。只输出 JSON，品名用原句里的说法，不含任何个人信息。' },
            { role: 'user', content: raw },
          ] }));
          const q = http.request({ host: '127.0.0.1', port, path: '/api/llm/chat', method: 'POST', headers: { 'content-type': 'application/json', 'content-length': data.length }, timeout: Number(process.env.LLM_TIMEOUT_MS) || 8000 }, (res) => {
            let s = ''; res.setEncoding('utf8'); res.on('data', (c) => (s += c)); res.on('end', () => { try { resolve(JSON.parse(s)); } catch { resolve(null); } });
          });
          q.on('timeout', () => q.destroy(new Error('timeout')));
          q.on('error', reject); q.write(data); q.end();
        });
        if (r && r.ok && r.mode === 'online' && r.text) {
          const m = String(r.text).match(/\{[\s\S]*\}/);
          if (m) {
            const j = JSON.parse(m[0]);
            const okShape = (j.kind === 'sale' || j.kind === 'purchase') && Number.isInteger(j.amount) && j.amount > 0 && Array.isArray(j.entries) && j.entries.length >= 1 && j.entries.every((x) => x && typeof x.name === 'string' && Number.isInteger(x.qty) && x.qty > 0 && Number.isInteger(x.amount) && x.amount > 0);
            if (okShape) online = { ok: true, kind: j.kind, amount: j.amount, entries: j.entries.map((x) => ({ name: x.name, qty: x.qty, unitPrice: Number.isInteger(x.unitPrice) ? x.unitPrice : Math.round(x.amount / x.qty), amount: x.amount })), text: raw };
          }
        }
      } catch { /* 失败立刻回落本地规则，不重试 */ }
      return { parsed: online || local, mode: online ? 'online' : 'fallback', noSave: true, noState: true };
    },
    // 记错了删掉（只删店主自己账本里的一条）
    'POST /api/voice/del': ({ db, body }) => {
      const id = String(body.id || '');
      const i = db.entries.findIndex((e) => e.id === id);
      if (i < 0) return { status: 404, error: '没有这条记录。' };
      const [gone] = db.entries.splice(i, 1);
      return { removed: gone };
    },
    // 选某一天看日报（时间轴上的播放头）
    'GET /api/day': ({ db, query }) => {
      const d = String(query.get('day') || DEMO_DAY);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { status: 400, error: '日期格式不对。' };
      return { report: dailyReport(db.entries, d), weather: WEATHER_BY_DAY[d] || null };
    },
    // 明天天气改一下 → 备料建议立刻重算（看理由里的天气因子跟着变）
    'POST /api/weather': ({ db, body }) => {
      const t = String(body.text || '').slice(0, 8);
      const temp = Number(body.temp);
      if (!t || !Number.isFinite(temp) || temp < -20 || temp > 45) return { status: 400, error: '天气和温度（-20~45℃）填清楚。' };
      db.weatherTomorrow = { text: t, temp, rain: !!body.rain, hot: temp >= 26, cold: temp <= 5 };
      return { weatherTomorrow: db.weatherTomorrow };
    },
    // 一个月来 10 句语音的批量回放（演示/自测用）：逐句解析并给出对错
    'POST /api/demo/ten': ({ db }) => {
      const out = VOICE_SPEECHES.map((s) => {
        const p = parseUtterance(s);
        return { text: s, ok: p.ok, kind: p.kind, amount: p.amount, entries: p.entries, error: p.error || null };
      });
      return { rows: out, correct: out.filter((x) => x.ok).length, total: out.length, noSave: true };
    },
  },
});