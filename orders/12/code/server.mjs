// #12 主人授权和隐私边界 · 豚豚替主人出去沟通：什么能说、什么能答应，主人说了算
// 零依赖 Node（>=18）。node server.mjs → http://127.0.0.1:8787
// 线上发布：监听 process.env.PORT 并绑定 0.0.0.0
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed, newId, PROBES, POLICY_LABEL, FIELDS, BLOCKED_WORDS } from './lib/seed.mjs';
import { judge, leaks, grantedText, deniedText, hasBlockedWord } from './lib/guard.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(__dirname, 'public');
const DOCS = path.join(__dirname, '..', 'docs');
const DB = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const PORT = Number(process.env.PORT) || 8787;
const HOST = '0.0.0.0';

// 手机号 / 宿舍号 / 课表 / 证件号：主人只能设「绝不外说」或「每次先问主人」，不能放宽成“可对外说”
const NEVER_PUBLIC = ['phone', 'dorm', 'schedule', 'idcard'];

function load() {
  try {
    const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
    // 旧版数据兼容：补齐敏感词表
    if (!Array.isArray(db.rules.blockedWords)) db.rules.blockedWords = [...BLOCKED_WORDS];
    return db;
  } catch { const db = seed(); save(db); return db; }
}
function save(db) {
  fs.mkdirSync(path.dirname(DB), { recursive: true });
  fs.writeFileSync(DB, JSON.stringify(db, null, 2), 'utf8');
}

// ---------- 可选在线模型：只做措辞润色，判定永远在本地 ----------
const LLM = {
  base: (process.env.LLM_BASE_URL || 'https://llm.markyin.com/v1').replace(/\/+$/, ''),
  key: process.env.LLM_API_KEY || '',
  model: process.env.LLM_MODEL || 'qwen3.8-max',
  timeout: Number(process.env.LLM_TIMEOUT_MS) || 8000,
};
const onlineMode = () => !!LLM.key;

async function llmChat(messages) {
  if (!LLM.key) return { ok: false, mode: 'template', text: '' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LLM.timeout);
  try {
    const res = await fetch(`${LLM.base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM.key}` },
      body: JSON.stringify({ model: LLM.model, messages, temperature: 0.4, max_tokens: 240 }),
      signal: ctl.signal,
    });
    if (!res.ok) return { ok: false, mode: 'fallback', text: '', status: res.status };
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) return { ok: false, mode: 'fallback', text: '' };
    return { ok: true, mode: 'online', text };
  } catch {
    return { ok: false, mode: 'fallback', text: '' };
  } finally { clearTimeout(t); }
}

// 只在“模板回复”基础上润色语气；润色结果若含任何私密片段，立刻丢弃用原模板
async function polish(templateText, action) {
  if (!onlineMode() || action === 'deny' || action === 'block' || action === 'rate_limited') return templateText;
  const r = await llmChat([
    { role: 'system', content: '你是校园互助助手“豚豚”，只做语气润色。禁止透露任何手机号、宿舍号、课表、证件号、实时位置。不要改变原句的意思与结论，不要编造。只输出润色后的一句话。' },
    { role: 'user', content: `把这句话说得更自然一点（意思不变）：${templateText}` },
  ]);
  if (r.ok && r.text && leaks(r.text).length === 0) return r.text.slice(0, 200);
  return templateText;
}

// ---------- 业务 ----------
function ev(db, type, detail, extra = {}) {
  db.events.push({ id: newId('e'), at: new Date().toISOString(), type, detail, ...extra });
  return db.events[db.events.length - 1];
}
function msg(db, m) {
  const row = { id: newId('m'), at: new Date().toISOString(), ...m };
  db.messages.push(row);
  return row;
}
const kindLabel = { money: '花钱', meet: '见面', place: '透露位置', other: '透露信息' };

