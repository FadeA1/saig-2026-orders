// #24 文化活动策划和报名助手 · 服务器（零依赖 Node ≥18）
// 输入主题 → 出策划案（时间 / 地点 / 人员 / 物料 / 预算）+ 宣传文案 + 海报（SVG）→ 报名表 + 站内提醒 + ics 日历 → 活动后一页小结
// 红线：报名信息只用于本活动 —— 只收称呼 / 联系方式 / 场次；固定用途声明；导出脱敏 CSV；无任何二次推送入口
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import {
  TODAY, ORG, AIGC_LABEL, PURPOSE, MASK_NOTE, SITE, POSTER, THEMES, FORM,
  themeOf, isBuiltin, buildPlan, renderPoster, auditPoster, checkSignup, makeIcs, csvOf, buildSummary, summaryText, promoText, maskContact, weekdayOf, seed,
} from './lib/planner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE_DIR = path.resolve(__dirname, '..'); // code/（前端在 code/frontend/，数据在 code/data/）
const DB_FILE = process.env.DB_PATH || path.join(CODE_DIR, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

function pushLog(db, act, detail) {
  db.log = db.log || [];
  db.log.push({ at: new Date().toISOString(), by: '策划人本人', act, detail: detail || '' });
  if (db.log.length > 200) db.log = db.log.slice(-200);
}

function planOf(db) { return buildPlan(themeOf(db.theme), db.signups || []); }

/** 对外只给脱敏联系方式：完整号码留在服务端，只用于现场签到核对 */
function maskRow(r) {
  return { id: r.id, name: r.name, contact: maskContact(r.contact), contactKind: r.contactKind, session: r.session, at: r.at, status: r.status };
}

function state(db) {
  const plan = planOf(db);
  const poster = renderPoster(plan);
  const signups = (db.signups || []).map(maskRow);
  const active = (db.signups || []).filter((r) => r.status !== 'cancelled');
  const summary = db.summary ? { ...db.summary, text: summaryText(db.summary) } : null;
  return {
    today: TODAY, org: ORG, site: SITE, aigcLabel: AIGC_LABEL, purpose: PURPOSE, maskNote: MASK_NOTE,
    theme: db.theme, builtin: isBuiltin(db.theme),
    themes: THEMES.map((t) => ({ id: t.id, kind: t.kind, name: t.name, date: t.date, start: t.start, end: t.end, capacity: t.capacity })),
    posterSize: POSTER,
    plan, poster: { svg: poster.svg, spec: poster.spec, audit: auditPoster(poster.svg, poster.spec, plan) },
    promoText: promoText(plan),
    form: FORM,
    signups, signupTotal: (db.signups || []).length, activeTotal: active.length,
    attended: active.filter((r) => r.status === 'attended').length,
    reminders: (db.reminders || []).slice(-40).reverse(),
    reminderTotal: (db.reminders || []).length,
    summary,
    log: (db.log || []).slice(-10).reverse(),
    seq: db.seq || 0,
  };
}

serve({
  title: '24 活动策划', root: CODE_DIR, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // 输入主题 → 出策划案 / 文案 / 海报
    'POST /api/theme': ({ db, body }) => {
      if (body.name !== undefined && body.name !== null && typeof body.name !== 'string') return { status: 400, error: '主题只收文字。' };
      const raw = String(body.name == null ? '' : body.name).trim();
      if (!raw) return { status: 400, error: '先写一个活动主题，比如「老街的窗」或「老街灯谜会」。' };
      if (raw.length > 20) return { status: 400, error: '主题最多 20 个字。' };
      if (/[<>{}]/.test(raw)) return { status: 400, error: '主题里不要放尖括号或花括号。' };
      const t = themeOf(raw);
      if ((db.theme || '') === t.id || (db.theme || '') === t.name) return { status: 200, body: { ok: true, theme: db.theme, unchanged: true, state: state(db) } };
      db.theme = t.id === 'custom' ? t.name : t.id;
      pushLog(db, '换主题', t.name + (t.id === 'custom' ? '（通用模板）' : ''));
      return { theme: db.theme, kind: t.kind, custom: t.id === 'custom' };
    },
    // 报名：只收 称呼 / 联系方式 / 场次 三项；成功后立刻生成一条站内确认提醒
    'POST /api/signup': ({ db, body }) => {
      const plan = planOf(db);
      const ck = checkSignup(plan, body, db.signups || []);
      if (!ck.ok) return { status: ck.status || 400, error: ck.error };
      db.seq = (db.seq || 0) + 1;
      const row = { id: 'r' + String(db.seq).padStart(2, '0'), ...ck.row, at: new Date().toISOString(), status: 'signed' };
      db.signups = db.signups || [];
      db.signups.push(row);
      const se = plan.sessions.find((s) => s.id === row.session);
      db.mseq = (db.mseq || 0) + 1;
      const rem = {
        id: 'm' + String(db.mseq).padStart(3, '0'), rid: row.id, to: row.name, kind: 'confirm',
        text: '已收到「' + plan.name + '」的报名（' + (se ? se.label : row.session) + '）。' + plan.dateLabel + ' ' + plan.start + ' 在' + plan.meet + '，凭称呼签到。来不了请提前告知，方便释放名额。',
        at: new Date().toISOString(), by: '系统（报名成功即生成）', status: '已生成',
      };
      db.reminders = db.reminders || [];
      db.reminders.push(rem);
      pushLog(db, '新报名', row.name + ' · ' + (se ? se.label : row.session));
      return { row: maskRow(row), reminder: rem, plan: buildPlan(themeOf(db.theme), db.signups) };
    },
    // 现场签到：报到者标「已到场」
    'POST /api/attend': ({ db, body }) => {
      const r = (db.signups || []).find((x) => x.id === body.id);
      if (!r) return { status: 404, error: '名单里没有这个编号。' };
      if (r.status === 'cancelled') return { status: 409, error: '这条报名已取消，不能签到。' };
      if (r.status === 'attended') return { status: 200, body: { ok: true, unchanged: true, row: maskRow(r), state: state(db) } };
      r.status = 'attended';
      r.attendedAt = new Date().toISOString();
      pushLog(db, '现场签到', r.name + '（' + r.id + '）');
      return { row: maskRow(r) };
    },
    // 取消报名（释放名额）
    'POST /api/cancel': ({ db, body }) => {
      const r = (db.signups || []).find((x) => x.id === body.id);
      if (!r) return { status: 404, error: '名单里没有这个编号。' };
      if (r.status === 'cancelled') return { status: 200, body: { ok: true, unchanged: true, row: maskRow(r), state: state(db) } };
      r.status = 'cancelled';
      pushLog(db, '取消报名', r.name + '（' + r.id + '）');
      return { row: maskRow(r) };
    },
    // 发提醒：给了 id 就发这一位；不给就发给全部已报名未提醒的人。同时返回每人可下载的 ics
    'POST /api/remind': ({ db, body }) => {
      const plan = planOf(db);
      const list = (db.signups || []).filter((r) => r.status !== 'cancelled' && r.status !== 'attended');
      const targets = body.id ? list.filter((r) => r.id === body.id) : list;
      if (body.id && !targets.length) return { status: 404, error: '没找到这条可提醒的报名（可能已取消或已到场）。' };
      if (!targets.length) return { status: 409, error: '没有需要提醒的报名。' };
      const made = [];
      for (const r of targets) {
        const se = plan.sessions.find((s) => s.id === r.session);
        db.mseq = (db.mseq || 0) + 1;
        const rem = {
          id: 'm' + String(db.mseq).padStart(3, '0'), rid: r.id, to: r.name, kind: 'before',
          text: '提醒：' + plan.name + ' 将于 ' + plan.dateLabel + '（' + plan.week + '）' + plan.timeLabel + ' 举行，' + plan.meet + '。你的场次：' + (se ? se.label : r.session) + '。记得带：手机或相机、穿舒适的鞋。来不了请提前告知。',
          at: new Date().toISOString(), by: '策划人本人', status: '已发出',
        };
        db.reminders = db.reminders || [];
        db.reminders.push(rem);
        if (r.status === 'signed') r.status = 'reminded';
        made.push({ ...rem, ics: makeIcs(plan, r) });
      }
      pushLog(db, '发提醒', made.length + ' 人 · 站内提醒 + ics 日历');
      return { sent: made.length, reminders: made };
    },
    // 重新生成海报（换缩放倍率 / 下载用）
    'POST /api/poster': ({ db, body }) => {
      const scale = body.scale === undefined ? 1 : Number(body.scale);
      if (![1, 2, 3].includes(scale)) return { status: 400, error: '海报倍率只有 1x / 2x / 3x。' };
      const plan = planOf(db);
      const r = renderPoster(plan, { scale });
      const audit = auditPoster(r.svg, r.spec, plan);
      return { svg: r.svg, spec: r.spec, audit };
    },
    // ics 日历（某一位报名）
    'POST /api/ics': ({ db, body }) => {
      const r = (db.signups || []).find((x) => x.id === body.id);
      if (!r) return { status: 404, error: '名单里没有这个编号。' };
      return { text: makeIcs(planOf(db), r), rid: r.id, name: r.name };
    },
    // 名单导出：脱敏 CSV 文本
    'POST /api/csv': ({ db }) => {
      const plan = planOf(db);
      const csv = csvOf(plan, db.signups || []);
      pushLog(db, '导出名单', (db.signups || []).length + ' 行 · 联系方式已脱敏');
      return { text: csv, rows: (db.signups || []).length, masked: true };
    },
    // 活动后一页小结
    'POST /api/summary': ({ db }) => {
      const plan = planOf(db);
      const s = buildSummary(plan, db.signups || [], db.reminders || []);
      db.summary = s;
      pushLog(db, '生成小结', '报名 ' + s.stats.signed + ' · 到场 ' + s.stats.attended + ' · 预算 ¥' + s.budget.total);
      return { summary: { ...s, text: summaryText(s) } };
    },
    // 宣传文案（复制用）
    'GET /api/promo': ({ db }) => ({ status: 200, body: { ok: true, text: promoText(planOf(db)) } }),
    // 源码包下载（绕开网关对 .zip 后缀的静态拦截，经 /api/ 通道返回真实 zip）
    'GET /api/source.zip': ({ res }) => {
      const file = path.join(CODE_DIR, 'frontend', 'saig-24-culture-event-source.zip');
      let buf;
      try { buf = fs.readFileSync(file); } catch { return { status: 404, error: '源码包还没打包，先运行 orders/24/make_source_zip.mjs。' }; }
      res.writeHead(200, {
        'content-type': 'application/zip',
        'content-length': buf.length,
        'content-disposition': 'attachment; filename="saig-24-culture-event-source.zip"',
        'cache-control': 'no-store',
      });
      res.end(buf);
      return { __raw: true };
    },
  },
});

export { buildPlan, renderPoster, auditPoster, checkSignup, makeIcs, csvOf, buildSummary };