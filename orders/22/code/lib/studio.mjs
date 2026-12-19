// #22 老街文创图案设计助手 · 规则与出图（零依赖，纯函数，全部本地生成）
// 红线：① 只用自绘 / 自有 / 公有领域素材（每张图都能在来源表里查到出处与许可）；② 所有成品带「AI 生成」标识三处：图上角标 + 页面说明 + 导出元数据；③ 历史建筑按公开资料的形制绘制，不做变形，标注「示意性重绘，非测绘图纸」。

export const DPI = 300;
export const BLEED_MM = 3;
export const TODAY = '2026-12-18';
export const AIGC_LABEL = 'AI 生成';
export const AIGC_META_FIELDS = ['aigc', 'label', 'generatedBy', 'source', 'license', 'generatedAt'];
export const ALLOWED_LICENSES = ['自绘', '自有', '公有领域', 'AI 生成'];

export const PRODUCTS = [
  { id: 'postcard', name: '明信片', wMm: 148, hMm: 100, bleedMm: 3, note: '横版 · 正面稿，成品 148×100 mm' },
  { id: 'tote', name: '帆布袋', wMm: 340, hMm: 400, bleedMm: 3, note: '竖版 · 包身正面印花区，成品 340×400 mm' },
  { id: 'magnet', name: '冰箱贴', wMm: 60, hMm: 80, bleedMm: 3, note: '竖版 · 小尺寸，必须 300dpi 才够细' },
];

export const EDITIONS = [
  { id: 'A', name: '立面线描', desc: '建筑立面几何线描，按原有层数、开间与拱窗绘制' },
  { id: 'B', name: '街巷纹样', desc: '拱窗 / 砖缝 / 钟面 满版重复纹样，出血区连排' },
  { id: 'C', name: '印记徽章', desc: '圆章 + 方印 + 字号，适合冰箱贴与袋面主图' },
];

export const PALETTES = [
  { id: 'brick', name: '砖红 · 墨线', paper: '#f4ebd9', ink: '#2a241f', accent: '#a0522d', accent2: '#2f6b6b', soft: '#e6d6bb' },
  { id: 'tile', name: '青瓦 · 米白', paper: '#f5f1e6', ink: '#1f2e2c', accent: '#2f6b6b', accent2: '#a0522d', soft: '#cfe0dc' },
  { id: 'seal', name: '宣纸 · 朱印', paper: '#f8f2e2', ink: '#2a2623', accent: '#b23a2e', accent2: '#8a6d3b', soft: '#eadfc6' },
  { id: 'night', name: '夜巷 · 墨底', paper: '#1d2a2b', ink: '#f3e9d2', accent: '#d98a5f', accent2: '#7fb3ad', soft: '#32484b' },
];

// 3 个内置主题：形制取自公开出版文字与公有领域影像的通行描述，只做几何重绘
export const THEMES = [
  {
    id: 'lihuangpi', name: '黎黄陂路', sub: '江岸 · 街头博物馆', kind: 'street',
    facade: { type: 'street', bays: 5, floors: 3, pat: 'brick' },
    form: '形制说明：沿街连续立面，以三层清水红砖老建筑为主，拱券窗、层间腰线、挑檐与底层雨棚并列，街口有路牌与路灯。示意性重绘，非测绘图纸，未改变层数、开间与拱窗关系。',
  },
  {
    id: 'bagong', name: '巴公房子', sub: '江岸 · 转角红砖老楼', kind: 'corner',
    facade: { type: 'corner', bays: 3, floors: 3, pat: 'arch' },
    form: '形制说明：转角三层红砖建筑，转角处为弧形塔楼式立面，立面以连续拱券窗、层间腰线与砖砌檐口为主。示意性重绘，非测绘图纸，未改变层数、转角位置与开间节奏。',
  },
  {
    id: 'jianghanguan', name: '江汉关', sub: '江岸 · 钟楼', kind: 'tower',
    facade: { type: 'tower', floors: 4, pat: 'clock' },
    form: '形制说明：古典主义钟楼，基座为柱式门廊与券门，中段为收分塔身，顶部为钟面、穹顶与塔冠。示意性重绘，非测绘图纸，未改变钟楼与基座的比例关系。',
  },
];

const CUSTOM_FORM = '通用街巷立绘：只使用老街街屋的通用构成（坡檐、拱窗、砖缝），不对应任何具体建筑、未改变任何建筑的层数与开间。示意性重绘，非测绘图纸。';

/* ============================== 基础小工具 ============================== */

const n = (v) => String(Math.round(v * 100) / 100);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT_SERIF = 'Songti SC, STSong, SimSun, Noto Serif CJK SC, serif';
const FONT_SANS = 'PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif';

/** 毫米 → 像素（按 dpi 四舍五入） */
export function mmToPx(mm, dpi = DPI) { return Math.round((Number(mm) / 25.4) * Number(dpi)); }

/** 单字宽度估算：中文 1em，西文 0.58em */
export function textW(s, fs) { return [...String(s ?? '')].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 1 : 0.58) * fs, 0); }
function fitFs(s, maxW, maxFs) { return Math.min(maxFs, maxW / Math.max(textW(s, 1), 0.01)); }

const txt = (x, y, s, o = {}) =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${n(o.fs || 3)}" font-family="${o.sans ? FONT_SANS : FONT_SERIF}" font-weight="${o.w || 400}" fill="${o.fill || '#000'}" text-anchor="${o.anchor || 'start'}"${o.ls ? ` letter-spacing="${n(o.ls)}"` : ''}${o.op != null ? ` opacity="${n(o.op)}"` : ''}${o.rot ? ` transform="rotate(${n(o.rot)} ${n(x)} ${n(y)})"` : ''}>${esc(s)}</text>`;

