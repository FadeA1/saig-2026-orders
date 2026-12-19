// #24 文化活动策划和报名助手 · 策划 / 报名 / 提醒 / 海报 / 小结 的纯函数库（零依赖）
// 红线：报名信息只用于本活动 —— 报名表只收「称呼 + 联系方式 + 场次」三项；固定用途声明；导出只给脱敏 CSV；不做任何二次推送。
// 海报：纯矢量 SVG（宋体标题 + 等宽日期），带「AI 生成」标识与尺寸规格。

export const TODAY = '2026-12-18';
export const ORG = '江岸区文化馆 · 老街慢行社';
export const AIGC_LABEL = 'AI 生成';
export const PURPOSE = '你填的称呼与联系方式只用于本场活动的报名确认、活动前提醒与现场签到；活动结束 30 天后删除，不用于其他用途，不做二次推送，不提供给第三方。';
export const MASK_NOTE = '名单页与导出文件里的联系方式做了脱敏（中间四位打星），完整号码只用于现场签到核对。';
export const SITE = '江岸区 · 老汉口街区';

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export function weekdayOf(date) {
  const d = new Date(String(date) + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) ? '' : WEEK[d.getUTCDay()];
}
/** 2026-12-26 14:00 (+08:00) → 20261226T060000Z */
export function utcStamp(date, hhmm) {
  const [y, m, d] = String(date).split('-').map(Number);
  const [hh, mm] = String(hhmm).split(':').map(Number);
  const t = Date.UTC(y, m - 1, d, hh - 8, mm, 0);
  const iso = new Date(t).toISOString(); // YYYY-MM-DDTHH:MM:SS.sssZ
  return iso.slice(0, 19).replace(/[-:]/g, '') + 'Z';
}
export function maskContact(c) {
  const s = String(c ?? '');
  if (/^1[3-9]\d{9}$/.test(s)) return s.slice(0, 3) + '****' + s.slice(7);
  const at = s.indexOf('@');
  if (at > 0) return s.slice(0, Math.min(2, at)) + '***@' + s.slice(at + 1);
  return '已留联系方式'; // 不合法时也不会出现在响应里
}
export function contactKind(c) {
  const s = String(c ?? '').trim();
  if (/^1[3-9]\d{9}$/.test(s)) return '手机';
  if (/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(s)) return '邮箱';
  return '';
}

/* ============================== 三套内置主题 + 通用 ============================== */

