// 订单 #31 交付：企业 AI 转型快速诊断智能体
// 零依赖 Node（18+）。启动：node server.mjs → http://127.0.0.1:8790
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { QUESTIONS, QUESTION_COUNT, complete } from './lib/questions.mjs';
import { diagnose } from './lib/diagnose.mjs';
import { ROLE_RATES } from './lib/pricing.mjs';
import { renderMarkdown, renderHtml, setAiConfig, aiConfigMask, polishNote } from './lib/report.mjs';
import { CASES } from './lib/cases.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const REPORTS_DIR = path.join(ROOT, 'reports');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };

const sessions = new Map();
const audit = [];
let seq = 0;
const log = (event, data) => { audit.push({ at: new Date().toISOString(), event, ...data }); };

function send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body), ...extra });
  res.end(body);
}
const sendJson = (res, status, data) => send(res, status, JSON.stringify(data));
function download(res, filename, text, type) {
  send(res, 200, text, type, { 'Content-Disposition': 'attachment; filename="' + encodeURIComponent(filename) + '"' });
}
function readJson(req, limit = 131072) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('请求体过大')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('JSON 不合法')); } });
    req.on('error', reject);
  });
}

export function createSession(company = '') {
  const id = 'S' + String(++seq).padStart(4, '0');
  const s = { id, company: String(company || '').trim().slice(0, 60), startedAt: new Date().toISOString(), answers: {}, steps: [], report: null, finishedAt: null, elapsedSec: 0 };
  QUESTIONS.forEach((q) => { s.answers[q.key] = q.type === 'multi' ? [] : null; });
  sessions.set(id, s);
  log('session_start', { id, company: s.company });
  return s;
}

export function answer(s, key, value) {
  const q = QUESTIONS.find((x) => x.key === key);
  if (!q) throw new Error('无效问题：' + key);
  let v = value;
  if (q.type === 'multi') {
    const arr = Array.isArray(v) ? v : [v];
    v = arr.filter((x) => q.options.some((o) => o.v === x)).slice(0, q.max || 3);
  } else if (!q.options.some((o) => o.v === v)) {
    throw new Error('无效选项：' + v);
  }
  s.answers[key] = v;
  s.steps.push({ no: q.no, key, value: v, at: new Date().toISOString() });
  log('answer', { id: s.id, no: q.no, key });
  return s;
}

export function generate(s) {
  if (!complete(s.answers)) throw new Error('还有问题未回答');
  if (s.report) return s;
  s.finishedAt = new Date().toISOString();
  s.elapsedSec = Math.max(0, Math.round((new Date(s.finishedAt) - new Date(s.startedAt)) / 1000));
  s.report = diagnose(s.answers);
  log('report', { id: s.id, elapsedSec: s.elapsedSec, agents: s.report.agents.map((a) => a.name) });
  return s;
}

export function sessionMeta(s) {
  return {
    reportId: 'DX-' + s.id.slice(1).padStart(4, '0'), company: s.company || '未填写企业名称',
    startedAt: s.startedAt, finishedAt: s.finishedAt || new Date().toISOString(),
    elapsedSec: s.elapsedSec, questionCount: QUESTION_COUNT
  };
}

export function caseMeta(c, startedAt, finishedAt) {
  return {
    reportId: c.reportId, company: c.company, caseNote: c.note,
    startedAt: startedAt, finishedAt: finishedAt,
    elapsedSec: Math.max(0, Math.round((new Date(finishedAt) - new Date(startedAt)) / 1000)),
    questionCount: QUESTION_COUNT
  };
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try { rel = decodeURIComponent(rel); } catch { return send(res, 400, 'bad path', 'text/plain; charset=utf-8'); }
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== PUBLIC_DIR) return send(res, 403, 'forbidden', 'text/plain; charset=utf-8');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, '404 Not Found', 'text/plain; charset=utf-8');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

