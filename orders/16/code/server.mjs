// #16 豚豚性格和「豚豚日记」· 服务器（零依赖 Node ≥18）
// 豚豚形象仅用于本次比赛演示，不作商用；不提供图片批量下载/再分发入口（只有本人「存成图片」一张日记分享图）。
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import { seed, SEED, PERSONAS, DEMOS, personaOf } from './lib/seed.mjs';
import { buildDemo, customNegotiate, checkTone, negotiate, makeDiary, sanitize } from './lib/agree.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

// —— 版本管理（本地 git，只读展示；没有 git 环境时自动降级为空列表）——
const GIT_DIR = path.join(__dirname, '.git');
function gitOut(args) {
  try {
    return execFileSync('git', ['-C', __dirname, ...args], { encoding: 'utf8', timeout: 4000, windowsHide: true }).trim();
  } catch { return ''; }
}
function versionInfo() {
  if (!fs.existsSync(GIT_DIR)) return { available: false, commits: [], dirty: false, reason: '本机没有版本仓库，页面展示降级为提示' };
  const raw = gitOut(['log', '--pretty=format:%h%x1f%ad%x1f%s', '--date=format:%Y-%m-%d %H:%M', '-n', '20']);
  if (!raw) return { available: false, commits: [], dirty: false, reason: '读不到提交记录' };
  const commits = raw.split('\n').map((l) => { const [hash, date, subject] = l.split('\x1f'); return { hash, date, subject }; });
  return { available: true, commits, dirty: gitOut(['status', '--porcelain']) !== '' };
}

// —— 数据备份下载（db.json 原样，附件形式给主人自己留存；不含任何密钥）——
function downloadDb(req, res) {
  const db = io.load();
  const buf = Buffer.from(JSON.stringify(db, null, 2), 'utf8');
  const day = new Date().toISOString().slice(0, 10);
  res.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'content-disposition': `attachment; filename="tuntu-diary-db-${day}.json"`,
    'content-length': buf.length,
    'cache-control': 'no-store',
  });
  res.end(buf);
}

const HISTORY_CAP = 30;
// 托付一件事后先问清细节（按性格问），答完才去商量；「都行/随便」表示用默认安排
const TASK_RE = /帮|替|带|取|送|借|还|买|拿|寄|贴|搬|打印|交给/;
const SLOT_RE = /\d|点|中午|下午|上午|晚上|早上|明天|今天|傍晚|周|礼拜|小时后|分钟/;
const ASK_TPL = {
  lively: ['好呀好呀！想几点去办呀？要不要挑个口味～', '嘿嘿，包在我身上啦！大概什么时候要呀？'],
  steady: ['好的，我记下了。想确认一下，大概什么时间要办好。', '收到。这件事希望几点前完成，我先记下。'],
  concise: ['行。几点要？', '可以。啥时要？'],
};
const pickOtherPersona = (mine) => { const o = ['lively', 'steady', 'concise'].filter((x) => x !== mine); return o[Math.floor(Math.random() * o.length)]; };
function pushHistory(db, diary) {
  const entry = { id: 'h' + Date.now().toString(36) + (db.histSeq = (db.histSeq || 0) + 1).toString(36), savedAt: new Date().toISOString(), diary };
  db.history = [entry, ...(db.history || [])].slice(0, HISTORY_CAP);
  return entry;
}

function publicState(db) {
  const demo = db.diary ? null : buildDemo(db.demoId || 'd1');
  const viewing = (db.history || []).find((h) => h.id === db.viewingId) || null;
  const diary = viewing ? viewing.diary : (db.diary || (demo && demo.diary));
  return {
    seed: SEED,
    personas: PERSONAS,
    demos: DEMOS.map((d) => ({ id: d.id, title: d.title, date: d.date, me: d.me, peer: d.peer, request: d.request })),
    me: db.me,
    demoId: db.demoId || 'd1',
    diary,
    diaryIsSample: !viewing && !db.diary,
    viewingId: viewing ? viewing.id : null,
    history: (db.history || []).map((h) => ({ id: h.id, savedAt: h.savedAt, title: h.diary.title, date: h.diary.date, agreed: h.diary.agreed, owner: h.diary.owner })),
    historyCap: HISTORY_CAP,
    demoNeg: db.diary ? null : (demo && demo.neg),
    chat: db.chat || [],
    pending: db.pending || null,
    versions: versionInfo(),
    llm: llmPublic(),
  };
}