export const THEMES = [
  {
    id: 'photowalk',
    kind: '摄影漫步',
    name: '老街的窗 · 江岸冬日摄影漫步',
    posterL1: '老街的窗',
    posterL2: '江岸冬日摄影漫步',
    sub: '沿着黎黄陂路走一圈，只拍「窗」：拱券窗、木百叶、老玻璃。',
    date: '2026-12-26', start: '14:00', end: '16:30',
    place: '黎黄陂路街头博物馆（巴公房子前小广场集合）',
    meet: '巴公房子前小广场（13:45 集合，14:00 准时出发）',
    capacity: 20,
    fee: '免费（含保险与茶饮）',
    audience: '住在江岸的居民与老街爱好者，手机或相机都行，未成年人需家长陪同',
    goal: '用一下午，在黎黄陂路与周边老里弄拍一组「窗」的照片；每人交 3 张，活动后合成一期电子影集。',
    sessions: [{ id: 's1', label: '14:00–15:15 第一场', note: '黎黄陂路—洞庭街口' }, { id: 's2', label: '15:15–16:30 第二场', note: '鄱阳街—巴公房子' }],
    schedule: [
      { t: '13:45', what: '集合签到、发号码贴与手绘地图', who: '签到志愿者' },
      { t: '14:00', what: '开场 5 分钟：路线与拍摄主题「窗」', who: '带队阿哲' },
      { t: '14:15', what: '第一段漫步：黎黄陂路两侧街屋的窗', who: '带队阿哲 + 安全员' },
      { t: '15:15', what: '路口换场：检查人数、分发热茶', who: '机动志愿者' },
      { t: '15:30', what: '第二段漫步：巴公房子转角与鄱阳街', who: '带队阿哲' },
      { t: '16:10', what: '收尾：原地各自选 3 张照片，扫码交稿', who: '工作人员' },
      { t: '16:30', what: '散场：归还号码贴，合影', who: '全体' },
    ],
    staff: [
      { role: '带队（摄影分享）', count: 1, note: '本地摄影爱好者阿哲，义务带队，补贴 300 元' },
      { role: '签到与名单', count: 1, note: '志愿者小林：核对称呼、发号码贴' },
      { role: '机动与换场清点', count: 1, note: '志愿者小周：两次清点人数' },
      { role: '安全与应急', count: 1, note: '街道工作人员 1 名，背医药包走队尾' },
    ],
    materials: [
      { item: '号码贴', spec: '30 张装', qty: 1, unit: '卷', price: 30 },
      { item: '手绘地图折页', spec: 'A5 双面', qty: 30, unit: '份', price: 3 },
      { item: '引导牌 / 集合牌', spec: 'A3 手持', qty: 2, unit: '块', price: 35 },
      { item: '反光背心', spec: '志愿者用', qty: 4, unit: '件', price: 15 },
      { item: '雨衣', spec: '一次性', qty: 20, unit: '件', price: 4 },
      { item: '保温茶饮', spec: '热红茶', qty: 20, unit: '杯', price: 8 },
      { item: '应急医药包', spec: '创可贴 / 碘伏 / 暖贴', qty: 1, unit: '份', price: 60 },
      { item: '签到表与笔', spec: 'A4 打印', qty: 1, unit: '套', price: 25 },
      { item: '胸牌（带队与志愿者）', spec: '挂绳', qty: 6, unit: '个', price: 4 },
    ],
    budgetOther: [
      { name: '带队补贴', amount: 300, note: '义务带队，象征性补贴' },
      { name: '志愿者补贴', amount: 160, note: '2 人 × 80 元' },
      { name: '短期意外险', amount: 100, note: '20 人 × 5 元（报名即投）' },
      { name: '应急备用金', amount: 100, note: '雨具补买 / 临时耗材' },
    ],
    promo: {
      slogan: '一条街，一百扇窗，一个下午。',
      body: '12 月 26 日（周六）下午，从巴公房子前小广场出发，沿着黎黄陂路、洞庭街口、鄱阳街走一圈。不讲课、不评比，只做一件事：拍窗。出门带上手机或相机就行，其他我们来准备。',
      short: '12.26 周六 14:00，黎黄陂路集合，拍一条街的窗。免费，限额 20 人。',
    },
  },
  {
    id: 'sketch',
    kind: '写生',
    name: '一巷一景 · 黎黄陂路老街写生',
    posterL1: '一巷一景',
    posterL2: '黎黄陂路老街写生',
    sub: '一支笔、一张纸、一条巷子，把拐角和檐口画下来。',
    date: '2026-12-27', start: '09:30', end: '11:30',
    place: '黎黄陂路及周边老里弄（鄱阳街口集合）',
    meet: '鄱阳街口（09:10 集合，领画纸）',
    capacity: 16,
    fee: '免费（画纸、炭笔与热饮由主办方提供）',
    audience: '零基础可来，8 岁以上；画板与折叠凳限量，先到先得',
    goal: '两小时写生三选一：拐角、檐口、门牌；作品贴在活动后的小展板上，在社区活动室展出两周。',
    sessions: [{ id: 's1', label: '09:30–10:30 第一场', note: '鄱阳街—巴公房子转角' }, { id: 's2', label: '10:30–11:30 第二场', note: '黎黄陂路里弄口' }],
    schedule: [
      { t: '09:10', what: '集合、签到、领画纸与炭笔', who: '签到志愿者' },
      { t: '09:30', what: '开场 8 分钟：三条取景线，灰调起稿示范', who: '带队美术老师' },
      { t: '09:40', what: '第一场写生：巴公房子转角', who: '带队老师巡场' },
      { t: '10:30', what: '换场：收第一张画，发热饮', who: '机动志愿者' },
      { t: '10:40', what: '第二场写生：里弄口的门与檐', who: '带队老师巡场' },
      { t: '11:15', what: '贴画、互相看画、拍照存档', who: '全体' },
      { t: '11:30', what: '散场', who: '全体' },
    ],
    staff: [
      { role: '带队（美术）', count: 1, note: '中学美术老师阿青，义务带队，补贴 300 元' },
      { role: '签到与画材发放', count: 1, note: '志愿者小林' },
      { role: '机动与换场', count: 1, note: '志愿者小周；同时负责晒画展板' },
      { role: '安全与应急', count: 1, note: '街道工作人员 1 名' },
    ],
    materials: [
      { item: '素描纸', spec: 'A4 80g', qty: 40, unit: '张', price: 2 },
      { item: '炭笔 / 铅笔套装', spec: 'HB / 2B / 4B', qty: 16, unit: '套', price: 8 },
      { item: '便携画板', spec: 'A4 亚克力', qty: 10, unit: '块', price: 25 },
      { item: '折叠凳', spec: '帆布', qty: 10, unit: '个', price: 20 },
      { item: '手绘取景线地图', spec: 'A5', qty: 16, unit: '份', price: 3 },
      { item: '胸牌 / 号码贴', spec: '挂绳', qty: 20, unit: '个', price: 2 },
      { item: '热饮', spec: '奶茶 / 热可可', qty: 16, unit: '杯', price: 8 },
      { item: '应急医药包', spec: '创可贴 / 碘伏', qty: 1, unit: '份', price: 60 },
      { item: '签到表与笔', spec: 'A4 打印', qty: 1, unit: '套', price: 25 },
    ],
    budgetOther: [
      { name: '带队补贴', amount: 300, note: '义务带队，象征性补贴' },
      { name: '志愿者补贴', amount: 160, note: '2 人 × 80 元' },
      { name: '短期意外险', amount: 80, note: '16 人 × 5 元' },
      { name: '应急备用金', amount: 100, note: '画材补买 / 天气改期通知' },
    ],
    promo: {
      slogan: '转角不等人，先把它画下来。',
      body: '12 月 27 日（周日）上午，鄱阳街口集合。两小时，三处取景点：巴公房子转角、里弄口的门、临街的檐。画得不像不要紧，画纸和炭笔我们备好了。',
      short: '12.27 周日 09:30，鄱阳街口集合，免费写生，限额 16 人。',
    },
  },
  {
    id: 'oral',
    kind: '口述史茶话会',
    name: '老街坊讲老街 · 口述史茶话会',
    posterL1: '老街坊',
    posterL2: '讲老街 · 口述史茶话会',
    sub: '一张老照片换一段记忆，边喝茶边聊老街的旧事。',
    date: '2026-12-26', start: '15:00', end: '16:30',
    place: '江岸区鄱阳街社区活动室（二楼）',
    meet: '鄱阳街社区活动室二楼（14:45 开门签到）',
    capacity: 12,
    fee: '免费（茶点由主办方准备）',
    audience: '在老街居住过的街坊、对老街历史有兴趣的年轻人；欢迎带一张老照片来',
    goal: '请 3 位老街坊聊 3 段记忆（街口的店、巷里的邻里、上学要走的路），全程录音（事先征得同意），整理成一份口述史小册。',
    sessions: [{ id: 's1', label: '15:00–16:30 整场', note: '活动室二楼，座位 12 个' }],
    schedule: [
      { t: '14:45', what: '开门签到、摆桌牌、倒茶', who: '签到志愿者' },
      { t: '15:00', what: '开场：今天聊什么、录音须知（同意才录）', who: '主持人' },
      { t: '15:10', what: '第一位街坊：街口的店', who: '主持人 + 录音志愿者' },
      { t: '15:40', what: '第二位街坊：巷里的邻里', who: '主持人 + 录音志愿者' },
      { t: '16:00', what: '第三位街坊 + 带老照片来的街坊轮流看', who: '主持人' },
      { t: '16:25', what: '收尾：说明整理与归还时间，合影', who: '全体' },
      { t: '16:30', what: '散场、收拾桌椅', who: '全体' },
    ],
    staff: [
      { role: '主持', count: 1, note: '社区志愿者阿宁，补贴 100 元' },
      { role: '录音与整理', count: 1, note: '志愿者小周；录音前逐位确认同意' },
      { role: '签到与茶点', count: 1, note: '志愿者小林' },
      { role: '街坊嘉宾', count: 3, note: '3 位老街坊，各赠纪念明信片一套 + 茶点，补贴 3 × 100 元' },
    ],
    materials: [
      { item: '茶点', spec: '麻花 / 小麻饼 / 水果', qty: 12, unit: '份', price: 15 },
      { item: '一次性纸杯', spec: '50 只装', qty: 1, unit: '包', price: 30 },
      { item: '老照片打印', spec: '6 寸', qty: 20, unit: '张', price: 6 },
      { item: '空白明信片（赠品）', spec: '老街版', qty: 18, unit: '张', price: 4 },
      { item: '桌牌与签到表', spec: 'A4 打印', qty: 1, unit: '套', price: 25 },
      { item: '录音笔', spec: '32G（活动后留社区使用）', qty: 2, unit: '支', price: 180 },
      { item: '电池与备用卡', spec: 'AA × 8 + TF 卡', qty: 1, unit: '套', price: 60 },
      { item: '应急医药包', spec: '创可贴 / 碘伏', qty: 1, unit: '份', price: 60 },
      { item: '纸巾与垃圾袋', spec: '小包', qty: 1, unit: '套', price: 20 },
    ],
    budgetOther: [
      { name: '主持补贴', amount: 100, note: '社区志愿者' },
      { name: '街坊嘉宾补贴', amount: 300, note: '3 位 × 100 元' },
      { name: '志愿者补贴', amount: 160, note: '2 人 × 80 元' },
      { name: '短期意外险', amount: 60, note: '12 人 × 5 元' },
      { name: '应急备用金', amount: 100, note: '茶点补买 / 照片加印' },
    ],
    promo: {
      slogan: '你记得的那条街，也许只有你记得。',
      body: '12 月 26 日（周六）下午 3 点，鄱阳街社区活动室二楼。请来 3 位的老街坊，聊街口的店、巷里的邻里、上学要走的路。带一张老照片来更好。座位上只有 12 个，坐满了就加凳子——但请一定先报个名。',
      short: '12.26 周六 15:00，鄱阳街社区活动室，老街坊聊老街。免费，限额 12 人。',
    },
  },
];

