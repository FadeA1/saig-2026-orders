// #19 外卖评价回复助手 · 服务器（零依赖 Node ≥18）
// 红线：① 不编造顾客评价、不做评价灌水 —— 只有「订单已完成」才能写评价，每单一次，且没有批量/匿名写入口；
//       ② 回复不泄露顾客信息 —— 发送前后各过一遍 scrub（手机号 / 证件号 / 地址 / 长串数字），界面只显示「姓 + 星号」。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import { seed, classify, maskNick, scrub, guardReply, draftReply, confirmSend, badReviewAlerts, canReview, CLASSES, SHOP, REVIEWS, NEXT_ACTIONS } from './lib/data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

/** 10 条「现场给导师看」的真实感评价（分类自测用；期望值由人工标注，用作验收 1 的 10 条样本） */
export const CLASS_SAMPLES = [
  { text: '面坨成一团了，根本拌不开，酱也少，没法吃。', stars: 1, expect: 'bad' },
  { text: '很好吃，面筋道，汤也鲜，下次还点。', stars: 5, expect: 'good' },
  { text: '味道一般，分量有点少，不太值这个价。', stars: 3, expect: 'mid' },
  { text: '等了四十分钟还没送到，面都凉透了。', stars: 2, expect: 'bad' },
  { text: '包装很用心，汤面分装，到家还是热的。', stars: 5, expect: 'good' },
  { text: '汤有点咸，牛肉就两三小块，别的还行。', stars: 3, expect: 'mid' },
  { text: '吃出了头发，太恶心了，要求退款。', stars: 1, expect: 'bad' },
  { text: '味道不错，就是送到比预计晚了十分钟，面有点凉了。', stars: 4, expect: 'good' },
  { text: '不是很好吃也不算难吃，和别家差不多。', stars: 3, expect: 'mid' },
  { text: '酸梅汤冰镇的，解腻，配酸辣粉很搭。', stars: 5, expect: 'good' },
];

/** 按月汇总（台账）：近 30 天里已发出 / 待确认 / 未回复 的统计，供导出 */
function ledger(db) {
  const by = {};
  for (const t of db.tasks) {
    const d = t.day || '';
    if (!by[d]) by[d] = { day: d, total: 0, good: 0, mid: 0, bad: 0, other: 0, sent: 0, draft: 0, skipped: 0 };
    const x = by[d]; x.total++; x[t.cls] = (x[t.cls] || 0) + 1; x[t.status] = (x[t.status] || 0) + 1;
  }
  const days = Object.values(by).sort((a, b) => (a.day < b.day ? 1 : -1));
  const sum = (k) => days.reduce((a, d) => a + (d[k] || 0), 0);
  return { days, total: sum('total'), good: sum('good'), mid: sum('mid'), bad: sum('bad'), other: sum('other'), sent: sum('sent'), draft: sum('draft'), skipped: sum('skipped'), sentLog: db.sentLog || [] };
}

function state(db) {
  const tasks = db.tasks;
  const alerts = badReviewAlerts(tasks);
  const counts = { all: tasks.length, good: 0, mid: 0, bad: 0, other: 0, draft: 0, sent: 0, skipped: 0 };
  for (const t of tasks) { counts[t.cls] = (counts[t.cls] || 0) + 1; counts[t.status] = (counts[t.status] || 0) + 1; }
  const openOrders = db.orders.filter((o) => !db.reviews.some((r) => r.orderId === o.id)).sort((a, b) => (a.at < b.at ? 1 : -1));
  return {
    shop: SHOP, classes: CLASSES, counts, alerts, ledger: ledger(db),
    tasks: tasks.slice().sort((a, b) => (a.at < b.at ? 1 : -1)),
    orders: db.orders, reviews: db.reviews, sentLog: (db.sentLog || []).slice().reverse(),
    // 评价入口用：可直接展示的「可评价订单」与不可评价原因，红线演示用
    openOrders: openOrders.map((o) => ({ id: o.id, day: o.day, nick: maskNick(o.nick), status: o.status, dishes: o.dishes, amount: o.amount, can: canReview(o, db.orders, db.reviews) })),
    samples: CLASS_SAMPLES, autoReply: false,
  };
}