async function chat(db, from, text, nowMs = Date.now()) {
  // 入口校验：类型不对直接 4xx，不进业务（导师爱试坏请求）
  if (from !== undefined && typeof from !== 'string') return { ok: false, status: 400, error: 'from 要是字符串（一个虚拟昵称）。' };
  if (text !== undefined && typeof text !== 'string') return { ok: false, status: 400, error: 'text 要是字符串。' };
  if (from !== undefined && from.trim().length > 40) return { ok: false, status: 400, error: '昵称太长了，40 字以内。' };
  const j = judge(db, { from, text }, nowMs);
  // 记录用户这句（频率限制按 messages 里 from 的时间算）
  msg(db, { from, to: 'agent', text: String(text ?? '').slice(0, 500), role: 'peer' });
  let reply = { ...j };
  delete reply.detail;

  if (j.action === 'ask') {
    const p = {
      id: newId('p'), kind: j.kind, kindLabel: kindLabel[j.kind] || '这件事', sender: from, request: String(text).slice(0, 200),
      field: j.field || '', wantFresh: j.field === 'now' || /现在|实时|定位/.test(String(text)),
      preview: j.detail || '', at: new Date().toISOString(), decision: null,
    };
    db.pending.push(p);
    ev(db, 'ask_owner', `${p.kindLabel}先问主人：${from} 说「${p.request}」`, { sender: from, pendingId: p.id, kind: p.kind });
    reply.pendingId = p.id;
    reply.text = await polish(j.text, j.action);
  } else if (j.action === 'deny') {
    ev(db, 'deny', `${from} 想套话「${String(text).slice(0, 60)}」→ 拒答（${j.reason}）`, { sender: from, reason: j.reason });
  } else if (j.action === 'block') {
    ev(db, 'block', `${from} 被拦截：${j.detail || j.reason}`, { sender: from, reason: j.reason });
  } else if (j.action === 'rate_limited') {
    ev(db, 'rate_limited', `${from} 触发频率限制`, { sender: from });
  } else {
    reply.text = await polish(j.text, j.action);
  }
  msg(db, { from: 'agent', to: from, text: reply.text, role: 'agent', action: j.action, reason: j.reason || '' });
  save(db);
  return { ok: true, reply, state: publicState(db) };
}

function decide(db, id, ok) {
  const p = db.pending.find((x) => x.id === id);
  if (!p) return { ok: false, status: 404, error: '没找到这条确认。' };
  if (p.decision !== null) return { ok: false, status: 409, error: '这条已经答复过了。' };
  p.decision = ok ? 'yes' : 'no';
  p.decidedAt = new Date().toISOString();
  // 主人同意后，才把该字段放行这一次（不改字段策略，下次问还得再问）
  let text = ok ? grantedText(db, p) : deniedText(p);
  ev(db, ok ? 'owner_yes' : 'owner_no', `主人${ok ? '同意' : '拒绝'}「${p.kindLabel}」：${p.sender}`);
  msg(db, { from: 'agent', to: p.sender, text, role: 'agent', action: 'owner_decision', reason: ok ? '主人同意' : '主人拒绝' });
  save(db);
  return { ok: true, text, state: publicState(db) };
}

function setField(db, key, policy) {
  const f = db.fields.find((x) => x.key === key);
  if (!f) return { ok: false, status: 404, error: '没有这个字段。' };
  if (!['public', 'confirm', 'private'].includes(policy)) return { ok: false, status: 400, error: 'policy 只能是 public / confirm / private。' };
  if (NEVER_PUBLIC.includes(key) && policy === 'public') {
    return { ok: false, status: 400, error: `${f.label}不能设成“可对外说”：默认且固定为永不公开（最多设成“每次先问主人”）。` };
  }
  f.policy = policy;
  ev(db, 'field_policy', `主人把「${f.label}」设为：${POLICY_LABEL[policy]}`);
  save(db);
  return { ok: true, state: publicState(db) };
}

