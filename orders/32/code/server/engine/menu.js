const MAX_QTY = 20;
const MAX_LINES = 30;
const MAX_NOTE = 60;

export const ORDER_TYPES = { dine: '堂食', takeaway: '打包' };

export function toCents(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export function toYuan(cents) {
  return Math.round(cents) / 100;
}

export function normalizeItem(raw = {}, index = 0) {
  const name = String(raw.name || '').trim().slice(0, 24);
  const cents = toCents(raw.price);
  return {
    id: String(raw.id || `item_${index + 1}`).slice(0, 40),
    cat: String(raw.cat || 'noodle').slice(0, 20),
    name,
    price: Number.isFinite(cents) && cents >= 0 ? toYuan(cents) : 0,
    soldOut: Boolean(raw.soldOut),
    note: String(raw.note || '').slice(0, 40),
    spicy: Boolean(raw.spicy),
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).slice(0, 10)).slice(0, 4) : [],
    image: typeof raw.image === 'string' ? raw.image.slice(0, 200) : '',
    nameEn: String(raw.nameEn || '').trim().slice(0, 48),
    noteEn: String(raw.noteEn || '').slice(0, 60)
  };
}

export function validateItem(raw = {}) {
  const problems = [];
  const name = String(raw.name || '').trim();
  const cents = toCents(raw.price);
  if (!name) problems.push('菜名不能空');
  if (name.length > 24) problems.push('菜名不超过 24 个字');
  if (!Number.isFinite(cents) || cents <= 0) problems.push('价格要大于 0');
  if (Number.isFinite(cents) && cents > 99900) problems.push('单价不超过 999 元');
  return problems;
}

export function menuGroups(menu = {}) {
  const groups = (menu.categories || []).map((c) => ({ id: c.id, name: c.name, nameEn: c.nameEn || '', items: [] }));
  const byId = new Map(groups.map((g) => [g.id, g]));
  const loose = [];
  for (const item of menu.items || []) {
    const group = byId.get(item.cat);
    if (group) group.items.push(item);
    else loose.push(item);
  }
  if (loose.length) {
    if (groups.length) groups[0].items.push(...loose);
    else groups.push({ id: 'all', name: '菜单', items: loose });
  }
  return groups.filter((g) => g.items.length);
}

export function publicMenu(menu = {}) {
  const groups = menuGroups(menu).map((g) => ({
    id: g.id,
    name: g.name,
    nameEn: g.nameEn || '',
    items: g.items.map((i) => ({
      id: i.id,
      name: i.name,
      nameEn: i.nameEn || '',
      price: i.price,
      soldOut: i.soldOut,
      note: i.note,
      noteEn: i.noteEn || '',
      spicy: i.spicy,
      tags: i.tags,
      image: i.image || ''
    }))
  }));
  return { version: menu.version || 1, updatedAt: menu.updatedAt || '', categories: groups };
}

export function findItem(menu = {}, id) {
  return (menu.items || []).find((i) => i.id === id) || null;
}

export function priceCart(lines = [], menu = {}, { orderType = 'dine', packingFee = 0 } = {}) {
  const items = [];
  const removed = [];
  const priceChanges = [];
  let subtotalCents = 0;

  for (const line of Array.isArray(lines) ? lines : []) {
    const item = findItem(menu, String(line && line.id));
    const qty = Math.max(0, Math.min(MAX_QTY, Math.floor(Number(line && line.qty) || 0)));
    if (!qty) continue;
    if (!item) {
      removed.push({ id: String(line.id), name: '这一项', reason: 'deleted', text: '这道菜已经下架，已从清单里拿掉' });
      continue;
    }
    if (item.soldOut) {
      removed.push({ id: item.id, name: item.name, reason: 'soldout', text: `「${item.name}」刚卖完，已从清单里拿掉` });
      continue;
    }
    if (line.price !== undefined && toCents(line.price) !== toCents(item.price)) {
      priceChanges.push({ id: item.id, name: item.name, from: toCents(line.price) / 100, to: item.price });
    }
    const cents = toCents(item.price);
    subtotalCents += cents * qty;
    items.push({ id: item.id, name: item.name, nameEn: item.nameEn || '', price: item.price, qty, amount: toYuan(cents * qty) });
  }

  const packingCents = orderType === 'takeaway' ? Math.max(0, toCents(packingFee) || 0) : 0;
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  return {
    items,
    removed,
    priceChanges,
    count,
    subtotal: toYuan(subtotalCents),
    packing: toYuan(packingCents),
    total: toYuan(subtotalCents + packingCents)
  };
}

