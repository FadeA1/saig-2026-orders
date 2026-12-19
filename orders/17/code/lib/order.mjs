// #17 扫码点单智能体 · 业务纯函数：菜单问答 / 推荐 / 下单校验 / 金额对账 / 后厨流转
import { CATS, INTENTS, BANNED, guard, isAvailable, yuan, yuan2 } from './menu.mjs';

/** 金额一律用「分」整数相加，绝不用浮点乘加 */
export function sumCents(lines) {
  return lines.reduce((a, l) => a + l.price * l.qty, 0);
}

/** 把购物车（[{id, qty}]）按当前菜单算成明细（price 取此刻菜单价，不信任前端传来的价格） */
export function priceCart(menu, cart) {
  const lines = [];
  const problems = [];
  for (const raw of Array.isArray(cart) ? cart : []) {
    const id = String(raw && raw.id || '');
    const qty = Number(raw && raw.qty);
    const item = menu.find((x) => x.id === id);
    if (!item) { problems.push({ id, why: '菜单里没有这道菜（可能已下架）。' }); continue; }
    if (!Number.isInteger(qty) || qty < 1) { problems.push({ id, why: '份数要是 1 以上的整数。' }); continue; }
    if (qty > 20) { problems.push({ id, why: '一次最多点 20 份。' }); continue; }
    if (!isAvailable(item)) { problems.push({ id, why: `${item.name} 已售罄，换一道吧。` }); continue; }
    lines.push({ id: item.id, name: item.name, price: item.price, qty, amount: item.price * qty });
  }
  const total = sumCents(lines);
  return { lines, total, problems };
}

/** 菜单问答：识别意图 → 从在售菜品里挑（确定性），回复走禁词过滤 */
export function answerMenu(menu, text) {
  const t = String(text || '').trim().slice(0, 120);
  if (!t) return { ok: false, status: 400, error: '说一句想吃什么（比如「不辣的」「有什么招牌」）。' };
  const avail = menu.filter(isAvailable);
  // 「不辣 / 不要辣 / 清淡」里也有个「辣」字：先排除否定说法，免得把「不辣」听成「想吃辣」
  const noSpicy = /不辣|不要辣|不太辣|别辣|清淡|温和/.test(t);
  const hitIntents = INTENTS.filter((it) => it.words.some((w) => t.includes(w)) && !(it.id === 'spicy' && noSpicy));
  let picks = [];
  let say = '';
  if (hitIntents.length) {
    for (const it of hitIntents) {
      const got = avail.filter(it.pick).filter((x) => !picks.some((p) => p.id === x.id));
      if (got.length) { picks = picks.concat(got); say = it.say; }
      if (picks.length >= 4) break;
    }
    picks = picks.slice(0, 4);
  } else {
    // 没识别到意图：按「招牌」给 3 个
    picks = avail.filter((x) => x.hot).slice(0, 3);
    say = '没太听清想吃什么，先看看这几样招牌';
  }
  if (!picks.length) picks = avail.slice(0, 3);
  const list = picks.map((x) => `${x.name} ${yuan(x.price)}`).join('、');
  const raw = `${say}：${list}。点「+」加进来就行。`;
  const g = guard(raw, '这几样今天都有：' + list + '。');
  return { ok: true, reply: g.text, picks: picks.map((x) => x.id), query: t.slice(0, 40) };
}

/** 校验一单下单（服务端重算金额，校验桌号/取餐方式/称呼/备注） */
export function validateOrder({ menu, body, now = new Date() }) {
  const mode = body.mode === 'pack' ? 'pack' : (body.mode === 'dine' ? 'dine' : null);
  if (!mode) return { ok: false, status: 400, error: '请选「堂食」还是「打包」。' };
  const table = String(body.table || '').trim();
  if (mode === 'dine') {
    if (!/^t[1-8]$/.test(table)) return { ok: false, status: 400, error: '堂食要选桌号（1~8 号桌）。' };
  }
  const num = String(body.num || '').trim();
  if (mode === 'pack' && !/^\d{2,4}$/.test(num)) return { ok: false, status: 400, error: '打包请取一个 2~4 位取餐号（比如 26）。' };
  const name = String(body.name || '').trim().slice(0, 12);
  if (name.length > 12) return { ok: false, status: 400, error: '称呼太多字了（12 字以内）。' };
  const note = String(body.note || '').trim().slice(0, 60);
  const gNote = guard(note, '');
  const pc = priceCart(menu, body.cart);
  if (pc.problems.length) return { ok: false, status: 400, error: pc.problems[0].why, problems: pc.problems };
  if (!pc.lines.length) return { ok: false, status: 400, error: '还没选菜呢，至少点一样。' };
  return { ok: true, value: { mode, table: mode === 'dine' ? table : '', num: mode === 'pack' ? num : '', name, note: gNote.text, lines: pc.lines, total: pc.total } };
}

/** 订单展示：把分换算成元（两位小数）拼一份对账串，测试逐项比对 */
export function orderView(o) {
  return {
    ...o,
    totalYuan: yuan2(o.total),
    lines: o.lines.map((l) => ({ ...l, priceYuan: yuan2(l.price), amountYuan: yuan2(l.amount) })),
  };
}

/** 后厨状态机：new(待接单) → cooking(制作中) → ready(可取) → done(已完成)；任意 → cancel(已取消) */
export const NEXT = { new: 'cooking', cooking: 'ready', ready: 'done' };
export const STATUS_LABEL = { new: '待接单', cooking: '制作中', ready: '可取', done: '已完成', cancel: '已取消' };

export function advance(o, to) {
  const want = String(to || '');
  if (want === 'cancel') {
    if (o.status === 'done' || o.status === 'cancel') return { ok: false, status: 409, error: '这单已经' + STATUS_LABEL[o.status] + '，不能再取消。' };
    return { ok: true, from: o.status, to: 'cancel' };
  }
  if (NEXT[o.status] !== want) return { ok: false, status: 409, error: `这单现在是「${STATUS_LABEL[o.status]}」，下一步只能是「${STATUS_LABEL[NEXT[o.status]] || '无'}」。` };
  return { ok: true, from: o.status, to: want };
}

/** 把订单压成后厨消息一行（模拟「消息推送到后厨」） */
export function kdsLine(o) {
  const where = o.mode === 'dine' ? `${o.table.replace('t', '')} 号桌` : `打包 ${o.num} 号`;
  return `${o.id} · ${where} · ${o.lines.map((l) => `${l.name}×${l.qty}`).join('、')} · 合计 ${yuan(o.total)}`;
}

/** 文案禁词检查（给店主改菜名/描述、后台文案用） */
export function checkCopy(text) {
  const s = String(text || '');
  const hits = BANNED.filter((w) => s.includes(w));
  return { ok: hits.length === 0, hits };
}