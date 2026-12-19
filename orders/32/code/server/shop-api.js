import { priceCart, validateOrder, validateItem, normalizeItem, publicMenu, buildTicket, askMenu, summarizeOrders, pickNoFor, dateKey, findItem } from './engine/menu.js';
import { checkAiFlavor } from './engine/style.js';

function cleanText(v, max = 200) {
  return typeof v === 'string' ? v.slice(0, max) : undefined;
}

export function createShopHandler({ shop, sendJson, readJson }) {
  function authed(req) {
    const pin = String(req.headers['x-shop-pin'] || '');
    return pin && pin === String(shop.settings().pin);
  }

  function menuPayload() {
    const menu = shop.menu();
    const settings = shop.settings();
    return {
      shop: { name: settings.name, nameEn: settings.nameEn || '', branch: settings.branch, branchEn: settings.branchEn || '', packingFee: settings.packingFee, hours: settings.hours },
      menu: publicMenu(menu),
      version: menu.version,
      updatedAt: menu.updatedAt
    };
  }

  return async function handleShop(req, res, parts) {
    const [, , resource, id, action] = parts;
    const method = req.method;

    if (resource === 'menu' && method === 'GET' && !id) {
      return sendJson(res, 200, menuPayload());
    }

    if (resource === 'ask' && method === 'POST') {
      const body = await readJson(req);
      const text = cleanText(body.text, 120) || '';
      const answer = askMenu(text, shop.menu(), { packingFee: shop.settings().packingFee, lang: body.lang === 'en' ? 'en' : 'zh' });
      const check = checkAiFlavor(answer.reply);
      return sendJson(res, 200, { ...answer, styleScore: check.score, hits: check.hits });
    }

    if (resource === 'verify' && method === 'POST') {
      const body = await readJson(req);
      return sendJson(res, 200, { ok: String(body.pin || '') === String(shop.settings().pin) });
    }

    if (resource === 'orders') {
      if (!id && method === 'POST') {
        const body = await readJson(req);
        const checked = validateOrder({
          lines: body.lines,
          orderType: body.orderType,
          table: body.table,
          note: body.note
        });
        if (!checked.ok) return sendJson(res, 400, { error: checked.problems[0], problems: checked.problems });

        const settings = shop.settings();
        const priced = priceCart(checked.lines, shop.menu(), { orderType: checked.orderType, packingFee: settings.packingFee });
        if (!priced.items.length) {
          if (priced.removed.length) {
            return sendJson(res, 409, { error: '这几样刚卖完，换一样再下单', removed: priced.removed, priceChanges: [], priced });
          }
          return sendJson(res, 400, { error: '购物车是空的', removed: [], priced });
        }
        if (priced.removed.length || priced.priceChanges.length) {
          return sendJson(res, 409, {
            error: priced.priceChanges.length ? '价格刚改过，请再确认一次' : '有菜刚卖完，请再确认一次',
            removed: priced.removed,
            priceChanges: priced.priceChanges,
            priced
          });
        }
        if (body.expectTotal !== undefined && Math.abs(Number(body.expectTotal) - priced.total) > 0.001) {
          return sendJson(res, 409, { error: '总价和页面显示的不一致，按新价重算了一次', priced, removed: [], priceChanges: [] });
        }

        const seq = shop.nextSeq();
        const now = new Date();
        const no = `T${dateKey(now)}-${String(seq).padStart(3, '0')}`;
        const order = {
          id: shop.makeId(),
          no,
          seq,
          pickNo: pickNoFor(seq),
          orderType: checked.orderType,
          table: checked.table,
          note: checked.note,
          items: priced.items,
          subtotal: priced.subtotal,
          packing: priced.packing,
          total: priced.total,
          status: 'new',
          createdAt: now.toISOString(),
          printedAt: null,
          doneAt: null
        };
        shop.addOrder(order);
        return sendJson(res, 201, { order, ticket: buildTicket(order, settings), shop: menuPayload().shop });
      }

      if (!id && method === 'GET') {
        const url = new URL(req.url, 'http://localhost');
        const scope = url.searchParams.get('scope') || 'open';
        const list = shop
          .orders()
          .filter((o) => (scope === 'all' ? true : scope === 'today' ? dateKey(new Date(o.createdAt)) === dateKey(new Date()) : !o.doneAt))
          .slice(0, 60);
        return sendJson(res, 200, { orders: list, stats: summarizeOrders(shop.orders()) });
      }

      if (id && action === 'printed' && method === 'POST') {
        const order = shop.getOrder(id);
        if (!order) return sendJson(res, 404, { error: '没有这张单' });
        if (!order.printedAt) {
          const printedAt = new Date().toISOString();
          const waitSeconds = Math.max(0, Math.round((new Date(printedAt) - new Date(order.createdAt)) / 1000));
          const updated = shop.updateOrder(id, { printedAt, status: 'cooking', waitSeconds });
          return sendJson(res, 200, { order: updated, waitSeconds });
        }
        return sendJson(res, 200, { order, waitSeconds: order.waitSeconds ?? null });
      }

      if (id && action === 'done' && method === 'POST') {
        const order = shop.getOrder(id);
        if (!order) return sendJson(res, 404, { error: '没有这张单' });
        const updated = shop.updateOrder(id, { doneAt: new Date().toISOString(), status: 'done' });
        return sendJson(res, 200, { order: updated });
      }
    }

    if (resource === 'stats' && method === 'GET') {
      return sendJson(res, 200, summarizeOrders(shop.orders()));
    }

    if (resource === 'menu' && id === 'items') {
      if (!authed(req)) return sendJson(res, 401, { error: '口令不对，改不了菜单' });
      if (method === 'POST' && !action) {
        const body = await readJson(req);
        const problems = validateItem(body);
        if (problems.length) return sendJson(res, 400, { error: problems[0], problems });
        const created = normalizeItem({ ...body, id: body.id || `it_${Date.now().toString(36)}` }, shop.items().length);
        if (findItem(shop.menu(), created.id)) return sendJson(res, 409, { error: '这道菜已经有编号了，换一个' });
        shop.addItem(created);
        return sendJson(res, 201, { item: created, menu: menuPayload() });
      }
      if (method === 'PATCH' && action) {
        const existing = shop.getItem(action);
        if (!existing) return sendJson(res, 404, { error: '没有这道菜' });
        const body = await readJson(req);
        const patch = {};
        const name = cleanText(body.name, 24);
        if (name !== undefined) patch.name = name;
        if (body.price !== undefined) patch.price = Number(body.price);
        if (body.soldOut !== undefined) patch.soldOut = Boolean(body.soldOut);
        if (body.cat !== undefined) patch.cat = String(body.cat).slice(0, 20);
        if (body.note !== undefined) patch.note = String(body.note).slice(0, 40);
        if (body.spicy !== undefined) patch.spicy = Boolean(body.spicy);
        const merged = { ...existing, ...patch };
        const problems = validateItem(merged);
        if (problems.length) return sendJson(res, 400, { error: problems[0], problems });
        const updated = shop.updateItem(action, { ...patch, price: normalizeItem(merged).price });
        return sendJson(res, 200, { item: updated, menu: menuPayload() });
      }
      if (method === 'DELETE' && action) {
        if (!shop.removeItem(action)) return sendJson(res, 404, { error: '没有这道菜' });
        return sendJson(res, 200, { ok: true, menu: menuPayload() });
      }
    }

    if (resource === 'settings') {
      if (!authed(req)) return sendJson(res, 401, { error: '口令不对' });
      if (method === 'PATCH') {
        const body = await readJson(req);
        const patch = {};
        if (body.name !== undefined) patch.name = cleanText(body.name, 30) || shop.settings().name;
        if (body.branch !== undefined) patch.branch = cleanText(body.branch, 20) || '';
        if (body.hours !== undefined) patch.hours = cleanText(body.hours, 30) || '';
        if (body.packingFee !== undefined) {
          const fee = Number(body.packingFee);
          if (!Number.isFinite(fee) || fee < 0 || fee > 20) return sendJson(res, 400, { error: '打包费 0–20 元之间' });
          patch.packingFee = Math.round(fee * 100) / 100;
        }
        const settings = shop.setSettings(patch);
        return sendJson(res, 200, { settings, menu: menuPayload() });
      }
      if (method === 'GET') {
        if (!authed(req)) return sendJson(res, 401, { error: '口令不对' });
        const s = shop.settings();
        return sendJson(res, 200, { settings: { name: s.name, branch: s.branch, hours: s.hours, packingFee: s.packingFee } });
      }
    }

    return sendJson(res, 404, { error: '这个接口不存在' });
  };
}

export { priceCart, validateOrder };
