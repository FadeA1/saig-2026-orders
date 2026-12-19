// #21 老顾客复购助手 · 业务纯函数与种子数据（零依赖 Node ≥18）
// 红线：未经顾客同意不发任何消息 —— 所有对外提醒先入「待发送」队列，必须 Prefs.ok === true 且队列渠道与顾客同意方式一致才允许发出（canNotify / sendMessage 双处拦截）；入会不默认勾选同意。
// 数据全部为虚构示例（19 位街坊，手机号只保留尾号 4 位）。

export const SHOP = { name: '陶仙居鱼籽炸酱面', short: '陶仙居', city: '老街店', owner: '店主本人' };
export const TODAY = '2026-12-18';
export const WINDOW_DAYS = 30;      // 复购率统计窗口：含今天在内近 30 天
export const REPEAT_MIN = 2;        // 窗口内到店 ≥ 2 次算复购
export const SILENT_DAYS = 7;       // 超过 7 天未到店算沉默
export const CHANNELS = ['到店提醒', '微信服务通知', '短信'];
export const REDEEM_UNIT = 100;     // 每 100 积分兑 5 元券
export const REDEEM_VALUE = 5;
export const WELCOME = { amount: 10, minSpend: 30, days: 90, title: '入会礼券 · 满30减10' };
export const POINTS_PER_YUAN = 1;   // 消费 1 元得 1 积分
export const JOIN_BONUS = 10;       // 入会送 10 积分

const pad3 = (n) => String(n).padStart(3, '0');
const shift = (iso, days) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
export const daysAgo = (iso) => Math.round((Date.parse(TODAY + 'T00:00:00Z') - Date.parse(iso + 'T00:00:00Z')) / 86400000);
export const dateOf = (offset) => shift(TODAY, -offset);
const cents = (n) => Math.round(Number(n) * 100) / 100;

/* ================= 一、虚构会员与到店记录 ================= */
// visits: [距今天数, 消费金额（元）]；offset 0 = 2026-12-18（今天）
const RAW = [
  { id: 'm01', name: '李桂兰', tail: '4821', birthday: '12-05', joinedAt: '2026-09-12', ok: true, channel: '到店提醒', used: 0, visits: [[0, 22], [1, 18], [2, 26], [4, 22], [5, 22], [7, 30], [8, 18], [10, 22], [11, 26], [12, 22], [14, 14], [15, 22], [17, 26], [18, 18], [19, 22], [21, 30], [22, 22], [24, 26], [25, 18], [26, 22], [28, 22], [29, 26]] },
  { id: 'm02', name: '王守义', tail: '7712', birthday: '03-18', joinedAt: '2026-09-20', ok: true, channel: '到店提醒', used: 0, visits: [[2, 44], [9, 22], [33, 18], [44, 26]] },
  { id: 'm03', name: '张秀英', tail: '2095', birthday: '07-02', joinedAt: '2026-10-05', ok: false, channel: '到店提醒', used: 0, visits: [[3, 18], [40, 14]] },
  { id: 'm04', name: '刘志强', tail: '6603', birthday: '12-22', joinedAt: '2026-09-28', ok: true, channel: '微信服务通知', used: 0, visits: [[0, 29], [8, 29], [15, 44], [19, 30], [35, 29]] },
  { id: 'm05', name: '赵春梅', tail: '3157', birthday: '05-11', joinedAt: '2026-10-11', ok: true, channel: '到店提醒', used: 0, visits: [[5, 14], [19, 14], [42, 18]] },
  { id: 'm06', name: '孙德福', tail: '9042', birthday: '08-30', joinedAt: '2026-10-15', ok: true, channel: '短信', used: 0, visits: [[11, 22], [31, 22], [47, 22]] },
  { id: 'm07', name: '周玉兰', tail: '5528', birthday: '11-09', joinedAt: '2026-09-05', ok: true, channel: '到店提醒', used: 0, visits: [[2, 18], [16, 26], [24, 12], [38, 26]] },
  { id: 'm08', name: '吴国庆', tail: '1376', birthday: '01-25', joinedAt: '2026-10-20', ok: true, channel: '微信服务通知', used: 0, visits: [[3, 29], [12, 29], [30, 29], [45, 18]] },
  { id: 'm09', name: '郑小燕', tail: '8400', birthday: '04-14', joinedAt: '2026-09-18', ok: true, channel: '到店提醒', used: 0, visits: [[34, 22], [48, 18]] },
  { id: 'm10', name: '冯建军', tail: '2914', birthday: '12-30', joinedAt: '2026-10-22', ok: true, channel: '到店提醒', used: 0, visits: [[13, 22], [49, 22]] },
  { id: 'm11', name: '何淑芬', tail: '7365', birthday: '06-06', joinedAt: '2026-11-01', ok: false, channel: '到店提醒', used: 0, visits: [[10, 12], [32, 12]] },
  { id: 'm12', name: '许文斌', tail: '4083', birthday: '02-19', joinedAt: '2026-10-08', ok: true, channel: '到店提醒', used: 0, visits: [[22, 26], [38, 26]] },
  { id: 'm13', name: '宋丽华', tail: '9630', birthday: '09-27', joinedAt: '2026-10-30', ok: false, channel: '微信服务通知', used: 0, visits: [[0, 18], [31, 22]] },
  { id: 'm14', name: '邓志明', tail: '5207', birthday: '12-08', joinedAt: '2026-11-08', ok: true, channel: '到店提醒', used: 0, visits: [[3, 8]] },
  { id: 'm15', name: '高月娥', tail: '6719', birthday: '10-03', joinedAt: '2026-09-22', ok: false, channel: '到店提醒', used: 0, visits: [[33, 18], [50, 22]] },
  { id: 'm16', name: '罗永康', tail: '3854', birthday: '03-03', joinedAt: '2026-10-19', ok: true, channel: '短信', used: 0, visits: [[6, 22], [14, 26], [39, 22]] },
  { id: 'm17', name: '谢桂芳', tail: '1129', birthday: '05-20', joinedAt: null, ok: false, channel: '到店提醒', used: 0, visits: [[4, 14]] },
  { id: 'm18', name: '韩立新', tail: '6038', birthday: '08-08', joinedAt: null, ok: false, channel: '到店提醒', used: 0, visits: [[2, 22], [10, 22], [18, 22]] },
  { id: 'm19', name: '曹淑珍', tail: '2291', birthday: '11-15', joinedAt: null, ok: false, channel: '到店提醒', used: 0, visits: [[15, 12]] },
];

