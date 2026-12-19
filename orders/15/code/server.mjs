// #15 需求匹配 · 服务器（零依赖 Node ≥18）
// 规则：按距离 / 空闲 / 意愿 / 信用 四维打分排序；每轮最多问 3 个豚豚，没人接再扩大。
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import { seed, SEED, SLOT_LABEL, BUILDING_LIST } from './lib/seed.mjs';
import { MAX_ASK, WEIGHTS, rankCandidates, runRound, applyRound, runBatch } from './lib/match.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const rawIO = dbIO(DB_FILE, seed);

// 数据版本管理：每次写盘自动留一版快照（data/versions/，保留近 20 版），可查看、可回滚；回滚前也先留版
const VER_DIR = path.join(path.dirname(DB_FILE), 'versions');
const VER_KEEP = 20;
function listVersions() {
  try {
    return fs.readdirSync(VER_DIR).filter((f) => /^v\d+\.json$/.test(f))
      .map((f) => {
        const n = Number(f.slice(1, -5));
        let meta = {};
        try { const d = JSON.parse(fs.readFileSync(path.join(VER_DIR, f), 'utf8')); meta = { requests: (d.requests || []).length, assigned: (d.requests || []).filter((r) => r.status === 'assigned').length, batch: !!d.batch }; } catch { /* 坏文件跳过详情 */ }
        return { n, at: fs.statSync(path.join(VER_DIR, f)).mtime.toISOString(), ...meta };
      })
      .sort((a, b) => b.n - a.n);
  } catch { return []; }
}
function snapshot(label) {
  try {
    if (!fs.existsSync(DB_FILE)) return null;
    fs.mkdirSync(VER_DIR, { recursive: true });
    const vs = listVersions();
    const n = (vs.length ? vs[0].n : 0) + 1;
    fs.writeFileSync(path.join(VER_DIR, 'v' + n + '.json'), fs.readFileSync(DB_FILE));
    fs.writeFileSync(path.join(VER_DIR, 'v' + n + '.label.json'), JSON.stringify({ label: label || '写入', at: new Date().toISOString() }));
    for (const old of listVersions().slice(VER_KEEP)) {
      fs.rmSync(path.join(VER_DIR, 'v' + old.n + '.json'), { force: true });
      fs.rmSync(path.join(VER_DIR, 'v' + old.n + '.label.json'), { force: true });
    }
    return n;
  } catch { return null; }
}
function versionLabel(n) {
  try { return JSON.parse(fs.readFileSync(path.join(VER_DIR, 'v' + n + '.label.json'), 'utf8')).label || '写入'; } catch { return '写入'; }
}
const io = { load: rawIO.load, save: (db) => { snapshot('自动 · 写入'); rawIO.save(db); } };

const CAND_KEYS = ['id', 'name', 'tag', 'building', 'total', 'dist', 'distScore', 'freeScore', 'willScore', 'creditScore', 'eligible', 'asked', 'free', 'why', 'reasons'];
const pickCand = (c) => Object.fromEntries(CAND_KEYS.map((k) => [k, c[k]]));

function publicState(db) {
  const queued = db.requests.filter((r) => r.status === 'queued');
  const assigned = db.requests.filter((r) => r.status === 'assigned');
  const roundsOfAssigned = assigned.filter((r) => r.rounds && r.rounds.length);
  return {
    seed: SEED, slots: SLOT_LABEL, buildings: BUILDING_LIST, weights: WEIGHTS, maxAsk: MAX_ASK,
    helpers: db.helpers,
    requests: db.requests.map((r) => ({
      id: r.id, text: r.text, building: r.building, slot: r.slot, type: r.type,
      status: r.status, acceptor: r.acceptor || null, rounds: r.rounds || [], askedIds: r.askedIds || [],
      exhaustedWhy: r.exhaustedWhy || null, createdAt: r.createdAt || null,
      next: r.status === 'queued' ? rankCandidates(db, r).map(pickCand) : [],
    })),
    batch: db.batch || null,
    versions: listVersions().slice(0, 20).map((v) => ({ ...v, label: versionLabel(v.n) })),
    summary: {
      total: db.requests.length, queued: queued.length, assigned: assigned.length,
      exhausted: db.requests.filter((r) => r.status === 'exhausted').length,
      avgRounds: roundsOfAssigned.length ? Math.round((roundsOfAssigned.reduce((s, r) => s + r.rounds.length, 0) / roundsOfAssigned.length) * 100) / 100 : 0,
    },
  };
}

