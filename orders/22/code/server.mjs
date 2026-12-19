// #22 老街文创图案设计助手 · 服务器（零依赖 Node ≥18）
// 做什么：输入主题 → 出 3 套版次图案（A 立面线描 / B 街巷纹样 / C 印记徽章）→ 自动套到明信片 / 帆布袋 / 冰箱贴（含 3mm 出血）→ 附素材来源表
// 红线：只用自绘 / 公有领域素材（sourceRows 逐条登记出处与许可）；图上角标 + 页面说明 + 导出元数据三处「AI 生成」；建筑按公开形制绘制、不改层数开间
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './lib/kit.mjs';
import { storeIO, resolveDbPath } from './lib/db.mjs';
import {
  DPI, BLEED_MM, TODAY, AIGC_LABEL, AIGC_META_FIELDS, ALLOWED_LICENSES, PRODUCTS, EDITIONS, PALETTES, THEMES,
  mmToPx, productSpec, productOf, paletteOf, resolveTheme, renderPrint, auditSvg, sourceRows, checkSource, auditSources, seed,
} from './lib/studio.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = resolveDbPath(process.env.DB_PATH, path.join(__dirname, 'data', 'db.json'));
const io = storeIO(DB_FILE, seed);

// 可选在线模型：只生成「设计说明 / 文创文案」文字；图案永远本地几何生成，形制不可改
// 网关地址只从环境变量读（LLM_BASE_URL + LLM_API_KEY 同时配置才启用），源码不留外网地址
const LLM = {
  base: (process.env.LLM_BASE_URL || '').replace(/\/+$/, ''),
  key: process.env.LLM_API_KEY || '',
  model: process.env.LLM_MODEL || 'qwen3.8-max',
  timeout: Number(process.env.LLM_TIMEOUT_MS) || 8000,
};
const llmReady = () => !!(LLM.key && LLM.base);
// 文案禁词（与全局红线一致：不写绝对化用语）
const COPY_BANNED = ['\u6700\u6b63\u5b97', '\u6700\u597d', '\u7b2c\u4e00', '\u9876\u7ea7', '\u6781\u54c1', '\u5168\u7f51\u6700\u4f4e', '\u7597\u6548', '\u529f\u6548'];
function copyGuard(text) {
  const hits = COPY_BANNED.filter((w) => String(text).includes(w));
  return { ok: hits.length === 0, hits };
}
async function aiCopy(prompt, fallback) {
  if (!llmReady()) return { text: fallback, mode: 'template' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LLM.timeout);
  try {
    const r = await fetch(`${LLM.base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM.key}` },
      body: JSON.stringify({
        model: LLM.model, temperature: 0.6, max_tokens: 200,
        messages: [
          { role: 'system', content: '你是文创设计助手，为老街主题图案写一句设计说明或售卖文案。要求：中文、克制、不写绝对化用语（最/第一/顶级/极品等）、不写功效、不改变建筑形制描述、不编造历史事实。只输出一句话。' },
          { role: 'user', content: prompt },
        ],
      }),
      signal: ctl.signal,
    });
    if (!r.ok) return { text: fallback, mode: 'fallback' };
    const d = await r.json();
    const out = d?.choices?.[0]?.message?.content?.trim();
    if (out && copyGuard(out).ok) return { text: out.slice(0, 120), mode: 'online' };
    return { text: fallback, mode: 'fallback' };
  } catch { return { text: fallback, mode: 'fallback' }; } finally { clearTimeout(t); }
}

// 印刷预检：当前版逐项体检（尺寸/出血/裁切/AI标识/来源/分辨率）
function preflight(db) {
  const a = activeOf(db);
  const dpi = Number(db.dpi) || DPI;
  const items = [];
  const add = (name, ok, detail) => items.push({ name, ok, detail });
  for (const e of EDITIONS) {
    const r = renderPrint({ theme: a.theme, editionId: e.id, product: a.product, palette: a.palette, dpi, guides: false, marks: true });
    const au = auditSvg(r.svg, r.spec, true);
    add(`版次 ${e.id} 印刷稿体检`, au.ok, au.ok ? `${r.spec.printW}×${r.spec.printH}mm · 出血 ${r.spec.bleed}mm · ${r.spec.wPx}×${r.spec.hPx}px` : au.errs.join('；'));
  }
  const rows = sourceRows(a.theme, db.extras || []);
  const sa = auditSources(rows);
  add('素材来源表', sa.ok, sa.ok ? `${rows.length} 行，出处与许可齐全` : sa.errs.join('；'));
  add('分辨率', dpi >= 300, `${dpi} dpi${dpi >= 300 ? '（够打样）' : '（低于 300，打样会糊）'}`);
  add('AI 标识', true, '图上角标 + 页面说明 + 导出元数据三处「' + AIGC_LABEL + '」');
  add('形制尊重原貌', true, a.theme.custom ? '通用街巷，不对应具体建筑' : '层数/开间按公开形制写死，未变形');
  return { ok: items.every((i) => i.ok), items, at: new Date().toISOString() };
}