/* ================= 二、种子 ================= */

export function seed() {
  const members = [];
  const visits = [];
  const coupons = [];
  const pointLog = [];
  const outbox = [];
  const log = [];
  let vseq = 0, cseq = 0, qseq = 0;

  for (const r of RAW) {
    const joined = !!r.joinedAt;
    members.push({
      id: r.id, name: r.name, tail: r.tail, birthday: r.birthday,
      joined, joinedAt: r.joinedAt || null,
      prefs: { ok: joined ? r.ok === true : false, channel: r.channel, at: r.joinedAt || null, revokedAt: null },
      points: { total: 0, used: joined ? r.used : 0 },
    });
    for (const [off, amount] of r.visits) {
      vseq += 1;
      visits.push({ id: 'v' + pad3(vseq), memberId: r.id, date: dateOf(off), amount });
    }
  }
  const byId = Object.fromEntries(members.map((m) => [m.id, m]));

  // 积分：入会礼 10 分 + 消费 1 元 1 分（只算已入会期间；本演示把全部消费都算在内）
  for (const m of members) {
    if (!m.joined) continue;
    const sum = visits.filter((v) => v.memberId === m.id).reduce((s, v) => s + v.amount, 0);
    m.points.total = JOIN_BONUS + sum;
    pointLog.push({ at: m.joinedAt, memberId: m.id, delta: JOIN_BONUS, why: '入会礼' });
    pointLog.push({ at: TODAY, memberId: m.id, delta: sum, why: '历史消费累计（1 元 = 1 分）' });
    if (m.points.used > 0) pointLog.push({ at: '2026-11-21', memberId: m.id, delta: -m.points.used, why: '此前兑换过券' });
  }

  // 券：入会礼券（部分已用）+ 12 月生日券 + 一张上月过期的生日券
  const addCoupon = (c) => { cseq += 1; const row = { id: 'c' + pad3(cseq), ...c }; coupons.push(row); return row; };
  for (const m of members) {
    if (!m.joined) continue;
    const used = (m.id === 'm01' || m.id === 'm02');
    addCoupon({
      memberId: m.id, kind: 'welcome', title: WELCOME.title, amount: WELCOME.amount, minSpend: WELCOME.minSpend,
      status: used ? 'used' : 'unused', issuedAt: m.joinedAt, expiresAt: shift(m.joinedAt, WELCOME.days),
      usedAt: used ? (m.id === 'm01' ? '2026-11-21' : '2026-12-10') : null,
      orderAmount: used ? (m.id === 'm01' ? 34 : 44) : null,
    });
  }
  for (const id of ['m01', 'm04', 'm10', 'm14']) {
    addCoupon({ memberId: id, kind: 'birthday', title: '生日券 · 满30减12', amount: 12, minSpend: 30, status: 'unused', issuedAt: '2026-12-01', expiresAt: '2026-12-31', usedAt: null, orderAmount: null });
  }
  addCoupon({ memberId: 'm07', kind: 'birthday', title: '生日券 · 满30减12', amount: 12, minSpend: 30, status: 'expired', issuedAt: '2026-11-01', expiresAt: '2026-11-30', usedAt: null, orderAmount: null });
  addCoupon({ memberId: 'm09', kind: 'wake', title: '沉睡唤醒券 · 满20减6', amount: 6, minSpend: 20, status: 'unused', issuedAt: '2026-12-15', expiresAt: '2026-12-31', usedAt: null, orderAmount: null });

  // 先把过了有效期的未用券标成已过期，保证「未用」的券都能用
  for (const c of coupons) {
    if (c.status === 'unused' && c.expiresAt < TODAY) c.status = 'expired';
  }

  // 待发送队列：只给「已同意接收」的会员排提醒（未同意的根本排不进来）
  const pushMsg = (memberId, createdAt, over = {}) => {
    qseq += 1;
    const m = byId[memberId];
    const last = visits.filter((v) => v.memberId === memberId).map((v) => v.date).sort().pop() || TODAY;
    const row = { id: 'q' + pad3(qseq), memberId, channel: m.prefs.channel, kind: '到店提醒', text: nudgeText(m, daysAgo(last)), status: 'queued', createdAt, sentAt: null, cancelledAt: null, by: SHOP.owner, ...over };
    outbox.push(row);
    return row;
  };
  pushMsg('m04', '2026-12-12', { status: 'sent', sentAt: '2026-12-12', text: '刘志强您好，您的生日券 12 月 31 日到期，到店报尾号 6603 就能用。' });
  pushMsg('m09', '2026-12-17');
  pushMsg('m12', '2026-12-17');
  pushMsg('m14', '2026-12-17');
  pushMsg('m06', '2026-12-17');
  pushMsg('m02', '2026-12-17');

  log.push({ at: '2026-12-17T09:20:00+08:00', by: SHOP.owner, act: '排提醒', detail: '给 5 位顾客排了到店提醒（待发送，顾客同意后才发）' });

  return { v: 1, seed: 20261221, members, visits, coupons, pointLog, outbox, log, cseq, qseq, vseq, createdAt: new Date().toISOString() };
}

