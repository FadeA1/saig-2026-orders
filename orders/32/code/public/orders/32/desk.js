import { KB, FRONT_DESK, UNKNOWN_REPLY, SMALL_TALK } from "./kb.js";

const CJK = /[\u4e00-\u9fff]/;

export function hasCJK(text) {
  return CJK.test(String(text || ""));
}

export function detectLang(text) {
  return hasCJK(text) ? "zh" : "en";
}

export function normalizeText(input) {
  return String(input || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function stemEn(word) {
  if (word.length > 4 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function stemQuery(q) {
  return q.split(" ").map(stemEn).join(" ");
}

function keywordScore(rawKw) {
  const k = normalizeText(rawKw);
  if (!k) return null;
  return { k, cjk: hasCJK(k), weight: 2 + Math.min(4, k.length) };
}

export function scoreEntry(entry, rawQuery) {
  const q = normalizeText(rawQuery);
  if (!q) return 0;
  const padded = ` ${q} `;
  const stemmed = stemQuery(q);
  const paddedStem = ` ${stemmed} `;
  let score = 0;
  for (const rawKw of entry.kw || []) {
    const ks = keywordScore(rawKw);
    if (!ks) continue;
    if (ks.cjk) {
      if (q.includes(ks.k)) score += ks.weight + 4;
    } else if (padded.includes(` ${ks.k} `)) {
      score += ks.weight + 4;
    } else if (paddedStem.includes(` ${stemQuery(ks.k)} `)) {
      score += ks.weight + 3;
    } else if (ks.k.length >= 7 && (padded.includes(ks.k) || paddedStem.includes(stemQuery(ks.k)))) {
      score += 3;
    }
  }
  if (score > 0) {
    const question = hasCJK(q) ? normalizeText(entry.q.zh) : normalizeText(entry.q.en);
    const tokens = q.split(" ").filter((t) => t.length >= 2);
    let overlap = 0;
    for (const t of tokens) {
      if (question.includes(t)) overlap += 1;
    }
    score += Math.min(3, overlap);
  }
  return score;
}

export function findBest(query, kb = KB) {
  let best = null;
  let bestScore = 0;
  for (const entry of kb) {
    const s = scoreEntry(entry, query);
    if (s > bestScore) {
      bestScore = s;
      best = entry;
    }
  }
  return bestScore > 0 ? { entry: best, score: bestScore } : null;
}

export function detectSmallTalk(rawQuery, lang) {
  const q = normalizeText(rawQuery);
  if (!q) return null;
  const padded = ` ${q} `;
  let best = null;
  let bestLen = 0;
  for (const entry of SMALL_TALK) {
    for (const re of entry[lang] || []) {
      const m = re.exec(q) || re.exec(padded);
      if (m && m[0].trim().length > bestLen) {
        best = entry;
        bestLen = m[0].trim().length;
      }
    }
  }
  return best;
}

export function answerQuery(query, lang) {
  const raw = String(query || "").trim();
  if (!raw) return null;
  const hit = findBest(raw);
  const replyLang = lang || detectLang(raw);
  if (!hit) {
    const talk = detectSmallTalk(raw, replyLang);
    if (talk) {
      return {
        matched: true,
        smallTalk: true,
        lang: replyLang,
        entry: null,
        talkId: talk.id,
        text: talk.a[replyLang],
        notice: false,
        src: []
      };
    }
    return {
      matched: false,
      lang: replyLang,
      entry: null,
      text: UNKNOWN_REPLY[replyLang],
      notice: false,
      src: []
    };
  }
  return {
    matched: true,
    smallTalk: false,
    lang: replyLang,
    entry: hit.entry,
    text: hit.entry.a[replyLang],
    question: hit.entry.q[replyLang],
    notice: Boolean(hit.entry.notice),
    src: hit.entry.src || [],
    score: hit.score
  };
}

export const AI_UNKNOWN_MARK = "UNSURE";

export function checkAiReply(text) {
  let t = String(text || "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "· ")
    .trim();
  if (!t) return null;
  if (t.toUpperCase().includes(AI_UNKNOWN_MARK)) return null;
  // 整条回答就是一句「去问前台」也拒收；顺带提到前台（如「路线可让前台标一下」）不算拒答
  if (/^(please\s+)?(ask|contact|check with|call|consult)\s+(the\s+|your\s+)?front\s+desk\b/i.test(t)) return null;
  if (/(我不确定|无法确定|无法核实|不能确定|没有把握|拿不准|请转前台|建议转前台|建议咨询前台|建议联系前台|请直接问前台|请问前台|以酒店前台确认为准|i am not sure|i'm not sure|not certain|cannot verify|can't verify)/i.test(t)) return null;
  // 超长先截到句子边界，截不动再拒收
  if (t.length > 500) {
    const head = t.slice(0, 500);
    const cut = Math.max(head.lastIndexOf("。"), head.lastIndexOf("！"), head.lastIndexOf("."), head.lastIndexOf("\n"));
    if (cut < 120) return null;
    t = head.slice(0, cut + 1).trim();
  }
  return t;
}

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function clockOf(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function stampOf(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${clockOf(d)}`;
}

export function buildHandoffTicket({ room, lang, question, transcript, now = new Date(), seq = 1 }) {
  const d = now instanceof Date ? now : new Date(now);
  const hhmmss = `${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
  const cleanRoom = String(room || "").trim().slice(0, 12);
  const cleanQuestion = String(question || "").trim().slice(0, 200);
  const lines = (transcript || [])
    .slice(-8)
    .map((m) => ({ role: m.role === "guest" ? "guest" : "desk", text: String(m.text || "").slice(0, 400), time: m.time || "" }));
  return {
    id: `h_${d.getTime()}_${seq}`,
    no: `R-${hhmmss}-${pad2(seq)}`,
    room: cleanRoom,
    lang: lang === "zh" ? "zh" : "en",
    question: cleanQuestion || (lang === "zh" ? "住客请求前台协助" : "Guest requests front desk assistance"),
    transcript: lines,
    messages: [],
    createdAt: d.toISOString(),
    status: "waiting",
    takenAt: null,
    doneAt: null
  };
}

export function appendTicketMessage(ticket, from, text, now = new Date(), seq = 1) {
  const clean = String(text || "").trim().slice(0, 500);
  if (!clean || (from !== "guest" && from !== "desk")) return ticket;
  const d = now instanceof Date ? now : new Date(now);
  const messages = [...(ticket.messages || []), { id: `c_${d.getTime()}_${seq}`, from, text: clean, time: d.toISOString() }];
  return { ...ticket, messages };
}

export function formatTicketText(ticket) {
  const zh = ticket.lang === "zh";
  const lines = [];
  lines.push(zh ? `【转前台交接单 ${ticket.no}】` : `[Front desk handover ${ticket.no}]`);
  lines.push(zh ? `时间：${stampOf(ticket.createdAt)}` : `Time: ${stampOf(ticket.createdAt)}`);
  lines.push(zh ? `房号：${ticket.room || "未填"}` : `Room: ${ticket.room || "not given"}`);
  lines.push(zh ? `语言：${zh ? "中文" : "English"}` : `Language: English`);
  lines.push(zh ? `转接对象：${FRONT_DESK.labelZh}` : `To: ${FRONT_DESK.labelEn}`);
  lines.push(zh ? `住客问题：${ticket.question}` : `Guest question: ${ticket.question}`);
  if (ticket.transcript?.length) {
    lines.push(zh ? "对话摘要：" : "Conversation summary:");
    for (const m of ticket.transcript) {
      const who = m.role === "guest" ? (zh ? "住客" : "Guest") : (zh ? "值班台" : "Desk");
      lines.push(`- ${who}: ${m.text}`);
    }
  }
  return lines.join("\n");
}

export const HANDOFF_KEY = "bg32_handoffs";