const rect = (x, y, w, h, o = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${o.rx ? ` rx="${n(o.rx)}"` : ''} fill="${o.fill || 'none'}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${n(o.sw || 0.25)}"` : ''}${o.op != null ? ` opacity="${n(o.op)}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.id ? ` id="${o.id}"` : ''}/>`;
const line = (x1, y1, x2, y2, stroke, sw, o = {}) =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${n(sw)}" stroke-linecap="${o.cap || 'butt'}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const circ = (cx, cy, r, o = {}) =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${o.fill || 'none'}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${n(o.sw || 0.25)}"` : ''}${o.op != null ? ` opacity="${n(o.op)}"` : ''}/>`;
const pth = (d, o = {}) =>
  `<path d="${d}" fill="${o.fill || 'none'}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${n(o.sw || 0.25)}"` : ''} stroke-linejoin="${o.join || 'round'}" stroke-linecap="${o.cap || 'round'}"${o.op != null ? ` opacity="${n(o.op)}"` : ''}/>`;

/** 拱窗轮廓：底边中心 (cx, yb)，宽 w，高 h，上端半圆 */
function archD(cx, yb, w, h) {
  const r = w / 2, x = cx - r, top = yb - h;
  return `M ${n(x)} ${n(yb)} L ${n(x)} ${n(top + r)} A ${n(r)} ${n(r)} 0 0 1 ${n(cx + r)} ${n(top + r)} L ${n(cx + r)} ${n(yb)} Z`;
}

/* ============================== 产品规格与尺寸 ============================== */

export function productOf(id) { return PRODUCTS.find((p) => p.id === id) || null; }
export function paletteOf(id) { return PALETTES.find((p) => p.id === id) || null; }

/** 单品规格：成品 mm、出血 mm、印刷尺寸（含出血）mm、@dpi 像素 */
export function productSpec(productId, dpi = DPI) {
  const p = productOf(productId);
  if (!p) return null;
  const d = Number(dpi);
  const bleed = p.bleedMm ?? BLEED_MM;
  const printW = p.wMm + bleed * 2, printH = p.hMm + bleed * 2;
  return {
    id: p.id, name: p.name, wMm: p.wMm, hMm: p.hMm, bleed,
    printW, printH, dpi: d,
    wPx: mmToPx(printW, d), hPx: mmToPx(printH, d),
    trimWpx: mmToPx(p.wMm, d), trimHpx: mmToPx(p.hMm, d),
    note: p.note,
  };
}

/* ============================== 主题 ============================== */

/** 输入主题 → 主题对象：3 个内置主题按名字或 id 命中；其余一律走「通用街巷」自定主题 */
export function resolveTheme(input) {
  const s = String(input ?? '').trim();
  const hit = THEMES.find((t) => t.id === s || t.name === s);
  if (hit) return { ...hit, form: hit.form, custom: false };
  return {
    id: 'custom', name: s, sub: '自定主题 · 通用街巷纹样', kind: 'custom',
    facade: { type: 'street', bays: 4, floors: 2, pat: 'brick' },
    form: CUSTOM_FORM, custom: true,
  };
}

/* ============================== 版次 A：立面线描 ============================== */

function artFacade(th, pal, spec, box) {
  const { base, lw, ia, gy, by0, bh } = box;
  const out = [];
  const fa = th.facade || { type: 'street', bays: 4, floors: 2 };
  // 地面双线
  out.push(line(ia.x, gy, ia.x + ia.w, gy, pal.ink, lw * 1.25));
  out.push(line(ia.x, gy + lw * 2.1, ia.x + ia.w, gy + lw * 2.1, pal.accent, lw * 0.7));

  if (fa.type === 'tower') {
    // 钟楼：基座 + 收分塔身 + 钟面 + 穹顶
    const bw = Math.min(ia.w * 0.62, bh * 1.05), bx = ia.x + (ia.w - bw) / 2;
    const baseH = bh * 0.36, shaftH = bh * 0.32, clockH = bh * 0.21, domeH = bh * 0.105;
    const yBase = gy - baseH, yShaft = yBase - shaftH, yClock = yShaft - clockH, yDome = yClock - domeH;
    // 台阶
    for (let i = 0; i < 3; i++) out.push(line(bx - bw * 0.05 + i * bw * 0.025, gy - i * lw * 1.6, bx + bw * 1.05 - i * bw * 0.025, gy - i * lw * 1.6, pal.ink, lw * 0.8));
    // 基座
    out.push(rect(bx, yBase, bw, baseH, { fill: pal.soft, stroke: pal.ink, sw: lw }));
    // 柱式：4 根壁柱
    for (let i = 0; i < 4; i++) {
      const cx = bx + bw * (0.14 + i * 0.24);
      out.push(line(cx, yBase + baseH * 0.16, cx, gy - baseH * 0.1, pal.ink, lw * 0.9));
      out.push(rect(cx - bw * 0.022, yBase + baseH * 0.1, bw * 0.044, baseH * 0.05, { fill: pal.ink }));
      out.push(rect(cx - bw * 0.022, gy - baseH * 0.12, bw * 0.044, baseH * 0.05, { fill: pal.ink }));
    }
    // 券门
    const dw = bw * 0.24, dh = baseH * 0.62;
    out.push(pth(archD(bx + bw / 2, gy - baseH * 0.06, dw, dh), { fill: pal.accent, stroke: pal.ink, sw: lw * 0.8, op: 0.9 }));
    out.push(pth(archD(bx + bw / 2, gy - baseH * 0.06, dw * 0.62, dh * 0.7), { fill: pal.paper, stroke: pal.ink, sw: lw * 0.5 }));
    // 基座檐口
    out.push(rect(bx - bw * 0.04, yBase - lw * 3, bw * 1.08, lw * 3, { fill: pal.ink }));
    // 塔身（收分）
    const sw2 = bw * 0.52, sx = bx + (bw - sw2) / 2;
    out.push(pth(`M ${n(sx)} ${n(yBase)} L ${n(sx + sw2 * 0.06)} ${n(yShaft)} L ${n(sx + sw2 * 0.94)} ${n(yShaft)} L ${n(sx + sw2)} ${n(yBase)} Z`, { fill: pal.paper, stroke: pal.ink, sw: lw }));
    for (let i = 0; i < 3; i++) {
      const cx = sx + sw2 * (0.24 + i * 0.26), w = sw2 * 0.13;
      out.push(pth(archD(cx, yBase - shaftH * 0.18, w, shaftH * 0.62), { fill: pal.accent2, stroke: pal.ink, sw: lw * 0.55, op: 0.85 }));
    }
    // 钟面层
    const cw = bw * 0.5, cx0 = bx + (bw - cw) / 2, cyc = (yShaft + yClock) / 2, cr = Math.min(cw, clockH) * 0.4;
    out.push(rect(cx0, yClock, cw, clockH, { fill: pal.paper, stroke: pal.ink, sw: lw }));
    out.push(circ(cx0 + cw / 2, cyc, cr, { fill: pal.paper, stroke: pal.accent, sw: lw * 1.8 }));
    out.push(circ(cx0 + cw / 2, cyc, cr * 0.84, { stroke: pal.ink, sw: lw * 0.45 }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r1 = cr * 0.64, r2 = cr * 0.82;
      out.push(line(cx0 + cw / 2 + Math.cos(a) * r1, cyc + Math.sin(a) * r1, cx0 + cw / 2 + Math.cos(a) * r2, cyc + Math.sin(a) * r2, pal.ink, lw * (i % 3 === 0 ? 0.9 : 0.45)));
    }
    out.push(line(cx0 + cw / 2, cyc, cx0 + cw / 2 + cr * 0.42, cyc - cr * 0.36, pal.ink, lw * 1.1));
    out.push(line(cx0 + cw / 2, cyc, cx0 + cw / 2 - cr * 0.12, cyc - cr * 0.6, pal.ink, lw * 0.8));
    out.push(circ(cx0 + cw / 2, cyc, cr * 0.07, { fill: pal.accent }));
    // 穹顶 + 塔冠
    const dcx = bx + bw / 2, dr = cw * 0.42;
    out.push(pth(`M ${n(dcx - dr)} ${n(yClock)} Q ${n(dcx - dr * 0.85)} ${n(yDome + domeH * 0.12)} ${n(dcx)} ${n(yDome)} Q ${n(dcx + dr * 0.85)} ${n(yDome + domeH * 0.12)} ${n(dcx + dr)} ${n(yClock)} Z`, { fill: pal.accent, stroke: pal.ink, sw: lw, op: 0.92 }));
    out.push(line(dcx, yDome, dcx, yDome - domeH * 0.34, pal.ink, lw * 1.1));
    out.push(circ(dcx, yDome - domeH * 0.38, lw * 1.5, { fill: pal.accent }));
    // 两侧小尖塔
    for (const s of [-1, 1]) {
      const px = dcx + s * cw * 0.44;
      out.push(pth(`M ${n(px - cw * 0.07)} ${n(yClock)} L ${n(px)} ${n(yDome + domeH * 0.42)} L ${n(px + cw * 0.07)} ${n(yClock)} Z`, { fill: pal.paper, stroke: pal.ink, sw: lw * 0.7 }));
    }
    return out.join('');
  }

  if (fa.type === 'corner') {
    // 转角红砖楼：左侧弧形塔楼 + 右侧主体，三层连续拱窗
    const bx = ia.x + ia.w * 0.08, bw = ia.w * 0.84;
    const towerW = bw * 0.3, towerX = bx;
    const mainX = towerX + towerW * 0.86, mainW = bx + bw - mainX;
    const floorH = (bh * 0.9) / 3;
    const mainTop = gy - bh * 0.84;
    // 主体（红砖填充）
    out.push(rect(mainX, mainTop, mainW, gy - mainTop, { fill: pal.accent, stroke: pal.ink, sw: lw * 1.1, op: 0.9 }));
    // 檐口 + 齿饰
    out.push(rect(mainX - bw * 0.02, mainTop - lw * 3.2, mainW + bw * 0.04, lw * 3.2, { fill: pal.ink }));
    out.push(rect(mainX - bw * 0.012, mainTop - lw * 5.6, mainW + bw * 0.024, lw * 1.4, { fill: pal.ink, op: 0.75 }));
    for (let i = 0; i < 14; i++) {
      const dx = mainX + mainW * (0.04 + i * 0.069);
      out.push(rect(dx, mainTop + lw * 0.6, mainW * 0.022, lw * 1.4, { fill: pal.ink, op: 0.6 }));
    }
    // 层间腰线
    for (let f = 1; f < 3; f++) {
      const y = mainTop + floorH * f;
      out.push(line(mainX, y, mainX + mainW, y, pal.ink, lw * 0.9));
      out.push(line(mainX, y + lw * 1.5, mainX + mainW, y + lw * 1.5, pal.ink, lw * 0.4));
    }
    // 主体窗：每层 3 开间拱窗，底层为券廊
    const bays = 3, bayW = mainW / bays;
    for (let f = 0; f < 3; f++) {
      const yb = mainTop + floorH * (f + 1) - floorH * 0.14;
      for (let b = 0; b < bays; b++) {
        const cx = mainX + bayW * (b + 0.5);
        if (f === 2) {
          const w = bayW * 0.5, h = floorH * 0.62;
          out.push(pth(archD(cx, gy - floorH * 0.06, w, h), { fill: pal.paper, stroke: pal.ink, sw: lw * 0.8 }));
          out.push(line(cx, gy - floorH * 0.06, cx, gy - floorH * 0.06 - h, pal.ink, lw * 0.4));
        } else {
          const w = bayW * 0.42, h = floorH * 0.6;
          const lit = (f + b) % 4 === 0;
          out.push(pth(archD(cx, yb, w, h), { fill: lit ? pal.accent2 : pal.paper, stroke: pal.ink, sw: lw * 0.8 }));
          out.push(line(cx, yb, cx, yb - h, pal.ink, lw * 0.4));
          out.push(line(cx - w / 2, yb - h * 0.42, cx + w / 2, yb - h * 0.42, pal.ink, lw * 0.4));
          // 窗台
          out.push(rect(cx - w * 0.62, yb + lw * 0.4, w * 1.24, lw * 1.1, { fill: pal.ink, op: 0.85 }));
        }
      }
    }
    // 转角塔楼：拱顶帽 + 三层拱窗 + 竖向砖缝
    const tw = towerW, ty = gy - bh * 0.98, capR = tw / 2;
    out.push(rect(towerX, ty, tw, gy - ty, { fill: pal.accent, stroke: pal.ink, sw: lw * 1.1, op: 0.96 }));
    out.push(rect(towerX - lw * 0.8, ty - lw * 3, tw + lw * 1.6, lw * 3, { fill: pal.ink }));
    out.push(rect(towerX + tw * 0.2, ty - lw * 5.2, tw * 0.6, lw * 2.2, { fill: pal.ink, op: 0.8 }));
    out.push(line(towerX + capR, ty, towerX + capR, ty - lw * 4, pal.ink, lw * 1.1));
    out.push(circ(towerX + capR, ty - lw * 5, lw * 1.5, { fill: pal.accent }));
    for (let f = 0; f < 3; f++) {
      const cyb = gy - floorH * f - floorH * 0.14;
      const w = tw * 0.4, h = floorH * 0.56;
      const lit = f === 1;
      out.push(pth(archD(towerX + tw / 2, cyb, w, h), { fill: lit ? pal.accent2 : pal.paper, stroke: pal.ink, sw: lw * 0.8 }));
      out.push(line(towerX + tw / 2, cyb, towerX + tw / 2, cyb - h, pal.ink, lw * 0.4));
      out.push(line(towerX + tw / 2 - w / 2, cyb - h * 0.42, towerX + tw / 2 + w / 2, cyb - h * 0.42, pal.ink, lw * 0.4));
      if (f < 2) out.push(line(towerX, cyb + floorH * 0.14, towerX + tw, cyb + floorH * 0.14, pal.ink, lw * 0.6));
    }
    // 底层台阶
    out.push(rect(bx - bw * 0.03, gy, bw * 1.06, lw * 1.8, { fill: pal.ink, op: 0.85 }));
    return out.join('');
  }

  // 街屋立面（黎黄陂路 / 自定主题）
  const bays = fa.bays || 4, floors = fa.floors || 3;
  const bx = ia.x + ia.w * 0.05, bw = ia.w * 0.9, bwid = bw / bays;
  const hs = [0.84, 0.7, 0.92, 0.78, 0.86, 0.74];
  const hMax = Math.max(...Array.from({ length: bays }, (_, i) => hs[i % hs.length]));
  const fit = Math.min(1, (0.86 * bh) / (bh * hMax));
  for (let i = 0; i < bays; i++) {
    const x = bx + i * bwid, top = gy - bh * hs[i % hs.length] * fit;
    const h = gy - top;
    out.push(rect(x, top, bwid, h, { fill: i % 2 === 0 ? pal.soft : pal.paper, stroke: pal.ink, sw: lw * 1.05, op: i % 2 === 0 ? 0.9 : 1 }));
    // 檐口
    out.push(rect(x - lw * 0.6, top - lw * 2.6, bwid + lw * 1.2, lw * 2.6, { fill: pal.ink }));
    // 层间线
    const fh = h / floors;
    for (let f = 1; f < floors; f++) out.push(line(x, top + fh * f, x + bwid, top + fh * f, pal.ink, lw * 0.55));
    // 窗：每层两扇拱窗
    for (let f = 0; f < floors; f++) {
      const yb = top + fh * (f + 1) - fh * 0.16;
      for (let k = 0; k < 2; k++) {
        const cx = x + bwid * (0.3 + k * 0.4);
        const w = bwid * 0.22, hh = fh * (f === floors - 1 ? 0.66 : 0.58);
        const lit = (i + f + k) % 5 === 0;
        if (f === floors - 1) {
          // 底层：券门 / 橱窗
          const big = k === 0;
          out.push(pth(archD(cx, gy - fh * 0.06, big ? bwid * 0.28 : bwid * 0.3, big ? fh * 0.74 : fh * 0.52), { fill: big ? pal.accent : pal.paper, stroke: pal.ink, sw: lw * 0.75, op: big ? 0.88 : 1 }));
        } else {
          out.push(pth(archD(cx, yb, w, hh), { fill: lit ? pal.accent2 : pal.paper, stroke: pal.ink, sw: lw * 0.75 }));
          out.push(line(cx, yb, cx, yb - hh, pal.ink, lw * 0.35));
          out.push(rect(cx - w * 0.62, yb + lw * 0.35, w * 1.24, lw * 0.9, { fill: pal.ink, op: 0.8 }));
        }
      }
    }
  }
  // 路灯（最左前）与路牌（右前）
  const lx = ia.x + ia.w * 0.02;
  out.push(line(lx, gy, lx, gy - bh * 0.66, pal.ink, lw * 1.3));
  out.push(circ(lx, gy - bh * 0.68, lw * 3.2, { fill: pal.paper, stroke: pal.accent, sw: lw * 1.1 }));
  out.push(circ(lx, gy - bh * 0.68, lw * 1.1, { fill: pal.accent }));
  const nm = th.name;
  if (nm.length <= 5) {
    const fs = base * 0.052, pw = fs * 1.5, ph = fs * 1.34 * nm.length + fs * 0.4;
    const px = ia.x + ia.w - pw * 1.05, py = gy - bh * 0.52 - ph;
    out.push(line(px + pw / 2, gy, px + pw / 2, gy - bh * 0.52, pal.ink, lw * 1.1));
    out.push(rect(px, py, pw, ph, { fill: pal.accent2, stroke: pal.ink, sw: lw * 0.8, rx: pw * 0.08 }));
    [...nm].forEach((ch, idx) => out.push(txt(px + pw / 2, py + fs * 1.18 + idx * fs * 1.3, ch, { fs, w: 700, fill: pal.paper, anchor: 'middle' })));
  }
  return out.join('');
}

/* ============================== 版次 B：街巷纹样 ============================== */

function artPattern(th, pal, spec, box) {
  const { base, lw } = box;
  const { printW, printH } = spec;
  const motif = (th.facade && th.facade.pat) || 'brick';
  const tile = base * 0.2;
  const out = [];
  out.push(`<g id="pattern-field">`);
  // 满版铺到出血边外，保证出血区连续
  const cols = Math.ceil(printW / tile) + 1, rows = Math.ceil(printH / tile) + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ox = (motif === 'brick' && r % 2) ? tile * 0.5 : 0;
      const x = c * tile + ox, y = r * tile;
      const cx = x + tile / 2, cy = y + tile / 2;
      if (motif === 'arch') {
        const w = tile * 0.52, h = tile * 0.66;
        out.push(pth(archD(cx, y + tile * 0.84, w, h), { stroke: pal.accent, sw: lw * 1.5 }));
        out.push(pth(archD(cx, y + tile * 0.84, w * 0.54, h * 0.62), { stroke: pal.ink, sw: lw * 0.6 }));
        out.push(line(cx, y + tile * 0.84, cx, y + tile * 0.84 - h, pal.ink, lw * 0.5));
        out.push(circ(x, y, lw * 1.4, { fill: pal.accent2 }));
      } else if (motif === 'clock') {
        const R = tile * 0.34;
        out.push(circ(cx, cy, R, { fill: (r + c) % 3 === 0 ? pal.soft : 'none', stroke: pal.accent, sw: lw * 1.4 }));
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2, r1 = R * 0.66, r2 = R * 0.84;
          out.push(line(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, cx + Math.cos(a) * r2, cy + Math.sin(a) * r2, pal.ink, lw * (i % 3 === 0 ? 0.8 : 0.4)));
        }
        out.push(line(cx, cy, cx + R * 0.4, cy - R * 0.34, pal.ink, lw * 0.9));
        out.push(circ(cx, cy, lw * 0.9, { fill: pal.accent }));
      } else {
        // brick：错缝砖 + 菱形点缀
        const bw2 = tile * 0.92, bh2 = tile * 0.38;
        for (let k = 0; k < 2; k++) {
          const yy = y + tile * 0.08 + k * tile * 0.46, off = (k % 2) ? tile * 0.46 : 0;
          out.push(rect(x + off, yy, bw2, bh2, { fill: (r + c + k) % 4 === 0 ? pal.soft : 'none', stroke: pal.accent, sw: lw * 1.3 }));
        }
        out.push(pth(`M ${n(cx)} ${n(cy - tile * 0.09)} L ${n(cx + tile * 0.09)} ${n(cy)} L ${n(cx)} ${n(cy + tile * 0.09)} L ${n(cx - tile * 0.09)} ${n(cy)} Z`, { fill: pal.accent2 }));
      }
    }
  }
  out.push(`</g>`);
  // 中央名牌：纸色横带 + 主题名 + 版次
  out.push(rect(0, printH - base * 0.085, printW, base * 0.085, { fill: pal.paper, op: 1 }));
  const bandH = tile * 0.66, by = printH / 2 - bandH / 2;
  out.push(rect(0, by, printW, bandH, { fill: pal.paper }));
  out.push(line(0, by, printW, by, pal.accent, lw * 2));
  out.push(line(0, by + bandH, printW, by + bandH, pal.accent, lw * 2));
  out.push(line(0, by + lw * 4, printW, by + lw * 4, pal.ink, lw * 0.5));
  out.push(line(0, by + bandH - lw * 4, printW, by + bandH - lw * 4, pal.ink, lw * 0.5));
  const nm = th.name, fs = fitFs(nm, printW * 0.62, bandH * 0.5);
  out.push(txt(printW / 2, by + bandH / 2 + fs * 0.34, nm, { fs, w: 700, fill: pal.ink, anchor: 'middle', ls: fs * 0.08 }));
  const sm = Math.max(fs * 0.24, base * 0.022);
  out.push(txt(printW * 0.06, by + bandH / 2 + sm * 0.35, '江岸老街', { fs: sm, fill: pal.accent, ls: sm * 0.25 }));
  out.push(txt(printW * 0.94, by + bandH / 2 + sm * 0.35, '纹样', { fs: sm, fill: pal.accent, anchor: 'end', ls: sm * 0.25 }));
  return out.join('');
}

/* ============================== 版次 C：印记徽章 ============================== */

function artSeal(th, pal, spec, box) {
  const { base, lw, ia } = box;
  const { wMm, hMm } = spec;
  const port = hMm >= wMm;
  const out = [];
  const { cx, cy, R } = box;
  const nm = th.name;
  // 大字水印
  out.push(txt(cx, cy + R * 0.55, nm[0], { fs: R * 1.7, w: 700, fill: pal.ink, anchor: 'middle', op: 0.07 }));
  // 双线边框
  const inset = base * 0.055;
  out.push(rect(inset, inset, wMm - inset * 2, hMm - inset * 2, { stroke: pal.accent, sw: lw * 1.6 }));
  out.push(rect(inset + lw * 4, inset + lw * 4, wMm - inset * 2 - lw * 8, hMm - inset * 2 - lw * 8, { stroke: pal.ink, sw: lw * 0.55 }));
  // 圆章双环
  out.push(circ(cx, cy, R, { stroke: pal.accent, sw: lw * 2.6 }));
  out.push(circ(cx, cy, R * 0.9, { stroke: pal.ink, sw: lw * 0.7 }));
  out.push(circ(cx, cy, R * 0.84, { stroke: pal.ink, sw: lw * 0.4 }));
  // 环上圆点 16 颗
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    out.push(circ(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95, lw * (i % 2 ? 0.9 : 1.5), { fill: i % 2 ? pal.accent2 : pal.accent }));
  }
  // 章内：上「江岸老街」、中主题名、下副题
  const topFs = Math.min(R * 0.16, base * 0.05);
  out.push(txt(cx, cy - R * 0.46, '江岸老街', { fs: topFs, fill: pal.accent, anchor: 'middle', ls: topFs * 0.42 }));
  out.push(line(cx - R * 0.32, cy - R * 0.34, cx + R * 0.32, cy - R * 0.34, pal.ink, lw * 0.5));
  const nameFs = fitFs(nm, R * 1.16, R * 0.42);
  out.push(txt(cx, cy + nameFs * 0.34, nm, { fs: nameFs, w: 700, fill: pal.ink, anchor: 'middle', ls: nameFs * 0.06 }));
  const subFs = Math.min(R * 0.13, base * 0.04);
  out.push(txt(cx, cy + R * 0.56, port ? '文创印记' : '文 创 印 记', { fs: subFs, fill: pal.ink, anchor: 'middle', ls: subFs * 0.3 }));
  out.push(line(cx - R * 0.32, cy + R * 0.4, cx + R * 0.32, cy + R * 0.4, pal.ink, lw * 0.5));
  // 方印（右下压圆边）
  if (nm.length >= 2) {
    const ss = base * 0.13, sx = cx + R * 0.62, sy = cy + R * 0.5;
    out.push(`<g transform="rotate(-7 ${n(sx + ss / 2)} ${n(sy + ss / 2)})">`);
    out.push(rect(sx, sy, ss, ss, { fill: pal.accent, rx: ss * 0.06 }));
    out.push(rect(sx + ss * 0.09, sy + ss * 0.09, ss * 0.82, ss * 0.82, { stroke: pal.paper, sw: lw * 0.55 }));
    const cfs = ss * 0.36;
    out.push(txt(sx + ss / 2, sy + ss * 0.46, nm[0], { fs: cfs, w: 700, fill: pal.paper, anchor: 'middle' }));
    out.push(txt(sx + ss / 2, sy + ss * 0.86, nm[1], { fs: cfs, w: 700, fill: pal.paper, anchor: 'middle' }));
    out.push(`</g>`);
  }
  // 弧线装饰：章内上下各一道弧
  out.push(pth(`M ${n(cx - R * 0.58)} ${n(cy - R * 0.2)} Q ${n(cx)} ${n(cy - R * 0.42)} ${n(cx + R * 0.58)} ${n(cy - R * 0.2)}`, { stroke: pal.accent2, sw: lw * 1.2 }));
  out.push(pth(`M ${n(cx - R * 0.5)} ${n(cy + R * 0.06)} Q ${n(cx)} ${n(cy + R * 0.18)} ${n(cx + R * 0.5)} ${n(cy + R * 0.06)}`, { stroke: pal.accent2, sw: lw * 0.8 }));
  // 环内四角小星点
  for (const [dx, dy] of [[-0.52, -0.52], [0.52, -0.52]]) {
    out.push(circ(cx + dx * R, cy + dy * R, lw * 1.1, { fill: pal.accent2 }));
  }
  return out.join('');
}

/* ============================== 成品输出 ============================== */

/** 生成 SVG 成品：viewBox 单位 mm，width/height 为 @dpi 像素；guides=预览（成品线 + 出血淡层），marks=印刷稿（角线） */
export function renderPrint({ theme, editionId, product, palette, dpi = DPI, guides = false, marks = false }) {
  const th = typeof theme === 'string' ? resolveTheme(theme) : theme;
  const pal = typeof palette === 'string' ? paletteOf(palette) : palette;
  const prod = typeof product === 'string' ? productOf(product) : product;
  if (!th) throw new Error('主题不存在');
  if (!pal) throw new Error('配色不存在');
  if (!prod) throw new Error('产品不存在');
  const ed = EDITIONS.find((e) => e.id === editionId);
  if (!ed) throw new Error('版次不存在');
  const spec = productSpec(prod.id, dpi);
  const { printW, printH, wMm, hMm, bleed } = spec;
  const base = Math.min(wMm, hMm);
  const lw = base * 0.0052;
  const pad = base * 0.085;
  const port = hMm >= wMm;
  const x0 = bleed, y0 = bleed;
  const ia = { x: x0 + pad, y: y0 + pad, w: wMm - pad * 2, h: hMm - pad * 2 };

  const parts = [];
  parts.push(`<rect x="0" y="0" width="${n(printW)}" height="${n(printH)}" fill="${pal.paper}"/>`);

  const capTop = y0 + hMm - pad * 0.95;
  if (ed.id !== 'B') {
    // A / C：页眉（主题名 + 副题 + 细线）
    const nameFs = fitFs(th.name, ia.w * 0.74, ia.h * (port ? 0.13 : 0.2));
    const subFs = Math.max(nameFs * 0.3, base * 0.028);
    const hy = ia.y + nameFs * 0.94;
    parts.push(txt(ia.x, hy, th.name, { fs: nameFs, w: 700, fill: pal.ink, ls: nameFs * 0.05 }));
    parts.push(txt(ia.x + nameFs * 0.06, ia.y + nameFs * 1.32 + subFs * 0.62, th.sub, { fs: subFs, fill: pal.accent, ls: subFs * 0.14 }));
    const ruleY = ia.y + nameFs * 1.32 + subFs * 1.62;
    parts.push(line(ia.x, ruleY, ia.x + ia.w, ruleY, pal.ink, lw * 0.6));
    const top = ruleY + base * 0.05;
    if (ed.id === 'A') {
      const gy = capTop - base * 0.02;
      parts.push(artFacade(th, pal, spec, { base, lw, ia, gy, by0: top, bh: gy - top }));
    } else {
      const cy = (top + capTop) / 2, R = Math.min(ia.w * 0.45, (capTop - top) * 0.46);
      parts.push(artSeal(th, pal, spec, { base, lw, ia, cx: ia.x + ia.w / 2, cy, R }));
    }
  } else {
    parts.push(artPattern(th, pal, spec, { base, lw, ia }));
  }

  // 页脚小字（左下角）：江岸老街 · 主题 · 版次
  const capFs = Math.max(base * 0.021, 1.2);
  parts.push(txt(x0 + pad * 0.62, y0 + hMm - pad * 0.42, `江岸老街 · ${th.name} · 版次 ${ed.id} ${ed.name}`, { fs: capFs, fill: pal.ink, op: 0.82, ls: capFs * 0.06 }));

  // 「AI 生成」角标（成品图内右下角，永远画出）
  const bFs = Math.max(base * 0.03, 1.5);
  const bw = textW(AIGC_LABEL, bFs) + bFs * 0.9, bhh = bFs * 1.75;
  const bxx = x0 + wMm - pad * 0.62 - bw, byy = y0 + hMm - pad * 0.42 - bhh + bFs * 0.3;
  parts.push(`<g id="aigc-badge">`);
  parts.push(rect(bxx, byy, bw, bhh, { fill: pal.accent, rx: bhh * 0.18 }));
  parts.push(txt(bxx + bw / 2, byy + bFs * 1.18, AIGC_LABEL, { fs: bFs, w: 700, fill: pal.paper, anchor: 'middle', sans: true, ls: bFs * 0.04 }));
  parts.push(`</g>`);

  // 预览：出血淡层（成品线以外四边）
  let guideSvg = '';
  if (guides) {
    guideSvg += `<g id="bleed-tint" fill="${pal.ink}" opacity="0.09">` +
      `<rect x="0" y="0" width="${n(printW)}" height="${n(bleed)}"/><rect x="0" y="${n(printH - bleed)}" width="${n(printW)}" height="${n(bleed)}"/>` +
      `<rect x="0" y="0" width="${n(bleed)}" height="${n(printH)}"/><rect x="${n(printW - bleed)}" y="0" width="${n(bleed)}" height="${n(printH)}"/>` +
      `</g>`;
    guideSvg += `<rect id="trim-guide" x="${n(bleed)}" y="${n(bleed)}" width="${n(wMm)}" height="${n(hMm)}" fill="none" stroke="${pal.accent2}" stroke-width="${n(lw * 0.9)}" stroke-dasharray="${n(lw * 3)} ${n(lw * 2)}"/>`;
    guideSvg += txt(bleed + lw, bleed + capFs * 1.9, `成品线 ${wMm}×${hMm} mm · 外扩 ${bleed} mm 出血`, { fs: capFs * 0.92, fill: pal.accent2, sans: true, ls: capFs * 0.03 });
  }

  // 印刷稿：四角裁切线（画在出血区里，紧贴成品线）
  let markSvg = '';
  if (marks) {
    const L = Math.max(bleed * 0.62, 1.4);
    const g = [`<g id="crop-marks" stroke="#111111" stroke-width="${n(lw * 0.55)}" fill="none">`];
    for (const [px, py, sx, sy] of [[bleed, bleed, -1, -1], [printW - bleed, bleed, 1, -1], [bleed, printH - bleed, -1, 1], [printW - bleed, printH - bleed, 1, 1]]) {
      g.push(`<line x1="${n(px)}" y1="${n(py)}" x2="${n(px + sx * L)}" y2="${n(py)}"/>`);
      g.push(`<line x1="${n(px)}" y1="${n(py)}" x2="${n(px)}" y2="${n(py + sy * L)}"/>`);
    }
    g.push('</g>');
    markSvg = g.join('');
  }

  const meta = {
    aigc: true, label: AIGC_LABEL, generatedBy: '本地算法生成（SVG 矢量）',
    source: '自绘 / 公有领域形制参考（见素材来源表）', license: '自绘 · 仅用于本次打样',
    generatedAt: TODAY, theme: th.name, edition: ed.id, product: prod.id, dpi: spec.dpi,
    trimMm: [wMm, hMm], bleedMm: bleed, printMm: [printW, printH], px: [spec.wPx, spec.hPx],
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.wPx}" height="${spec.hPx}" viewBox="0 0 ${n(printW)} ${n(printH)}" data-dpi="${spec.dpi}" data-wmm="${n(printW)}" data-hmm="${n(printH)}" data-trim-w="${wMm}" data-trim-h="${hMm}" data-bleed="${bleed}" data-edition="${ed.id}" data-product="${prod.id}" data-theme="${esc(th.name)}">`
    + `<metadata id="aigc-meta">${JSON.stringify(meta).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</metadata>`
    + `<title>${esc(`${th.name} · 版次 ${ed.id} ${ed.name} · ${prod.name}（成品 ${wMm}×${hMm}mm + ${bleed}mm 出血 · ${spec.dpi}dpi · ${AIGC_LABEL}）`)}</title>`
    + parts.join('') + guideSvg + markSvg + `</svg>`;
  return { svg, spec: { ...spec, edition: ed.id, editionName: ed.name, theme: th.name, palette: pal.id, meta } };
}

