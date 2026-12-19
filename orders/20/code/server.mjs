// #20 鱼籽炸酱面门店海报和图文 · 服务器（零依赖 Node ≥18）
// 交付：2 张 A2 门店海报 + 1 张 A3 新菜单 + 6 张小红书图文（1080×1440），全部自绘 SVG，带「AI 生成」标识与元数据
// 红线：① 文案不出现绝对化、夸大、医疗保健类说法（findBanned / guardCopy 双处过滤）；② 图全部自绘，不引外链、不用他人肖像
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import { SHOP, COLORS, SPECS, ALLOWED_DPI, DISHES, SET_MEAL, POSTERS, XHS_POSTS, MENU_HEAD, META_FIELDS, AIGC_LABEL, renderPoster, renderMenu, renderXhs, guardCopy, findBanned, checkPrintSize, specSize, patchPoster, auditAsset, mmToPx, exportId, buildAssets } from './lib/rules.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

const BASE_TPL = { p1: 'shop', p2: 'shop' };

export function seed() {
  return {
    v: 1, seed: 20261220,
    posters: POSTERS.map((c) => ({ ...c, tpl: BASE_TPL[c.id] || 'shop' })),
    xhs: XHS_POSTS.map((p) => ({ ...p })),
    dpi: 300, exports: [], seq: 0, log: [],
    createdAt: new Date().toISOString(),
  };
}

/** 当前全部展品：海报（按当前模板重绘）+ 菜单 + 6 张图文 */
export function buildAll(db) {
  const posters = db.posters.map((c) => {
    const a = renderPoster(c, c.tpl || 'shop', Number(db.dpi) || 300);
    const o = POSTERS.find((x) => x.id === c.id) || c;
    return { ...a, copy: { eyebrow: c.eyebrow, title: c.title, subtitle: c.subtitle, facts: c.facts, action: c.action, foot: c.foot, accent: c.accent }, orig: { eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle, facts: o.facts, action: o.action }, tpl: c.tpl || 'shop', tplLabel: TPL_LABEL[c.tpl || 'shop'] };
  });
  const menu = renderMenu(Number(db.dpi) || 300);
  const xhs = (db.xhs || XHS_POSTS).map((p) => renderXhs(p));
  return { posters, menu, xhs };
}

export const TPL_LABEL = { shop: '门店张贴 · A2 竖版', moments: '朋友圈竖版 · 1080×1920', menu: '菜单合辑 · A3 竖版' };
export const TPL_SPEC = { shop: 'a2', moments: 'moments', menu: 'a3' };

function state(db) {
  const all = buildAll(db);
  const list = [...all.posters, all.menu, ...all.xhs];
  const audit = list.map((a) => ({ id: a.id, kind: a.kind, name: a.name, ok: auditAsset(a).ok, errs: auditAsset(a).errs }));
  return {
    shop: SHOP, colors: COLORS, label: AIGC_LABEL, metaFields: META_FIELDS,
    specs: SPECS, allowedDpi: ALLOWED_DPI, dpi: Number(db.dpi) || 300,
    dishes: DISHES, setMeal: SET_MEAL, menuHead: MENU_HEAD,
    ...all,
    list: list.map((a) => ({ id: a.id, kind: a.kind, name: a.name, w: a.w, h: a.h, wMm: a.wMm, hMm: a.hMm, dpi: a.dpi, spec: a.spec, tpl: a.tpl, bytes: a.svg.length, aigc: a.aigc })),
    meta: list.map((a) => ({ id: a.id, name: a.name, aigc: a.aigcLabel, source: a.source, generatedBy: a.generatedBy, method: a.method, license: a.license, generatedAt: a.generatedAt })),
    audit, auditOk: audit.every((x) => x.ok),
    exports: (db.exports || []).slice().reverse(),
    log: (db.log || []).slice(-8).reverse(),
    seq: db.seq || 0,
  };
}

function pushLog(db, act, detail) {
  db.log = db.log || [];
  db.log.push({ at: new Date().toISOString(), by: '店主本人', act, detail: detail || '' });
  if (db.log.length > 200) db.log = db.log.slice(-200);
}