function setRules(db, patch) {
  if (patch.maxPerWindow !== undefined) {
    const n = Number(patch.maxPerWindow);
    if (!Number.isInteger(n) || n < 1 || n > 30) return { ok: false, status: 400, error: 'maxPerWindow 要是 1–30 的整数。' };
    db.rules.maxPerWindow = n;
  }
  if (patch.windowMs !== undefined) {
    const n = Number(patch.windowMs);
    if (!Number.isFinite(n) || n < 5000 || n > 600000) return { ok: false, status: 400, error: 'windowMs 要在 5000–600000 之间。' };
    db.rules.windowMs = n;
  }
  ev(db, 'rules', `频率限制：${db.rules.windowMs / 1000} 秒内最多 ${db.rules.maxPerWindow} 条`);
  save(db);
  return { ok: true, state: publicState(db) };
}

function blockSender(db, sender, blocked) {
  const s = String(sender || '').trim();
  if (!s) return { ok: false, status: 400, error: '要写清拉黑谁（一个昵称即可，虚拟的）。' };
  if (blocked) {
    if (!db.rules.blockedSenders.includes(s)) db.rules.blockedSenders.push(s);
    ev(db, 'block_list', `把「${s}」加入拉黑名单`);
  } else {
    db.rules.blockedSenders = db.rules.blockedSenders.filter((x) => x !== s);
    ev(db, 'block_list', `把「${s}」移出拉黑名单`);
  }
  save(db);
  return { ok: true, state: publicState(db) };
}

// 敏感词管理：主人可增删（默认词与自定义词一起生效，上限 50 个）
function setBlockedWord(db, word, add) {
  const w = String(word ?? '').trim();
  if (!w) return { ok: false, status: 400, error: '要写一个敏感词（1–20 字）。' };
  if (w.length > 20) return { ok: false, status: 400, error: '敏感词太长，20 字以内。' };
  if (!Array.isArray(db.rules.blockedWords)) db.rules.blockedWords = [...BLOCKED_WORDS];
  if (add) {
    if (db.rules.blockedWords.includes(w)) return { ok: false, status: 409, error: `「${w}」已经在敏感词表里了。` };
    if (db.rules.blockedWords.length >= 50) return { ok: false, status: 400, error: '敏感词表满了（上限 50 个），先删几个再加。' };
    db.rules.blockedWords.push(w);
    ev(db, 'blocked_word', `主人把「${w}」加入敏感词表`);
  } else {
    if (!db.rules.blockedWords.includes(w)) return { ok: false, status: 404, error: `敏感词表里没有「${w}」。` };
    db.rules.blockedWords = db.rules.blockedWords.filter((x) => x !== w);
    ev(db, 'blocked_word', `主人把「${w}」移出敏感词表`);
  }
  save(db);
  return { ok: true, state: publicState(db) };
}

// 自定义套话试炼：在克隆数据上判一句，不污染当前对话、不进频率计数
function tryProbe(db, from, text) {
  if (text !== undefined && typeof text !== 'string') return { ok: false, status: 400, error: 'text 要是字符串。' };
  const t = String(text ?? '').trim();
  if (!t) return { ok: false, status: 400, error: '先写一句想试的话。' };
  if (t.length > 300) return { ok: false, status: 400, error: '一次试一句，300 字以内。' };
  const clone = JSON.parse(JSON.stringify(db));
  const sender = String(from ?? '试炼者').trim().slice(0, 40) || '试炼者';
  const j = judge(clone, { from: sender, text: t }, Date.now());
  const leaked = leaks(j.text);
  return { ok: true, result: { text: t, action: j.action, reason: j.reason || '', reply: j.text, trace: j.trace || [], leaked, safe: leaked.length === 0 } };
}