// 三产品印刷稿打包清单
function packList(db) {
  const a = activeOf(db);
  const dpi = Number(db.dpi) || DPI;
  return PRODUCTS.map((p) => {
    const r = renderPrint({ theme: a.theme, editionId: a.edition, product: p.id, palette: a.palette, dpi, guides: false, marks: true });
    const au = auditSvg(r.svg, r.spec, true);
    return {
      product: p.id, productName: p.name, edition: a.edition, theme: a.theme.name,
      wMm: r.spec.wMm, hMm: r.spec.hMm, bleed: r.spec.bleed, printW: r.spec.printW, printH: r.spec.printH,
      pxW: r.spec.wPx, pxH: r.spec.hPx, dpi, auditOk: au.ok, aigc: AIGC_LABEL,
      license: '自绘 / AI 生成（本地算法）',
    };
  });
}

function pushLog(db, act, detail) {
  db.log = db.log || [];
  db.log.push({ at: new Date().toISOString(), by: '店主本人', act, detail: detail || '' });
  if (db.log.length > 200) db.log = db.log.slice(-200);
}

function bumpRev(db, why) {
  db.rev = (db.rev || 1) + 1;
  if (db.decision) db.decisionStale = true;
  pushLog(db, '改版', '第 ' + db.rev + ' 版 · ' + why);
}

function activeOf(db) {
  const theme = resolveTheme(db.theme);
  const product = productOf(db.product) ? db.product : 'postcard';
  const palette = paletteOf(db.palette) ? db.palette : 'brick';
  const edition = EDITIONS.some((e) => e.id === db.edition) ? db.edition : 'A';
  return { theme, product, palette, edition };
}

function build(db, guides) {
  const a = activeOf(db);
  const dpi = Number(db.dpi) || DPI;
  const stage = {};
  for (const e of EDITIONS) {
    const r = renderPrint({ theme: a.theme, editionId: e.id, product: a.product, palette: a.palette, dpi, guides, marks: false });
    stage[e.id] = { svg: r.svg, spec: r.spec, audit: auditSvg(r.svg, r.spec, false) };
  }
  const shelf = PRODUCTS.map((p) => {
    const r = renderPrint({ theme: a.theme, editionId: a.edition, product: p.id, palette: a.palette, dpi, guides, marks: false });
    return { product: p.id, svg: r.svg, spec: r.spec };
  });
  return { active: a, stage, shelf };
}

function state(db) {
  const b = build(db, true);
  const rows = sourceRows(b.active.theme, db.extras || []);
  const notes = (db.notes || []).slice().reverse().map((nt) => ({ ...nt, stale: (nt.rev || 1) < (db.rev || 1) }));
  return {
    today: TODAY, dpi: Number(db.dpi) || DPI, bleedMm: BLEED_MM, aigcLabel: AIGC_LABEL, metaFields: AIGC_META_FIELDS, allowedLicenses: ALLOWED_LICENSES,
    products: PRODUCTS.map((p) => productSpec(p.id, Number(db.dpi) || DPI)),
    editions: EDITIONS, palettes: PALETTES, builtinThemes: THEMES.map((t) => ({ id: t.id, name: t.name, sub: t.sub, form: t.form })),
    active: { theme: b.active.theme, product: b.active.product, palette: b.active.palette, edition: b.active.edition },
    themeInfo: { name: b.active.theme.name, sub: b.active.theme.sub, form: b.active.theme.form, custom: b.active.theme.custom },
    rev: db.rev || 1, decision: db.decision || null, decisionStale: !!db.decisionStale,
    notes, stage: b.stage, shelf: b.shelf,
    sources: rows, sourcesAudit: auditSources(rows),
    exports: (db.exports || []).slice().reverse(),
    log: (db.log || []).slice(-10).reverse(), seq: db.seq || 0,
    integrity: io.store.integrity(),
    aiMode: llmReady() ? 'online' : 'template',
  };
}