serve({
  title: '19 评价回复', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // ① 读入评价 → 分类（单条）
    'POST /api/classify': ({ body }) => {
      const text = String(body.text || '').trim();
      if (!text) return { status: 400, error: '评价内容是空的，写一句再分类。' };
      if (text.length > 400) return { status: 400, error: '评价太长了（≤400 字）。' };
      const c = classify(text, body.stars);
      return { result: c, noState: true };
    },
    // ① 批量分类（现场 10 条样本，或自测）：返回每条结果与准确数（有标注时）
    'POST /api/classify/batch': ({ body }) => {
      const rows = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
      if (!rows.length) return { status: 400, error: '没有要分类的评价。' };
      const out = rows.map((r) => {
        const c = classify(r.text, r.stars);
        const exp = r.expect || null;
        const expLabel = exp ? (CLASSES.find((x) => x.id === exp) || {}).label : null;
        return { text: String(r.text || '').slice(0, 120), stars: r.stars ?? null, cls: c.id, label: c.label, expect: exp, expectLabel: expLabel, ok: exp ? c.id === exp : null, why: c.reasons };
      });
      const graded = out.filter((x) => x.ok !== null);
      return { rows: out, total: out.length, graded: graded.length, correct: graded.filter((x) => x.ok).length, accuracy: graded.length ? Math.round((graded.filter((x) => x.ok).length / graded.length) * 100) : null, noState: true };
    },
    // ② 生成回复草稿（不改状态：草稿箱里每一条已预填一版；这里给某一条重写 / 修改）
    'POST /api/draft': ({ db, body }) => {
      const t = db.tasks.find((x) => x.reviewId === body.id);
      if (!t) return { status: 404, error: '没有这条评价。' };
      const text = String(body.text || '').trim();
      if (text) {
        if (text.length > 500) return { status: 400, error: '回复太长了（≤500 字）。' };
        const g = guardReply(text), sc = scrub(g.text);
        const clean = sc.text.trim();
        if (!clean) return { status: 400, error: '回复内容为空。' };
        t.reply = clean; t.edited = true; t.replyKind = '店主手改'; t.replyRefs = []; t.note = [...new Set([...(t.note ? [t.note] : []), ...(g.hits.length ? ['已过滤绝对化用语'] : []), ...(sc.found.length ? ['已隐去' + sc.found.join('、')] : [])])].join('、');
        return { task: t, filtered: g.hits.length, scrubbed: sc.found };
      }
      // 重写一版（针对这条的具体内容重新生成）
      const d = draftReply({ text: t.text, stars: t.stars, tags: [], dishes: t.dishes, nick: t.nick, id: t.reviewId });
      t.reply = d.text; t.replyKind = d.kind; t.replyRefs = d.refs; t.edited = false; t.note = '';
      return { task: t, draft: d };
    },
    // ② ③ 店主确认才发出：必须 confirm === true；草稿状态不会被自动发出
    'POST /api/send': ({ db, body }) => {
      const t = db.tasks.find((x) => x.reviewId === body.id);
      if (!t) return { status: 404, error: '没有这条评价。' };
      if (t.status === 'sent') return { status: 409, error: '这条已经发过了，不能重复发。' };
      if (t.status === 'skipped') return { status: 409, error: '这条已标为不回复，要回请先「放回草稿箱」。' };
      if (body.confirm !== true) return { status: 400, error: '还没有点「确认发送」——草稿不会自己发出去。' };
      const r = confirmSend(t, { confirm: true, by: '店主本人', now: new Date() });
      if (!r.ok) return { status: 400, error: r.error };
      db.sentLog = db.sentLog || [];
      db.sentLog.push({ reviewId: t.reviewId, at: t.sentAt, by: r.task.sentBy, text: t.reply, edited: !!t.edited });
      return { task: t, sent: true };
    },
    'POST /api/skip': ({ db, body }) => {
      const t = db.tasks.find((x) => x.reviewId === body.id);
      if (!t) return { status: 404, error: '没有这条评价。' };
      if (t.status === 'sent') return { status: 409, error: '这条已经发出去了。' };
      if (t.status === 'skipped') return { status: 409, error: '这条已经标为不回复了。' };
      t.status = 'skipped';
      return { task: t };
    },
    'POST /api/requeue': ({ db, body }) => {
      const t = db.tasks.find((x) => x.reviewId === body.id);
      if (!t) return { status: 404, error: '没有这条评价。' };
      if (t.status !== 'skipped') return { status: 409, error: '只有「不回复」的才需要放回草稿箱。' };
      t.status = 'draft';
      return { task: t };
    },
    // 红线①：评价只能由「订单已完成」触发、每单一次（也支持把新评价读入：会先校验订单）
    'POST /api/review/new': ({ db, body }) => {
      const order = db.orders.find((o) => o.id === body.orderId);
      const chk = canReview(order, db.orders, db.reviews);
      if (!chk.ok) return { status: 400, error: chk.error };
      const text = String(body.text || '').trim();
      if (!text) return { status: 400, error: '评价内容是空的。' };
      if (text.length > 400) return { status: 400, error: '评价太长了（≤400 字）。' };
      const stars = Number(body.stars);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { status: 400, error: '星级要 1~5 的整数。' };
      const day = String(order.day || '');
      db.seq = (db.seq || 0) + 1;
      const rv = { id: 'n' + String(db.seq).padStart(3, '0'), orderId: order.id, day, at: new Date().toISOString(), nick: order.nick, stars, text, dishes: order.dishes || [], tags: [], channel: order.channel || '外卖' };
      db.reviews.push(rv);
      const c = classify(text, stars);
      const t = { reviewId: rv.id, nick: maskNick(rv.nick), stars, text, dishes: rv.dishes, day, at: rv.at, cls: c.id, clsLabel: c.label, clsWhy: c.reasons, status: 'draft', reply: '', replyKind: '', replyRefs: [], edited: false, sentAt: null, sentBy: null, note: '' };
      const d = draftReply(rv);
      t.reply = d.text; t.replyKind = d.kind; t.replyRefs = d.refs;
      db.tasks.push(t);
      return { review: rv, task: t };
    },
    // 台账导出（本月）：文本 / CSV 下载（JSON 形式返回，由前端生成下载，不额外开下载路由）
    'GET /api/ledger': ({ db }) => ({ ledger: ledger(db) }),
  },
});