export function createApp() {
  return async function handler(req, res) {
    try {
      const u = new URL(req.url, 'http://localhost');
      const p = u.pathname;

      if (p === '/api/health' && req.method === 'GET') return sendJson(res, 200, { ok: true, time: new Date().toISOString() });

      if (p === '/api/config' && req.method === 'GET') {
        return sendJson(res, 200, { questions: QUESTIONS, questionCount: QUESTION_COUNT, roleRates: ROLE_RATES, cases: CASES.map((c) => ({ id: c.id, company: c.company, reportId: c.reportId })), ai: aiConfigMask() });
      }

      // AI 设置：读（掩码）/ 写（管理口令保护，Key 只存服务端内存）
      if (p === '/api/ai/config' && req.method === 'GET') return sendJson(res, 200, aiConfigMask());
      if (p === '/api/ai/config' && req.method === 'POST') {
        const b = await readJson(req);
        const pass = process.env.ADMIN_PASS || 'dx2026';
        if (b.adminPass !== pass) return sendJson(res, 403, { error: '管理口令不对' });
        setAiConfig({ base: b.base, key: b.key, model: b.model });
        log('ai_config', { hasKey: !!b.key });
        return sendJson(res, 200, { ok: true, ...aiConfigMask() });
      }
      // AI 润色现状判断（过红线闸，不合格回本地）
      if (p === '/api/ai/polish' && req.method === 'POST') {
        const b = await readJson(req);
        const note = String(b.note || '').slice(0, 500);
        if (!note) return sendJson(res, 400, { error: '缺少待润色文本' });
        const r = await polishNote(note);
        return sendJson(res, 200, r);
      }

      if (p === '/api/session' && req.method === 'POST') {
        const b = await readJson(req);
        const s = createSession(b.company);
        return sendJson(res, 201, { session: s });
      }

      let m = p.match(/^\/api\/session\/([^/]+)$/);
      if (m && req.method === 'GET') {
        const s = sessions.get(decodeURIComponent(m[1]));
        return s ? sendJson(res, 200, { session: s }) : sendJson(res, 404, { error: '会话不存在' });
      }

      m = p.match(/^\/api\/session\/([^/]+)\/answer$/);
      if (m && req.method === 'POST') {
        const s = sessions.get(decodeURIComponent(m[1]));
        if (!s) return sendJson(res, 404, { error: '会话不存在' });
        const b = await readJson(req);
        try { answer(s, b.key, b.value); } catch (e) { return sendJson(res, 400, { error: e.message }); }
        return sendJson(res, 200, { session: s });
      }

      m = p.match(/^\/api\/session\/([^/]+)\/report$/);
      if (m && req.method === 'POST') {
        const s = sessions.get(decodeURIComponent(m[1]));
        if (!s) return sendJson(res, 404, { error: '会话不存在' });
        try { generate(s); } catch (e) { return sendJson(res, 400, { error: e.message }); }
        return sendJson(res, 200, { meta: sessionMeta(s), report: s.report, urls: { md: '/api/session/' + s.id + '/report.md', html: '/api/session/' + s.id + '/report.html', view: '/?demo=4' } });
      }

      m = p.match(/^\/api\/session\/([^/]+)\/report\.(md|html)$/);
      if (m && req.method === 'GET') {
        const s = sessions.get(decodeURIComponent(m[1]));
        if (!s || !s.report) return sendJson(res, 404, { error: '报告尚未生成' });
        const meta = sessionMeta(s);
        const ext = m[2];
        const text = ext === 'md' ? renderMarkdown(s.report, meta) : renderHtml(s.report, meta);
        return download(res, meta.reportId + '-' + meta.company.replace(/[\\/:*?"<>|]/g, '') + '.' + ext, text, ext === 'md' ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8');
      }

      m = p.match(/^\/api\/session\/([^/]+)\/report\.view$/);
      if (m && req.method === 'GET') {
        const s = sessions.get(decodeURIComponent(m[1]));
        if (!s || !s.report) return sendJson(res, 404, { error: '报告尚未生成' });
        return send(res, 200, renderHtml(s.report, sessionMeta(s)), 'text/html; charset=utf-8');
      }

      if (p === '/api/cases' && req.method === 'GET') return sendJson(res, 200, { cases: CASES.map((c) => ({ id: c.id, company: c.company, note: c.note, reportId: c.reportId })) });

      m = p.match(/^\/api\/cases\/([^/]+)\/answers$/);
      if (m && req.method === 'GET') {
        const c = CASES.find((x) => x.id === decodeURIComponent(m[1]));
        return c ? sendJson(res, 200, { company: c.company, answers: c.answers }) : sendJson(res, 404, { error: '样例不存在' });
      }

      m = p.match(/^\/api\/cases\/([^/]+)\/report\.(md|html)$/);
      if (m && req.method === 'GET') {
        const c = CASES.find((x) => x.id === decodeURIComponent(m[1]));
        if (!c) return sendJson(res, 404, { error: '样例不存在' });
        const ext = m[2];
        const file = path.join(REPORTS_DIR, c.reportId + '.' + ext);
        if (fs.existsSync(file)) {
          return download(res, c.reportId + '-' + c.company.replace(/[\\/:*?"<>|]/g, '') + '.' + ext, fs.readFileSync(file, 'utf8'), ext === 'md' ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8');
        }
        const t0 = new Date().toISOString();
        const rep = diagnose(c.answers);
        const meta = caseMeta(c, t0, new Date().toISOString());
        const text = ext === 'md' ? renderMarkdown(rep, meta) : renderHtml(rep, meta);
        return download(res, c.reportId + '.' + ext, text, ext === 'md' ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8');
      }

      m = p.match(/^\/api\/cases\/([^/]+)\/report\.view$/);
      if (m && req.method === 'GET') {
        const c = CASES.find((x) => x.id === decodeURIComponent(m[1]));
        if (!c) return sendJson(res, 404, { error: '样例不存在' });
        const file = path.join(REPORTS_DIR, c.reportId + '.html');
        if (fs.existsSync(file)) return send(res, 200, fs.readFileSync(file, 'utf8'), 'text/html; charset=utf-8');
        const t0 = new Date().toISOString();
        return send(res, 200, renderHtml(diagnose(c.answers), caseMeta(c, t0, new Date().toISOString())), 'text/html; charset=utf-8');
      }

      if (p === '/api/audit' && req.method === 'GET') return sendJson(res, 200, { audit: audit.slice(-60), sessions: sessions.size });

      if (p.startsWith('/api/')) return sendJson(res, 404, { error: '接口不存在' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: '只支持 GET' });
      return serveStatic(req, res, p);
    } catch (err) {
      console.error('[server] ' + err.message);
      if (!res.headersSent) sendJson(res, 500, { error: err.message });
      else res.end();
    }
  };
}

export function start(port = Number(process.env.PORT) || 8790, host = process.env.HOST || '127.0.0.1') {
  const handler = createApp();
  const server = http.createServer(handler);
  server.on('error', (e) => { console.error('[start] ' + (e.code === 'EADDRINUSE' ? '端口被占用，用 PORT=8791 node server.mjs' : e.message)); process.exitCode = 1; });
  server.listen(port, host, () => {
    console.log('诊断智能体已启动：http://' + host + ':' + port);
    console.log('对话问题 ' + QUESTION_COUNT + ' 个 · 样例企业 ' + CASES.length + ' 家 · 报告目录 ' + REPORTS_DIR);
  });
  return server;
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) start();
