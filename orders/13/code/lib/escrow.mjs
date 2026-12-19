// #13 担保结算的状态机与账本（纯函数，不依赖 HTTP，方便单测）
// 四种终局：放款 released / 自动退回 refunded / 转人工 disputed / 取消 cancelled
// 所有金额都是虚拟积分（单位「元」，仅演示记账），不经过任何真实资金渠道。
import { MAX_PER_ORDER } from './seed.mjs';

export const STATES = ['frozen', 'accepted', 'delivered', 'released', 'refunded', 'disputed', 'cancelled'];

/** 状态流转图（文档与页面公用） */
export const FLOW = {
  frozen: ['accepted', 'refunded', 'disputed', 'cancelled'], // 没人接超时→refunded；有争议→disputed；发单方取消→cancelled
  accepted: ['delivered', 'refunded', 'disputed'],
  delivered: ['released', 'disputed'],
  released: [],
  refunded: [],
  disputed: ['released', 'refunded'], // 人工裁决后：判给跑腿的→放款；判给发单的→退回
  cancelled: [],
};

const LABEL = {
  frozen: '已冻结（等接单）', accepted: '已接单（进行中）', delivered: '已送达（待确认）',
  released: '已放款', refunded: '已退回', disputed: '争议中（转人工）', cancelled: '已取消',
};
export const stateLabel = (s) => LABEL[s] || s;

function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
export function fmt(n) { return Number(n).toFixed(2); }

/** 记一条账本流水：每次余额变动都必须有它，且带 before/after */
export function post(db, entry) {
  const acct = db.accounts[entry.account];
  if (!acct) throw new Error('账户不存在：' + entry.account);
  const before = acct.balance;
  const after = round2(before + entry.delta);
  acct.balance = after;
  const row = {
    id: 'l_' + (db.ledger.length + 1).toString().padStart(4, '0'),
    seq: db.ledger.length + 1,
    at: new Date().toISOString(),
    ...entry,
    delta: round2(entry.delta),
    before: round2(before),
    after,
    orderId: entry.orderId || null,
  };
  db.ledger.push(row);
  return row;
}

export function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

/** 已冻结 + 已放款 在今天占用的额度（退回/取消的不占） */
export function usedToday(db, day = todayKey()) {
  return db.orders
    .filter((o) => (o.createdAt || '').slice(0, 10) === day && ['frozen', 'accepted', 'delivered', 'released', 'disputed'].includes(o.state))
    .reduce((s, o) => s + o.amount, 0);
}

export function validateLimits(db, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: '金额要是大于 0 的数字。' };
  // 最多两位小数（浮点误差容差 1e-6，避免 0.07 这类值被误判）
  const cents = Math.round(amount * 100);
  if (Math.abs(amount * 100 - cents) > 1e-6) return { ok: false, error: '金额最多两位小数。' };
  if (amount > db.limits.perOrder) return { ok: false, error: `单笔上限 ${db.limits.perOrder} 元，这单 ${fmt(amount)} 元超了。` };
  if (usedToday(db) + amount > db.limits.perDay) return { ok: false, error: `今天已占用 ${fmt(usedToday(db))} 元，再冻这单会超过每日上限 ${db.limits.perDay} 元。` };
  return { ok: true };
}

/** 下单：冻结跑腿费（从 me 划到 escrow），状态 frozen（等接单） */
export function createOrder(db, { amount, payeeId = null, note = '' }) {
  const amt = round2(Number(amount));
  const v = validateLimits(db, amt);
  if (!v.ok) return { ok: false, status: 400, error: v.error };
  if (db.accounts.me.balance < amt) return { ok: false, status: 400, error: `余额不够：我的钱包 ${fmt(db.accounts.me.balance)} 元，这单要冻 ${fmt(amt)} 元。` };
  const o = {
    id: 'o_' + (db.orders.length + 1).toString().padStart(3, '0'),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + (db.settings.acceptTimeoutSec || 60) * 1000).toISOString(),
    amount: amt,
    payeeId,
    payeeName: payeeId && db.accounts[payeeId] ? db.accounts[payeeId].name : null,
    note: String(note || '').slice(0, 80),
    state: 'frozen',
    history: [],
  };
  const rec = (state, text) => o.history.push({ at: new Date().toISOString(), state, text });
  rec('frozen', `下单冻结 ${fmt(amt)} 元`);
  db.orders.push(o);
  post(db, { type: 'freeze', account: 'me', delta: -amt, orderId: o.id, memo: `下单冻结 ${o.id}` });
  post(db, { type: 'freeze', account: 'escrow', delta: amt, orderId: o.id, memo: `收到冻结 ${o.id}` });
  return { ok: true, order: o };
}