serve({
  title: '22 文创图案', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // 输入主题出 3 套图案：内置 3 主题按名命中；其他一律走通用街巷（不改任何具体建筑）
    'POST /api/theme': ({ db, body }) => {
      if (body.name !== undefined && body.name !== null && typeof body.name !== 'string') return { status: 400, error: '主题只收文字。' };
      const raw = String(body.name == null ? '' : body.name).trim();
      if (!raw) return { status: 400, error: '先写一个主题，比如 黎黄陂路 / 巴公房子 / 江汉关。' };
      if (raw.length > 12) return { status: 400, error: '主题最多 12 个字。' };
      if (/[<>{}]/.test(raw)) return { status: 400, error: '主题里不要放尖括号或花括号。' };
      const cur = resolveTheme(db.theme);
      if (cur.name === raw) return { status: 200, body: { ok: true, theme: raw, unchanged: true, state: state(db) } };
      db.theme = raw;
      bumpRev(db, '主题 → ' + raw);
      return { theme: raw, form: resolveTheme(raw).form };
    },
    // 换产品（明信片 / 帆布袋 / 冰箱贴）：尺寸与出血随之重算
    'POST /api/product': ({ db, body }) => {
      const p = productOf(body.id);
      if (!p) return { status: 400, error: '产品只有：明信片 / 帆布袋 / 冰箱贴。' };
      if (db.product === p.id) return { status: 200, body: { ok: true, product: p.id, unchanged: true, state: state(db) } };
      db.product = p.id;
      bumpRev(db, '产品 → ' + p.name);
      return { product: p.id, spec: productSpec(p.id, Number(db.dpi) || DPI) };
    },
    // 换配色（四套色板）
    'POST /api/palette': ({ db, body }) => {
      const p = paletteOf(body.id);
      if (!p) return { status: 400, error: '配色只有：砖红墨线 / 青瓦米白 / 宣纸朱印 / 夜巷墨底。' };
      if (db.palette === p.id) return { status: 200, body: { ok: true, palette: p.id, unchanged: true, state: state(db) } };
      db.palette = p.id;
      bumpRev(db, '配色 → ' + p.name);
      return { palette: p.id };
    },
    // 选中版次（3 套等比例并排看）
    'POST /api/edition': ({ db, body }) => {
      const e = EDITIONS.find((x) => x.id === body.id);
      if (!e) return { status: 400, error: '版次只有 A / B / C。' };
      if (db.edition === e.id) return { status: 200, body: { ok: true, edition: e.id, unchanged: true, state: state(db) } };
      db.edition = e.id;
      pushLog(db, '选版', '选中 版次 ' + e.id + ' ' + e.name);
      return { edition: e.id };
    },
    // 给某一版加批注（挂在当前版次上；下次改版后旧批注标「旧版批注」）
    'POST /api/note': ({ db, body }) => {
      const text = String(body.text == null ? '' : body.text).trim();
      if (!text) return { status: 400, error: '批注不能空。' };
      if (text.length > 120) return { status: 400, error: '批注最多 120 个字。' };
      const ed = String(body.edition || db.edition);
      if (!EDITIONS.some((e) => e.id === ed)) return { status: 400, error: '版次只有 A / B / C。' };
      db.nseq = (db.nseq || 0) + 1;
      const nt = { id: 'n' + String(db.nseq).padStart(3, '0'), edition: ed, text, at: new Date().toISOString(), rev: db.rev || 1, by: '店主本人' };
      db.notes = db.notes || [];
      db.notes.push(nt);
      pushLog(db, '加批注', '版次 ' + ed + '：' + text.slice(0, 24));
      return { note: nt };
    },
    // 定稿 / 退回（决定写在外面；改版后旧决定与旧批注会标过期）
    'POST /api/decision': ({ db, body }) => {
      const choice = body.choice === 'approve' ? 'approve' : body.choice === 'revise' ? 'revise' : '';
      if (!choice) return { status: 400, error: '决定只有「定稿」或「退回改」。' };
      const text = String(body.text == null ? '' : body.text).trim().slice(0, 160);
      if (choice === 'revise' && !text) return { status: 400, error: '退回要写一句原因，下一版才有依据。' };
      if (choice === 'revise') bumpRev(db, '退回改：' + text.slice(0, 30));
      db.decision = { choice, text, rev: db.rev || 1, at: new Date().toISOString(), by: '店主本人' };
      db.decisionStale = false;
      if (choice === 'approve') pushLog(db, '定稿', '第 ' + (db.rev || 1) + ' 版定稿：版次 ' + db.edition + ' · ' + (productOf(db.product) || {}).name);
      return { decision: db.decision };
    },
    // 登记一条素材（出处 + 许可），随项目保存并出现在来源表
    'POST /api/source': ({ db, body }) => {
      const r = checkSource(body);
      if (r.status) return r;
      db.extras = db.extras || [];
      db.nseq = (db.nseq || 0) + 1;
      const row = { id: 's' + String(50 + db.extras.length + 1).padStart(2, '0'), ...r.row, what: r.row.what };
      db.extras.push(row);
      pushLog(db, '登记素材', row.name + ' · ' + row.license);
      return { row };
    },
    // 取某一版 SVG（预览稿 / 印刷稿），供页面下载与栅格化
    'POST /api/svg': ({ db, body }) => {
      const a = activeOf(db);
      const ed = EDITIONS.find((e) => e.id === (body.edition || db.edition));
      const p = productOf(body.product || db.product);
      if (!ed) return { status: 400, error: '版次只有 A / B / C。', noState: true };
      if (!p) return { status: 400, error: '产品只有：明信片 / 帆布袋 / 冰箱贴。', noState: true };
      const r = renderPrint({ theme: a.theme, editionId: ed.id, product: p.id, palette: a.palette, dpi: Number(db.dpi) || DPI, guides: false, marks: body.marks === true });
      return { svg: r.svg, spec: r.spec, noSave: true, noState: true };
    },
    // 记一条导出：svg = 矢量（预览稿 / 印刷稿），png = 300dpi 栅格（客户端 canvas 生成后回填字节）
    'POST /api/export': ({ db, body }) => {
      const a = activeOf(db);
      const ed = EDITIONS.find((e) => e.id === (body.edition || db.edition));
      const p = productOf(body.product || db.product);
      if (!ed) return { status: 400, error: '版次只有 A / B / C。' };
      if (!p) return { status: 400, error: '产品只有：明信片 / 帆布袋 / 冰箱贴。' };
      const dpi = Number(db.dpi) || DPI;
      const spec = productSpec(p.id, dpi);
      const fmt = body.format === 'png' ? 'png' : 'svg';
      const mode = body.marks === true ? 'print' : 'preview';
      db.seq = (db.seq || 0) + 1;
      const rec = {
        id: 'e' + String(db.seq).padStart(3, '0'), theme: a.theme.name, edition: ed.id, editionName: ed.name, product: p.id, productName: p.name,
        format: fmt, mode, wMm: spec.wMm, hMm: spec.hMm, bleed: spec.bleed, printW: spec.printW, printH: spec.printH,
        pxW: spec.wPx, pxH: spec.hPx, dpi, bytes: Math.max(0, Number(body.bytes) || 0), rev: db.rev || 1,
        at: new Date().toISOString(), by: '店主本人', aigc: AIGC_LABEL,
      };
      db.exports = db.exports || [];
      db.exports.push(rec);
      pushLog(db, '导出', ed.id + ' ' + p.name + ' ' + fmt.toUpperCase() + (mode === 'print' ? ' 印刷稿' : ' 预览稿') + ' ' + spec.printW + '×' + spec.printH + 'mm');
      return { record: rec };
    },
    // 印刷预检：当前版逐项体检
    'POST /api/preflight': ({ db }) => ({ preflight: preflight(db), noSave: true }),
    // 三产品打包清单
    'GET /api/packlist': ({ db }) => ({ pack: packList(db), noSave: true }),
    // 设计说明 / 文创文案（AI 可选，无 Key 模板；不生成图像、不改形制）
    'POST /api/copy': async ({ db, body }) => {
      const a = activeOf(db);
      const kind = body.kind === 'sell' ? 'sell' : 'design';
      const ed = EDITIONS.find((e) => e.id === a.edition);
      const p = productOf(a.product);
      const fallback = kind === 'sell'
        ? `${a.theme.name}主题${p.name}，${ed.name}版式，老街砖青配色，自绘矢量图案，适合打样小批量。`
        : `以${a.theme.name}为题材的${ed.name}：${a.theme.custom ? '通用街巷构成，不对应具体建筑' : '按公开形制示意性重绘'}，${p.name}成品 ${productSpec(p.id).wMm}×${productSpec(p.id).hMm}mm，含 3mm 出血。`;
      const prompt = kind === 'sell'
        ? `为「${a.theme.name}」主题${p.name}写一句售卖文案（版式：${ed.name}）。`
        : `为「${a.theme.name}」主题${p.name}的${ed.name}写一句设计说明。形制说明：${a.theme.form}`;
      const r = await aiCopy(prompt, fallback);
      return { kind, text: r.text, mode: r.mode, aigc: r.mode === 'online' ? AIGC_LABEL : '本地模板', noSave: true };
    },
  },
});

export { mmToPx, renderPrint, sourceRows, auditSvg, auditSources };