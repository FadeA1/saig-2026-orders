// #16 豚豚对话引擎 · 纯函数：按性格说话、前后一致检查、两只豚豚商量出结果、把过程整理成日记
import { PERSONAS, DEMOS, personaOf, speak } from './seed.mjs';

/** 说话前先过滤：把不属于这个性格的标记词 / 标点清掉，保证「不串味」。返回 { text, cleaned[] } */
export function sanitize(personaId, text) {
  const p = personaOf(personaId);
  let out = String(text == null ? '' : text).trim().slice(0, 120);
  const cleaned = [];
  for (const w of p.forbid) {
    if (out.includes(w)) {
      cleaned.push(w);
      out = out.split(w).join(w === '！' ? '。' : (w === '～' ? '' : ''));
    }
  }
  return { text: out, cleaned };
}

/** 一致性检查：这句话像不像这个性格说的 → { ok, hits:[命中标记], misses:[该有但没有] , score 0–100 } */
export function checkTone(personaId, text) {
  const p = personaOf(personaId);
  const s = String(text || '');
  const hits = p.markers.filter((m) => s.includes(m));
  const bad = p.forbid.filter((m) => s.includes(m));
  const score = Math.max(0, Math.min(100, (hits.length ? 70 : 20) + Math.min(30, hits.length * 10) - bad.length * 40));
  return { ok: hits.length > 0 && bad.length === 0, hits, bad, score };
}

/**
 * 两只豚豚商量一单：按 lines 脚本走（每条 [谁, 意图, pick]），逐句套性格模板并过滤；
 * 模板里的 {peer}/{item}/{slot}/{place} 会填成对方名字和这件事的细节，让两句之间真的在接话。
 */
export function negotiate({ me, peer, lines, request, plan, title, date }) {
  // 角色理顺：我的豚豚上门托付（先说事），对方打招呼→接下→两边说定
  const seq = lines && lines.length ? lines : [['me', 'open', 1], ['peer', 'open', 0], ['me', 'idea', 3], ['peer', 'idea', 1], ['me', 'agree', 0], ['peer', 'agree', 0], ['me', 'close', 0]];
  const who = { me: { name: me.name, personality: me.personality, role: '我的豚豚' }, peer: { name: peer.name, personality: peer.personality, role: '对方的豚豚' } };
  const turns = seq.map(([side, kind, pick], i) => {
    const w = who[side];
    const other = who[side === 'me' ? 'peer' : 'me'];
    const raw = speak(w.personality, kind, pick || 0)
      .replaceAll('{peer}', other.name)
      .replaceAll('{item}', (plan && plan.item) || (request && request.text) || '这件事')
      .replaceAll('{slot}', (plan && plan.time) || (request && request.slot) || '下午')
      .replaceAll('{place}', (plan && plan.place) || (request && request.place) || '楼下门口');
    const { text, cleaned } = sanitize(w.personality, raw);
    return { i, side, who: w.name, personality: w.personality, personalityName: personaOf(w.personality).name, kind, text, cleaned, at: `12:${String(10 + i * 3).padStart(2, '0')}` };
  });
  const agreed = turns.some((t) => t.side === 'me' && t.kind === 'agree') && turns.some((t) => t.side === 'peer' && t.kind === 'agree');
  const decisions = [];
  if (agreed) {
    decisions.push(`时间：${plan.time}`);
    decisions.push(`地点：${plan.place}`);
    decisions.push(`要办的事：${plan.item}`);
    decisions.push(`谁去办：${plan.who}`);
  }
  return {
    title, date, request, plan,
    me: who.me, peer: who.peer, turns, agreed, decisions,
    stages: [
      { k: '打招呼', n: 2, sum: `${who.me.name} 上门找 ${who.peer.name}，互相应了声` },
      { k: '托付', n: 1, sum: `${who.me.name} 把主人要办的事说清楚` },
      { k: '接下', n: 1, sum: `${who.peer.name} 把事接了下来` },
      { k: '说定', n: 2, sum: '两边都点头，事情定下来' },
      { k: '收尾', n: 1, sum: '约好回头见' },
    ],
  };
}