function setState(db, o, state, text) {
  if (!FLOW[o.state].includes(state)) return { ok: false, status: 409, error: `当前状态「${stateLabel(o.state)}」不能变成「${stateLabel(state)}」。` };
  o.state = state;
  o.history.push({ at: new Date().toISOString(), state, text });
  return { ok: true };
}

/** 接单：指定跑腿的人（钱包 id），frozen → accepted */
export function acceptOrder(db, orderId, payeeId) {
  const o = db.orders.find((x) => x.id === orderId);
  if (!o) return { ok: false, status: 404, error: '没有这个订单。' };
  if (!db.accounts[payeeId] || payeeId === 'me' || payeeId === 'escrow') return { ok: false, status: 400, error: '接单人不对。' };
  const r = setState(db, o, 'accepted', `由 ${db.accounts[payeeId].name} 接单`);
  if (!r.ok) return r;
  o.payeeId = payeeId;
  o.payeeName = db.accounts[payeeId].name;
  o.acceptedAt = new Date().toISOString();
  return { ok: true, order: o };
}

/** 标记送达：accepted → delivered */
export function deliverOrder(db, orderId) {
  const o = db.orders.find((x) => x.id === orderId);
  if (!o) return { ok: false, status: 404, error: '没有这个订单。' };
  const r = setState(db, o, 'delivered', '跑腿方标记已送达，等发单方确认');
  if (!r.ok) return r;
  o.deliveredAt = new Date().toISOString();
  return { ok: true, order: o };
}

/** 确认收到：放到跑腿方钱包（delivered → released）；或冻结后直接取消（frozen → cancelled 退回） */
export function releaseOrder(db, orderId) {
  const o = db.orders.find((x) => x.id === orderId);
  if (!o) return { ok: false, status: 404, error: '没有这个订单。' };
  if (!o.payeeId) return { ok: false, status: 400, error: '还没人接单，不能放款。' };
  const r = setState(db, o, 'released', `发单方确认收到，放款 ${fmt(o.amount)} 元给 ${o.payeeName}`);
  if (!r.ok) return r;
  o.releasedAt = new Date().toISOString();
  post(db, { type: 'release', account: 'escrow', delta: -o.amount, orderId: o.id, memo: `放款 ${o.id} 出托管` });
  post(db, { type: 'release', account: o.payeeId, delta: o.amount, orderId: o.id, memo: `放款 ${o.id} 到 ${o.payeeName}` });
  return { ok: true, order: o };
}

/** 退回：超时没人接 / 发单方取消（frozen → cancelled）；已接单后的协商退回 / 争议裁决判给发单方（→ refunded） */
export function refundOrder(db, orderId, { reason = '超时没人接单，自动退回', manual = false } = {}) {
  const o = db.orders.find((x) => x.id === orderId);
  if (!o) return { ok: false, status: 404, error: '没有这个订单。' };
  const to = o.state === 'frozen' ? 'cancelled' : 'refunded';
  const r = setState(db, o, to, `${reason}，退回 ${fmt(o.amount)} 元给发单方`);
  if (!r.ok) return r;
  o.refundedAt = new Date().toISOString();
  o.refundReason = reason;
  post(db, { type: 'refund', account: 'escrow', delta: -o.amount, orderId: o.id, memo: `退回 ${o.id} 出托管：${reason}` });
  post(db, { type: 'refund', account: 'me', delta: o.amount, orderId: o.id, memo: `退回 ${o.id} 到我的钱包` });
  return { ok: true, order: o };
}

/** 超时扫描：frozen 且已过 expiresAt → 自动退回 */
export function sweepTimeouts(db, nowIso = new Date().toISOString()) {
  const out = [];
  for (const o of db.orders) {
    if (o.state === 'frozen' && o.expiresAt && o.expiresAt <= nowIso) {
      const r = refundOrder(db, o.id, { reason: '超时没人接单，自动退回' });
      if (r.ok) out.push(o.id);
    }
  }
  return out;
}

