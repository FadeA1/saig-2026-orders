// #11 豚豚帮我找人带饭 · A2A 互助单全流程
// 零依赖 Node（>=18）。node server.mjs → http://127.0.0.1:8787
// 线上发布：必须监听 process.env.PORT 并绑定 0.0.0.0
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed, newId, BUILDINGS } from './lib/seed.mjs';
import {
  MAX_FEE, parseTaskCard, screenByOwner, makeOffer, declineText, askOwnerText,
  askOtherOwnerText, nextCredit, TPL,
} from './lib/agent.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB = process.env.DB_PATH || path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT) || 8787;
const HOST = '0.0.0.0';

// ---------- 数据层：本地 JSON 文件 ----------
function load() {
  try {
    return JSON.parse(fs.readFileSync(DB, 'utf8'));
  } catch {
    const db = seed();
    save(db);
    return db;
  }
}
function save(db) {
  fs.mkdirSync(path.dirname(DB), { recursive: true });
  fs.writeFileSync(DB, JSON.stringify(db, null, 2), 'utf8');
}

// ---------- 可选在线模型：网关（Key 只在服务端环境变量） ----------
const LLM = {
  base: (process.env.LLM_BASE_URL || 'https://llm.markyin.com/v1').replace(/\/+$/, ''),
  key: process.env.LLM_API_KEY || '',
  model: process.env.LLM_MODEL || 'qwen3.8-max',
  timeout: Number(process.env.LLM_TIMEOUT_MS) || 8000,
};
const onlineMode = () => !!LLM.key;

async function llmChat(messages) {
  if (!LLM.key) return { ok: false, mode: 'template' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LLM.timeout);
  try {
    const res = await fetch(`${LLM.base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM.key}` },
      body: JSON.stringify({ model: LLM.model, messages, temperature: 0.6, max_tokens: 300 }),
      signal: ctl.signal,
    });
    if (!res.ok) return { ok: false, mode: 'fallback', status: res.status };
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) return { ok: false, mode: 'fallback' };
    return { ok: true, mode: 'online', text };
  } catch {
    return { ok: false, mode: 'fallback' };
  } finally {
    clearTimeout(t);
  }
}

// 调不通就回落本地模板（不重试、不报错）
async function say(system, user, fallback) {
  if (!onlineMode()) return { text: fallback(), mode: 'template' };
  const r = await llmChat([
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]);
  if (r.ok) return { text: r.text, mode: 'online' };
  return { text: fallback(), mode: 'fallback' };
}

// ---------- 业务逻辑 ----------
function personById(db, id) {
  return db.people.find((p) => p.id === id) || null;
}
function meOf(db) {
  return personById(db, db.me);
}
function logMsg(db, m) {
  db.messages.push({ id: newId('m'), at: new Date().toISOString(), ...m });
  return db.messages[db.messages.length - 1];
}
function orderStatus(db) {
  return db.order ? db.order.status : 'idle';
}