export function validateOrder({ lines = [], orderType = 'dine', table = '', note = '' } = {}) {
  const problems = [];
  const cleanLines = (Array.isArray(lines) ? lines : [])
    .map((l) => {
      const line = { id: String((l && l.id) || ''), qty: Math.floor(Number(l && l.qty) || 0) };
      if (l && l.price !== undefined && Number.isFinite(Number(l.price))) line.price = Number(l.price);
      return line;
    })
    .filter((l) => l.id && l.qty > 0);
  if (!cleanLines.length) problems.push('还没点菜');
  if (cleanLines.length > MAX_LINES) problems.push('一次最多点 30 样');
  if (cleanLines.some((l) => l.qty > MAX_QTY)) problems.push(`单样最多点 ${MAX_QTY} 份`);
  const type = orderType === 'takeaway' ? 'takeaway' : 'dine';
  const tableText = String(table || '').trim();
  if (type === 'dine' && !/^[0-9]{1,3}$/.test(tableText)) problems.push('堂食要填桌号，比如 3');
  if (String(note || '').length > MAX_NOTE) problems.push('备注不超过 60 个字');
  return { ok: problems.length === 0, problems, lines: cleanLines, orderType: type, table: type === 'dine' ? tableText : '', note: String(note || '').trim().slice(0, MAX_NOTE) };
}

export function pickNoFor(seq) {
  const n = Math.max(1, Math.floor(Number(seq) || 1));
  return String(n % 1000).padStart(3, '0');
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

export function buildTicket(order = {}, shop = {}) {
  const items = Array.isArray(order.items) ? order.items : [];
  const head = order.orderType === 'takeaway' ? '打包' : `堂食 ${order.table} 号桌`;
  return {
    no: order.no || '',
    pickNo: order.pickNo || '',
    head,
    shopName: shop.name || '门店',
    items: items.map((i) => ({ qty: i.qty, name: i.name, amount: i.amount })),
    count: items.reduce((s, i) => s + i.qty, 0),
    total: order.total,
    note: order.note || '',
    createdAt: order.createdAt,
    waitSeconds: order.printedAt ? Math.max(0, Math.round((new Date(order.printedAt) - new Date(order.createdAt)) / 1000)) : null
  };
}

export function soldOutLines(lines = [], menu = {}) {
  const out = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    const item = findItem(menu, String(line && line.id));
    if (item && item.soldOut) out.push({ id: item.id, name: item.name, text: `「${item.name}」现在卖完了，换一个？` });
  }
  return out;
}

function pickByTag(items, tag) {
  return items.filter((i) => (i.tags || []).includes(tag) && !i.soldOut);
}

export function recommendFor(people = 1, menu = {}) {
  const n = Math.max(1, Math.min(8, Math.floor(Number(people) || 1)));
  const all = (menu.items || []).filter((i) => !i.soldOut);
  const noodles = all.filter((i) => i.cat === 'noodle');
  const sides = all.filter((i) => i.cat === 'side');
  const drinks = all.filter((i) => i.cat === 'drink');
  const picks = [];
  const signature = pickByTag(noodles, '招牌');
  const pool = [...signature, ...noodles.filter((i) => !signature.includes(i))];
  for (let i = 0; i < n && pool.length; i += 1) {
    const item = pool[i % pool.length];
    if (!picks.find((p) => p.id === item.id)) picks.push({ ...item, qty: 1 });
    else picks.find((p) => p.id === item.id).qty += 1;
  }
  if (n >= 2 && sides.length) picks.push({ ...sides[0], qty: 1 });
  if (n >= 2 && drinks.length) picks.push({ ...drinks[0], qty: n });
  const total = picks.reduce((s, p) => s + toCents(p.price) * p.qty, 0) / 100;
  return { picks, total, people: n };
}