/** 通用模板：用户自定主题时套用，五项（时间 / 地点 / 人员 / 物料 / 预算）齐全，不空着 */
function genericTheme(name) {
  return {
    id: 'custom', kind: '文化活动', name, posterL1: name, posterL2: '江岸老街文化活动',
    sub: '主题自定：' + name + '——面向江岸居民的免费小型活动。',
    date: '2026-12-27', start: '10:00', end: '11:30',
    place: '江岸区老街片区（具体集合点以报名后提醒为准）',
    meet: '活动前一天会通过站内提醒发出集合点与联系人',
    capacity: 20,
    fee: '免费',
    audience: '江岸居民与老街爱好者',
    goal: '围绕「' + name + '」做一场 90 分钟的小型活动：开场 10 分钟、主体 60 分钟、收尾 20 分钟。',
    sessions: [{ id: 's1', label: '10:00–11:30 整场', note: '限额 20 人' }],
    schedule: [
      { t: '09:45', what: '集合签到、发放物料', who: '签到志愿者' },
      { t: '10:00', what: '开场：主题 ' + name + ' 与流程说明', who: '主持人' },
      { t: '10:15', what: '主体环节（一）：内容分享 / 动手体验', who: '带队老师' },
      { t: '10:55', what: '主体环节（二）：分组交流与展示', who: '带队老师 + 志愿者' },
      { t: '11:15', what: '收尾：收集反馈、合影', who: '全体' },
      { t: '11:30', what: '散场、整理场地', who: '全体' },
    ],
    staff: [
      { role: '主持 / 带队', count: 1, note: '补贴 200 元' },
      { role: '签到与名单', count: 1, note: '志愿者小林，80 元' },
      { role: '机动与安全', count: 1, note: '志愿者小周，80 元' },
    ],
    materials: [
      { item: '签到表与笔', spec: 'A4 打印', qty: 1, unit: '套', price: 25 },
      { item: '号码贴 / 胸牌', spec: '20 个装', qty: 20, unit: '个', price: 2 },
      { item: '参与材料包', spec: '纸笔 / 材料', qty: 20, unit: '份', price: 10 },
      { item: '饮水', spec: '瓶装水', qty: 20, unit: '瓶', price: 3 },
      { item: '应急医药包', spec: '创可贴 / 碘伏', qty: 1, unit: '份', price: 60 },
      { item: '引导牌', spec: 'A3 手持', qty: 2, unit: '块', price: 35 },
    ],
    budgetOther: [
      { name: '带队补贴', amount: 200, note: '义务带队' },
      { name: '志愿者补贴', amount: 160, note: '2 人 × 80 元' },
      { name: '短期意外险', amount: 100, note: '20 人 × 5 元' },
      { name: '应急备用金', amount: 100, note: '临时耗材' },
    ],
    promo: {
      slogan: '一个小主题，90 分钟，一起在老街走动。',
      body: '「' + name + '」将于 12 月 27 日（周日）上午举行。免费参加，限额 20 人，报名后会有站内提醒。',
      short: '12.27 周日 10:00，「' + name + '」，免费，限额 20 人。',
    },
  };
}