serve({
  title: '20 海报图文', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // 改文案（海报）：禁用词替换 + 只改字不动版面；返回改后的 copy 与过滤说明
    'POST /api/copy': ({ db, body }) => {
      const p = db.posters.find((x) => x.id === body.id);
      if (!p) return { status: 404, error: '没有这张海报。' };
      const patch = body.patch && typeof body.patch === 'object' ? body.patch : null;
      if (!patch) return { status: 400, error: '没有要改的内容。' };
      for (const k of ['eyebrow', 'title', 'subtitle', 'action', 'foot']) {
        if (patch[k] !== undefined && typeof patch[k] !== 'string') return { status: 400, error: '文案只收文字，第「' + k + '」项不是字符串。' };
      }
      if (patch.facts !== undefined && !Array.isArray(patch.facts)) return { status: 400, error: '三条事实要按数组传。' };
      const before = JSON.stringify({ t: p.title, s: p.subtitle, f: p.facts, a: p.action, e: p.eyebrow });
      const r = patchPoster(p, patch);
      Object.assign(p, r.copy);
      pushLog(db, '改文案', p.id + '：' + (r.note.length ? r.note.join('；') : '未命中禁用词'));
      return { copy: r.copy, note: r.note, changed: before !== JSON.stringify({ t: p.title, s: p.subtitle, f: p.facts, a: p.action, e: p.eyebrow }) };
    },
    // 换海报模板（3 套：门店张贴 A2 / 朋友圈 1080×1920 / 菜单合辑 A3）
    'POST /api/poster/tpl': ({ db, body }) => {
      const p = db.posters.find((x) => x.id === body.id);
      if (!p) return { status: 404, error: '没有这张海报。' };
      const tpl = String(body.tpl || '');
      if (!TPL_LABEL[tpl]) return { status: 400, error: '模板只有：门店张贴 / 朋友圈竖版 / 菜单合辑。' };
      p.tpl = tpl;
      pushLog(db, '换模板', p.id + ' → ' + TPL_LABEL[tpl]);
      return { tpl, tplLabel: TPL_LABEL[tpl] };
    },
    // 文案体检：贴一段字进来看有没有红线词
    'POST /api/check': ({ body }) => {
      const text = String(body.text == null ? '' : body.text);
      if (!text.trim()) return { status: 400, error: '先写一段文案再检查。' };
      if (text.length > 600) return { status: 400, error: '一次最多检查 600 字。' };
      const hits = findBanned(text);
      const g = guardCopy(text);
      return { status: 200, body: { ok: hits.length === 0, hits, fixed: g.text } };
    },
    // 自定义印刷尺寸校验
    'POST /api/size': ({ body }) => {
      const r = checkPrintSize(body.wMm, body.hMm, body.dpi);
      if (!r.ok) return { status: 400, error: r.error, noState: true };
      return { size: r, px: { w: r.pxW, h: r.pxH }, noState: true };
    },
    // 记一条导出（客户端真实下载 PNG/SVG 后回填字节数；记录可追溯）
    'POST /api/export': ({ db, body }) => {
      const all = buildAll(db);
      const id = String(body.id || '');
      const asset = [...all.posters, all.menu, ...all.xhs].find((a) => a.id === id);
      if (!asset) return { status: 404, error: '没有这件展品。' };
      const fmt = body.format === 'svg' ? 'svg' : 'png';
      db.seq = (db.seq || 0) + 1;
      const rec = { id: exportId(db.seq), assetId: asset.id, name: asset.name, format: fmt, w: asset.w, h: asset.h, wMm: asset.wMm, hMm: asset.hMm, dpi: asset.dpi, bytes: Math.max(0, Number(body.bytes) || 0), scale: Number(body.scale) || 1, at: new Date().toISOString(), by: '店主本人' };
      db.exports = db.exports || [];
      db.exports.push(rec);
      pushLog(db, '导出', asset.id + ' ' + fmt.toUpperCase() + ' ' + asset.w + '×' + asset.h + (fmt === 'png' ? ' @' + asset.dpi + 'dpi' : ''));
      return { record: rec };
    },
    // 一键体检：每件展品的尺寸 / 标识 / 元数据
    'GET /api/audit': ({ db }) => {
      const all = buildAll(db);
      const list = [...all.posters, all.menu, ...all.xhs];
      return { audit: list.map((a) => ({ id: a.id, kind: a.kind, ok: auditAsset(a).ok, errs: auditAsset(a).errs })), ok: list.every((a) => auditAsset(a).ok) };
    },
  },
});

// 让 kit 的静态与导出函数也能被测试直接引用
export { mmToPx, specSize };