/** 发起争议：delivered / accepted / frozen → disputed，等人工裁决（钱仍锁在托管） */
export function openDispute(db, orderId, { by = 'me', reason = '' } = {}) {
  const o = db.orders.find((x) => x.id === orderId);
  if (!o) return { ok: false, status: 404, error: '没有这个订单。' };
  const r = setState(db, o, 'disputed', `${by === 'me' ? '发单方' : '跑腿方'}提出争议：${String(reason).slice(0, 60) || '（没写原因）'}`);
  if (!r.ok) return r;
  o.disputedAt = new Date().toISOString();
  const d = { id: 'd_' + (db.disputes.length + 1).toString().padStart(3, '0'), orderId: o.id, at: o.disputedAt, by, reason: String(reason || '').slice(0, 120), ruling: null };
  db.disputes.push(d);
  o.disputeId = d.id;
  return { ok: true, order: o, dispute: d };
}

/** 人工裁决：winner = 'payee' 放款 / 'payer' 退回 */
export function resolveDispute(db, orderId, winner, note = '') {
  const o = db.orders.find((x) => x.id === orderId);
  if (!o) return { ok: false, status: 404, error: '没有这个订单。' };
  if (o.state !== 'disputed') return { ok: false, status: 409, error: '只有争议中的订单才能裁决。' };
  const d = db.disputes.find((x) => x.id === o.disputeId);
  if (winner === 'payee') {
    if (!o.payeeId) return { ok: false, status: 400, error: '还没人接单，没有跑腿方可收款；这单只能判回发单方。' };
    const r = setState(db, o, 'released', `人工裁决：钱判给跑腿方${note ? '（' + note + '）' : ''}`);
    if (!r.ok) return r;
    o.releasedAt = new Date().toISOString();
    post(db, { type: 'release', account: 'escrow', delta: -o.amount, orderId: o.id, memo: `争议裁决放款 ${o.id} 出托管` });
    post(db, { type: 'release', account: o.payeeId, delta: o.amount, orderId: o.id, memo: `争议裁决放款 ${o.id} 到 ${o.payeeName}` });
  } else if (winner === 'payer') {
    const r = setState(db, o, 'refunded', `人工裁决：钱判回发单方${note ? '（' + note + '）' : ''}`);
    if (!r.ok) return r;
    o.refundedAt = new Date().toISOString();
    post(db, { type: 'refund', account: 'escrow', delta: -o.amount, orderId: o.id, memo: `争议裁决退回 ${o.id} 出托管` });
    post(db, { type: 'refund', account: 'me', delta: o.amount, orderId: o.id, memo: `争议裁决退回 ${o.id} 到我的钱包` });
  } else {
    return { ok: false, status: 400, error: 'winner 只能是 payee 或 payer。' };
  }
  if (d) { d.ruling = winner; d.rulingAt = new Date().toISOString(); d.rulingNote = String(note || '').slice(0, 120); }
  return { ok: true, order: o };
}

/** 对账：每个账户 余额 = 初始 + 该账户所有流水 delta 之和；总余额守恒 */
export function reconcile(db) {
  const rows = Object.values(db.accounts).map((a) => {
    const sum = round2(db.ledger.filter((l) => l.account === a.id).reduce((s, l) => s + l.delta, 0));
    const expect = round2(a.initial + sum);
    return { id: a.id, name: a.name, initial: a.initial, sumDelta: sum, expect, actual: a.balance, ok: Math.abs(expect - a.balance) < 0.005 };
  });
  const totalDelta = round2(db.ledger.reduce((s, l) => s + l.delta, 0));
  const totalBalance = round2(Object.values(db.accounts).reduce((s, a) => s + a.balance, 0));
  const totalInitial = round2(Object.values(db.accounts).reduce((s, a) => s + a.initial, 0));
  const escrowExpect = round2(db.orders.filter((o) => ['frozen', 'accepted', 'delivered', 'disputed'].includes(o.state)).reduce((s, o) => s + o.amount, 0));
  return {
    rows,
    ok: rows.every((r) => r.ok) && Math.abs(totalDelta) < 0.005 && Math.abs(totalBalance - totalInitial) < 0.005 && Math.abs(db.accounts.escrow.balance - escrowExpect) < 0.005,
    totalDelta,
    totalBalance,
    totalInitial,
    escrowExpect,
    escrowActual: db.accounts.escrow.balance,
  };
}

/** 某个订单的流水（按 seq 升序） */
export function ledgerOf(db, orderId) {
  return db.ledger.filter((l) => l.orderId === orderId);
}