async function createOrder(db, text) {
  if (db.order && !['rated', 'cancelled'].includes(db.order.status)) {
    return { ok: false, status: 409, error: `还有一单在进行中（${db.order.status}），先把它走完或取消。` };
  }
  const parsed = parseTaskCard(text);
  if (!parsed.ok) return { ok: false, status: 400, error: parsed.error };
  const card = parsed.card;
  const me = meOf(db);
  card.to = card.to || me.building;

  db.order = {
    id: newId('o'),
    card,
    status: 'dispatching',
    createdAt: new Date().toISOString(),
    offers: [],
    chosenOffer: null,
    confirmations: [],
    completedAt: null,
    rated: false,
    creditAfter: null,
  };
  db.ratings = db.ratings.filter((r) => r.orderId !== db.order.id);

  const cardId = logMsg(db, {
    type: 'task_card', from: me.agentId, to: 'broadcast',
    payload: { taskId: card.taskId, what: card.what, from: card.from, to: card.to, byWhen: card.byWhen, fee: card.fee },
    text: `【任务卡】${card.what}　送到 ${card.to}　${card.byWhen}　跑腿费 ${card.fee} 币`,
  });

  // 按协议发给附近同学的豚豚：按楼栋步数排序（只问 4 步以内的邻居），先筛出能接的
  const meB = BUILDINGS.find((b) => b.id === me.buildingId);
  const others = db.people
    .filter((p) => p.id !== me.id)
    .map((p) => {
      const b = BUILDINGS.find((x) => x.id === p.buildingId);
      return { p, dist: Math.abs((b?.walk ?? 0) - (meB?.walk ?? 0)) };
    })
    .filter(({ dist }) => dist <= 4)
    .sort((a, b) => a.dist - b.dist);

  const offers = [];
  for (const { p } of others) {
    const scr = screenByOwner(me, p, card);
    if (!scr.pass) {
      if ((p.rules.blocked || []).includes(me.id) || card.fee < (p.rules.minFee ?? 0)) {
        logMsg(db, { type: 'decline', from: p.agentId, to: me.agentId, payload: { reason: scr.why }, text: declineText(me, p, scr.why) });
      }
      continue;
    }
    const offer = makeOffer(me, p, card);
    if (onlineMode()) {
      // 在线模式：让豚豚用自己的口吻重说一遍（失败保留模板文本）
      const r = await say(
        '你是同学的 A2A 助手「豚豚」，说话自然、一两句、不夸张。不要说自己是 AI。不要编造价格与时间。',
        `用你的口吻说：你（${p.agentName}，${p.name}的豚豚，在${p.building}${p.floor}）愿意接「${card.what}」送到${card.to}，${card.byWhen}前，跑腿费 ${offer.payload.price} 币。${p.rules.needMeet ? '要说明见面需双方主人同意。' : ''}`,
        () => offer.text,
      );
      offer.text = r.text;
    }
    offers.push(offer);
    logMsg(db, offer);
  }
  db.order.offers = offers;
  if (!offers.length) {
    db.order.status = 'cancelled';
    logMsg(db, { type: 'system', from: me.agentId, text: TPL.noOffer(card) });
    save(db);
    return { ok: true, order: db.order, state: publicState(db), notice: TPL.noOffer(card) };
  }
  db.order.status = 'negotiating';
  save(db);
  return { ok: true, order: db.order, state: publicState(db) };
}

function buildConfirmations(db, offer) {
  const me = meOf(db);
  const card = db.order.card;
  const list = [];
  // ① 我的主人确认付费（每一单都要）
  list.push({
    id: newId('c'), kind: 'fee', forWho: 'me',
    text: askOwnerText('fee', card, offer, me),
    payload: { price: offer.payload.price, to: offer.payload.ownerName },
    decision: null,
  });
  // ② 对方主人确认接单
  list.push({
    id: newId('c'), kind: 'accept_other', forWho: 'other',
    text: askOtherOwnerText(card, offer),
    payload: { price: offer.payload.price },
    decision: null,
  });
  // ③ 见面（对方主人要求必须本人同意，或主人在话里自己提了要见面）
  if (offer.payload.needMeet || card.meetRequired) {
    list.push({
      id: newId('c'), kind: 'meet', forWho: 'me',
      text: askOwnerText('meet', card, offer, me),
      payload: { place: offer.payload.place, time: offer.payload.time, because: offer.payload.needMeet ? '对方主人要求' : '你说了要见面' },
      decision: null,
    });
  }
  return list;
}

function chooseOffer(db, offerId) {
  const o = db.order;
  if (!o) return { ok: false, status: 404, error: '还没有订单，先发一句话。' };
  if (o.status !== 'negotiating') return { ok: false, status: 409, error: `现在不是选人的阶段（当前：${o.status}）。` };
  const offer = o.offers.find((x) => x.payload.agentId === offerId || x.from === offerId);
  if (!offer) return { ok: false, status: 404, error: '没找到这个豚豚的报价。' };
  if (offer.payload.price > MAX_FEE) return { ok: false, status: 400, error: `跑腿费超过单笔上限 ${MAX_FEE} 币。` };
  o.chosenOffer = offer;
  o.status = 'pending_owner';
  o.confirmations = buildConfirmations(db, offer);
  // 双方豚豚把需要主人拍板的事，各发一条 ask_owner 给自家主人
  for (const c of o.confirmations) {
    const fromAgent = c.forWho === 'me' ? offer.to : offer.from; // offer.to = 我的豚豚；offer.from = 对方豚豚
    const ownerId = c.forWho === 'me' ? db.me : offer.payload.ownerId;
    logMsg(db, {
      type: 'ask_owner',
      from: fromAgent,
      to: 'owner:' + ownerId,
      payload: { confirmationId: c.id, kind: c.kind, forWho: c.forWho, price: c.payload.price, to: offer.payload.ownerName },
      text: c.text,
    });
  }
  logMsg(db, { type: 'system', from: offer.from, to: meOf(db).agentId, payload: { stage: 'pending_owner', asks: o.confirmations.map((c) => c.kind) }, text: `【进入待确认】${offer.payload.ownerName}愿意接单，有 ${o.confirmations.length} 项要主人点头才会往下走。` });
  save(db);
  return { ok: true, state: publicState(db) };
}

