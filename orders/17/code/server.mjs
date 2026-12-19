// #17 扫码点单智能体 · 服务器（零依赖 Node ≥18）
// 红线：菜单与回复文案不写绝对化 / 夸大用语，也不写医疗保健类说法（guard 服务端过滤 + redcheck 扫）。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, todayKey } from './lib/kit.mjs';
import { storeIO, resolveDbPath } from './lib/db.mjs';
import { seed, SEED, CATS, MENU, TABLES, yuan, guard, isAvailable, BANNED } from './lib/menu.mjs';
import { priceCart, answerMenu, validateOrder, orderView, kdsLine, advance, checkCopy, STATUS_LABEL } from './lib/order.mjs';
import { qrSvg } from './lib/qr.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = resolveDbPath(process.env.DB_PATH, path.join(__dirname, 'data', 'db.json'));
const io = storeIO(DB_FILE, seed);

const nowISO = () => new Date().toISOString();
const pad = (n) => String(n).padStart(3, '0');

// 可选在线模型：只润色「今日推荐 / 搭配建议」文案；推荐挑选与金额计算永远在本地
const LLM = {
  base: (process.env.LLM_BASE_URL || 'https://llm.markyin.com/v1').replace(/\/+$/, ''),
  key: process.env.LLM_API_KEY || '',
  model: process.env.LLM_MODEL || 'qwen3.8-max',
  timeout: Number(process.env.LLM_TIMEOUT_MS) || 8000,
};
async function polish(text) {
  if (!LLM.key) return { text, mode: 'template' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LLM.timeout);
  try {
    const r = await fetch(`${LLM.base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM.key}` },
      body: JSON.stringify({
        model: LLM.model, temperature: 0.5, max_tokens: 160,
        messages: [
          { role: 'system', content: '你是面馆点单助手，只把给定的一句话改得更自然亲切。禁止使用这些词：' + BANNED.join('、') + '。不得改动菜名与价格，不得编造菜品。只输出改写后的一句话。' },
          { role: 'user', content: text },
        ],
      }),
      signal: ctl.signal,
    });
    if (!r.ok) return { text, mode: 'fallback' };
    const d = await r.json();
    const out = d?.choices?.[0]?.message?.content?.trim();
    // 润色结果必须再过禁词闸，且不能凭空多出菜名；不合格就用原模板
    if (out && checkCopy(out).ok) return { text: out.slice(0, 120), mode: 'online' };
    return { text, mode: 'fallback' };
  } catch { return { text, mode: 'fallback' }; } finally { clearTimeout(t); }
}

// 今日营收统计（全部来自真实订单，金额按「分」整数累加）
function revenue(db) {
  const day = todayKey();
  const paid = db.orders.filter((o) => o.status !== 'cancel');
  const today = paid.filter((o) => (o.createdAt || '').slice(0, 10) === day);
  const sum = (os) => os.reduce((s, o) => s + o.total, 0);
  const byCat = {};
  const byHour = Array.from({ length: 24 }, () => 0);
  const dishes = {};
  for (const o of today) {
    const h = new Date(o.createdAt).getHours();
    byHour[h] += o.total;
    for (const l of o.lines) {
      const item = db.menu.find((x) => x.id === l.id);
      const cat = item ? item.cat : 'other';
      byCat[cat] = (byCat[cat] || 0) + l.amount;
      dishes[l.name] = (dishes[l.name] || 0) + l.qty;
    }
  }
  const top = Object.entries(dishes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, qty]) => ({ name, qty }));
  return {
    day,
    today: { orders: today.length, revenue: sum(today), avg: today.length ? Math.round(sum(today) / today.length) : 0 },
    all: { orders: paid.length, revenue: sum(paid) },
    byCat: CATS.map((c) => ({ id: c.id, name: c.name, amount: byCat[c.id] || 0 })),
    byHour,
    top,
    cookingOver: db.orders.filter((o) => o.status === 'cooking' && Date.now() - Date.parse(o.updatedAt) > 8 * 60000).map((o) => o.id),
  };
}

// 搭配建议：按购物车缺口确定性挑选（在售、不重复、价格合适），文案过禁词闸
function pairing(db, cart) {
  const ids = new Set((Array.isArray(cart) ? cart : []).map((x) => String(x && x.id || '')));
  const avail = db.menu.filter((x) => isAvailable(x) && !ids.has(x.id));
  const hasNoodle = db.menu.some((x) => ids.has(x.id) && x.cat === 'noodle');
  const hasDrink = db.menu.some((x) => ids.has(x.id) && x.cat === 'drink');
  const hasSide = db.menu.some((x) => ids.has(x.id) && x.cat === 'side');
  const picks = [];
  if (hasNoodle && !hasSide) picks.push(...avail.filter((x) => x.cat === 'side').slice(0, 1));
  if (hasNoodle && !hasDrink) picks.push(...avail.filter((x) => x.cat === 'drink' && x.price <= 600).slice(0, 1));
  if (!hasNoodle) picks.push(...avail.filter((x) => x.cat === 'noodle' && x.hot).slice(0, 1));
  // 购物车已齐（面+小菜+饮品）或没有可补的：不再硬推
  return picks.slice(0, 2);
}

