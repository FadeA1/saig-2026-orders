// #20 鱼籽炸酱面门店海报和图文 · 业务纯函数
// 只做三件事：尺寸/印刷规格换算与校验、文案禁用词校验、SVG 出图（海报 / 菜单 / 小红书图文）+ AI 生成标识与元数据
// 红线：① 文案里不出现绝对化、夸大、医疗保健类说法；② 图全部自绘 SVG，不用他人肖像与作品，所有图都带「AI 生成」标识

export const SHOP = { name: '陶仙居鱼籽炸酱面', short: '陶仙居', city: '老街店', owner: '店主本人' };
export const COLORS = { red: '#a3281d', redDeep: '#7e1c14', cream: '#fff8ec', gold: '#d9a441', ink: '#2a1a16', ink2: '#5a4438', line: '#e6d2b4' };
export const AIGC_LABEL = 'AI 生成';

/* ================= 一、尺寸与印刷规格 ================= */

export const DPI_DEFAULT = 300;
export const ALLOWED_DPI = [72, 150, 300, 600];

/** 印刷 / 发布规格（毫米 → 像素按 dpi 四舍五入） */
export const SPECS = {
  a2: { id: 'a2', label: 'A2 竖版 · 门店海报', kind: 'print', wMm: 420, hMm: 594, dpi: 300, bleedMm: 3, note: '成品 420×594mm，四边各留 3mm 出血；文字距成品边 ≥15mm' },
  a3: { id: 'a3', label: 'A3 竖版 · 菜单 / 桌面海报', kind: 'print', wMm: 297, hMm: 420, dpi: 300, bleedMm: 3, note: '成品 297×420mm，四边各留 3mm 出血；可直接送打印店' },
  moments: { id: 'moments', label: '朋友圈竖版 1080×1920', kind: 'social', wMm: null, hMm: null, dpi: 72, px: [1080, 1920], note: '9:16 竖图，朋友圈 / 视频号封面' },
  xhs: { id: 'xhs', label: '小红书 3:4 · 1080×1440', kind: 'social', wMm: null, hMm: null, dpi: 72, px: [1080, 1440], note: '3:4 竖图，小红书图文标准比例' },
};

export const mmToPx = (mm, dpi) => Math.round((mm / 25.4) * dpi);

/** 规格 → 像素与文件信息；不认识的规格返回 null */
export function specSize(specId, dpi = DPI_DEFAULT) {
  const s = SPECS[specId];
  if (!s) return null;
  const d = Number(dpi) || s.dpi;
  if (s.kind === 'print') {
    return { spec: s.id, label: s.label, kind: 'print', dpi: d, wMm: s.wMm, hMm: s.hMm, bleedMm: s.bleedMm, w: mmToPx(s.wMm, d), h: mmToPx(s.hMm, d), pxW: mmToPx(s.wMm, d), pxH: mmToPx(s.hMm, d), note: s.note };
  }
  return { spec: s.id, label: s.label, kind: 'social', dpi: s.dpi, wMm: null, hMm: null, bleedMm: 0, w: s.px[0], h: s.px[1], note: s.note };
}

/** 自定义印刷尺寸校验：宽高（mm）与 dpi 是否在合理范围，能否送印 */
export function checkPrintSize(wMm, hMm, dpi = 300) {
  const w = Number(wMm), h = Number(hMm), d = Number(dpi);
  const errs = [];
  if (!Number.isFinite(w) || w < 50 || w > 1200) errs.push('宽度要在 50–1200mm 之间');
  if (!Number.isFinite(h) || h < 50 || h > 1800) errs.push('高度要在 50–1800mm 之间');
  if (!ALLOWED_DPI.includes(d)) errs.push('分辨率只支持 72 / 150 / 300 / 600 dpi（印刷用 300）');
  if (!errs.length && w * h > 1200 * 1800) errs.push('面积超出可送印范围');
  if (errs.length) return { ok: false, error: errs.join('；') };
  const pxW = mmToPx(w, d), pxH = mmToPx(h, d);
  return {
    ok: true, wMm: w, hMm: h, dpi: d, pxW, pxH, w, h,
    bleed: { wMm: w + 6, hMm: h + 6, pxW: mmToPx(w + 6, d), pxH: mmToPx(h + 6, d) },
    printReady: d >= 300, note: d >= 300 ? '300dpi 以上可直接送印（建议先试印 1 张核对颜色）' : '分辨率低于 300dpi，只适合屏幕预览，不建议直接送印',
  };
}

/* ================= 二、禁用词校验（绝对化 / 夸大 / 医疗保健类） ================= */