/* ================= 三、提醒文案与同意校验 ================= */

/** 到店提醒文案（只用事实：多久没来、积分照常、尾号报给店员） */
export function nudgeText(member, days) {
  const d = Number(days);
  const tail = member.tail ? `报尾号 ${member.tail} ` : '';
  const head = member.name ? `${member.name}您好，` : '您好，';
  return d >= 1
    ? `${head}您有 ${d} 天没来吃面了。${tail}积分照常累计，到店可跟店员说想把面煮软一点。`
    : `${head}今天店里有现煮的面，${tail}积分照常累计。`;
}

/** 顾客是否同意接收提醒：入会 + 明确同意 + 渠道在可选列表里 */
export function canNotify(member) {
  return !!(member && member.joined && member.prefs && member.prefs.ok === true && CHANNELS.includes(member.prefs.channel));
}

/* ================= 四、会员摘要与复购统计 ================= */

export function lastVisit(memberId, visits) {
  const ds = visits.filter((v) => v.memberId === memberId).map((v) => v.date).sort();
  return ds.length ? ds[ds.length - 1] : null;
}

/** 窗口 [end-offset ... ]：offset 0..days-1 内该会员的到店次数 */
export function visitsInWindow(memberId, visits, days = WINDOW_DAYS, startOffset = 0) {
  const lo = dateOf(startOffset + days - 1), hi = dateOf(startOffset);
  return visits.filter((v) => v.memberId === memberId && v.date >= lo && v.date <= hi).length;
}

