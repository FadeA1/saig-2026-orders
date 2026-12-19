// SAIG 共享 kit（由 orders/_kit/build.mjs 生成，勿手改）
// 写请求串行化；静态托管 public/；JSON API；生产监听 PORT/0.0.0.0。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.html.gz': 'text/html; charset=utf-8',
};

export const json = (res, status, obj) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
};

export const readBody = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 4e5) req.destroy(); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve(null); } });
});

/**
 * @param {object} opt
 * @param {string} opt.root       code 目录（含 public/）
 * @param {object} opt.routes     { 'POST /api/x': async (ctx) => result }  result = {status?, body} 或直接 body
 * @param {(db:any)=>any} opt.load
 * @param {(db:any)=>void} opt.save
 * @param {(db:any, req?:any)=>object} opt.state  每次 GET /api/state 要回的全量状态
 * @param {string} opt.title
 * @param {object} [opt.extra]  额外路由（同样风格）
 */
export function serve(opt) {
  const PUB = path.join(opt.root, 'public');
  const PORT = Number(process.env.PORT) || opt.port || 8787;
  const HOST = '0.0.0.0';
  const routes = { ...(opt.routes || {}) };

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

  let chain = Promise.resolve();
  const server = http.createServer((req, res) => {
    if (opt.concurrent) {
      // opt-in：读多写少的单可并发处理（写盘仍由 dbIO 同步写保证原子）；默认仍串行
      handle(req, res).catch((e) => {
        try { if (!res.headersSent) json(res, 500, { error: '服务出错了：' + String((e && e.message) || e) }); } catch { /* 断开 */ }
      });
      return;
    }
    chain = chain.then(() => handle(req, res)).catch((e) => {
      try { if (!res.headersSent) json(res, 500, { error: '服务出错了：' + String((e && e.message) || e) }); } catch { /* 断开 */ }
    });
  });

  async function handle(req, res) {
    const u = new URL(req.url, 'http://127.0.0.1');
    const p = u.pathname;
    try {
      // 可选在线模型（仅 prompt 润色/摘要；判定永远本地）
      if (p === '/api/llm/chat' && req.method === 'POST') {
        const b = await readBody(req);
        const base = (process.env.LLM_BASE_URL || 'https://llm.markyin.com/v1').replace(/\/+$/, '');
        const key = process.env.LLM_API_KEY || '';
        const model = process.env.LLM_MODEL || 'qwen3.8-max';
        if (!key) return json(res, 200, { ok: false, mode: 'template', text: '' });
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), Number(process.env.LLM_TIMEOUT_MS) || 8000);
        try {
          const r = await fetch(`${base}/chat/completions`, {
            method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
            body: JSON.stringify({ model, messages: Array.isArray(b && b.messages) ? b.messages : [], temperature: 0.4, max_tokens: 260 }), signal: ctl.signal,
          });
          if (!r.ok) return json(res, 200, { ok: false, mode: 'fallback', text: '', status: r.status });
          const d = await r.json();
          const text = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content ? d.choices[0].message.content.trim() : '';
          return json(res, 200, text ? { ok: true, mode: 'online', text } : { ok: false, mode: 'fallback', text: '' });
        } catch { return json(res, 200, { ok: false, mode: 'fallback', text: '' }); } finally { clearTimeout(t); }
      }
      if (p === '/api/state' && req.method === 'GET') return json(res, 200, opt.state(opt.load(), req));
      if (p === '/api/reset' && req.method === 'POST') { const f = opt.seed(); opt.save(f); return json(res, 200, { ok: true, state: opt.state(f, req) }); }
      if (p === '/api/health') return json(res, 200, { ok: true, title: opt.title || '', port: PORT, mode: process.env.LLM_API_KEY ? 'online' : 'template' });
      const _b = (req.method === 'POST' || req.method === 'PUT') ? await readBody(req) : {};
        if (_b === null) return json(res, 400, { error: '请求体不是 JSON。' });
        if (await dispatchApi(p, req.method, routes, { db: opt.load(), body: _b, query: u.searchParams, req, res, save: opt.save, state: opt.state, opt })) return;
        if (p.startsWith('/api/')) return json(res, 404, { error: '接口不存在。' });
      if (req.method === 'GET') return serveStatic(res, p);
      return json(res, 405, { error: 'method not allowed' });
    } catch (e) {
      console.error(e);
      return json(res, 500, { error: '服务出错了：' + String((e && e.message) || e) });
    }
  }
  server.listen(PORT, HOST, () => console.log(`#${opt.title || ''} 已启动： http://127.0.0.1:${PORT}`));
  return server;
}

export function dbIO(file, seedFn) {
  return {
    load: () => {
      try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { const f = seedFn(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(f, null, 2)); return f; }
    },
    save: (db) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(db, null, 2), 'utf8'); },
  };
}

/** 把一段 API 路由表分发掉；未命中返回 false。 */
export async function dispatchApi(p, method, routes, ctx) {
  const key = method + ' ' + p;
  const h = routes[key];
  if (!h) return false;
  const { db, body, query, req, res, save, state, opt } = ctx;
  const r = await h({ db, body, query, req, res });
  if (r && r.__raw !== undefined) return r.__raw;
  if (r && r.status) { json(res, r.status, r.body !== undefined ? r.body : { error: r.error || '出错了' }); return true; }
  if (r && r.ok === false) { json(res, r.status || 400, r); return true; }
  const obj = r && typeof r === 'object' ? r : {};
  if (!obj.noSave) save(db);
  json(res, 200, { ok: true, ...obj, state: obj.noState ? undefined : state(db, req) });
  return true;
}

/** 可控随机（确定性，便于模拟数据测试） */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const fmt2 = (n) => Number(n).toFixed(2);
export const todayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));