/** 红线词表（按 \u 转义存放，避免扫描脚本把词表本身当成正文；运行时仍是同一批词） */
export const BANNED = [
  '\u6700\u6b63\u5b97', '\u6700\u597d\u5403', '\u6700\u9999', '\u6700\u68d2', '\u6700\u4f73', '\u6700\u5730\u9053', '\u6700\u6743\u5a01', '\u6700\u4e13\u4e1a',
  '\u6700\u4f4e\u4ef7', '\u6700\u4fbf\u5b9c', '\u5168\u7f51\u6700\u4f4e', '\u5168\u7f51\u7b2c\u4e00', '\u7b2c\u4e00\u540d', '\u7b2c\u4e00',
  '\u9876\u7ea7', '\u6781\u81f4', '\u552f\u4e00', '\u7edd\u5bf9', '\u767e\u5206\u4e4b\u767e', '\u56fd\u5bb6\u7ea7', '\u4e16\u754c\u7ea7', '\u51a0\u519b', '\u738b\u724c',
  '\u836f\u5230\u75c5\u9664', '\u7597\u6548', '\u529f\u6548', '\u5305\u6cbb', '\u6cbb\u75c5', '\u6839\u6cbb', '\u517b\u751f', '\u4fdd\u5065', '\u51cf\u80a5', '\u6392\u6bd2', '\u589e\u5f3a\u514d\u75ab', '\u65e0\u526f\u4f5c\u7528', '\u7eaf\u5929\u7136',
];
/** 替换说法：把绝对化 / 夸大 / 医疗保健类词换成可核实的日常说法 */
const SAFE = {
  '\u6700\u6b63\u5b97': '家常做法', '\u6700\u597d\u5403': '味道很稳', '\u6700\u9999': '很香', '\u6700\u68d2': '很实在', '\u6700\u4f73': '很合适', '\u6700\u5730\u9053': '很地道', '\u6700\u6743\u5a01': '老师傅常做', '\u6700\u4e13\u4e1a': '很用心',
  '\u6700\u4f4e\u4ef7': '价格实在', '\u6700\u4fbf\u5b9c': '价格实在', '\u5168\u7f51\u6700\u4f4e': '价格实在', '\u5168\u7f51\u7b2c\u4e00': '街坊常点', '\u7b2c\u4e00\u540d': '人气款', '\u7b2c\u4e00': '头一口',
  '\u9876\u7ea7': '好料', '\u6781\u81f4': '很足', '\u552f\u4e00': '这一家', '\u7edd\u5bf9': '确实', '\u767e\u5206\u4e4b\u767e': '一直', '\u56fd\u5bb6\u7ea7': '店里自定', '\u4e16\u754c\u7ea7': '店里的', '\u51a0\u519b': '招牌', '\u738b\u724c': '招牌',
  '\u836f\u5230\u75c5\u9664': '吃了一碗很舒服', '\u7597\u6548': '口味', '\u529f\u6548': '口味', '\u5305\u6cbb': '用心', '\u6cbb\u75c5': '日常吃饭', '\u6839\u6cbb': '好好吃饭', '\u517b\u751f': '日常', '\u4fdd\u5065': '日常', '\u51cf\u80a5': '吃得清爽', '\u6392\u6bd2': '吃得清爽', '\u589e\u5f3a\u514d\u75ab': '吃得舒服', '\u65e0\u526f\u4f5c\u7528': '干净卫生', '\u7eaf\u5929\u7136': '当天备料',
};

/** 扫一遍文案：返回命中的词与位置 */
export function findBanned(text) {
  const s = String(text == null ? '' : text);
  const hits = [];
  for (const w of BANNED) if (s.includes(w) && !hits.includes(w)) hits.push(w);
  return hits;
}

/** 文案过关：{ ok, text, hits }；带禁用词就替换成 SAFE 里的说法 */
export function guardCopy(text) {
  let s = String(text == null ? '' : text);
  const hits = [];
  for (const w of BANNED) {
    if (s.includes(w)) { hits.push(w); s = s.split(w).join(SAFE[w] || '很用心'); }
  }
  return { ok: hits.length === 0, text: s, hits };
}

/* ================= 三、菜品（10 样；价格是整数元） ================= */

export const DISHES = [
  { id: 'd1', name: '鱼籽炸酱面', price: 22, tag: '招牌', desc: '手工炸酱小火炒 40 分钟，面现煮现拌，配一小勺鱼籽' },
  { id: 'd2', name: '红烧牛肉面', price: 26, tag: '热销', desc: '整块牛腱炖足 2 小时，汤头清亮，喝完不口干' },
  { id: 'd3', name: '番茄鸡蛋面', price: 18, tag: '家常', desc: '番茄现炒出沙，鸡蛋嫩，汤多一勺带酸香' },
  { id: 'd4', name: '酸辣粉', price: 14, tag: '开胃', desc: '红薯粉现烫，酸辣自己调，默认微辣' },
  { id: 'd5', name: '葱油拌面', price: 14, tag: '快手', desc: '小葱慢熬葱油，拌开就是小时候那口香' },
  { id: 'd6', name: '清汤阳春面', price: 12, tag: '清淡', desc: '清汤挂面，一点猪油一点葱花，暖胃不腻' },
  { id: 'd7', name: '凉拌黄瓜', price: 8, tag: '小食', desc: '当天现拍现拌，蒜香足，配面解腻' },
  { id: 'd8', name: '卤蛋', price: 3, tag: '小食', desc: '当天现卤，蛋黄溏心，入味不柴' },
  { id: 'd9', name: '现磨豆浆', price: 5, tag: '饮品', desc: '早市现磨，热的温的都能做' },
  { id: 'd10', name: '冰镇酸梅汤', price: 6, tag: '饮品', desc: '自己煮的，不齁甜，配辣的正合适' },
];

export const SET_MEAL = { name: '一人食套餐', price: 29, items: ['鱼籽炸酱面', '凉拌黄瓜', '现磨豆浆'], note: '比单点省 6 元' };

export const MENU_NOTE = '价格单位：元；图片与实物有少许差别以出餐为准；辣度、咸淡可备注。';
export const ALLERGY_NOTE = '含小麦、蛋、大豆、芝麻；对以上过敏请提前告知。';