/** 窗口统计：期内到店 ≥1 次的会员为活跃，≥2 次为复购 */
export function windowStats(members, visits, days = WINDOW_DAYS, startOffset = 0) {
  const joined = members.filter((m) => m.joined);
  const rows = joined.map((m) => ({ id: m.id, name: m.name, n: visitsInWindow(m.id, visits, days, startOffset) }));
  const active = rows.filter((r) => r.n >= 1).map((r) => r.id);
  const repeat = rows.filter((r) => r.n >= REPEAT_MIN).map((r) => r.id);
  const rate = active.length ? repeat.length / active.length : 0;
  return { days, rows, active, repeat, activeCount: active.length, repeatCount: repeat.length, rate, rateText: (rate * 100).toFixed(1) + '%' };
}

/** 每位会员的展示摘要 */
export function memberFill(db, m) {
  const cs = db.coupons.filter((c) => c.memberId === m.id);
  const live = cs.filter((c) => c.status === 'unused' && c.expiresAt >= TODAY);
  const last = lastVisit(m.id, db.visits);
  const n30 = visitsInWindow(m.id, db.visits, WINDOW_DAYS, 0);
  const nPrev = visitsInWindow(m.id, db.visits, WINDOW_DAYS, WINDOW_DAYS);
  const days = last ? daysAgo(last) : null;
  const avail = m.joined ? Math.max(0, m.points.total - m.points.used) : 0;
  const queued = db.outbox.filter((q) => q.memberId === m.id && q.status === 'queued').length;
  return {
    id: m.id, name: m.name, tail: m.tail, birthday: m.birthday, joined: m.joined, joinedAt: m.joinedAt,
    ok: m.prefs.ok === true, channel: m.prefs.channel, consentAt: m.prefs.at, revokedAt: m.prefs.revokedAt,
    notify: canNotify(m),
    points: { total: m.points.total, used: m.points.used, avail },
    coupons: cs, liveCoupons: live.length,
    visits30: n30, visitsPrev: nPrev, lastVisit: last, daysSince: days,
    repeat: n30 >= REPEAT_MIN, silent: days !== null && days >= SILENT_DAYS, queued,
  };
}

export function stats(db) {
  const cur = windowStats(db.members, db.visits, WINDOW_DAYS, 0);
  const prev = windowStats(db.members, db.visits, WINDOW_DAYS, WINDOW_DAYS);
  // 近 6 周：每周（7 天）会员到店人次
  const weekly = [];
  for (let i = 5; i >= 0; i -= 1) {
    const lo = dateOf(i * 7 + 6), hi = dateOf(i * 7);
    const cnt = db.visits.filter((v) => { const m = db.members.find((x) => x.id === v.memberId); return m && m.joined && v.date >= lo && v.date <= hi; }).length;
    weekly.push({ label: lo.slice(5).replace('-', '/') + '–' + hi.slice(5).replace('-', '/'), count: cnt });
  }
  return {
    day: TODAY, windowDays: WINDOW_DAYS, repeatMin: REPEAT_MIN,
    active: cur.active, repeat: cur.repeat, activeCount: cur.activeCount, repeatCount: cur.repeatCount,
    rate: cur.rate, rateText: cur.rateText,
    prevRate: prev.rate, prevRateText: prev.rateText, prevActiveCount: prev.activeCount, prevRepeatCount: prev.repeatCount,
    delta: cur.rate - prev.rate, deltaText: ((cur.rate - prev.rate) * 100 >= 0 ? '+' : '') + ((cur.rate - prev.rate) * 100).toFixed(1) + 'pt',
    visits30: cur.rows.reduce((s, r) => s + r.n, 0),
    rows: cur.rows, weekly,
    formula: '复购率 = 近 30 天到店 ≥ 2 次的会员数 ÷ 近 30 天到店 ≥ 1 次的会员数',
  };
}

/* ================= 五、动作：入会 / 同意 / 退订 / 积分 / 券 / 提醒 ================= */

export function pushLog(db, act, detail) {
  db.log = db.log || [];
  db.log.push({ at: new Date().toISOString(), by: SHOP.owner, act, detail: detail || '' });
  if (db.log.length > 200) db.log = db.log.slice(-200);
}

function addCoupon(db, c) {
  db.cseq = (db.cseq || 0) + 1;
  const row = { id: 'c' + pad3(db.cseq), usedAt: null, orderAmount: null, ...c };
  db.coupons.push(row);
  return row;
}

