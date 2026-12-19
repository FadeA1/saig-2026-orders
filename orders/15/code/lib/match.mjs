// #15 需求匹配 · 纯函数：四维打分（距离 / 空闲 / 意愿 / 信用）+ 排序理由 + 每轮最多问 3 人 + 没人接再扩大
import { BUILDINGS, SLOTS, SLOT_LABEL } from './seed.mjs';

export const MAX_ASK = 3; // 每轮最多问 3 个豚豚（写死，测试断言）
export const WEIGHTS = { dist: 35, free: 30, will: 20, credit: 15 };
export const MAX_DIST_M = 1200; // 超过 1.2 km 距离分记 0（仍可被问到，只是排后面）

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** 两栋楼之间的步行距离（米）：虚构网格，1 格 = 150 米 */
export function distMeters(a, b) {
  const A = BUILDINGS[a], B = BUILDINGS[b];
  if (!A || !B) return null;
  return Math.round(Math.hypot(A[0] - B[0], A[1] - B[1]) * 150);
}

/** 某豚豚此刻能不能接这条求助（硬条件：该时段没固定安排、没被占、今天没接满） */
export function isFree(h, slot) {
  if (slot == null || slot < 0 || slot >= SLOTS.length) return false;
  if (h.busy[slot]) return false;
  if (h.takenSlots[slot]) return false;
  if (h.taken >= h.capacity) return false;
  return true;
}

/** 四维打分：返回 0–100 的总分 + 每一项得分 + 人话理由 */
export function scoreOne(h, req) {
  const dist = distMeters(h.building, req.building);
  const free = isFree(h, req.slot);
  const distScore = dist == null ? 0 : r1(WEIGHTS.dist * clamp(1 - dist / MAX_DIST_M, 0, 1));
  const freeScore = free ? WEIGHTS.free : 0;
  const willScore = r1(WEIGHTS.will * (clamp(h.willingness, 0, 100) / 100));
  const creditScore = r1(WEIGHTS.credit * (clamp(h.credit, 0, 100) / 100));
  const total = r1(distScore + freeScore + willScore + creditScore);
  const slotTxt = SLOT_LABEL[req.slot] || '未定';
  const reasons = [
    { k: '距离', got: distScore, max: WEIGHTS.dist, txt: `从${h.building}到${req.building}约 ${dist} 米，` + (distScore > 0 ? `得 ${distScore} 分` : '超过 1.2 公里，距离分记 0') },
    { k: '空闲', got: freeScore, max: WEIGHTS.free, txt: free ? `${slotTxt} 这个时段空着、今天还剩 ${h.capacity - h.taken} 单额度，得 ${freeScore} 分` : `${slotTxt} 这个时段没空（${h.busy[req.slot] ? '有固定安排' : (h.takenSlots[req.slot] ? '已接了别的单' : '今天的额度用完了')}），得 0 分` },
    { k: '意愿', got: willScore, max: WEIGHTS.will, txt: `帮忙意愿 ${h.willingness}（满分 100），得 ${willScore} 分` },
    { k: '信用', got: creditScore, max: WEIGHTS.credit, txt: `信用 ${h.credit}（满分 100），得 ${creditScore} 分` },
  ];
  return { id: h.id, name: h.name, tag: h.tag, building: h.building, dist, free, distScore, freeScore, willScore, creditScore, total, reasons,
    why: reasons.map((r) => `${r.k}: ${r.txt}`).join('；') + ` → 合计 ${total} 分` };
}

/** 给一条求助排好序的候选人（有空且没被问过的排前面；已问过/没空的放后面并标注） */
export function rankCandidates(db, req) {
  const asked = new Set(req.askedIds || []);
  const list = db.helpers.map((h) => {
    const s = scoreOne(h, req);
    return { ...s, asked: asked.has(h.id), eligible: s.free && !asked.has(h.id) };
  });
  // 排序：可被问的（有空、没问过）按总分降序；其余按总分降序垫后。同分按距离近、再按编号
  list.sort((a, b) => (Number(b.eligible) - Number(a.eligible)) || (b.total - a.total) || ((a.dist || 9e9) - (b.dist || 9e9)) || a.id.localeCompare(b.id));
  return list;
}

// 确定性「是否接单」：同一个求助、同一轮、同一个豚豚，结果永远一样（不靠 Math.random）
function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}
/**
 * 意愿越高越可能接：意愿+信用两项满分 35，按综合意愿给 0.02–0.42 的接单概率；
 * 离得远（> 720 米）再扣 0.12；越往后轮次（都是前面没排上的人）概率略降。
 * 这样第一轮常常要问 2–3 个人才有人接，演示时能看见「没人接 → 扩大」的过程。
 */