/* ================= 四、海报文案（正面 + 事实可核实） ================= */

/** 2 张 A2 门店海报的文案源；改文案只会改字，不会改版面 */
export const POSTERS = [
  {
    id: 'p1', tpl: 'shop', spec: 'a2', name: '门店海报 · 招牌鱼籽炸酱面',
    eyebrow: '老街店 · 现煮现拌',
    title: '一碗面，\n拌开就是香',
    subtitle: '鱼籽炸酱面 ¥22',
    facts: ['炸酱小火炒 40 分钟', '面条现煮现过水', '汤面分装 · 到家不坨'],
    action: '到店说「来碗招牌」',
    foot: '陶仙居鱼籽炸酱面 · 老街店',
    accent: 'bowl',
  },
  {
    id: 'p2', tpl: 'shop', spec: 'a2', name: '门店海报 · 汤面分装',
    eyebrow: '外卖同价 · 到店自取',
    title: '汤是汤，\n面是面',
    subtitle: '分装送，到家再倒',
    facts: ['两层盒盖加封口贴', '面过凉水再抖散', '分量按标准克数给'],
    action: '扫码点单 · 到店自取立减 2 元',
    foot: '陶仙居鱼籽炸酱面 · 老街店',
    accent: 'split',
  },
];

/** 新菜单图（1 张 A3） */
export const MENU_HEAD = { title: '新菜单', sub: '面 · 小食 · 饮品', note: SET_MEAL.name + ' ¥' + SET_MEAL.price + '（' + SET_MEAL.items.join(' + ') + '）' };

/** 6 张小红书图文（封面 + 5 张正文图，3:4 竖图 1080×1440） */
export const XHS_POSTS = [
  { id: 'x1', kind: 'cover', spec: 'xhs', title: '老街这碗\n炸酱面', cover: true, kicker: '一人食 · ¥22', body: '鱼籽炸酱面，炸酱是小火炒了 40 分钟的，面现煮现拌。', tags: ['老街美食', '炸酱面', '一人食'] },
  { id: 'x2', kind: 'dish', spec: 'xhs', title: '炸酱要炒够钟', kicker: '01 / 酱', body: '肉末、黄豆酱小火慢慢炒，炒到油酱分离才起锅。每份酱都过秤，拌开刚好挂满每根面。', tags: ['炸酱面', '小店日常', '手作'] },
  { id: 'x3', kind: 'dish', spec: 'xhs', title: '面过一遍水再抖散', kicker: '02 / 面', body: '煮到刚断生就捞，过一遍凉水再抖散，装盒前再拌一点油，送到手里不容易坨。', tags: ['面条', '外卖不坨', '现煮'] },
  { id: 'x4', kind: 'split', spec: 'xhs', title: '汤和面分开装', kicker: '03 / 打包', body: '两层盒盖加封口贴，汤面分装。到家自己倒进去，跟店里吃差不多。', tags: ['汤面分装', '打包细节', '外卖'] },
  { id: 'x5', kind: 'price', spec: 'xhs', title: '¥22 能吃到什么', kicker: '04 / 价格', body: '一碗鱼籽炸酱面 ¥22：面 150g、酱 60g、鱼籽一小勺、青菜两片。加卤蛋 ¥3，加豆浆 ¥5。', tags: ['性价比', '面馆', '平价美食'] },
  { id: 'x6', kind: 'note', spec: 'xhs', title: '点单前看这 3 句', kicker: '05 / 小贴士', body: '① 辣度咸淡可以备注，重口多给一勺酱。② 含小麦、蛋、大豆、芝麻，过敏提前说。③ 高峰期出餐约 15 分钟。', tags: ['点单攻略', '面馆', '老街'] },
];

/* ================= 五、SVG 出图 ================= */

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KAI = "'Kaiti SC','KaiTi','STKaiti','楷体',serif";
const HEI = "'PingFang SC','Microsoft YaHei','Noto Sans CJK SC','Heiti SC',sans-serif";
const fmt = (n) => Number(n).toFixed(1);

/** 「AI 生成」角标（每张图都画在右上角；页面、元数据里各再有一处） */
function badge(x, y, w = 0, h = 0) {
  const bw = w || 250, bh = h || 64;
  return `<g class="aigc-badge" transform="translate(${fmt(x - bw)},${fmt(y)})">
    <rect x="0" y="0" width="${fmt(bw)}" height="${fmt(bh)}" rx="${fmt(bh / 2)}" fill="${COLORS.cream}" stroke="${COLORS.red}" stroke-width="4"/>
    <circle cx="${fmt(bh / 2)}" cy="${fmt(bh / 2)}" r="${fmt(bh / 4)}" fill="${COLORS.red}"/>
    <text x="${fmt(bh * 0.92)}" y="${fmt(bh * 0.68)}" font-family="${HEI}" font-size="${fmt(bh * 0.5)}" font-weight="700" fill="${COLORS.red}">${AIGC_LABEL}</text>
  </g>`;
}