function answerConfirm(db, id, ok) {
  const o = db.order;
  if (!o) return { ok: false, status: 404, error: '还没有订单。' };
  if (o.status !== 'pending_owner') return { ok: false, status: 409, error: '当前没有待确认项。' };
  const c = o.confirmations.find((x) => x.id === id);
  if (!c) return { ok: false, status: 404, error: '没找到这条确认。' };
  if (c.decision !== null) return { ok: false, status: 409, error: '这条已经确认过了。' };
  c.decision = ok ? 'yes' : 'no';
  c.decidedAt = new Date().toISOString();
  const me = meOf(db);
  const offer = o.chosenOffer;

  if (!ok) {
    // 拒绝：回到协商，移除这个报价，重新选
    o.offers = o.offers.filter((x) => x !== offer);
    o.chosenOffer = null;
    o.confirmations = [];
    o.status = o.offers.length ? 'negotiating' : 'cancelled';
    logMsg(db, { type: 'system', from: me.agentId, text: `你点了不同意（${c.kind === 'fee' ? '付费' : c.kind === 'meet' ? '见面' : '对方接单'}），这单回到${o.offers.length ? '协商中' : '已取消'}。` });
    save(db);
    return { ok: true, state: publicState(db) };
  }
  if (c.kind === 'fee') {
    // 冻结跑腿费（虚拟积分，不是真实支付）：不超余额
    if (me.balance < offer.payload.price) {
      return { ok: false, status: 400, error: `豚币不够（余额 ${me.balance}，需要 ${offer.payload.price}）。` };
    }
  }
  const allDone = o.confirmations.every((x) => x.decision !== null);
  if (allDone && o.confirmations.every((x) => x.decision === 'yes')) {
    o.status = 'in_progress';
    me.balance -= offer.payload.price;
    const other = personById(db, offer.payload.ownerId);
    if (other) other.balance += offer.payload.price;
    logMsg(db, { type: 'confirm', from: me.agentId, to: offer.from, payload: { agreed: true, price: offer.payload.price }, text: `全部确认：${offer.payload.ownerName}开始带「${o.card.what}」，${offer.payload.time}前送到 ${offer.payload.place}。跑腿费 ${offer.payload.price} 豚币已冻结支付（虚拟积分）。` });
  }
  save(db);
  return { ok: true, state: publicState(db) };
}

function deliver(db) {
  const o = db.order;
  if (!o) return { ok: false, status: 404, error: '还没有订单。' };
  if (o.status !== 'in_progress') return { ok: false, status: 409, error: `还没到“进行中”，当前：${o.status}` };
  o.status = 'delivered';
  o.completedAt = new Date().toISOString();
  logMsg(db, { type: 'done', from: o.chosenOffer.from, to: meOf(db).agentId, payload: { at: o.completedAt, place: o.chosenOffer.payload.place }, text: `【已送达】${o.chosenOffer.payload.ownerName}把「${o.card.what}」放在 ${o.chosenOffer.payload.place}。` });
  save(db);
  return { ok: true, state: publicState(db) };
}

function rate(db, stars, comment) {
  const o = db.order;
  const n = Number(stars);
  if (!o) return { ok: false, status: 404, error: '还没有订单。' };
  if (o.status !== 'delivered') return { ok: false, status: 409, error: `送达后才能互评，当前：${o.status}` };
  if (o.rated) return { ok: false, status: 409, error: '这一单已经评过了。' };
  if (!Number.isInteger(n) || n < 1 || n > 5) return { ok: false, status: 400, error: '星级要 1–5 的整数。' };
  const other = personById(db, o.chosenOffer.payload.ownerId);
  if (!other) return { ok: false, status: 404, error: '对方不存在。' };
  const before = other.credit;
  other.credit = nextCredit(before, n);
  o.rated = true;
  o.status = 'rated';
  o.creditAfter = other.credit;
  const rec = { id: newId('r'), orderId: o.id, to: other.id, toName: other.name, stars: n, comment: String(comment || '').slice(0, 200), at: new Date().toISOString(), creditBefore: before, creditAfter: other.credit };
  db.ratings.push(rec);
  db.creditLog.push({ id: newId('cl'), at: rec.at, personId: other.id, delta: other.credit - before, credit: other.credit, reason: `收到 ${n} 星评价` });
  logMsg(db, { type: 'rate', from: meOf(db).agentId, to: o.chosenOffer.from, payload: { stars: n, creditAfter: other.credit }, text: TPL.rated(n, other.credit) });
  save(db);
  return { ok: true, state: publicState(db), rating: rec };
}

