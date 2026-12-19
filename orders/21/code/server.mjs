// #21 老顾客复购助手 · 服务器（零依赖 Node ≥18）
// 红线：未经顾客同意不发任何消息 —— 入会不默认勾选同意；提醒只能进「待发送」队列；发送前 canNotify 再校验一次，退订即取消排队。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import {
  SHOP, TODAY, WINDOW_DAYS, REPEAT_MIN, SILENT_DAYS, CHANNELS, REDEEM_UNIT, REDEEM_VALUE, WELCOME, POINTS_PER_YUAN, JOIN_BONUS,
  seed, memberFill, stats, join, subscribe, unsubscribe, redeem, useCoupon, notify, sendMessage, canNotify, windowStats, daysAgo, nudgeText,
} from './lib/data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

function state(db) {
  const members = db.members.map((m) => memberFill(db, m));
  return {
    shop: SHOP, today: TODAY, windowDays: WINDOW_DAYS, repeatMin: REPEAT_MIN, silentDays: SILENT_DAYS,
    channels: CHANNELS, redeemUnit: REDEEM_UNIT, redeemValue: REDEEM_VALUE, welcome: WELCOME,
    pointsPerYuan: POINTS_PER_YUAN, joinBonus: JOIN_BONUS,
    members, stats: stats(db),
    outbox: db.outbox.slice().reverse(),
    coupons: db.coupons.slice().reverse().slice(0, 60),
    pointLog: db.pointLog.slice().reverse(),
    log: db.log.slice(-12).reverse(),
    counts: {
      total: db.members.length, joined: members.filter((m) => m.joined).length, ok: members.filter((m) => m.notify).length,
      queued: db.outbox.filter((q) => q.status === 'queued').length, sent: db.outbox.filter((q) => q.status === 'sent').length,
    },
  };
}

serve({
  title: '21 复购助手', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // 入会（一步完成）：加入 + 送券 + 10 积分；remind 默认 false（不默认勾选同意）
    'POST /api/join': ({ db, body }) => {
      const r = join(db, body.id, { remind: body.remind === true, channel: body.channel });
      if (r.status) return r;
      return r;
    },
    // 同意接收提醒 / 换渠道
    'POST /api/subscribe': ({ db, body }) => {
      const r = subscribe(db, body.id, body.channel);
      if (r.status) return r;
      return r;
    },
    // 退订（一步完成）：停全部提醒 + 取消待发送队列；会员身份与积分券保留
    'POST /api/unsubscribe': ({ db, body }) => {
      const r = unsubscribe(db, body.id);
      if (r.status) return r;
      return r;
    },
    // 积分兑券
    'POST /api/redeem': ({ db, body }) => {
      const r = redeem(db, body.id, body.points);
      if (r.status) return r;
      return r;
    },
    // 用券核销（带订单金额）
    'POST /api/use': ({ db, body }) => {
      const r = useCoupon(db, body.id, body.couponId, body.amount);
      if (r.status) return r;
      return r;
    },
    // 排一条到店提醒进「待发送」队列（顾客没同意 → 403）
    'POST /api/notify': ({ db, body }) => {
      const r = notify(db, body.id);
      if (r.status) return r;
      return r;
    },
    // 发一条队列里的提醒（发送前再校验一次顾客仍同意 + 渠道一致）
    'POST /api/send': ({ db, body }) => {
      const r = sendMessage(db, body.msgId);
      if (r.status) return r;
      return r;
    },
  },
});

export { windowStats, canNotify, nudgeText, daysAgo };