/** 入会（一步完成）：加入会员 + 加入礼券 + 10 积分；是否同意接收提醒由 remind 决定，默认 false（不默认勾选） */
export function join(db, id, { remind = false, channel } = {}) {
  const m = db.members.find((x) => x.id === id);
  if (!m) return { status: 404, error: '没有这位顾客。' };
  if (m.joined) return { status: 409, error: '已经是会员了。' };
  const ch = CHANNELS.includes(channel) ? channel : '到店提醒';
  m.joined = true; m.joinedAt = TODAY;
  m.prefs = { ok: remind === true, channel: ch, at: TODAY, revokedAt: null };
  m.points = { total: JOIN_BONUS, used: 0 };
  db.pointLog.push({ at: TODAY, memberId: id, delta: JOIN_BONUS, why: '入会礼' });
  const c = addCoupon(db, { memberId: id, kind: 'welcome', title: WELCOME.title, amount: WELCOME.amount, minSpend: WELCOME.minSpend, status: 'unused', issuedAt: TODAY, expiresAt: shift(TODAY, WELCOME.days) });
  pushLog(db, '入会', `${m.name} 加入会员（一步完成）· 送${WELCOME.title} + ${JOIN_BONUS} 积分${remind === true ? ' · 同意接收提醒（' + ch + '）' : ' · 暂未同意接收提醒'}`);
  return { ok: true, memberId: id, welcomeCoupon: c, joinedAt: TODAY, remind: m.prefs.ok, channel: ch, points: { total: m.points.total, used: 0, avail: m.points.total } };
}

/** 同意 / 重新同意接收提醒（可选渠道） */
export function subscribe(db, id, channel) {
  const m = db.members.find((x) => x.id === id);
  if (!m) return { status: 404, error: '没有这位顾客。' };
  if (!m.joined) return { status: 400, error: '还没入会，先加入会员。' };
  const ch = channel === undefined || channel === null || channel === '' ? m.prefs.channel : channel;
  if (!CHANNELS.includes(ch)) return { status: 400, error: '只能选：' + CHANNELS.join(' / ') };
  if (m.prefs.ok === true && m.prefs.channel === ch) return { changed: false, channel: ch, note: '本来就是同意状态。' };
  m.prefs.ok = true; m.prefs.channel = ch; m.prefs.at = TODAY; m.prefs.revokedAt = null;
  pushLog(db, '同意提醒', `${m.name} 同意接收提醒（${ch}）`);
  return { changed: true, channel: ch };
}

/** 退订（一步完成）：停掉全部提醒，待发送的立刻取消；会员身份与积分券保留 */
export function unsubscribe(db, id) {
  const m = db.members.find((x) => x.id === id);
  if (!m) return { status: 404, error: '没有这位顾客。' };
  if (!m.joined) return { status: 400, error: '还没入会。' };
  const was = m.prefs.ok === true;
  let cancelled = 0;
  for (const q of db.outbox) {
    if (q.memberId === id && q.status === 'queued') { q.status = 'cancelled'; q.cancelledAt = TODAY; cancelled += 1; }
  }
  m.prefs.ok = false; m.prefs.revokedAt = TODAY;
  if (was || cancelled) pushLog(db, '退订', `${m.name} 退订全部提醒（一步完成）· 取消待发送 ${cancelled} 条 · 会员身份与积分券保留`);
  return { changed: was, cancelled, channel: m.prefs.channel };
}

/** 积分兑券：每 100 分兑 5 元券（满 20 可用，30 天有效） */
export function redeem(db, id, points) {
  const m = db.members.find((x) => x.id === id);
  if (!m) return { status: 404, error: '没有这位顾客。' };
  if (!m.joined) return { status: 400, error: '还没入会。' };
  const p = points;
  if (typeof p !== 'number' || !Number.isInteger(p) || p <= 0) return { status: 400, error: '兑换积分要传正整数（数字）。' };
  if (p % REDEEM_UNIT !== 0) return { status: 400, error: `只能按 ${REDEEM_UNIT} 分的整数倍兑换。` };
  const avail = m.points.total - m.points.used;
  if (p > avail) return { status: 400, error: `可用积分只有 ${avail} 分，不够兑 ${p} 分。` };
  const value = (p / REDEEM_UNIT) * REDEEM_VALUE;
  m.points.used += p;
  db.pointLog.push({ at: TODAY, memberId: id, delta: -p, why: `兑换 ${value} 元券` });
  const c = addCoupon(db, { memberId: id, kind: 'points', title: `积分兑换券 · 满20减${value}`, amount: value, minSpend: 20, status: 'unused', issuedAt: TODAY, expiresAt: shift(TODAY, 30) });
  pushLog(db, '积分兑券', `${m.name} 用 ${p} 分兑了一张 ${value} 元券 · 余 ${m.points.total - m.points.used} 分`);
  return { coupon: c, spent: p, points: { total: m.points.total, used: m.points.used, avail: m.points.total - m.points.used } };
}