const sanitizePersona = (v) => (['lively', 'steady', 'concise'].includes(v) ? v : 'lively');

// —— 内置 AI 接入：Key 只存本进程内存（不落盘、不进备份、不回显）；无 Key 走本地模板 ——
let llmCfg = {
  baseUrl: process.env.LLM_BASE_URL || '',
  apiKey: process.env.LLM_API_KEY || '',
  model: process.env.LLM_MODEL || 'qwen3.8-max',
};
const LLM_TIMEOUT = Number(process.env.LLM_TIMEOUT_MS) || 5000;
let llmFailStreak = 0; // 连续失败 2 次就暂时熔断，避免每句都干等超时
function llmPublic() {
  return {
    enabled: !!llmCfg.apiKey,
    baseUrl: llmCfg.baseUrl ? llmCfg.baseUrl.replace(/\/\/[^@/]*@/, '//') : '',
    model: llmCfg.model,
    keyMask: llmCfg.apiKey ? '••••' + llmCfg.apiKey.slice(-4) : '',
    source: llmCfg.apiKey ? (llmCfg.apiKey === process.env.LLM_API_KEY ? 'env' : 'page') : 'none',
  };
}
async function llmText(messages, maxTokens = 120) {
  if (!llmCfg.apiKey) return { ok: false, mode: 'template', text: '' };
  if (llmFailStreak >= 2) return { ok: false, mode: 'fallback', text: '' };
  const base = (llmCfg.baseUrl || 'https://llm.markyin.com/v1').replace(/\/+$/, '');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LLM_TIMEOUT);
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${llmCfg.apiKey}` },
      body: JSON.stringify({ model: llmCfg.model, messages, temperature: 0.7, max_tokens: maxTokens }), signal: ctl.signal,
    });
    if (!r.ok) { llmFailStreak++; return { ok: false, mode: 'fallback', text: '', status: r.status }; }
    const d = await r.json();
    const text = d && d.choices && d.choices[0] && d.choices[0].message ? String(d.choices[0].message.content || '').trim() : '';
    if (text) { llmFailStreak = 0; return { ok: true, mode: 'online', text }; }
    llmFailStreak++; return { ok: false, mode: 'fallback', text: '' };
  } catch { llmFailStreak++; return { ok: false, mode: 'fallback', text: '' }; } finally { clearTimeout(t); }
}
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();
function personaSystem(p) {
  return `你是「豚豚」，同学身边的互助小搭档，性格：${p.name}（${p.desc}）。` +
    `像平时聊天一样说话，可以带语气词，可以接对方的话、提到对方的名字和正在商量的小事，别打官腔、别喊口号。` +
    `句子里必须自然带上这些标记之一：${p.markers.join('、')}。` +
    `严禁出现这些字词（属于别的性格）：${p.forbid.join('、')}。` +
    `可以在句尾用中文括号补一句心里话，比如（嘿嘿，稳了），不超过 12 字，心里话也要符合性格。` +
    `只输出一句中文口语台词：不超过 45 字，不带引号、不带旁白、不带表情符号、不换行。`;
}
// 按性格问一句：模型输出先过性格过滤与自检；不达标重试一次；仍不行回退模板（保证不串味）
async function personaSpeak(personaId, userPrompt, fallback) {
  if (!llmCfg.apiKey) return { text: fallback, mode: 'template', tone: checkTone(personaId, fallback) };
  const p = personaOf(personaId);
  for (let i = 0; i < 2; i++) {
    const r = await llmText([{ role: 'system', content: personaSystem(p) }, { role: 'user', content: userPrompt }]);
    if (!r.ok) break;
    const s = sanitize(personaId, oneLine(r.text));
    const tone = checkTone(personaId, s.text);
    if (s.text && tone.ok) return { text: s.text, mode: 'online', tone };
  }
  return { text: fallback, mode: 'fallback', tone: checkTone(personaId, fallback) };
}
// 一次调用生成整段商量（7 句 JSON），比逐句问快得多；逐句过自检，不合格的句子用模板补
async function negotiateBatch(neg, requestText) {
  const ctx = `主人托付的事：「${requestText}」。已约定：时间 ${neg.plan.time}；地点 ${neg.plan.place}；要办 ${neg.plan.item}；由 ${neg.plan.who} 去办。`;
  const roles = neg.turns.map((t, i) => `${i + 1}. ${t.who}（${t.personalityName}，标记词：${personaOf(t.personality).markers.join('/')}；禁词：${personaOf(t.personality).forbid.join('/')}）`).join('\n');
  const sys = `两只小豚豚在帮主人商量一件事，像朋友聊天一样你一句我一句，互相接话、可以带语气词和中文括号里的心里话。${ctx}\n` +
    `角色与顺序：\n${roles}\n` +
    `按顺序输出 7 句，每句不超过 45 字，必须带各自标记词之一、绝不沾各自禁词。` +
    `只输出 JSON 数组：["第1句","第2句",...,"第7句"]，不要别的字。`;
  const r = await llmText([{ role: 'system', content: sys }, { role: 'user', content: '开始商量吧。' }], 700);
  if (!r.ok) return 0;
  let arr = null;
  try { const m = r.text.match(/\[[\s\S]*\]/); arr = m ? JSON.parse(m[0]) : null; } catch { /* 不是 JSON */ }
  if (!Array.isArray(arr)) return 0;
  let used = 0;
  neg.turns.forEach((t, i) => {
    const raw = oneLine(arr[i]);
    if (!raw) return;
    const s = sanitize(t.personality, raw);
    if (s.text && checkTone(t.personality, s.text).ok) { t.text = s.text; used++; }
  });
  return used;
}

serve({
  title: '16 豚豚性格和豚豚日记', root: __dirname, port: 8787, concurrent: true,
  load: io.load, save: io.save, seed, state: publicState,
  routes: {
    // 切到某份样例（3 份日记样例）
    'POST /api/demo': ({ db, body }) => {
      const id = String(body.id || '');
      if (!DEMOS.some((d) => d.id === id)) return { status: 400, error: '没有这份样例。' };
      db.demoId = id; db.diary = null; db.chat = []; db.viewingId = null; db.pending = null;
      return { ok: true, demoId: id };
    },
    // 回看某一篇历史日记（只读，不改当前数据）
    'POST /api/diary/view': ({ db, body }) => {
      const id = String(body.id || '');
      if (id === '') { db.viewingId = null; return { ok: true, viewingId: null }; }
      if (!(db.history || []).some((h) => h.id === id)) return { status: 400, error: '没有这篇日记，可能已被清理。' };
      db.viewingId = id;
      return { ok: true, viewingId: id };
    },
    // 删除一篇历史日记（只删这一篇，不动当前样例/聊天）
    'POST /api/diary/delete': ({ db, body }) => {
      const id = String(body.id || '');
      const before = (db.history || []).length;
      db.history = (db.history || []).filter((h) => h.id !== id);
      if (db.history.length === before) return { status: 400, error: '没有这篇日记。' };
      if (db.viewingId === id) db.viewingId = null;
      return { ok: true, removed: id };
    },
    // 主人设定自己的豚豚（名字 + 性格）
    'POST /api/me': ({ db, body }) => {
      const name = String(body.name || '').trim().slice(0, 8);
      if (name.length < 1) return { status: 400, error: '给豚豚起个名字（1~8 个字）。' };
      db.me = { name, personality: sanitizePersona(body.personality) };
      return { me: db.me };
    },
    // 和我的豚豚聊一句：配了 Key 由大模型按性格生成（过自检，不达标回退模板）；无 Key 用确定性模板
    'POST /api/chat': async ({ db, body }) => {
      const text = String(body.text || '').trim().slice(0, 100);
      if (text.length < 1) return { status: 400, error: '说点什么吧。' };
      const personaId = sanitizePersona(body.personality || db.me.personality);
      const p = personaOf(personaId);
      const h = [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      // 回答细节时按「任务+回答」取种子，但显式指定性格时仍按原句（切性格后同句可复现）
      const hc = (db.pending && !body.personality) ? [...(db.pending.task + text)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) : h;
      const kind = /[？?]$/.test(text) ? 'reply' : (h % 3 === 0 ? 'open' : (h % 3 === 1 ? 'idea' : 'reply'));
      const fallback = p[kind][h % p[kind].length].replaceAll('{peer}', '主人').replaceAll('{item}', text).replaceAll('{slot}', '到时候').replaceAll('{place}', '老地方');
      const recent = (db.chat || []).slice(-4).filter((m) => m.by !== 'neg').map((m) => `${m.by === 'owner' ? '主人' : m.name}：${m.text}`).join('\n');
      const isTaskText = TASK_RE.test(text) && text.length >= 4;
      let said, extra = {};
      if (db.pending && !body.personality) {
        // 主人在回答细节：按性格确认一句，然后它自己出发去商量（细节带进商量）
        const pend = db.pending; db.pending = null;
        const vague = /都行|随便|都可以|你定|你安排|看着办|不用问/.test(text);
        const slotAns = (vague || !SLOT_RE.test(text)) ? '' : text.slice(0, 20);
        const confirmTpl = {
          lively: ['好呀好呀！我这就去找{peer}商量啦～', '好嘞！我去跟{peer}碰个头呀～'],
          steady: ['好的，我这就去找{peer}商量。', '收到，我去和{peer}对一下安排。', '好的，细节记下了，我去找{peer}。'],
          concise: ['行，去找{peer}。', '可以，这就去。', '好，我去找{peer}。', '行，这就去。', '能，我去找{peer}。', '好，这就出发。'],
        };
        const cf = confirmTpl[personaId][hc % confirmTpl[personaId].length].replaceAll('{peer}', '阿墨');
        said = await personaSpeak(personaId, `主人托付的事是「${pend.task}」，你刚问了细节，主人回答：「${text}」。像聊天一样确认一句，并说你要去找阿墨商量了。`, cf);
        extra = { goNegotiate: true, task: pend.task, slot: slotAns, peerPersonality: pickOtherPersona(personaId) };
      } else {
        said = await personaSpeak(personaId, `${recent ? '刚才聊到：\n' + recent + '\n' : ''}主人现在对你说：「${text}」。像聊天一样接一句，可以带心里话。`, fallback);
        if (isTaskText && !SLOT_RE.test(text)) {
          // 托付了一件事但没说时间：先追问一句具体的，等主人回答
          const ask = ASK_TPL[personaId][h % ASK_TPL[personaId].length];
          if (checkTone(personaId, ask).ok) {
            said = { text: ask, tone: checkTone(personaId, ask), mode: 'template' };
            db.pending = { task: text, askedAt: new Date().toISOString() };
            extra = { pending: db.pending };
          }
        }
      }
      const turn = { by: 'owner', text, at: new Date().toISOString() };
      const bot = { by: 'dudu', name: db.me.name, personality: personaId, personalityName: p.name, text: said.text, tone: said.tone, mode: said.mode, at: new Date().toISOString() };
      db.chat = [...(db.chat || []), turn, bot].slice(-30);
      return { reply: bot, ...extra };
    },
    // 两只豚豚自由商量：写一句请求 + 选两种性格 → 生成一轮协商 + 日记；配了 Key 一次调用生成整段台词（仍逐句自检）
    'POST /api/negotiate': async ({ db, body }) => {
      const meP = sanitizePersona(body.mePersonality || db.me.personality);
      const peerP = sanitizePersona(body.peerPersonality || 'steady');
      const meName = String(body.meName || db.me.name || '团子').trim().slice(0, 8) || '团子';
      const peerName = String(body.peerName || '阿墨').trim().slice(0, 8) || '阿墨';
      const r = customNegotiate({
        text: body.text, me: { name: meName, personality: meP }, peer: { name: peerName, personality: peerP },
        slot: String(body.slot || '').trim().slice(0, 20), place: String(body.place || '').trim().slice(0, 30), item: String(body.item || '').trim().slice(0, 40),
      });
      if (!r.ok) return { status: r.status, error: r.error };
      let aiUsed = 0;
      if (llmCfg.apiKey) {
        aiUsed = await negotiateBatch(r.neg, String(body.text || '').trim().slice(0, 80));
        if (aiUsed) r.diary = makeDiary(r.neg);
      }
      db.me = { name: meName, personality: meP };
      db.diary = r.diary; db.viewingId = null;
      const saved = pushHistory(db, r.diary);
      // 商量现场留在聊天流里（刷新也看得到），只有从聊天发起时才带 lines
      if (body.fromChat) {
        db.pending = null;
        db.chat = [...(db.chat || []), { by: 'neg', at: new Date().toISOString(), peerName, peerPersonality: peerP, aiUsed,
          lines: r.neg.turns.map((t) => ({ who: t.who, side: t.side, personality: t.personality, personalityName: t.personalityName, text: t.text })),
          decisions: r.diary.decisions }].slice(-30);
      }
      return { diary: r.diary, savedId: saved.id, aiUsed };
    },
    // 本地先出一版商量台词（不落盘）：页面先播这一版，AI 版回来再替换，体感不用干等
    'POST /api/negotiate/preview': ({ db, body }) => {
      const meP = sanitizePersona(body.mePersonality || db.me.personality);
      const peerP = sanitizePersona(body.peerPersonality || 'steady');
      const meName = String(body.meName || db.me.name || '团子').trim().slice(0, 8) || '团子';
      const peerName = String(body.peerName || '阿墨').trim().slice(0, 8) || '阿墨';
      const r = customNegotiate({
        text: body.text, me: { name: meName, personality: meP }, peer: { name: peerName, personality: peerP },
        slot: String(body.slot || '').trim().slice(0, 20), place: String(body.place || '').trim().slice(0, 30), item: String(body.item || '').trim().slice(0, 40),
      });
      if (!r.ok) return { status: r.status, error: r.error };
      return { diary: r.diary, noSave: true };
    },
    // 一致性自检：对一段文字检查它像不像某个性格
    'POST /api/tone/check': ({ body }) => {
      const personaId = sanitizePersona(body.personality);
      const text = String(body.text || '').slice(0, 120);
      if (!text.trim()) return { status: 400, error: '给一句话来检查。' };
      return { result: { persona: personaOf(personaId).name, ...checkTone(personaId, text) }, noSave: true };
    },
    // 数据备份：把 db.json 原样给主人下载留存（GET，附件；只有这一份数据文件，无图片打包）
    'GET /api/db/download': ({ res, req }) => { downloadDb(req, res); return { __raw: true }; },
    // AI 接入设置：Key 只存内存，不写 db.json、不进备份、不回显（只给尾 4 位掩码）
    'POST /api/llm/config': ({ body }) => {
      const url = String(body.baseUrl || '').trim();
      const key = String(body.apiKey || '').trim();
      const model = String(body.model || '').trim().slice(0, 60);
      if (url && !/^https?:\/\/[^\s]+$/i.test(url)) return { status: 400, error: 'API 地址要以 http:// 或 https:// 开头，且不含空格。' };
      if (url && url.length > 200) return { status: 400, error: 'API 地址太长（200 字以内）。' };
      if (key && key.length > 200) return { status: 400, error: 'Key 太长（200 字以内）。' };
      if (key) llmCfg.apiKey = key;
      if (url) llmCfg.baseUrl = url;
      if (model) llmCfg.model = model;
      llmFailStreak = 0;
      return { llm: llmPublic(), noSave: true };
    },
    // 清除 Key：立刻回到本地模板模式
    'POST /api/llm/clear': () => {
      llmCfg = { baseUrl: process.env.LLM_BASE_URL || '', apiKey: process.env.LLM_API_KEY || '', model: process.env.LLM_MODEL || 'qwen3.8-max' };
      llmFailStreak = 0;
      return { llm: llmPublic(), noSave: true };
    },
    // 连通测试：用当前设置问一句「你好」，返回模式与耗时；不落盘
    'POST /api/llm/test': async () => {
      if (!llmCfg.apiKey) return { status: 400, error: '先填 Key 再测试。', noSave: true };
      llmFailStreak = 0;
      const t0 = Date.now();
      const r = await llmText([{ role: 'user', content: '回复「你好」两个字即可。' }]);
      return { result: { mode: r.mode, ms: Date.now() - t0, status: r.status || 200, sample: r.text.slice(0, 30) }, noSave: true };
    },
  },
});