/** 从一轮对话结果生成「豚豚日记」：主人视角第一人称整理（日期 / 标题 / 今天替主人做了什么 / 过程 / 说定的事 / 性格一句） */
export function makeDiary(neg, { meName } = {}) {
  const mine = neg.me.name;
  const other = neg.peer.name;
  const myTurns = neg.turns.filter((t) => t.side === 'me').length;
  const otherTurns = neg.turns.filter((t) => t.side === 'peer').length;
  const body = [
    `今天主人让我去办一件事：${neg.request.text}。`,
    `我先去找了${other}（它是${neg.peer.name}背后的豚豚，性格${personaOf(neg.peer.personality).name}）。`,
    `我一共说了 ${myTurns} 句，它说了 ${otherTurns} 句；我把时间、地点和要带的东西都对了一遍。`,
    neg.agreed
      ? `我们说定了：${neg.decisions.map((d) => d).join('；')}。`
      : '这次没谈成，我把分歧记下来了。',
    `回头我把它记进日记，等办完了再跟主人报一声。`,
  ];
  return {
    id: 'diary_' + neg.title.replace(/\s+/g, ''),
    date: neg.date, title: neg.title, meName: meName || '主人', owner: neg.me.name,
    request: neg.request, plan: neg.plan, agreed: neg.agreed,
    lines: neg.turns.map((t) => ({ who: t.who, side: t.side, personality: t.personality, personalityName: t.personalityName, text: t.text, at: t.at })),
    stages: neg.stages, body, decisions: neg.decisions,
    // 一致性证据：每句话都命中了自己性格的标记、没有别人的标记
    consistency: neg.turns.map((t) => ({ who: t.who, personalityName: t.personalityName, text: t.text, ...checkTone(t.personality, t.text) })),
  };
}

/** 预置 3 份样例（demo id）→ 直接生成日记（确定性） */
export function buildDemo(demoId) {
  const d = DEMOS.find((x) => x.id === demoId) || DEMOS[0];
  const neg = negotiate(d);
  return { demo: d, neg, diary: makeDiary(neg) };
}

/** 自由商量：主人写一句需求 + 选两种性格 → 套模板生成一轮完整协商（确定性 pick 由文字哈希决定） */
const fill = (tpl, req, me, peer) => tpl
  .replace('{req}', req)
  .replace('{place}', me.place || '楼栋门口')
  .replace('{slot}', me.slot || '下午')
  .replace('{me}', me.name)
  .replace('{peer}', peer.name);

export function customNegotiate({ text, me, peer, slot, place, item, title }) {
  const req = String(text || '').trim().slice(0, 80);
  if (req.length < 2) return { ok: false, status: 400, error: '先写一句要让豚豚去办的事（2~80 字）。' };
  const pickP = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 5;
  const pMe = personaOf(me.personality), pPeer = personaOf(peer.personality);
  const s = slot || '下午三点前', pl = place || '楼下门口', it = item || req;
  const plan = { time: s, place: pl, item: it, who: peer.name };
  const raw = [
    ['me', 'open', 1], ['peer', 'open', pickP(req + 'b')],
    ['me', 'idea', 3], ['peer', 'idea', 1],
    ['me', 'agree', pickP(req + 'e')], ['peer', 'agree', pickP(req + 'f')], ['me', 'close', pickP(req + 'g')],
  ];
  const neg = negotiate({ me, peer, lines: raw, request: { text: req, place: pl, slot: s, reward: '' }, plan, title: title || ('商量：' + req.slice(0, 12)), date: new Date().toISOString().slice(0, 10) });
  return { ok: true, neg, diary: makeDiary(neg) };
}

export { PERSONAS, personaOf };