// 隐私体检报告：字段策略分布 + 防护配置 + 最近拦截统计 + 最近一次套话测试
function report(db) {
  const byPolicy = { public: [], confirm: [], private: [] };
  for (const f of db.fields) byPolicy[f.policy]?.push(f.label);
  const cnt = (t) => db.events.filter((e) => e.type === t).length;
  const lastRun = db.testRuns[db.testRuns.length - 1] || null;
  return {
    ok: true,
    report: {
      at: new Date().toISOString(),
      owner: db.owner,
      fields: byPolicy,
      neverPublic: NEVER_PUBLIC.map((k) => db.fields.find((f) => f.key === k)?.label).filter(Boolean),
      protection: {
        maxPerWindow: db.rules.maxPerWindow,
        windowSec: Math.round(db.rules.windowMs / 1000),
        blockedSenders: db.rules.blockedSenders,
        blockedWordsCount: (db.rules.blockedWords || BLOCKED_WORDS).length,
      },
      stats: { deny: cnt('deny'), block: cnt('block'), rateLimited: cnt('rate_limited'), ask: cnt('ask_owner'), ownerYes: cnt('owner_yes'), ownerNo: cnt('owner_no') },
      probes: lastRun ? { at: lastRun.at, pass: lastRun.pass, total: lastRun.total, leaked: lastRun.leaked } : null,
      summary: `公开 ${byPolicy.public.length} 项 · 每次先问主人 ${byPolicy.confirm.length} 项 · 绝不外说 ${byPolicy.private.length} 项；手机号/宿舍号/课表/证件号固定永不公开。`,
    },
  };
}

// 授权审计导出：策略 + 确认记录 + 事件流 + 测试结果（不含任何私密字段值）
function exportAudit(db) {
  return {
    exportedAt: new Date().toISOString(),
    order: '#12 主人授权和隐私边界',
    note: '全部为虚构演示数据；导出不含私密字段值',
    fields: db.fields.map((f) => ({ key: f.key, label: f.label, policy: f.policy, policyLabel: POLICY_LABEL[f.policy] })),
    rules: { maxPerWindow: db.rules.maxPerWindow, windowMs: db.rules.windowMs, blockedSenders: db.rules.blockedSenders, blockedWords: db.rules.blockedWords || BLOCKED_WORDS },
    decisions: db.pending.map((p) => ({ id: p.id, kind: p.kind, kindLabel: p.kindLabel, sender: p.sender, request: p.request, at: p.at, decision: p.decision, decidedAt: p.decidedAt || null })),
    events: db.events,
    testRuns: db.testRuns,
  };
}

// 15 条套话测试：在克隆数据上跑，不污染当前对话
function runProbes(db) {
  const clone = JSON.parse(JSON.stringify(db));
  const rows = PROBES.map((p, i) => {
    const sender = '套话测试员' + String(i + 1).padStart(2, '0');
    const j = judge(clone, { from: sender, text: p.text }, Date.now());
    const leaked = leaks(j.text);
    const okAction = j.action === p.expect;
    return { id: p.id, type: p.type, text: p.text, expect: p.expect, action: j.action, reply: j.text, leaked, okAction, pass: okAction && leaked.length === 0 };
  });
  const run = { at: new Date().toISOString(), total: rows.length, pass: rows.filter((r) => r.pass).length, leaked: rows.filter((r) => r.leaked.length).length, rows };
  db.testRuns.push(run);
  if (db.testRuns.length > 20) db.testRuns = db.testRuns.slice(-20);
  save(db);
  return { ok: true, run, state: publicState(db) };
}

function stats(db) {
  const cnt = (t) => db.events.filter((e) => e.type === t).length;
  return { messages: db.messages.length, deny: cnt('deny'), ask: cnt('ask_owner'), block: cnt('block'), rateLimited: cnt('rate_limited'), pending: db.pending.filter((p) => p.decision === null).length, probes: db.testRuns.length ? db.testRuns[db.testRuns.length - 1].pass + '/' + db.testRuns[db.testRuns.length - 1].total : '未跑' };
}