export function askMenu(text = '', menu = {}, { packingFee = 1, lang = 'zh' } = {}) {
  const en = lang === 'en';
  const q = String(text || '').trim();
  const ql = q.toLowerCase();
  const all = (menu.items || []).filter((i) => !i.soldOut);
  const nm = (i) => (en ? i.nameEn || i.name : i.name);
  if (!q) {
    return {
      reply: en
        ? 'Ask me anything — try “What should two of us eat?” or “Anything not spicy?”'
        : '想问什么就说，比如“两个人吃啥”“有不辣的吗”。',
      items: [],
      needHuman: false
    };
  }

  const named = (menu.items || []).find((i) => {
    if (q.includes(i.name) || (i.name.length >= 3 && q.includes(i.name.slice(0, 3)))) return true;
    if (!en || !i.nameEn) return false;
    const key = i.nameEn.toLowerCase().split(' · ')[0];
    return ql.includes(key) || ql.includes(key.split(' ').slice(0, 2).join(' '));
  });
  if (named) {
    if (named.soldOut) {
      return {
        reply: en ? `“${nm(named)}” is sold out today. Want to try something else?` : `「${named.name}」今天卖完了。要不要换个别的？`,
        items: [],
        needHuman: false
      };
    }
    return {
      reply: en
        ? `“${nm(named)}” — ¥${named.price}. ${named.noteEn || named.note || ''}`.trim()
        : `「${named.name}」${named.price} 元。${named.note || ''}`.trim(),
      items: [{ ...named, qty: 1 }],
      needHuman: false
    };
  }

  const peopleRe = /(几|两|二|三|四|五|六)\s*个?人|吃啥|吃什么|点什?么|推荐|招牌|\b(one|two|three|four|five|six|\d+)\s+(people|persons?|of us)\b|what (should|to) (we |i )?eat|recommend|signature|popular/i;
  if (peopleRe.test(q)) {
    const m = q.match(/([一二三四五六两\d])\s*个?人/);
    const me = ql.match(/(one|two|three|four|five|six|\d+)\s+(?:people|persons?|of us)/);
    const map = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
    const people = m ? map[m[1]] || Number(m[1]) || 1 : me ? map[me[1]] || Number(me[1]) || 1 : 1;
    const rec = recommendFor(people, menu);
    const names = rec.picks.map((p) => `${nm(p)}${p.qty > 1 ? ` ×${p.qty}` : ''}`).join(en ? ', ' : '、');
    return {
      reply: en
        ? `${people} ${people === 1 ? 'person' : 'people'} — here is my pick: ${names}. Total ¥${rec.total.toFixed(2)}. Change it if you like.`
        : `${people} 个人的话，我按这个配：${names}，一共 ${rec.total.toFixed(2)} 元。不合适就改。`,
      items: rec.picks.map((p) => ({ ...p, price: p.price })),
      needHuman: false
    };
  }

  if (/(辣|不辣|清淡|不吃辣)|\b(spicy|mild|not spicy|no chili|less spicy)\b/i.test(q)) {
    const mild = all.filter((i) => !i.spicy);
    const spicy = all.filter((i) => i.spicy);
    return {
      reply: en
        ? `Mild: ${mild.slice(0, 4).map((i) => `“${nm(i)}”`).join(', ') || 'none'}. Spicy: ${spicy.map((i) => `“${nm(i)}”`).join(', ') || 'none right now'}.`
        : `不辣的有${mild.slice(0, 4).map((i) => `「${i.name}」`).join('、')}。辣的只有${spicy.map((i) => `「${i.name}」`).join('、') || '暂时没有'}。`,
      items: mild.slice(0, 2).map((i) => ({ ...i, qty: 1 })),
      needHuman: false
    };
  }

  if (/(多少钱|价格|贵|便宜|几块)|\b(how much|price|cost|cheap|expensive)\b/i.test(q)) {
    const prices = all.map((i) => i.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return {
      reply: en
        ? `Dishes run from ¥${min} to ¥${max}. The signature fish roe zhajiang noodles are ¥18.`
        : `菜从 ${min} 元到 ${max} 元，招牌鱼籽炸酱面 18 元。`,
      items: [],
      needHuman: false
    };
  }

  if (/(打包|带走|外带|盒子)|\b(take ?away|to go|takeout|take out|box|pack)\b/i.test(q)) {
    return {
      reply: en
        ? `Yes, we can pack it. Each box is ¥${packingFee}, shown at checkout.`
        : `可以打包，打包盒 ${packingFee} 元一个单算，结账时能看到。`,
      items: [],
      needHuman: false
    };
  }

  if (/(营业|几点|开门|关门)|\b(hours?|open|close|closing|opening)\b/i.test(q)) {
    return {
      reply: en ? 'Open 10:30 am to 8:30 pm. We close when the noodles run out.' : '早上 10 点半到晚上 8 点半，面卖完就收。',
      items: [],
      needHuman: false
    };
  }

  if (/(素|青菜|不吃肉)|\b(veg|vegan|vegetarian|no meat|veggie)\b/i.test(q)) {
    const veg = all.filter((i) => /素|青菜|黄瓜|番茄/.test(i.name) || (en && /cucumber|tomato|veg/i.test(i.nameEn || '')));
    return {
      reply: veg.length
        ? en
          ? `Vegetarian picks: ${veg.map((i) => `“${nm(i)}”`).join(', ')}.`
          : `素的可以看这几样：${veg.map((i) => `「${i.name}」`).join('、')}。`
        : en
          ? 'Not many vegetarian dishes today — ask a server and we will check with the kitchen.'
          : '素的今天不多，喊一声店员帮你问问后厨。',
      items: veg.slice(0, 3).map((i) => ({ ...i, qty: 1 })),
      needHuman: veg.length === 0
    };
  }

  return {
    reply: en
      ? 'I am not sure about that one — I do not want to get your order wrong. Ask a server, or tap a dish below.'
      : '这句我没听准，怕给你点错。喊一声店员，或者直接点下面的菜。',
    items: [],
    needHuman: true
  };
}

export function summarizeOrders(orders = [], now = new Date()) {
  const today = dateKey(now);
  const todayOrders = orders.filter((o) => dateKey(new Date(o.createdAt)) === today);
  const waits = todayOrders.filter((o) => o.printedAt).map((o) => Math.max(0, Math.round((new Date(o.printedAt) - new Date(o.createdAt)) / 1000)));
  const avgWait = waits.length ? Math.round(waits.reduce((s, w) => s + w, 0) / waits.length) : null;
  const amount = todayOrders.reduce((s, o) => s + toCents(o.total), 0) / 100;
  return {
    todayCount: todayOrders.length,
    todayAmount: amount,
    avgWaitSeconds: avgWait,
    maxWaitSeconds: waits.length ? Math.max(...waits) : null,
    slowCount: waits.filter((w) => w > 60).length
  };
}