serve({
  title: '15 需求匹配', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed: () => { snapshot('重置演示'); return seed(); }, state: publicState,
  routes: {
    // 现场发一条求助
    'POST /api/request': ({ db, body }) => {
      const text = String(body.text || '').trim();
      if (text.length < 2 || text.length > 60) return { status: 400, error: '求助内容要 2~60 个字。' };
      const slot = body.slot;
      if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_LABEL.length) return { status: 400, error: '时段要在 08:00–22:00 之间选一格。' };
      const building = body.building;
      if (!BUILDING_LIST.includes(building)) return { status: 400, error: '请从列表里选一个送达楼栋。' };
      const type = String(body.type || '其它').slice(0, 8);
      const n = db.requests.length + 1;
      const req = { id: 'r' + String(n).padStart(2, '0'), text, building, slot, type, status: 'queued', acceptor: null, rounds: [], askedIds: [], createdAt: new Date().toISOString() };
      db.requests.push(req);
      return { request: req };
    },
    // 现场发一条求助并自动一轮轮问下去（每轮仍 ≤3 人，有人接或没人可问就停）
    'POST /api/request/auto': ({ db, body }) => {
      const req = db.requests.find((r) => r.id === body.id);
      if (!req) return { status: 404, error: '没有这条求助。' };
      if (req.status !== 'queued') return { status: 409, error: req.status === 'assigned' ? '这单已经有人接了。' : '这单已经问完没人接，先换个时段重发吧。' };
      let guard = 0;
      while (req.status === 'queued' && guard < 12) {
        guard++;
        const r = runRound(db, req);
        if (!r.ok) { req.status = 'exhausted'; req.exhaustedWhy = r.error; break; }
        applyRound(db, req, r);
      }
      // 注意：kit 把返回对象里的 status 当 HTTP 状态码，求助状态用 reqStatus 字段
      return { id: req.id, reqStatus: req.status, acceptor: req.acceptor || null, rounds: req.rounds, roundCount: (req.rounds || []).length };
    },
    // 没人接的单换个时段重发（保留原轮次记录，追加一条重发说明）
    'POST /api/request/repost': ({ db, body }) => {
      const req = db.requests.find((r) => r.id === body.id);
      if (!req) return { status: 404, error: '没有这条求助。' };
      if (req.status !== 'exhausted') return { status: 409, error: '只有「没人接」的求助才需要重发。' };
      const slot = body.slot;
      if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_LABEL.length) return { status: 400, error: '时段要在 08:00–22:00 之间选一格。' };
      if (slot === req.slot) return { status: 400, error: '换一个和刚才不同的时段再试。' };
      const prev = req.slot;
      req.reposts = req.reposts || [];
      req.reposts.push({ from: prev, to: slot, at: new Date().toISOString() });
      req.slot = slot;
      req.status = 'queued';
      req.askedIds = [];
      req.exhaustedWhy = null;
      req.rounds.push({ round: (req.rounds.length ? req.rounds[req.rounds.length - 1].round : 0), asked: [], accepted: null, note: `换时段重发：${SLOT_LABEL[prev]} → ${SLOT_LABEL[slot]}，重新从第 1 轮开始问` });
      return { id: req.id, slot };
    },
    // 跑「下一轮」：最多问 3 个当前排名靠前、有空且没问过的人
    'POST /api/request/ask': ({ db, body, res }) => {
      const req = db.requests.find((r) => r.id === body.id);
      if (!req) return { status: 404, error: '没有这条求助。' };
      if (req.status !== 'queued') return { status: 409, error: req.status === 'assigned' ? '这单已经有人接了。' : '这单已经问完没人接，换个时段再发吧。' };
      const result = runRound(db, req);
      if (!result.ok) {
        // kit 对带 status 的返回不落盘；这里用 __raw 自己写响应，先把「问尽」状态存下来
        req.status = 'exhausted'; req.exhaustedWhy = result.error;
        snapshot('自动 · 问尽');
        rawIO.save(db);
        res.writeHead(409, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ error: result.error, exhausted: true, state: publicState(db) }));
        return { __raw: true };
      }
      applyRound(db, req, result);
      // 问完这轮就没人可问了：直接收口为「没人接」，前端立刻给出换时段重发入口
      const poolLeft = rankCandidates(db, req).filter((c) => c.eligible).length;
      if (!result.accepted && poolLeft === 0) {
        req.status = 'exhausted';
        req.exhaustedWhy = '已经问过所有有空的人了，没人接。可以换个时段重发，或等有豚豚腾出手再发一次。';
      }
      return { round: result.round, asked: result.asked.map((a) => ({ id: a.id, name: a.name, total: a.total, outcome: a.outcome, declineWhy: a.declineWhy })), accepted: result.accepted, expanded: result.expanded, note: result.note, reqStatus: req.status };
    },
    // 一键演示：重置后把 10 条预置求助全部跑一遍，返回平均轮数等
    'POST /api/demo/batch': ({ db }) => {
      snapshot('批量演示前');
      const fresh = seed();
      for (const k of Object.keys(db)) delete db[k];
      Object.assign(db, fresh);
      const batch = { ...runBatch(db, db.requests), at: new Date().toISOString() };
      db.batch = batch;
      return { batch };
    },
    // 匹配记录导出（纯文本，可追溯：每轮问了谁、结果、理由；只读不落盘）
    'POST /api/report': ({ db }) => {
      const lines = [`#15 需求匹配记录 · 导出时间 ${new Date().toISOString()} · 种子 ${SEED}`, ''];
      for (const r of db.requests) {
        const acc = r.acceptor ? (db.helpers.find((h) => h.id === r.acceptor) || {}).name : null;
        lines.push(`[${r.id}] ${r.text} · 送到 ${r.building} · ${SLOT_LABEL[r.slot]} · 状态 ${r.status}${acc ? ' · ' + acc + ' 接了' : ''}`);
        for (const rd of r.rounds || []) {
          if (!rd.asked.length) { lines.push(`  ${rd.note}`); continue; }
          lines.push(`  第 ${rd.round} 轮（问了 ${rd.asked.length} 个）：${rd.note || ''}`);
          for (const a of rd.asked) lines.push(`    ${a.name}（${a.total} 分）→ ${a.outcome === 'accepted' ? '接了' : '没接：' + (a.declineWhy || '')}`);
        }
        lines.push('');
      }
      const b = db.batch;
      if (b) lines.push(`批量结果：${b.assigned}/${b.total} 有人接 · 平均 ${b.avgRounds} 轮 · 单轮至多问 ${b.perRoundMax} 个 · ${b.at}`);
      return { text: lines.join('\n'), noSave: true, noState: true };
    },
    // 手动留一版（写代码/演示前存档）
    'POST /api/version/save': ({ db, body }) => {
      const label = String(body.label || '手动存档').trim().slice(0, 40) || '手动存档';
      rawIO.save(db);
      const n = snapshot(label);
      if (n == null) return { status: 500, error: '存档失败：数据目录不可写。' };
      return { saved: n, label, noSave: true };
    },
    // 回滚到某一版（回滚前先把当前状态留版，可再滚回来）
    'POST /api/version/restore': ({ db, body }) => {
      const n = Number(body.n);
      if (!Number.isInteger(n) || n < 1) return { status: 400, error: '版本号要是正整数。' };
      const file = path.join(VER_DIR, 'v' + n + '.json');
      if (!fs.existsSync(file)) return { status: 404, error: '没有这一版（可能已被清理，只保留近 20 版）。' };
      let data;
      try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { status: 500, error: '这一版文件损坏，换一版试试。' }; }
      if (!Array.isArray(data.helpers) || !Array.isArray(data.requests)) return { status: 500, error: '这一版数据结构不完整，不能回滚。' };
      snapshot('回滚前自动存档');
      for (const k of Object.keys(db)) delete db[k];
      Object.assign(db, data);
      return { restored: n };
    },
    // 查看某一版的内容（只读）
    'POST /api/version/get': ({ body }) => {
      const n = Number(body.n);
      if (!Number.isInteger(n) || n < 1) return { status: 400, error: '版本号要是正整数。' };
      const file = path.join(VER_DIR, 'v' + n + '.json');
      if (!fs.existsSync(file)) return { status: 404, error: '没有这一版。' };
      try {
        const d = JSON.parse(fs.readFileSync(file, 'utf8'));
        return { n, label: versionLabel(n), data: d, noSave: true, noState: true };
      } catch { return { status: 500, error: '这一版文件损坏。' }; }
    },
  },
});