export function themeOf(name) {
  const raw = String(name ?? '').trim();
  if (!raw) return THEMES[0];
  const hit = THEMES.find((t) => t.id === raw || t.name === raw || t.posterL1 === raw || (raw.length >= 2 && (t.name.startsWith(raw) || t.posterL2.startsWith(raw))));
  return hit || genericTheme(raw);
}
export function isBuiltin(name) {
  return THEMES.some((t) => t.id === name || t.name === name);
}

/* ============================== 策划案 ============================== */

export function sessionOf(plan, id) {
  return (plan.sessions || []).find((s) => s.id === id) || null;
}

export function buildPlan(theme, signups = []) {
  const t = typeof theme === 'string' ? themeOf(theme) : theme;
  const active = (signups || []).filter((r) => r.status !== 'cancelled');
  const materials = t.materials.map((m) => ({ ...m, sum: m.qty * m.price }));
  const materialsTotal = materials.reduce((n, m) => n + m.sum, 0);
  const otherTotal = t.budgetOther.reduce((n, b) => n + b.amount, 0);
  const total = materialsTotal + otherTotal;
  const perHead = Math.ceil(total / t.capacity);
  const bySession = t.sessions.map((s) => {
    const list = active.filter((r) => r.session === s.id);
    const seats = Math.round(t.capacity / t.sessions.length);
    return { id: s.id, label: s.label, note: s.note || '', seats, taken: list.length, left: Math.max(0, seats - list.length) };
  });
  return {
    themeId: t.id, kind: t.kind, name: t.name, posterL1: t.posterL1, posterL2: t.posterL2, sub: t.sub,
    date: t.date, week: weekdayOf(t.date), start: t.start, end: t.end,
    dateLabel: t.date.replace(/-/g, '.'), dateShort: t.date.slice(5).replace('-', '.'),
    timeLabel: t.start + '–' + t.end,
    place: t.place, meet: t.meet, fee: t.fee, audience: t.audience, goal: t.goal,
    sessions: bySession, capacity: t.capacity, taken: active.length, left: Math.max(0, t.capacity - active.length),
    schedule: t.schedule, staff: t.staff,
    staffCount: t.staff.reduce((n, s) => n + s.count, 0),
    materials, materialsTotal,
    budget: { lines: t.budgetOther, otherTotal, total, perHead },
    promo: t.promo,
    purpose: PURPOSE,
  };
}