// 一键演示：不需要人点，自动把一单走完（只走“全部默认同意”的安全路径，绝不绕过确认规则本身）
async function demo(db) {
  reset(db);
  const r1 = await createOrder(db, '谁能帮我带份饭，一食堂的炸鸡饭，送到松风1栋，12:30 前，跑腿费 8 币');
  if (!r1.ok || !db.order || db.order.status === 'cancelled') return { ok: false, error: r1.error || '附近没有豚豚能接。' };
  // 选第一个（最近的）能接的
  chooseOffer(db, db.order.offers[0].payload.agentId);
  for (const c of [...db.order.confirmations]) answerConfirm(db, c.id, true);
  deliver(db);
  rate(db, 5, '送到得很快');
  save(db);
  return { ok: true, state: publicState(db) };
}

function reset(db) {
  const fresh = seed();
  Object.keys(db).forEach((k) => delete db[k]);
  Object.assign(db, fresh);
  save(db);
  return { ok: true, state: publicState(db) };
}

function publicState(db) {
  return {
    me: db.me,
    mode: onlineMode() ? 'online' : 'template',
    maxFee: MAX_FEE,
    buildings: db.buildings,
    people: db.people.map((p) => ({ id: p.id, name: p.name, building: p.building, floor: p.floor, vibe: p.vibe, balance: p.balance, credit: p.credit, rules: { minFee: p.rules.minFee, sameBuildingOnly: p.rules.sameBuildingOnly, needMeet: p.rules.needMeet } })),
    order: db.order,
    messages: db.messages.slice(-60),
    ratings: db.ratings,
    creditLog: db.creditLog.slice(-30),
    status: orderStatus(db),
  };
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve({}); } });
  });
}
function serveStatic(res, urlPath) {
  let p = urlPath === '/' ? '/index.html' : urlPath;
  p = decodeURIComponent(p.split('?')[0]);
  const file = path.join(PUB, path.normalize(p).replace(/^([/\\])+/, ''));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  const db = load();

  try {
    if (p === '/api/health') return sendJson(res, 200, { ok: true, mode: onlineMode() ? 'online' : 'template', port: PORT });
    if (p === '/api/state' && req.method === 'GET') return sendJson(res, 200, publicState(db));
    if (p === '/api/protocol' && req.method === 'GET') {
      const f = path.join(__dirname, 'PROTOCOL.md');
      if (fs.existsSync(f)) { res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8' }); return res.end(fs.readFileSync(f, 'utf8')); }
      return sendJson(res, 404, { error: 'no protocol' });
    }
    if (p === '/api/order' && req.method === 'POST') {
      const b = await readBody(req);
      const r = await createOrder(db, b.text);
      return sendJson(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/order/choose' && req.method === 'POST') {
      const b = await readBody(req);
      const r = chooseOffer(db, b.agentId);
      return sendJson(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/confirm' && req.method === 'POST') {
      const b = await readBody(req);
      const r = answerConfirm(db, b.id, !!b.ok);
      return sendJson(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/deliver' && req.method === 'POST') {
      const r = deliver(db);
      return sendJson(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/rate' && req.method === 'POST') {
      const b = await readBody(req);
      const r = rate(db, b.stars, b.comment);
      return sendJson(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/demo' && req.method === 'POST') {
      const r = await demo(db);
      return sendJson(res, r.ok ? 200 : 400, r.ok ? r : { error: r.error });
    }
    if (p === '/api/reset' && req.method === 'POST') return sendJson(res, 200, reset(db));
    if (p === '/api/llm/chat' && req.method === 'POST') {
      const b = await readBody(req);
      const r = await llmChat(Array.isArray(b.messages) ? b.messages : []);
      return sendJson(res, 200, r);
    }
    if (p.startsWith('/api/')) return sendJson(res, 404, { error: 'not found' });
    if (req.method === 'GET') return serveStatic(res, p);
    return sendJson(res, 405, { error: 'method not allowed' });
  } catch (e) {
    console.error(e);
    return sendJson(res, 500, { error: '服务出错了：' + String(e.message || e) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`#11 豚豚带饭 已启动： http://127.0.0.1:${PORT}  （模式：${onlineMode() ? '在线' : '模板'}）`);
});