/** 一碗面（自绘，无外部位图）：碗 + 面条 + 鱼籽 + 葱花 */
function bowl(cx, cy, r, opt = {}) {
  const { onDark = false, simple = false } = opt;
  const bowlFill = onDark ? COLORS.cream : COLORS.red;
  const broth = onDark ? COLORS.red : COLORS.cream;
  const rim = onDark ? COLORS.gold : COLORS.red;
  const g = [];
  g.push(`<ellipse cx="${fmt(cx)}" cy="${fmt(cy + r * 0.92)}" rx="${fmt(r * 1.02)}" ry="${fmt(r * 0.14)}" fill="#000" opacity="0.10"/>`);
  // 碗身（半椭圆）
  g.push(`<path d="M ${fmt(cx - r)} ${fmt(cy - r * 0.12)} Q ${fmt(cx - r * 0.94)} ${fmt(cy + r * 0.86)} ${fmt(cx)} ${fmt(cy + r * 0.9)} Q ${fmt(cx + r * 0.94)} ${fmt(cy + r * 0.86)} ${fmt(cx + r)} ${fmt(cy - r * 0.12)} Z" fill="${bowlFill}" stroke="${rim}" stroke-width="${fmt(r * 0.03)}"/>`);
  // 碗口
  g.push(`<ellipse cx="${fmt(cx)}" cy="${fmt(cy - r * 0.12)}" rx="${fmt(r)}" ry="${fmt(r * 0.26)}" fill="${broth}" stroke="${rim}" stroke-width="${fmt(r * 0.045)}"/>`);
  // 面条（三股曲线）
  const noodle = onDark ? COLORS.gold : COLORS.gold;
  for (let i = -2; i <= 2; i++) {
    const yy = cy - r * 0.12 + i * r * 0.055;
    g.push(`<path d="M ${fmt(cx - r * 0.7)} ${fmt(yy)} C ${fmt(cx - r * 0.3)} ${fmt(yy - r * 0.16)}, ${fmt(cx + r * 0.25)} ${fmt(yy + r * 0.16)}, ${fmt(cx + r * 0.68)} ${fmt(yy - r * 0.02)}" fill="none" stroke="${noodle}" stroke-width="${fmt(r * 0.055)}" stroke-linecap="round"/>`);
  }
  if (!simple) {
    // 酱
    g.push(`<ellipse cx="${fmt(cx + r * 0.02)}" cy="${fmt(cy - r * 0.2)}" rx="${fmt(r * 0.42)}" ry="${fmt(r * 0.12)}" fill="${COLORS.redDeep}" opacity="0.9"/>`);
    // 鱼籽
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.push(`<circle cx="${fmt(cx + r * 0.02 + Math.cos(a) * r * 0.3 * (0.55 + 0.35 * ((i * 7) % 3) / 2))}" cy="${fmt(cy - r * 0.22 + Math.sin(a) * r * 0.085)}" r="${fmt(r * 0.036)}" fill="${COLORS.gold}"/>`);
    }
    // 葱花
    for (let i = 0; i < 6; i++) g.push(`<circle cx="${fmt(cx - r * 0.32 + i * r * 0.13)}" cy="${fmt(cy - r * 0.16 + (i % 2 ? r * 0.06 : -r * 0.04))}" r="${fmt(r * 0.032)}" fill="#6f8f3a"/>`);
  }
  // 筷子（右上斜插）
  g.push(`<path d="M ${fmt(cx + r * 0.42)} ${fmt(cy - r * 0.5)} L ${fmt(cx + r * 1.1)} ${fmt(cy - r * 0.98)}" stroke="${COLORS.ink}" stroke-width="${fmt(r * 0.05)}" stroke-linecap="round"/>`);
  g.push(`<path d="M ${fmt(cx + r * 0.52)} ${fmt(cy - r * 0.42)} L ${fmt(cx + r * 1.18)} ${fmt(cy - r * 0.86)}" stroke="${COLORS.ink}" stroke-width="${fmt(r * 0.05)}" stroke-linecap="round"/>`);
  return g.join('');
}