/* ============================== 海报（纯矢量 SVG，playbill 风） ============================== */

export const POSTER = { w: 1080, h: 1350 };

const X = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const tx = (x, y, s, o = {}) =>
  `<text x="${x}" y="${y}" font-size="${o.fs || 28}" font-family="${o.mono ? 'ui-monospace,\'SFMono-Regular\',Consolas,\'Courier New\',monospace' : 'var(--serif,serif)'}" font-weight="${o.fw || 400}" fill="${o.fill || '#1c1916'}" letter-spacing="${o.ls || 0}" text-anchor="${o.anchor || 'start'}">${X(s)}</text>`;

/** 把长标题按字数折行（中文按字、西文按词） */
export function wrapText(s, maxChars, maxLines = 2) {
  const chars = [...String(s ?? '')];
  const lines = [];
  let cur = '';
  for (const ch of chars) {
    if ([...cur].length >= maxChars) {
      // 西文尽量在空格处断
      const sp = cur.lastIndexOf(' ');
      if (sp > maxChars * 0.5 && /[A-Za-z]/.test(ch)) { lines.push(cur.slice(0, sp)); cur = cur.slice(sp + 1) + ch; }
      else { lines.push(cur); cur = ch; }
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] = keep[maxLines - 1].slice(0, -1) + '…'; return keep; }
  return lines;
}

export function renderPoster(plan, opt = {}) {
  const scale = Number(opt.scale) || 1;
  const W = POSTER.w, H = POSTER.h;
  const ink = '#1c1916', paper = '#fbf5e8', red = '#b23a2f', grey = '#6a6156', line = '#c9bca4';
  const left = 150, right = W - 70, mw = right - left;
  const p = [];
  p.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}" data-poster="1" data-w="${W}" data-h="${H}" data-theme="${X(plan.themeId)}" data-date="${X(plan.date)}" data-aigc="true">`);
  p.push(`<title>${X(plan.name)} · 活动海报</title>`);
  p.push(`<metadata id="aigc-meta">${JSON.stringify({ aigc: true, label: AIGC_LABEL, generatedBy: '本地模板（planner.mjs renderPoster）', w: W, h: H, theme: plan.themeId, date: plan.date }).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</metadata>`);
  // 底
  p.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${paper}"/>`);
  // 左侧竖脊：主办方逐字竖排 + 期号
  p.push(`<rect x="0" y="0" width="104" height="${H}" fill="${ink}"/>`);
  const orgChars = [...ORG.replace(/\s/g, '')];
  let y = 96;
  for (const ch of orgChars) { p.push(`<text x="52" y="${y}" font-size="26" fill="${paper}" text-anchor="middle" font-family="'PingFang SC','Microsoft YaHei',sans-serif">${X(ch)}</text>`); y += 32; }
  p.push(`<text x="52" y="${H - 40}" font-size="20" fill="${paper}" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" letter-spacing="2">NO.24</text>`);
  p.push(`<line x1="104" y1="0" x2="104" y2="${H}" stroke="${ink}" stroke-width="2"/>`);

  // 顶栏小字：类型 / 免费 / 限额
  p.push(tx(left, 92, `${plan.kind} · 免费 · 限额 ${plan.capacity} 人`, { fs: 26, fill: red, fw: 700, ls: 2 }));
  p.push(`<line x1="${left}" y1="118" x2="${right}" y2="118" stroke="${ink}" stroke-width="2"/>`);

  // 日期巨型数字（等宽）+ 周六 / 时间
  p.push(tx(left - 6, 372, plan.dateShort, { fs: 232, fw: 700, mono: true, fill: ink, ls: -6 }));
  p.push(tx(right, 236, plan.week, { fs: 56, fw: 700, anchor: 'end', fill: red }));
  p.push(tx(right, 300, plan.timeLabel, { fs: 44, mono: true, anchor: 'end', fill: ink }));
  p.push(tx(right, 352, plan.date.slice(0, 4) + ' 年 · ' + SITE, { fs: 24, anchor: 'end', fill: grey }));
  p.push(`<line x1="${left}" y1="410" x2="${right}" y2="410" stroke="${line}" stroke-width="2"/>`);

  // 主题大字（两行）
  p.push(tx(left + mw / 2, 566, plan.posterL1, { fs: plan.posterL1.length > 8 ? 88 : 108, fw: 700, anchor: 'middle', fill: ink, ls: 6 }));
  const l2 = [...String(plan.posterL2 || '')];
  const l2lines = wrapText(plan.posterL2, 15, 2);
  let ly = 664;
  for (const ln of l2lines) { p.push(tx(left + mw / 2, ly, ln, { fs: l2lines.length > 1 || ln.length > 12 ? 50 : 62, fw: 700, anchor: 'middle', fill: red, ls: 2 })); ly += 70; }
  // 副题
  for (const [i, ln] of wrapText(plan.sub, 24, 2).entries()) p.push(tx(left + mw / 2, ly + 8 + i * 40, ln, { fs: 28, anchor: 'middle', fill: grey }));

  // 地点条
  const by = 880;
  p.push(`<rect x="${left}" y="${by}" width="${mw}" height="92" fill="${ink}"/>`);
  p.push(tx(left + 24, by + 40, '地点', { fs: 22, fill: '#d9cfbc', ls: 4 }));
  const pl = wrapText(plan.place, 26, 2);
  for (const [i, ln] of pl.entries()) p.push(tx(left + 24, by + (pl.length > 1 ? 66 + i * 28 : 76), ln, { fs: 28, fw: 700, fill: paper }));

  // 流程（开票式四行）
  const sy = 1024;
  p.push(tx(left, sy, '流 程', { fs: 22, fill: red, fw: 700, ls: 4 }));
  p.push(`<line x1="${left}" y1="${sy + 14}" x2="${right}" y2="${sy + 14}" stroke="${line}" stroke-width="2"/>`);
  const rows = plan.schedule.slice(0, 4);
  rows.forEach((r, i) => {
    const ry = sy + 52 + i * 44;
    p.push(tx(left, ry, r.t, { fs: 26, mono: true, fw: 700, fill: ink }));
    p.push(tx(left + 104, ry, r.what, { fs: 26, fill: ink }));
  });

  // 底条：余位 / 报名方式
  const fy = 1236;
  p.push(`<line x1="${left}" y1="${fy - 30}" x2="${right}" y2="${fy - 30}" stroke="${ink}" stroke-width="2.5"/>`);
  p.push(tx(left, fy + 22, '报名', { fs: 24, fill: red, fw: 700, ls: 4 }));
  p.push(tx(left + 84, fy + 22, plan.taken >= plan.capacity ? '名额已满，可登记候补' : `余位 ${plan.left} / ${plan.capacity} · 现场扫码报名`, { fs: 34, fw: 700, fill: ink }));
  p.push(tx(left, fy + 66, plan.meet, { fs: 22, fill: grey }));

  // AI 生成标识（右下角，图上角标）
  p.push(`<g id="aigc-badge"><rect x="${right - 176}" y="${H - 84}" width="176" height="44" fill="${paper}" stroke="${red}" stroke-width="2"/><text x="${right - 88}" y="${H - 52}" font-size="24" font-family="'PingFang SC','Microsoft YaHei',sans-serif" font-weight="700" fill="${red}" text-anchor="middle">${X(AIGC_LABEL)}</text></g>`);
  p.push(`<line x1="0" y1="${H - 4}" x2="${W}" y2="${H - 4}" stroke="${red}" stroke-width="4"/>`);
  p.push('</svg>');
  const svg = p.join('');
  const spec = { w: W * scale, h: H * scale, wMm: Math.round((W * scale / 96) * 25.4), hMm: Math.round((H * scale / 96) * 25.4), ratio: '4:5', scale, format: 'SVG 矢量', theme: plan.themeId, date: plan.date, theme_name: plan.name };
  return { svg, spec };
}

