// Mark印 时间胶囊 · 本地服务（零依赖 Node ≥ 18）
// 双击 start.bat 启动，浏览器打开 http://127.0.0.1:8080
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8'
};

/* ── LLM 代理（页面唤起的 AI 对话和生图请求走这里） ── */
const LLM_UP = process.env.SAIG_LLM_BASE || 'https://llm.markyin.com/v1';
const ALLOWED = new Set(['chat/completions', 'images/generations']);

/* ── 服务端配置与计数（Key 存设置、胶囊只记编号+时间，不存内容） ── */
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const CFG_FILE = path.join(DATA_DIR, 'config.json');
const SEAL_FILE = path.join(DATA_DIR, 'seals.json');
function loadJson(fp, fallback) { try { return JSON.parse(fs.readFileSync(fp, 'utf8')); } catch { return fallback; } }
function saveJson(fp, data) { fs.mkdirSync(path.dirname(fp), { recursive: true }); fs.writeFileSync(fp, JSON.stringify(data, null, 2)); }
function getCfg() { return loadJson(CFG_FILE, { llmKey: process.env.SAIG_LLM_KEY || '', adminPass: process.env.ADMIN_PASS || 'mark2026' }); }
function llmKey() { return getCfg().llmKey || process.env.SAIG_LLM_KEY || ''; }
function maskKey(k) { return k ? '****' + k.slice(-4) : ''; }

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > max) { reject(new Error('body_too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('invalid_json')); } });
    req.on('error', reject);
  });
}

/* ── 静态文件 ── */
function serveStatic(res, rel) {
  // 禁止静态直读 data/（config.json 里可能存 Key、seals.json 只能经口令接口读）与隐藏文件
  const relPosix = rel.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  if (relPosix === 'data' || relPosix.startsWith('data/') || relPosix.split('/').some(s => s.startsWith('.'))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }
  const fp = path.join(__dirname, rel);
  if (!fp.startsWith(__dirname + path.sep) && fp !== __dirname) { res.writeHead(403); return res.end('Forbidden'); }
  try {
    const data = fs.readFileSync(fp);
    const ext = path.extname(fp).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Not Found'); }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);

  // LLM proxy
  if (pathname.startsWith('/api/llm/') && req.method === 'POST') {
    const sub = pathname.slice('/api/llm/'.length);
    if (!ALLOWED.has(sub)) return json(res, 404, { error: 'unknown_route' });
    const KEY = llmKey();
    if (!KEY) return json(res, 503, { error: '未配置 API Key。请在设置页填写，或设置环境变量 SAIG_LLM_KEY 后重启。' });
    try {
      const body = await readBody(req, 50000);
      const up = await fetch(`${LLM_UP}/${sub}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(180000)
      });
      const text = await up.text();
      res.writeHead(up.status, { 'Content-Type': up.headers.get('content-type') || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(text);
    } catch (e) {
      json(res, 502, { error: e.message || 'upstream_unavailable' });
    }
    return;
  }

  // 健康检查
  if (pathname === '/api/health') return json(res, 200, { ok: true, hasKey: !!llmKey(), seals: loadJson(SEAL_FILE, []).length });

  // 设置：读（掩码）/ 写（需管理口令）
  if (pathname === '/api/config' && req.method === 'GET') {
    const c = getCfg();
    return json(res, 200, { hasKey: !!c.llmKey, keyMask: maskKey(c.llmKey), llmBase: LLM_UP });
  }
  if (pathname === '/api/config' && req.method === 'POST') {
    try {
      const b = await readBody(req, 4000);
      const c = getCfg();
      if (b.adminPass !== c.adminPass) return json(res, 403, { error: '管理口令不对' });
      if (typeof b.llmKey === 'string') c.llmKey = b.llmKey.trim();
      if (typeof b.newPass === 'string' && b.newPass.trim().length >= 4) c.adminPass = b.newPass.trim();
      saveJson(CFG_FILE, c);
      return json(res, 200, { ok: true, hasKey: !!c.llmKey, keyMask: maskKey(c.llmKey) });
    } catch (e) { return json(res, 400, { error: e.message }); }
  }

  // 封存计数：只收编号+时间，不存任何信件内容
  if (pathname === '/api/seal' && req.method === 'POST') {
    try {
      const b = await readBody(req, 2000);
      const sealNo = String(b.sealNo || '').slice(0, 40);
      if (!sealNo) return json(res, 400, { error: '缺少编号' });
      const list = loadJson(SEAL_FILE, []);
      if (!list.some(x => x.sealNo === sealNo)) {
        list.push({ sealNo, at: new Date().toISOString() });
        saveJson(SEAL_FILE, list);
      }
      return json(res, 200, { ok: true, total: list.length });
    } catch (e) { return json(res, 400, { error: e.message }); }
  }

  // 后台统计：需管理口令，只返回编号+时间+计数
  if (pathname === '/api/admin/seals' && req.method === 'GET') {
    const c = getCfg();
    const pass = url.searchParams.get('pass') || '';
    if (pass !== c.adminPass) return json(res, 403, { error: '管理口令不对' });
    const list = loadJson(SEAL_FILE, []);
    const byDay = {};
    for (const x of list) { const d = (x.at || '').slice(0, 10); byDay[d] = (byDay[d] || 0) + 1; }
    return json(res, 200, { total: list.length, byDay, seals: list.slice().reverse() });
  }

  // Static
  let relPath = pathname === '/' ? '/index.html' : pathname;
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, '.' + relPath);
  res.writeHead(405);
  res.end('Method Not Allowed');
});

server.listen(PORT, HOST, () => {
  const ips = Object.values(os.networkInterfaces())
    .flat().filter(i => i.family === 'IPv4' && !i.internal)
    .map(i => `  http://${i.address}:${PORT}`);
  console.log(`\n  Mark印 · 时间胶囊 · 已启动\n  http://127.0.0.1:${PORT}`);
  if (ips.length) console.log(ips.join('\n'));
  if (!llmKey()) console.log('\n  ⚠ 未设置 API Key：AI 对话和生图功能暂不可用\n    打开 /admin.html 在设置里填写，或设置环境变量 SAIG_LLM_KEY\n');
  console.log('');
});