/** 订单展示 + 秒级计时（扫码 → 后厨收单） */
function view(db) {
  return {
    seed: SEED, cats: CATS, tables: TABLES, menu: db.menu,
    orders: db.orders.map((o) => orderView(o)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    kds: (db.kds || []).slice(-20).reverse(),
    log: (db.log || []).slice(-20).reverse(),
    elder: !!db.elder, scan: db.scan || null, seq: db.seq,
    statusLabel: STATUS_LABEL,
    revenue: revenue(db),
    integrity: io.store.integrity(),
    aiMode: LLM.key ? 'online' : 'template',
    stats: {
      total: db.orders.length,
      new: db.orders.filter((o) => o.status === 'new').length,
      cooking: db.orders.filter((o) => o.status === 'cooking').length,
      ready: db.orders.filter((o) => o.status === 'ready').length,
      done: db.orders.filter((o) => o.status === 'done').length,
      soldOut: db.menu.filter((x) => x.sold === false).length,
    },
  };
}

function readMenuCopy(body) {
  if (body.name !== undefined) {
    const name = String(body.name).trim().slice(0, 20);
    if (name.length < 1) return { error: '菜名不能为空。' };
    const c = checkCopy(name);
    if (!c.ok) return { error: '菜名里有不合适的说法（' + c.hits.join('、') + '），换个说法。' };
    body._name = name;
  }
  if (body.desc !== undefined) {
    const desc = String(body.desc).trim().slice(0, 60);
    const c = checkCopy(desc);
    if (!c.ok) return { error: '描述里有不合适的说法（' + c.hits.join('、') + '），换个说法。' };
    body._desc = desc;
  }
  return {};
}

serve({
  title: '17 扫码点单', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state: view,
  routes: {
    // 顾客扫码：记一下开门时间（用于「扫码 → 后厨收单」计时）
    'POST /api/scan': ({ db, body }) => {
      const at = nowISO();
      db.scan = { at, table: String(body.table || '').slice(0, 4) };
      db.scanSeq = (db.scanSeq || 0) + 1;
      return { scan: db.scan };
    },
    // 问菜单 / 听推荐
    'POST /api/ask': ({ db, body }) => {
      const r = answerMenu(db.menu, body.text);
      if (!r.ok) return { status: r.status, error: r.error };
      return { reply: r.reply, picks: r.picks };
    },
    // 下单：服务端按当前菜单重算金额；校验售罄 / 改价后立刻按新价
    'POST /api/order': ({ db, body }) => {
      const v = validateOrder({ menu: db.menu, body });
      if (!v.ok) return { status: v.status, error: v.error };
      const at = nowISO();
      db.seq = (db.seq || 0) + 1;
      const id = 'A' + pad(db.seq);
      const o = {
        id, no: db.seq, mode: v.value.mode, table: v.value.table, num: v.value.num,
        name: v.value.name || (v.value.mode === 'dine' ? v.value.table.replace('t', '') + ' 号桌' : v.value.num + ' 号'),
        note: v.value.note, lines: v.value.lines, total: v.value.total,
        status: 'new', createdAt: at, updatedAt: at,
        timeline: [{ at, status: 'new', text: '顾客下单 → 后厨收单' }],
        timing: db.scan ? Math.max(0, Math.round((Date.parse(at) - Date.parse(db.scan.at)) / 1000)) : null,
      };
      db.orders.push(o);
      db.kds.push({ id: o.id, at, text: kdsLine(o), kind: 'new' });
      return { order: orderView(o), kds: db.kds.at(-1) };
    },
    // 后厨改状态：待接单 → 制作中 → 可取 → 已完成（或取消）
    'POST /api/order/status': ({ db, body }) => {
      const o = db.orders.find((x) => x.id === String(body.id || ''));
      if (!o) return { status: 404, error: '没有这张单。' };
      const r = advance(o, body.to);
      if (!r.ok) return { status: r.status, error: r.error };
      const at = nowISO();
      o.status = r.to; o.updatedAt = at;
      o.timeline.push({ at, status: r.to, text: '后厨：「' + STATUS_LABEL[r.from] + '」→「' + STATUS_LABEL[r.to] + '」' });
      db.kds.push({ id: o.id, at, kind: r.to, text: `${o.id} 状态：${STATUS_LABEL[r.to]}` });
      return { order: orderView(o) };
    },
    // 店主：改价 / 标售罄 / 恢复在售 / 改名 / 改描述（即时生效，前台下一次请求就看到）
    'POST /api/menu/item': ({ db, body }) => {
      const item = db.menu.find((x) => x.id === String(body.id || ''));
      if (!item) return { status: 404, error: '菜单里没有这道菜。' };
      const err = readMenuCopy(body).error;
      if (err) return { status: 400, error: err };
      const before = { price: item.price, sold: item.sold, name: item.name, desc: item.desc };
      let changed = false;
      if (body.price !== undefined) {
        const p = body.price;
        if (typeof p !== 'number' || !Number.isInteger(p) || p < 100 || p > 99900 || p % 100 !== 0) return { status: 400, error: '价格要是 1~999 的整元数（内部按「分」存，须为 100 的整数倍）。' };
        item.price = p; changed = true;
      }
      if (body.sold !== undefined) { item.sold = !!body.sold; changed = true; }
      if (body._name !== undefined) item.name = body._name;
      if (body._desc !== undefined) item.desc = body._desc;
      const diff = ['price', 'sold', 'name', 'desc'].filter((k) => before[k] !== item[k]);
      if (!changed && !diff.length) return { status: 400, error: '没有要改的内容。' };
      const at = nowISO();
      db.log.push({ at, id: item.id, name: item.name, diff, before, after: { price: item.price, sold: item.sold, name: item.name, desc: item.desc } });
      return { item };
    },
    // 店主：新增一道菜
    'POST /api/menu/new': ({ db, body }) => {
      const cat = String(body.cat || '');
      if (!CATS.some((c) => c.id === cat)) return { status: 400, error: '选一个分类（面 / 小菜 / 饮品）。' };
      const err = readMenuCopy(body).error;
      if (err) return { status: 400, error: err };
      if (body._name === undefined) return { status: 400, error: '菜名不能为空。' };
      const p = body.price;
      if (typeof p !== 'number' || !Number.isInteger(p) || p < 100 || p > 99900 || p % 100 !== 0) return { status: 400, error: '价格要是 1~999 的整元数。' };
      const id = 'm' + String(db.menu.length + 1).padStart(2, '0') + 'x' + String(Date.now()).slice(-3);
      const item = { id, cat, name: body._name, price: p, desc: body._desc || '', tags: ['新增'], sold: true, hot: false };
      db.menu.push(item);
      db.log.push({ at: nowISO(), id, name: item.name, diff: ['new'], before: null, after: { price: item.price, sold: true, name: item.name, desc: item.desc } });
      return { item };
    },
    // 老人模式开关（大字号大按钮）
    'POST /api/prefs': ({ db, body }) => {
      db.elder = !!body.elder;
      return { elder: db.elder };
    },
    // 桌号二维码（真扫码入口）：GET /api/qr?table=t3&base=... → SVG
    'GET /api/qr': ({ query, res }) => {
      const table = String(query.get('table') || '');
      if (!/^t[1-8]$/.test(table)) return { status: 400, error: '桌号要 t1~t8。' };
      const base = String(query.get('base') || '').replace(/\/+$/, '');
      const url = (base || '') + '/?table=' + table;
      const svg = qrSvg(url, { scale: 6, margin: 4, label: table.replace('t', '') + ' 号桌点单二维码' });
      res.writeHead(200, { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'no-store' });
      res.end(svg);
      return { __raw: true };
    },
    // 今日推荐（AI 可选润色；挑选永远本地确定性）
    'POST /api/today': async ({ db }) => {
      const avail = db.menu.filter(isAvailable);
      const picks = avail.filter((x) => x.hot).slice(0, 3);
      const list = picks.map((x) => `${x.name} ${yuan(x.price)}`).join('、');
      const template = `今天这几样点的人多：${list}。堂食打包都行，点「+」加进来。`;
      const p = await polish(template);
      const g = guard(p.text, template);
      return { reply: g.text, picks: picks.map((x) => x.id), aiMode: p.mode };
    },
    // 搭配建议（结算前；AI 可选润色）
    'POST /api/pairing': async ({ db, body }) => {
      const picks = pairing(db, body.cart);
      if (!picks.length) return { reply: '', picks: [], aiMode: 'template' };
      const list = picks.map((x) => `${x.name} ${yuan(x.price)}`).join('、');
      const template = `要不要顺手加一样：${list}。配着吃更顺口。`;
      const p = await polish(template);
      const g = guard(p.text, template);
      return { reply: g.text, picks: picks.map((x) => x.id), aiMode: p.mode };
    },
    // 营收看板数据（店主端）
    'GET /api/revenue': ({ db }) => ({ revenue: revenue(db), noSave: true }),
  },
});