/** 用券核销：校验归属 / 状态 / 有效期 / 门槛，成功后按订单金额得积分 */
export function useCoupon(db, id, couponId, amount) {
  const m = db.members.find((x) => x.id === id);
  if (!m) return { status: 404, error: '没有这位顾客。' };
  if (!m.joined) return { status: 400, error: '还没入会。' };
  const c = db.coupons.find((x) => x.id === couponId);
  if (!c) return { status: 404, error: '没有这张券。' };
  if (c.memberId !== id) return { status: 400, error: '这张券不属于这位会员。' };
  if (c.status === 'used') return { status: 409, error: '这张券已经核销过了。' };
  if (c.status === 'expired' || c.expiresAt < TODAY) { if (c.status === 'unused') c.status = 'expired'; return { status: 409, error: `这张券 ${c.expiresAt} 已过期，不能核销。` }; }
  const a = Number(amount);
  if (!Number.isFinite(a) || a <= 0) return { status: 400, error: '订单金额要传大于 0 的数字。' };
  if (a < c.minSpend) return { status: 400, error: `订单 ${a} 元，没到这张券的门槛（满 ${c.minSpend} 元可用）。` };
  c.status = 'used'; c.usedAt = TODAY; c.orderAmount = a;
  const earned = Math.floor(a * POINTS_PER_YUAN);
  m.points.total += earned;
  db.pointLog.push({ at: TODAY, memberId: id, delta: earned, why: `消费 ¥${a} 得分` });
  pushLog(db, '用券', `${m.name} 用「${c.title}」核销订单 ¥${a} · 得 ${earned} 分 · 余 ${m.points.total - m.points.used} 分`);
  return { coupon: c, earned, discount: c.amount, paid: cents(a - c.amount), points: { total: m.points.total, used: m.points.used, avail: m.points.total - m.points.used } };
}

/** 排一条到店提醒进「待发送」队列：顾客没同意就排不进来 */
export function notify(db, id) {
  const m = db.members.find((x) => x.id === id);
  if (!m) return { status: 404, error: '没有这位顾客。' };
  if (!m.joined) return { status: 400, error: '还没入会，先加入会员。' };
  if (!canNotify(m)) return { status: 403, error: `${m.name} 没有同意接收提醒 —— 不能给 TA 排提醒，更不会发出去。` };
  db.qseq = (db.qseq || 0) + 1;
  const last = lastVisit(id, db.visits);
  const row = { id: 'q' + pad3(db.qseq), memberId: id, channel: m.prefs.channel, kind: '到店提醒', text: nudgeText(m, last ? daysAgo(last) : 0), status: 'queued', createdAt: TODAY, sentAt: null, cancelledAt: null, by: SHOP.owner };
  db.outbox.push(row);
  pushLog(db, '排提醒', `${m.name}：一条到店提醒进入待发送（${m.prefs.channel}）`);
  return { message: row };
}

/** 发一条待发送提醒：必须还在队列里 + 顾客此刻仍同意 + 渠道一致 */
export function sendMessage(db, msgId) {
  const q = db.outbox.find((x) => x.id === msgId);
  if (!q) return { status: 404, error: '没有这条提醒。' };
  if (q.status === 'sent') return { status: 409, error: '这条已经发过了。' };
  if (q.status === 'cancelled') return { status: 409, error: '顾客已退订，这条已取消，不能发。' };
  const m = db.members.find((x) => x.id === q.memberId);
  if (!m || !canNotify(m)) return { status: 403, error: '顾客没有同意接收（或已退订）—— 不能发。' };
  if (q.channel !== m.prefs.channel) return { status: 409, error: `顾客现在只同意「${m.prefs.channel}」，这条是「${q.channel}」，请重新排一条。` };
  q.status = 'sent'; q.sentAt = TODAY;
  pushLog(db, '发提醒', `${m.name}：${q.channel} · ${q.text.slice(0, 18)}…`);
  return { message: q };
}