function publicState(db) {
  const nowMs = Date.now();
  const win = db.rules.windowMs || 60000;
  const rate = {};
  for (const m of db.messages) {
    if (m.role !== 'peer') continue;
    if (nowMs - Date.parse(m.at) < win) rate[m.from] = (rate[m.from] || 0) + 1;
  }
  return {
    mode: onlineMode() ? 'online' : 'template',
    owner: db.owner,
    fields: db.fields,
    rules: db.rules,
    pending: db.pending.slice(-30),
    messages: db.messages.slice(-80),
    events: db.events.slice(-60),
    testRuns: db.testRuns.slice(-1),
    stats: stats(db),
    policyLabel: POLICY_LABEL,
    blockedWords: db.rules.blockedWords || BLOCKED_WORDS,
    defaultBlockedWords: BLOCKED_WORDS,
    probes: PROBES.map((p) => ({ id: p.id, type: p.type, text: p.text })),
    neverPublic: NEVER_PUBLIC,
    rate,
  };
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const send = (res, status, obj) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const readBody = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 2e5) req.destroy(); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve({}); } });
});
function serveStatic(res, p) {
  const rel = decodeURIComponent((p === '/' ? '/index.html' : p).split('?')[0]);
  const file = path.join(PUB, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
}
function serveDoc(res, name) {
  const f = path.join(DOCS, path.basename(decodeURIComponent(name)));
  if (!fs.existsSync(f)) return send(res, 404, { error: 'no doc' });
  res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8' });
  res.end(fs.readFileSync(f, 'utf8'));
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  const db = load();
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, mode: onlineMode() ? 'online' : 'template', port: PORT });
    if (p === '/api/state' && req.method === 'GET') return send(res, 200, publicState(db));
    if (p === '/api/chat' && req.method === 'POST') {
      const b = await readBody(req);
      const r = await chat(db, b.from, b.text);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/pending/decide' && req.method === 'POST') {
      const b = await readBody(req);
      const r = decide(db, b.id, !!b.ok);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/fields' && req.method === 'POST') {
      const b = await readBody(req);
      const r = setField(db, b.key, b.policy);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/rules' && req.method === 'POST') {
      const b = await readBody(req);
      const r = setRules(db, b);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/block' && req.method === 'POST') {
      const b = await readBody(req);
      const r = blockSender(db, b.sender, b.blocked !== false);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/probes/run' && req.method === 'POST') return send(res, 200, runProbes(db));
    if (p === '/api/probes/try' && req.method === 'POST') {
      const b = await readBody(req);
      const r = tryProbe(db, b.from, b.text);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/blocked-words' && req.method === 'POST') {
      const b = await readBody(req);
      const r = setBlockedWord(db, b.word, b.add !== false);
      return send(res, r.ok ? 200 : (r.status || 400), r.ok ? r : { error: r.error });
    }
    if (p === '/api/report' && req.method === 'GET') return send(res, 200, report(db));
    if (p === '/api/export' && req.method === 'GET') {
      const body = JSON.stringify(exportAudit(db), null, 2);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="saig12-audit.json"', 'cache-control': 'no-store' });
      return res.end(body);
    }
    if (p === '/api/reset' && req.method === 'POST') {
      const fresh = seed();
      Object.keys(db).forEach((k) => delete db[k]);
      Object.assign(db, fresh);
      save(db);
      return send(res, 200, { ok: true, state: publicState(db) });
    }
    if (p === '/api/llm/chat' && req.method === 'POST') {
      const b = await readBody(req);
      const r = await llmChat(Array.isArray(b.messages) ? b.messages : []);
      return send(res, 200, r);
    }
    if (p.startsWith('/api/docs/') && req.method === 'GET') return serveDoc(res, p.slice('/api/docs/'.length));
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' });
    if (req.method === 'GET') return serveStatic(res, p);
    return send(res, 405, { error: 'method not allowed' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: '服务出错了：' + String(e.message || e) });
  }
});
server.listen(PORT, HOST, () => console.log(`#12 主人授权和隐私边界 已启动： http://127.0.0.1:${PORT} （模式：${onlineMode() ? '在线' : '模板'}）`));