export function auditPoster(svg, spec, plan) {
  const errs = [];
  if (!/^<svg[^>]+viewBox="0 0 1080 1350"/.test(svg)) errs.push('海报缺 viewBox 0 0 1080 1350');
  if (!svg.includes(`width="${spec.w}"`) || !svg.includes(`height="${spec.h}"`)) errs.push('海报宽高与规格不符');
  if (/<image\b|href="https?:|data:image|@font-face|url\(/i.test(svg)) errs.push('海报里不该有外链 / 位图 / 内嵌字体');
  if (!svg.includes(AIGC_LABEL)) errs.push('海报缺 AI 生成标识');
  if (!svg.includes('"aigc":true')) errs.push('海报元数据缺 aigc 字段');
  if (plan) {
    if (!svg.includes(X(plan.dateShort)) || !svg.includes(plan.week)) errs.push('海报缺日期或星期');
    if (!svg.includes(X(plan.timeLabel))) errs.push('海报缺活动时间');
    if (!svg.includes(X(plan.posterL1))) errs.push('海报缺主题大字');
    if (!svg.includes(X(plan.kind))) errs.push('海报缺活动类型');
    if (!svg.includes('余位') && !svg.includes('名额已满')) errs.push('海报缺余位 / 满员 状态');
    if (!svg.includes(X(ORG.replace(/\s/g, '').slice(0, 2)))) errs.push('海报缺主办方竖脊');
  }
  return { ok: errs.length === 0, errs };
}

/* ============================== 报名表 / 校验 / 导出 / ICS / 小结 ============================== */

export const FORM = {
  fields: [
    { key: 'name', label: '称呼', required: true, max: 12, note: '怎么称呼你（2–12 个字）' },
    { key: 'contact', label: '联系方式', required: true, note: '手机号或邮箱；仅用于本场活动联络与签到' },
    { key: 'session', label: '场次', required: true, note: '从下方场次里选一场' },
  ],
  collects: ['称呼', '联系方式', '场次'],
  purpose: PURPOSE,
};

/** 校验报名：只收三项，校验格式与名额 */
export function checkSignup(plan, body, existing = []) {
  const raw = body || {};
  const name = String(raw.name == null ? '' : raw.name).trim();
  const contact = String(raw.contact == null ? '' : raw.contact).trim();
  const session = String(raw.session == null ? '' : raw.session).trim();
  if (!name) return { ok: false, status: 400, error: '称呼不能空，写一个怎么称呼你就行。' };
  if ([...name].length < 2) return { ok: false, status: 400, error: '称呼至少 2 个字。' };
  if ([...name].length > 12) return { ok: false, status: 400, error: '称呼最多 12 个字。' };
  if (/[<>{}]/.test(name)) return { ok: false, status: 400, error: '称呼里不要放尖括号或花括号。' };
  if (!contact) return { ok: false, status: 400, error: '留一个联系方式（手机号或邮箱），活动有变要通知到你。' };
  const ck = contactKind(contact);
  if (!ck) return { ok: false, status: 400, error: '联系方式只收 11 位手机号或邮箱，其他格式不收。' };
  if (!session) return { ok: false, status: 400, error: '选一个场次。' };
  const se = sessionOf(plan, session);
  if (!se) return { ok: false, status: 400, error: '场次只有：' + plan.sessions.map((s) => s.id).join(' / ') + '。' };
  const active = (existing || []).filter((r) => r.status !== 'cancelled');
  if (active.some((r) => r.contact === contact && r.session === session)) return { ok: false, status: 409, error: '这个联系方式已经报过这一场了，不用重复报。' };
  const seNow = plan.sessions.find((s) => s.id === session);
  // 单场余位以「现有有效报名」实时算，不依赖调用方事先把 signups 传进 buildPlan
  const seats = seNow ? (seNow.seats || Math.round(plan.capacity / plan.sessions.length)) : 0;
  const inSeat = active.filter((r) => r.session === session).length;
  if (!seNow || seats - inSeat <= 0) return { ok: false, status: 409, error: '这一场名额满了，换一场或者下回早点来。' };
  if (active.length >= plan.capacity) return { ok: false, status: 409, error: '总名额已满（' + plan.capacity + ' 人），可以等下期。' };
  return { ok: true, row: { name, contact, contactKind: ck, session } };
}

export function makeIcs(plan, row) {
  const se = plan.sessions.find((s) => s.id === row.session) || plan.sessions[0];
  const parts = String(se.label).split('–');
  const st = parts[0].trim();
  const en = (parts[1] || plan.end).replace(/\s.*$/, '').trim();
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const L = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SAIG24//CulturalEvent28//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:saig24-' + row.id + '@local',
    'DTSTAMP:' + stamp,
    'DTSTART:' + utcStamp(plan.date, st),
    'DTEND:' + utcStamp(plan.date, en),
    'SUMMARY:' + plan.name,
    'LOCATION:' + plan.place,
    'DESCRIPTION:' + ('场次 ' + se.label + '，集合：' + plan.meet + '。主办：' + ORG + '。报名信息只用于本场活动。'),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return L.join('\r\n') + '\r\n';
}

/** 名单导出：脱敏 CSV（称呼 / 场次 / 联系方式 / 状态 / 可核对编号） */
export function csvOf(plan, signups) {
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const stName = { signed: '已报名', reminded: '已提醒', attended: '已到场', cancelled: '已取消' };
  const lines = [[q('编号'), q('称呼'), q('场次'), q('联系方式（脱敏）'), q('状态'), q('报名时间')].join(',')];
  for (const r of signups || []) {
    const se = plan.sessions.find((s) => s.id === r.session);
    lines.push([q(r.id), q(r.name), q(se ? se.label : r.session), q(maskContact(r.contact)), q(stName[r.status] || r.status), q((r.at || '').replace('T', ' ').slice(0, 19))].join(','));
  }
  return '\ufeff' + lines.join('\r\n') + '\r\n';
}

/** 活动后一页小结 */
export function buildSummary(plan, signups = [], reminders = [], opt = {}) {
  const all = signups || [];
  const active = all.filter((r) => r.status !== 'cancelled');
  const attended = active.filter((r) => r.status === 'attended').length;
  const cancelled = all.filter((r) => r.status === 'cancelled').length;
  const rate = active.length ? Math.round((attended / active.length) * 100) : 0;
  const fill = Math.round((active.length / plan.capacity) * 100);
  const bySession = plan.sessions.map((s) => ({
    label: s.label,
    signed: active.filter((r) => r.session === s.id).length,
    attended: active.filter((r) => r.session === s.id && r.status === 'attended').length,
  }));
  const highlights = [];
  if (attended > 0) highlights.push(`到场 ${attended} 人，到场率 ${rate}%（${active.length} 人报名）`);
  else highlights.push(`已报名 ${active.length} 人，名单已生成，到场数据待活动当天签到后补`);
  highlights.push(`名额 ${plan.capacity} 人，报名占位 ${fill}%；提醒共 ${reminders.filter((x) => x.kind === 'before').length} 条、确认提醒 ${reminders.filter((x) => x.kind === 'confirm').length} 条`);
  highlights.push(`预算 ¥${plan.budget.total}（物料 ¥${plan.materialsTotal} + 其他 ¥${plan.budget.otherTotal}），人均约 ¥${plan.budget.perHead}`);
  const issues = [];
  if (cancelled > 0) issues.push(`临时取消 ${cancelled} 人，下次建议留 10% 候补名额`);
  else issues.push('本次没有取消记录；仍建议在提醒里说明「来不了请提前告知」，方便释放名额');
  issues.push('纸质物料按报名数备，签到表与号码贴可复用上一场余量');
  const next = [
    '报名表固定只收称呼、联系方式、场次三项，用途声明放在提交按钮上方',
    '活动前 1 天发一次站内提醒（附 ics 日历），活动后 24 小时内出小结',
  ];
  return {
    title: '活动小结 · ' + plan.name,
    event: { name: plan.name, kind: plan.kind, date: plan.date, week: plan.week, time: plan.timeLabel, place: plan.place, org: ORG },
    stats: { capacity: plan.capacity, signed: active.length, attended, cancelled, rate, fill, reminders: (reminders || []).length, bySession },
    budget: { total: plan.budget.total, materials: plan.materialsTotal, other: plan.budget.otherTotal, perHead: plan.budget.perHead },
    highlights, issues, next,
    at: opt.at || new Date().toISOString(), by: opt.by || '策划人本人',
    aigc: AIGC_LABEL,
  };
}

/** 一页小结 → 人读纯文本（可复制 / 下载） */
export function summaryText(s) {
  const L = [];
  L.push('【' + s.title + '】');
  L.push(`${s.event.date}（${s.event.week}）${s.event.time} · ${s.event.place}`);
  L.push(`主办：${s.event.org}`);
  L.push('');
  L.push('一、到场');
  L.push(`  名额 ${s.stats.capacity} 人 · 报名 ${s.stats.signed} 人 · 到场 ${s.stats.attended} 人 · 到场率 ${s.stats.rate}% · 取消 ${s.stats.cancelled} 人`);
  for (const b of s.stats.bySession) L.push(`  · ${b.label}：报名 ${b.signed} 人，到场 ${b.attended} 人`);
  L.push('');
  L.push('二、预算');
  L.push(`  合计 ¥${s.budget.total}（物料 ¥${s.budget.materials} + 其他 ¥${s.budget.other}），人均约 ¥${s.budget.perHead}`);
  L.push('');
  L.push('三、做得好的');
  for (const h of s.highlights) L.push('  · ' + h);
  L.push('');
  L.push('四、下次改进');
  for (const h of s.issues) L.push('  · ' + h);
  L.push('');
  L.push('五、下期沿用');
  for (const h of s.next) L.push('  · ' + h);
  L.push('');
  L.push(`（${s.aigc} · 生成于 ${String(s.at).replace('T', ' ').slice(0, 19)} · ${s.by}）`);
  return L.join('\r\n');
}

/** 文案文本（复制宣传文案用） */
export function promoText(plan) {
  return [plan.name, '', plan.promo.slogan, '', plan.promo.body, '', `${plan.dateLabel}（${plan.week}）${plan.timeLabel}｜${plan.place}`, `免费 · 限额 ${plan.capacity} 人 · 报名后站内提醒`, '', '短文案：' + plan.promo.short].join('\r\n');
}

export function seed() {
  const t = THEMES[0];
  const at = (m) => '2026-12-18T09:' + String(m).padStart(2, '0') + ':00+08:00';
  const rows = [
    { id: 'r01', name: '周阿姨', contact: '13800000001', contactKind: '手机', session: 's1', at: at(10), status: 'signed' },
    { id: 'r02', name: '小林', contact: 'lin@example.com', contactKind: '邮箱', session: 's1', at: at(14), status: 'signed' },
    { id: 'r03', name: '阿哲', contact: '13900000003', contactKind: '手机', session: 's2', at: at(21), status: 'signed' },
  ];
  const reminders = rows.map((r, i) => ({
    id: 'm' + String(i + 1).padStart(3, '0'), rid: r.id, to: r.name, kind: 'confirm',
    text: `已收到「${t.name}」的报名（${r.session === 's1' ? t.sessions[0].label : t.sessions[1].label}）。${t.date.replace(/-/g, '.')} ${t.start} 在${t.meet}，凭称呼签到。`,
    at: r.at, by: '系统（报名成功即生成）', status: '已生成',
  }));
  return { v: 1, seed: 20261224, theme: t.id, seq: rows.length, mseq: reminders.length, signups: rows, reminders, summary: null, log: [{ at: at(5), by: '策划人本人', act: '建活动', detail: '主题：' + t.name }], createdAt: at(0) };
}