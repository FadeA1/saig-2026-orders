// 顾客价格页的数据寄存：上线时把商品表＋照片存到工作台本机，分享链接只带短编号。
// 只存 data/pricemenus.json（已 gitignore），最多留 30 份，新的挤掉最旧的。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_ITEMS = 6;
const MAX_IMG = 60000;
const MAX_MENUS = 30;

function cleanText(v, max) {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function cleanMenu(body) {
  const name = cleanText(body?.name, 24);
  const items = Array.isArray(body?.products) ? body.products.slice(0, MAX_ITEMS) : [];
  const products = items
    .map((it) => ({
      name: cleanText(it?.name, 24),
      nameEn: cleanText(it?.nameEn, 48),
      desc: cleanText(it?.desc, 40),
      descEn: cleanText(it?.descEn, 80),
      price: Number.isFinite(Number(it?.price)) && Number(it.price) >= 1 && Number(it.price) <= 9999 ? Math.round(Number(it.price) * 100) / 100 : null,
      img: typeof it?.img === 'string' && it.img.startsWith('data:image/') ? it.img.slice(0, MAX_IMG) : ''
    }))
    .filter((p) => p.name);
  if (!name || !products.length) return null;
  return {
    name,
    nameEn: cleanText(body?.nameEn, 48),
    tagline: cleanText(body?.tagline, 18),
    taglineEn: cleanText(body?.taglineEn, 60),
    location: cleanText(body?.location, 120),
    locationEn: cleanText(body?.locationEn, 160),
    products
  };
}

export function createPricemenuHandler({ sendJson, readJson, file = path.join(ROOT, 'data', 'pricemenus.json') } = {}) {
  function load() {
    try {
      const list = JSON.parse(fs.readFileSync(file, 'utf8'));
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
  function save(list) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(list.slice(0, MAX_MENUS)));
  }

  return async function handlePricemenu(req, res, parts) {
    const id = parts[2];
    const method = req.method;

    // 公网站点要跨源寄存菜单、取答复：放开读写，预检直接放行
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    if (!id && method === 'POST') {
      const menu = cleanMenu(await readJson(req));
      if (!menu) return sendJson(res, 400, { error: '店名和商品不能为空' });
      const newId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const list = load();
      list.unshift({ id: newId, at: new Date().toISOString(), ...menu });
      save(list);
      return sendJson(res, 200, { id: newId });
    }

    if (!id && method === 'GET') {
      // 只给编号和提问，不带商品照片：店主端编号丢了也能找回顾客扫的那份
      const menus = load().map((m) => ({ id: m.id, at: m.at, name: m.name, questions: Array.isArray(m.questions) ? m.questions : [] }));
      return sendJson(res, 200, { menus });
    }

    if (id && parts[3] === 'questions' && method === 'POST') {
      if (!/^[a-z0-9]{6,20}$/.test(id)) return sendJson(res, 404, { error: '菜单不存在' });
      const body = await readJson(req);
      const q = cleanText(body?.q, 120);
      if (!q) return sendJson(res, 400, { error: '问题不能为空' });
      const list = load();
      const found = list.find((m) => m.id === id);
      if (!found) return sendJson(res, 404, { error: '菜单不存在或已过期' });
      found.questions = Array.isArray(found.questions) ? found.questions : [];
      found.questions.unshift({ q, kind: cleanText(body?.kind, 20) || 'handoff', at: new Date().toISOString(), answer: '' });
      found.questions = found.questions.slice(0, 30);
      save(list);
      return sendJson(res, 200, { ok: true });
    }

    if (id && parts[3] === 'answer' && method === 'POST') {
      if (!/^[a-z0-9]{6,20}$/.test(id)) return sendJson(res, 404, { error: '菜单不存在' });
      const body = await readJson(req);
      const at = cleanText(body?.at, 40);
      const answer = cleanText(body?.answer, 200);
      if (!at || !answer) return sendJson(res, 400, { error: '答复不能为空' });
      const list = load();
      const found = list.find((m) => m.id === id);
      if (!found) return sendJson(res, 404, { error: '菜单不存在或已过期' });
      // 提问时间是全局唯一的：店主端菜单编号换了份，也能答到顾客实际扫的那份
      let q = (Array.isArray(found.questions) ? found.questions : []).find((x) => x.at === at);
      if (!q) {
        for (const m of list) {
          q = (Array.isArray(m.questions) ? m.questions : []).find((x) => x.at === at);
          if (q) break;
        }
      }
      if (!q) return sendJson(res, 404, { error: '这条提问不在了' });
      q.answer = answer;
      q.answeredAt = new Date().toISOString();
      save(list);
      return sendJson(res, 200, { ok: true });
    }

    if (id && method === 'POST') {
      if (!/^[a-z0-9]{6,20}$/.test(id)) return sendJson(res, 404, { error: '菜单不存在' });
      const menu = cleanMenu(await readJson(req));
      if (!menu) return sendJson(res, 400, { error: '店名和商品不能为空' });
      const list = load();
      const idx = list.findIndex((m) => m.id === id);
      if (idx === -1) return sendJson(res, 404, { error: '菜单不存在或已过期' });
      const questions = Array.isArray(list[idx].questions) ? list[idx].questions : [];
      list[idx] = { id, at: new Date().toISOString(), ...menu, questions };
      save(list);
      return sendJson(res, 200, { id });
    }

    if (id && method === 'GET') {
      if (!/^[a-z0-9]{6,20}$/.test(id)) return sendJson(res, 404, { error: '菜单不存在' });
      const found = load().find((m) => m.id === id);
      if (!found) return sendJson(res, 404, { error: '菜单不存在或已过期' });
      return sendJson(res, 200, found);
    }

    return sendJson(res, 404, { error: '接口不存在' });
  };
}