export function acceptProbability(req, round, cand) {
  const base = 0.02 + (clamp(cand.willScore + cand.creditScore, 0, 35) / 35) * 0.42;
  const penalty = cand.dist > MAX_DIST_M * 0.6 ? 0.12 : 0;
  return clamp(base - penalty - (round - 1) * 0.03, 0.03, 0.9);
}
export function decideAccept(req, round, cand) {
  return hash01(`${req.id}|${round}|${cand.id}`) < acceptProbability(req, round, cand);
}
const DECLINE_WHY = ['刚接了别的单，腾不出手', '这个时段临时有事，走不开', '来回太远，怕耽误你时间'];

/**
 * 跑「下一轮」：取当前排名最靠前的、有空且没问过的至多 3 人；逐个问，有人接就停。
 * 返回 { ok, round, asked:[{...cand, outcome, declineWhy}], accepted, expanded, note }
 */
export function runRound(db, req) {
  const rank = rankCandidates(db, req);
  const pool = rank.filter((c) => c.eligible);
  const round = (req.rounds ? req.rounds.length : 0) + 1;
  if (!pool.length) {
    return { ok: false, status: 409, error: '已经问过所有有空的人了，没人接。可以换个时段，或者等有豚豚腾出手再发一次。', exhausted: true };
  }
  const ask = pool.slice(0, MAX_ASK);
  const asked = [];
  let accepted = null;
  for (const c of ask) {
    const yes = decideAccept(req, round, c);
    const outcome = yes ? 'accepted' : 'declined';
    asked.push({ ...c, outcome, declineWhy: yes ? null : DECLINE_WHY[Math.floor(hash01('w|' + req.id + c.id + round) * 3)] });
    if (yes) {
      accepted = { id: c.id, name: c.name, total: c.total };
      break; // 有人接就不再打扰后面的豚豚
    }
  }
  const expanded = round > 1;
  const note = expanded
    ? `前 ${round - 1} 轮没人接，扩大到总排序第 ${req.askedIds.length + 1}–${req.askedIds.length + asked.length} 位`
    : (accepted ? `${accepted.name} 接了` : `这一轮问的 ${asked.length} 个都没接，下一轮扩大范围`);
  return { ok: true, round, asked, accepted, expanded, note, poolLeft: pool.length - ask.length };
}

/** 把一轮结果写进数据（修改 db，返回是否有人接） */
export function applyRound(db, req, result) {
  if (!result || !result.ok) return false;
  const roundNo = result.round;
  req.rounds = req.rounds || [];
  req.askedIds = req.askedIds || [];
  // 记下这一轮问了谁（含没等到回答的——有人接了就不问了，记录里写清楚）
  for (const a of result.asked) {
    req.askedIds.push(a.id);
    if (a.outcome === 'accepted') {
      req.acceptor = a.id;
      req.status = 'assigned';
      const h = db.helpers.find((x) => x.id === a.id);
      if (h) { h.taken += 1; h.takenSlots[req.slot] = true; }
    }
  }
  req.rounds.push({ round: roundNo, asked: result.asked.map((a) => ({ id: a.id, name: a.name, total: a.total, outcome: a.outcome, declineWhy: a.declineWhy, why: a.why })), note: result.note, accepted: result.accepted });
  return !!result.accepted;
}

/** 10 条批量测试：每条一路问下去直到有人接或没人可问，返回 { avgRounds, maxRound, rows, perRoundMax, allAssigned } */
export function runBatch(db, reqs) {
  const rows = [];
  for (const req of reqs) {
    let guard = 0;
    while (req.status === 'queued' && guard < 12) {
      guard++;
      const r = runRound(db, req);
      if (!r.ok) { req.status = 'exhausted'; req.exhaustedWhy = r.error; break; }
      applyRound(db, req, r);
    }
    const rounds = req.rounds ? req.rounds.length : 0;
    const maxAsked = Math.max(0, ...(req.rounds || []).map((x) => x.asked.length));
    rows.push({ id: req.id, text: req.text, building: req.building, slot: req.slot, rounds, maxAsked, status: req.status, acceptor: req.acceptor });
  }
  const done = rows.filter((r) => r.status === 'assigned');
  const avg = done.length ? Math.round((done.reduce((s, r) => s + r.rounds, 0) / done.length) * 100) / 100 : 0;
  return {
    rows, avgRounds: avg,
    maxRound: Math.max(0, ...rows.map((r) => r.rounds)),
    perRoundMax: Math.max(0, ...rows.map((r) => r.maxAsked)),
    assigned: done.length, total: rows.length,
    allAssigned: done.length === rows.length,
  };
}