/** 分装示意：面碗 + 汤碗 + 箭头（第二张海报与第 4 张图文用） */
function splitArt(cx, cy, r) {
  const out = [];
  out.push(bowl(cx - r * 1.05, cy, r * 0.78, { simple: false }));
  out.push(bowl(cx + r * 1.05, cy, r * 0.78, { simple: true }));
  out.push(`<path d="M ${fmt(cx - r * 0.2)} ${fmt(cy - r * 0.1)} L ${fmt(cx + r * 0.2)} ${fmt(cy - r * 0.1)}" stroke="${COLORS.gold}" stroke-width="${fmt(r * 0.07)}" stroke-linecap="round"/>`);
  out.push(`<path d="M ${fmt(cx + r * 0.1)} ${fmt(cy - r * 0.22)} L ${fmt(cx + r * 0.22)} ${fmt(cy - r * 0.1)} L ${fmt(cx + r * 0.1)} ${fmt(cy + r * 0.02)}" fill="none" stroke="${COLORS.gold}" stroke-width="${fmt(r * 0.07)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  return out.join('');
}

/** 多行文本：'a\nb' → 每行一个 text */
function lines(x, y, size, lh, str, attrs) {
  return String(str).split('\n').map((ln, i) => `<text x="${fmt(x)}" y="${fmt(y + i * lh)}" font-size="${fmt(size)}" ${attrs}>${esc(ln)}</text>`).join('');
}

/** 主海报渲染（tpl: shop=A2 门店张贴 / moments=1080×1920 朋友圈 / menu=A3 菜单合辑），返回 { svg, w, h, ... } */
export function renderPoster(copy, tpl = 'shop', dpi = 300) {
  const c = guardCopy(copy.title + ' ' + copy.subtitle + ' ' + copy.facts.join(' ') + ' ' + copy.action + ' ' + copy.foot + ' ' + copy.eyebrow);
  const specId = tpl === 'moments' ? 'moments' : tpl === 'menu' ? 'a3' : 'a2';
  const sz = specSize(specId, tpl === 'moments' ? 72 : dpi);
  const W = sz.w, H = sz.h;
  const M = W * 0.07;                       // 版心边距
  const winX = M, winY = H * 0.235, winW = W - M * 2, winH = H * 0.47;
  const titleRaw = String(copy.title || '');
  // 标题每行字数：超过 6 字就按 每字 ≤ (版心宽 / 行字数) 缩字号，尽量不断词
  const titleMaxChars = Math.max(...titleRaw.split('\n').map((l) => [...l].length), 1);
  // 窗外标题区（展窗底 0.705H 与三条事实 0.895H 之间），行数多或字多时自动缩字号，不压窗也不压事实行
  const titleTop = H * 0.712, titleBot = H * 0.878;
  const titleLines = titleRaw.split('\n').length;
  const titleSize = Math.min(
    W * (tpl === 'moments' ? 0.125 : 0.115),
    (W - M * 2) * 0.95 / titleMaxChars,
    (titleBot - titleTop) / (titleLines * 1.12 + 0.28)
  );
  const g = [];
  g.push(`<rect width="${W}" height="${H}" fill="${COLORS.red}"/>`);
  g.push(`<rect x="0" y="0" width="${W}" height="${H * 0.012}" fill="${COLORS.gold}"/>`);
  // 画面四周留一道细金线，模拟成品裁切边（出血区在 3mm 外）
  g.push(`<rect x="${fmt(W * 0.028)}" y="${fmt(H * 0.022)}" width="${fmt(W * 0.944)}" height="${fmt(H * 0.956)}" fill="none" stroke="${COLORS.gold}" stroke-width="${fmt(W * 0.0025)}" opacity="0.55"/>`);
  // 顶部：店名 + 小字
  g.push(`<text x="${fmt(M)}" y="${fmt(H * 0.075)}" font-family="${HEI}" font-size="${fmt(W * 0.026)}" letter-spacing="${fmt(W * 0.006)}" fill="${COLORS.cream}" opacity="0.92">${esc(SHOP.name)} · ${esc(SHOP.city)}</text>`);
  g.push(`<text x="${fmt(M)}" y="${fmt(H * 0.125)}" font-family="${HEI}" font-size="${fmt(W * 0.024)}" fill="${COLORS.gold}">${esc(copy.eyebrow)}</text>`);

  // 主窗口：整块米白，碗居中（Exhibit against flat color）
  g.push(`<rect x="${fmt(winX)}" y="${fmt(winY)}" width="${fmt(winW)}" height="${fmt(winH)}" rx="${fmt(W * 0.02)}" fill="${COLORS.cream}"/>`);
  const artR = Math.min(winW, winH) * 0.31;
  if (copy.accent === 'split' || tpl === 'menu') {
    g.push(splitArt(winX + winW / 2, winY + winH * 0.48, artR * 0.92));
  } else {
    g.push(bowl(winX + winW / 2, winY + winH * 0.5, artR));
  }
  // 窗口内下方：价格 / 副标题
  g.push(`<text x="${fmt(winX + winW / 2)}" y="${fmt(winY + winH * 0.84)}" text-anchor="middle" font-family="${HEI}" font-size="${fmt(W * 0.036)}" font-weight="700" fill="${COLORS.red}">${esc(copy.subtitle)}</text>`);
  g.push(`<text x="${fmt(winX + winW / 2)}" y="${fmt(winY + winH * 0.92)}" text-anchor="middle" font-family="${HEI}" font-size="${fmt(W * 0.019)}" fill="${COLORS.ink2}">${esc(copy.foot)}</text>`);

  // 窗外下方：大标题（楷体）
  const ty = titleTop + Math.min(titleSize * 0.78, (titleBot - titleTop) * 0.42);
  g.push(lines(M, ty, titleSize, titleSize * 1.12, copy.title, `font-family="${KAI}" font-weight="700" fill="${COLORS.cream}"`));

  // 三条事实（窗口下面一排，竖排感）
  const fy = H * 0.895;
  copy.facts.forEach((f, i) => {
    const x = M + i * (winW / 3);
    g.push(`<circle cx="${fmt(x + W * 0.008)}" cy="${fmt(fy - W * 0.008)}" r="${fmt(W * 0.006)}" fill="${COLORS.gold}"/>`);
    g.push(`<text x="${fmt(x + W * 0.024)}" y="${fmt(fy)}" font-family="${HEI}" font-size="${fmt(W * 0.022)}" fill="${COLORS.cream}">${esc(f)}</text>`);
  });

  // 行动条（窗口外的 action）
  const ay = H * 0.935;
  g.push(`<rect x="${fmt(M)}" y="${fmt(ay)}" width="${fmt(winW)}" height="${fmt(H * 0.04)}" rx="${fmt(H * 0.02)}" fill="${COLORS.cream}"/>`);
  g.push(`<text x="${fmt(M + winW / 2)}" y="${fmt(ay + H * 0.027)}" text-anchor="middle" font-family="${HEI}" font-size="${fmt(W * 0.024)}" font-weight="700" fill="${COLORS.redDeep}">${esc(copy.action)}</text>`);

  // AI 生成角标（右上）
  g.push(badge(W - M * 0.9, H * 0.028, W * 0.16, W * 0.058));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(copy.name || copy.title)}（${AIGC_LABEL}）">${g.join('')}</svg>`;
  return { id: copy.id, tpl, spec: specId, kind: 'poster', name: copy.name || copy.title.replace(/\n/g, ' '), svg, w: W, h: H, wMm: sz.wMm, hMm: sz.hMm, dpi: sz.dpi, bleedMm: sz.bleedMm, wPx: W, hPx: H, ...meta(copy.id, `海报模板 ${tpl}`) };
}

/** 新菜单图（A3 竖版）：10 样菜 + 套餐 */
export function renderMenu(dpi = 300) {
  const sz = specSize('a3', dpi);
  const W = sz.w, H = sz.h, M = W * 0.075;
  const g = [];
  g.push(`<rect width="${W}" height="${H}" fill="${COLORS.cream}"/>`);
  // 顶部红块
  g.push(`<rect x="0" y="0" width="${W}" height="${H * 0.165}" fill="${COLORS.red}"/>`);
  g.push(`<text x="${fmt(M)}" y="${fmt(H * 0.072)}" font-family="${KAI}" font-size="${fmt(W * 0.085)}" font-weight="700" fill="${COLORS.cream}">${esc(MENU_HEAD.title)}</text>`);
  g.push(`<text x="${fmt(M)}" y="${fmt(H * 0.118)}" font-family="${HEI}" font-size="${fmt(W * 0.03)}" fill="${COLORS.gold}">${esc(MENU_HEAD.sub)} · ${esc(SHOP.name)} ${esc(SHOP.city)}</text>`);
  g.push(badge(W - M * 0.9, H * 0.028, W * 0.2, W * 0.075));

  // 菜单两列（面 6 样在左，小食饮品 4 样 + 套餐在右）
  const colW = (W - M * 2 - W * 0.05) / 2;
  const left = DISHES.slice(0, 6), right = DISHES.slice(6);
  const top = H * 0.2, rowH = H * 0.111;
  const drawList = (arr, x0) => arr.forEach((d, i) => {
    const y = top + i * rowH;
    g.push(`<text x="${fmt(x0)}" y="${fmt(y)}" font-family="${KAI}" font-size="${fmt(W * 0.05)}" font-weight="700" fill="${COLORS.ink}">${esc(d.name)}</text>`);
    g.push(`<text x="${fmt(x0 + colW)}" y="${fmt(y)}" text-anchor="end" font-family="${HEI}" font-size="${fmt(W * 0.048)}" font-weight="700" fill="${COLORS.red}">¥${d.price}</text>`);
    g.push(`<text x="${fmt(x0)}" y="${fmt(y + W * 0.03)}" font-family="${HEI}" font-size="${fmt(W * 0.021)}" fill="${COLORS.ink2}">${esc(d.desc)}</text>`);
    g.push(`<line x1="${fmt(x0)}" y1="${fmt(y + W * 0.05)}" x2="${fmt(x0 + colW)}" y2="${fmt(y + W * 0.05)}" stroke="${COLORS.line}" stroke-width="${fmt(W * 0.002)}"/>`);
  });
  drawList(left, M);
  drawList(right, M + colW + W * 0.05);

  // 套餐卡（右下）
  const sx = M + colW + W * 0.05, sy = top + right.length * rowH + H * 0.012, sw = colW, sh = H * 0.185;
  g.push(`<rect x="${fmt(sx)}" y="${fmt(sy)}" width="${fmt(sw)}" height="${fmt(sh)}" rx="${fmt(W * 0.02)}" fill="${COLORS.red}"/>`);
  g.push(`<text x="${fmt(sx + sw * 0.06)}" y="${fmt(sy + sh * 0.28)}" font-family="${KAI}" font-size="${fmt(W * 0.052)}" font-weight="700" fill="${COLORS.cream}">${esc(SET_MEAL.name)}</text>`);
  g.push(`<text x="${fmt(sx + sw * 0.06)}" y="${fmt(sy + sh * 0.48)}" font-family="${HEI}" font-size="${fmt(W * 0.0195)}" fill="${COLORS.cream}">${esc(SET_MEAL.items.join(' + '))}</text>`);
  g.push(`<text x="${fmt(sx + sw * 0.06)}" y="${fmt(sy + sh * 0.82)}" font-family="${HEI}" font-size="${fmt(W * 0.044)}" font-weight="700" fill="${COLORS.gold}">¥${SET_MEAL.price} <tspan font-size="${fmt(W * 0.022)}" font-weight="400" fill="${COLORS.cream}">${esc(SET_MEAL.note)}</tspan></text>`);

  // 底部说明
  const fy = H * 0.9;
  g.push(`<line x1="${fmt(M)}" y1="${fmt(fy - H * 0.03)}" x2="${fmt(W - M)}" y2="${fmt(fy - H * 0.03)}" stroke="${COLORS.red}" stroke-width="${fmt(W * 0.004)}"/>`);
  g.push(`<text x="${fmt(M)}" y="${fmt(fy)}" font-family="${HEI}" font-size="${fmt(W * 0.022)}" fill="${COLORS.ink2}">${esc(MENU_NOTE)}</text>`);
  g.push(`<text x="${fmt(M)}" y="${fmt(fy + H * 0.028)}" font-family="${HEI}" font-size="${fmt(W * 0.022)}" fill="${COLORS.ink2}">${esc(ALLERGY_NOTE)}</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="新菜单（${AIGC_LABEL}）">${g.join('')}</svg>`;
  return { id: 'm1', kind: 'menu', tpl: 'menu', spec: 'a3', name: '新菜单 · A3 竖版', svg, w: W, h: H, wMm: sz.wMm, hMm: sz.hMm, dpi: sz.dpi, bleedMm: sz.bleedMm, ...meta('m1', '菜单模板') };
}

/** 6 张小红书图文（1080×1440）：封面 / 菜品 / 分装 / 价格 / 贴士
 *  固定分区（互不压字）：顶栏 kicker 0–0.09H ／ 标题 0.19H 起 ／ 主图区 0.33–0.78H ／ 正文 0.80H ／ 话题 0.925H ／ AI 角标右下 0.925H */
export function renderXhs(post, dpi = 72) {
  const sz = specSize('xhs');
  const W = sz.w, H = sz.h, M = W * 0.08;
  const g = [];
  const dark = post.kind === 'cover' || post.kind === 'price';
  g.push(`<rect width="${W}" height="${H}" fill="${dark ? COLORS.red : COLORS.cream}"/>`);
  // 顶部 kicker + 店名
  g.push(`<text x="${fmt(M)}" y="${fmt(H * 0.078)}" font-family="${HEI}" font-size="${fmt(W * 0.034)}" letter-spacing="2" fill="${dark ? COLORS.gold : COLORS.red}">${esc(post.kicker)}</text>`);
  g.push(`<text x="${fmt(W - M)}" y="${fmt(H * 0.078)}" text-anchor="end" font-family="${HEI}" font-size="${fmt(W * 0.028)}" fill="${dark ? COLORS.cream : COLORS.ink2}" opacity="0.85">${esc(SHOP.short)} · ${esc(SHOP.city)}</text>`);
  // 主标题（楷体）：封面两行大字，其余一行
  const ts = post.kind === 'cover' ? W * 0.13 : W * 0.098;
  const tl = ts * 1.12;
  const y0 = post.kind === 'cover' ? H * 0.195 : H * 0.2;
  g.push(lines(M, y0, ts, tl, post.title, `font-family="${KAI}" font-weight="700" fill="${dark ? COLORS.cream : COLORS.ink}"`));

  // 主图区：封面两行大字所以从 0.35H 起，其余 0.33H；底统一 0.78H（正文在 0.806H，互不压字）
  const artTop = post.kind === 'cover' ? H * 0.35 : H * 0.33, artBot = H * 0.78, artMid = (artTop + artBot) / 2;
  if (post.kind === 'split') {
    g.push(splitArt(W / 2, artMid, W * 0.19));
  } else if (post.kind === 'price') {
    const rows = [['鱼籽炸酱面', '¥22'], ['加卤蛋', '¥3'], ['加现磨豆浆', '¥5']];
    rows.forEach(([a, b], i) => {
      const yy = H * 0.52 + i * H * 0.085;
      g.push(`<rect x="${fmt(M)}" y="${fmt(yy - H * 0.052)}" width="${fmt(W - M * 2)}" height="${fmt(H * 0.068)}" rx="${fmt(H * 0.018)}" fill="${COLORS.cream}"/>`);
      g.push(`<text x="${fmt(M + W * 0.045)}" y="${fmt(yy)}" font-family="${HEI}" font-size="${fmt(W * 0.05)}" fill="${COLORS.ink}">${esc(a)}</text>`);
      g.push(`<text x="${fmt(W - M - W * 0.045)}" y="${fmt(yy)}" text-anchor="end" font-family="${HEI}" font-size="${fmt(W * 0.058)}" font-weight="700" fill="${COLORS.red}">${esc(b)}</text>`);
    });
  } else if (post.kind === 'note') {
    const items = ['辣度咸淡可备注，重口多给一勺酱', '含小麦、蛋、大豆、芝麻，过敏提前说', '高峰期出餐约 15 分钟，建议提前点'];
    items.forEach((t, i) => {
      const yy = H * 0.5 + i * H * 0.095;
      g.push(`<circle cx="${fmt(M + W * 0.035)}" cy="${fmt(yy - W * 0.016)}" r="${fmt(W * 0.03)}" fill="${COLORS.red}"/>`);
      g.push(`<text x="${fmt(M + W * 0.035)}" y="${fmt(yy)}" text-anchor="middle" font-family="${HEI}" font-size="${fmt(W * 0.036)}" font-weight="700" fill="${COLORS.cream}">${i + 1}</text>`);
      g.push(`<text x="${fmt(M + W * 0.09)}" y="${fmt(yy)}" font-family="${HEI}" font-size="${fmt(W * 0.04)}" fill="${COLORS.ink}">${esc(t)}</text>`);
      g.push(`<line x1="${fmt(M)}" y1="${fmt(yy + H * 0.028)}" x2="${fmt(W - M)}" y2="${fmt(yy + H * 0.028)}" stroke="${COLORS.line}" stroke-width="2"/>`);
    });
  } else {
    // 封面 / 菜品：一碗面（展品居中）；深底时垫一块米白展板
    const r = post.kind === 'cover' ? W * 0.2 : W * 0.19;
    if (dark) g.push(`<rect x="${fmt(M)}" y="${fmt(artTop)}" width="${fmt(W - M * 2)}" height="${fmt(artBot - artTop)}" rx="${fmt(W * 0.04)}" fill="${COLORS.cream}"/>`);
    g.push(bowl(W / 2, artMid + r * 0.08, r, { onDark: false }));
  }

  // 正文（底部，最多 3 行）
  const by = H * 0.806;
  const bodyFs = W * 0.032, bodyLh = W * 0.046;
  g.push(lines(M, by, bodyFs, bodyLh, wrapText(post.body, 23), `font-family="${HEI}" fill="${dark ? COLORS.cream : COLORS.ink2}" opacity="0.95"`));

  // 底栏：金线 + 话题标签（左）+ AI 生成角标（右）
  g.push(`<line x1="${fmt(M)}" y1="${fmt(H * 0.9)}" x2="${fmt(W - M)}" y2="${fmt(H * 0.9)}" stroke="${dark ? COLORS.gold : COLORS.line}" stroke-width="3"/>`);
  g.push(`<text x="${fmt(M)}" y="${fmt(H * 0.95)}" font-family="${HEI}" font-size="${fmt(W * 0.028)}" fill="${dark ? COLORS.gold : COLORS.red}">${esc(post.tags.map((t) => '#' + t).join('  '))}</text>`);
  g.push(badge(W - M * 0.92, H * 0.922, W * 0.19, W * 0.055));
  void dpi;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(post.title.replace(/\n/g, ' '))}（${AIGC_LABEL}）">${g.join('')}</svg>`;
  return { id: post.id, kind: 'xhs', tpl: post.kind, spec: 'xhs', name: `小红书图文 · ${post.kicker}`, svg, w: W, h: H, wMm: null, hMm: null, dpi: 72, bleedMm: 0, ...meta(post.id, '小红书图文模板'), post: { title: post.title.replace(/\n/g, ''), body: post.body, tags: post.tags } };
}

/** 正文按每行 n 个汉字断行（中文每字等宽，够用；不切英文数字词） */
function wrapText(str, n) {
  const out = [];
  let cur = '';
  for (const ch of String(str)) {
    cur += ch;
    if ([...cur].length >= n) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out.join('\n');
}

/* ================= 六、AI 生成标识与元数据 ================= */

/** 每张图的元数据（AI 标识三处：图上角标 + 页面标签 + 这里的字段） */
export function meta(id, how) {
  return {
    aigc: true,
    aigcLabel: AIGC_LABEL,
    assetId: id,
    source: '本地矢量模板（SVG 自绘）；在线模式可换 qwen-image-3.0-pro 配图，同样带标识',
    generatedBy: 'SAIG #20 · 陶仙居鱼籽炸酱面 · 店主本人',
    method: how,
    license: '店方自用（自绘原创，不含他人肖像与版权素材）',
    generatedAt: '2026-12-19T09:00:00+08:00',
  };
}

/** 元数据必含字段（验收 3 用） */
export const META_FIELDS = ['aigc', 'aigcLabel', 'source', 'generatedBy', 'license', 'generatedAt'];

/* ================= 七、出图总表（确定，不随机） ================= */

export function buildAssets() {
  const posters = POSTERS.map((c) => renderPoster(c, 'shop'));
  const menu = renderMenu();
  const xhs = XHS_POSTS.map((p) => renderXhs(p));
  return { posters, menu, xhs };
}

/** 海报文案改一版（店主改字）：只改字，字体字号版面不动；过禁用词过滤 */
export function patchPoster(copy, patch) {
  const next = { ...copy };
  const note = [];
  for (const k of ['eyebrow', 'title', 'subtitle', 'action', 'foot']) {
    if (typeof patch[k] === 'string') {
      const v = patch[k].trim().slice(0, 60);
      if (!v) continue;
      const g = guardCopy(v);
      if (g.hits.length) note.push('已过滤：' + g.hits.join('、'));
      next[k] = g.text;
    }
  }
  if (Array.isArray(patch.facts)) {
    next.facts = patch.facts.map((f) => guardCopy(String(f).slice(0, 20)).text).filter(Boolean).slice(0, 3);
    if (next.facts.length < 3) next.facts = [...next.facts, ...copy.facts.slice(next.facts.length)];
  }
  return { copy: next, note };
}

/** 导出记录 ID */
export function exportId(seq) { return 'e' + String(seq).padStart(3, '0'); }

/** 每个资产对验收 1/2/3 的自检 */
export function auditAsset(a) {
  const errs = [];
  if (!a.svg.startsWith('<svg')) errs.push('不是 SVG');
  if (!/\bwidth="\d+"\s+height="\d+"/.test(a.svg)) errs.push('缺像素尺寸');
  if (!a.svg.includes(AIGC_LABEL)) errs.push('图上缺「AI 生成」角标');
  const metaOk = META_FIELDS.every((k) => a[k] !== undefined && a[k] !== '');
  if (!metaOk) errs.push('元数据缺字段');
  if (a.aigc !== true) errs.push('aigc 不为 true');
  if (a.wMm && (a.kind === 'print' || a.kind === 'poster' || a.kind === 'menu') && a.dpi >= 150) {
    const expW = mmToPx(a.wMm, a.dpi), expH = mmToPx(a.hMm, a.dpi);
    if (a.w !== expW || a.h !== expH) errs.push(`像素与 mm×dpi 不符（应为 ${expW}×${expH}）`);
    if (a.dpi < 300) errs.push('印刷图 dpi 低于 300');
  }
  return { ok: errs.length === 0, errs };
}