/** 成品自检：尺寸、出血、像素、AI 标识、元数据、未内嵌外链 */
export function auditSvg(svg, spec, requireMarks = true) {
  const errs = [];
  if (!svg || !svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')) errs.push('不是标准 SVG');
  if (!svg.includes(`width="${spec.wPx}"`) || !svg.includes(`height="${spec.hPx}"`)) errs.push(`像素应为 ${spec.wPx}×${spec.hPx}`);
  if (!svg.includes(`viewBox="0 0 ${spec.printW} ${spec.printH}"`)) errs.push('viewBox 应为含出血的印刷尺寸（mm）');
  if (!svg.includes(`data-trim-w="${spec.wMm}"`) || !svg.includes(`data-trim-h="${spec.hMm}"`) || !svg.includes(`data-bleed="${spec.bleed}"`)) errs.push('成品尺寸 / 出血属性不全');
  if (!svg.includes(AIGC_LABEL)) errs.push('缺少「AI 生成」角标');
  if (!svg.includes('"aigc":true')) errs.push('元数据缺 aigc:true');
  if (/<image\b|href="https?:|data:image|@font-face/.test(svg)) errs.push('出现外链 / 位图 / 内嵌字体');
  if (requireMarks && !svg.includes('crop-marks')) errs.push('印刷稿缺裁切线');
  return { ok: errs.length === 0, errs };
}

/* ============================== 素材来源表 ============================== */

export function sourceRows(themeInput, extras = []) {
  const th = typeof themeInput === 'string' ? resolveTheme(themeInput) : themeInput;
  const custom = th.kind === 'custom';
  const rows = [
    {
      id: 's01', name: '建筑形制参考', what: custom ? '通用街巷立面构成（不对应具体建筑）' : `${th.name} 的立面构成（层数、开间、拱窗、檐口、转角）`,
      from: custom ? '自绘 · 通用几何构成' : '公开出版文字描述（地方志公开条目）与公开的公有领域历史影像',
      license: custom ? '自绘' : '公有领域', note: th.form, usedBy: ['A', 'C'],
    },
    { id: 's02', name: '砖缝与拱窗纹样', what: '红砖错缝砌法、拱券窗格、钟面刻度', from: '自绘 · 通用几何构成', license: '自绘', note: '不取自任何特定建筑的装饰构件图样', usedBy: ['B'] },
    { id: 's03', name: '印记与版式', what: '圆章、方印、字号层级、页眉页脚', from: '自绘 · 本工具版式', license: '自绘', note: '文字用系统自带宋体渲染，不内嵌任何字体文件', usedBy: ['A', 'B', 'C'] },
    { id: 's04', name: '配色', what: '砖红 / 青瓦 / 米白 / 墨 四套色板', from: '自定色板', license: '自绘', note: '色值写在 code/lib/studio.mjs 顶部，可改', usedBy: ['A', 'B', 'C'] },
    { id: 's05', name: '图案生成', what: '3 套版次的矢量图案（立面线描 / 街巷纹样 / 印记徽章）', from: '本工具本地算法生成（非外部图库、非外部模型）', license: 'AI 生成', note: '图上角标、页面说明、导出元数据三处均标「AI 生成」', usedBy: ['A', 'B', 'C'] },
  ];
  const seen = new Set(rows.map((r) => r.id));
  rows.forEach((r) => { if (!custom) r.usedBy = ['A', 'B', 'C']; });
  for (const e of extras || []) {
    if (seen.has(e.id)) continue;
    rows.push({ ...e, usedBy: ['A', 'B', 'C'] });
  }
  return rows;
}

/** 校验一条素材登记（页面「登记素材」用） */
export function checkSource(row) {
  const r = row && typeof row === 'object' ? row : {};
  const name = String(r.name ?? '').trim();
  const from = String(r.from ?? '').trim();
  const license = String(r.license ?? '').trim();
  const what = String(r.what ?? '').trim();
  if (!name) return { status: 400, error: '素材名不能空。' };
  if (name.length > 30) return { status: 400, error: '素材名最多 30 个字。' };
  if (!from) return { status: 400, error: '出处不能空：没有出处就不能证明是自有或公有领域。' };
  if (from.length > 80) return { status: 400, error: '出处最多 80 个字。' };
  if (/https?:\/\/|www\./i.test(from)) return { status: 400, error: '只收自有 / 自绘 / 公有领域素材，不收网址链接。' };
  if (!ALLOWED_LICENSES.includes(license)) return { status: 400, error: '许可只能选：' + ALLOWED_LICENSES.join(' / ') + '。' };
  if (what.length > 60) return { status: 400, error: '说明最多 60 个字。' };
  return { ok: true, row: { name, what: what || '自备素材', from, license, note: '页面登记，随项目保存', custom: true } };
}

/** 来源表体检：每行有出处与许可，三版都有来源，许可在白名单内 */
export function auditSources(rows) {
  const errs = [];
  if (!Array.isArray(rows) || rows.length < 5) errs.push('来源表不足 5 行');
  const ids = new Set();
  for (const r of rows || []) {
    if (!r.id || ids.has(r.id)) errs.push('编号缺失或重复：' + r.id);
    ids.add(r.id);
    if (!r.name || !r.from || !r.license) errs.push((r.id || '?') + ' 出处 / 许可不全');
    if (!ALLOWED_LICENSES.includes(r.license)) errs.push((r.id || '?') + ' 许可不在白名单');
    if (/https?:\/\/|www\./i.test(String(r.from || ''))) errs.push((r.id || '?') + ' 出处处带了网址');
  }
  for (const e of ['A', 'B', 'C']) if (!(rows || []).some((r) => (r.usedBy || []).includes(e))) errs.push('版次 ' + e + ' 没有来源');
  return { ok: errs.length === 0, errs };
}

/** 种子：默认主题巴公房子，明信片，砖红墨线，两条批注 */
export function seed() {
  return {
    v: 1, seed: 20261222,
    theme: '巴公房子', product: 'postcard', palette: 'brick', edition: 'A', rev: 1,
    notes: [
      { id: 'n001', edition: 'A', text: '转角塔楼三层要齐，拱窗个数对着公开照片再数一遍', at: '2026-12-18T09:10:00+08:00', rev: 1, by: '店主本人' },
      { id: 'n002', edition: 'B', text: '砖纹铺到明信片上会不会太密？先留一版看打样', at: '2026-12-18T09:22:00+08:00', rev: 1, by: '店主本人' },
      { id: 'n003', edition: 'C', text: '圆章外环做粗一点，冰箱贴上才看得清', at: '2026-12-18T09:31:00+08:00', rev: 1, by: '店主本人' },
    ],
    decision: null, exports: [], seq: 0, nseq: 3, extras: [], log: [],
    createdAt: new Date().toISOString(),
  };
}