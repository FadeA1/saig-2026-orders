import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createStore } from './store.js';
import { createShopStore } from './shop-store.js';
import { createShopHandler } from './shop-api.js';
import { createVenueStore } from './venue-store.js';
import { createVenueHandler } from './venue-api.js';
import { createOpcHandler } from './opc-api.js';
import { createStayHandler } from './stay-api.js';
import { createPricemenuHandler } from './pricemenu-api.js';
import { loadPlugins, matchPlugins, pickPlugin, getPlugin } from './engine/plugins.js';
import { buildPlan, defaultDeliverables } from './engine/blueprint.js';
import { computeProgress, orderAiFlavor, buildHandover } from './engine/acceptance.js';
import { checkAiFlavor } from './engine/style.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};
const STATUSES = new Set(['intake', 'building', 'accepting', 'delivered']);
const MAX_BODY = 1024 * 1024;

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readJson(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooBig = false;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        // 不再 req.destroy()：那样浏览器只会看到连接被断开（前端显示“生成失败”），
        // 保留连接让下面能正常回 413 和具体原因。
        tooBig = true;
        chunks.length = 0;
        return;
      }
      if (!tooBig) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooBig) return reject(Object.assign(new Error('请求体过大（上限 ' + Math.round(limit / 1024 / 1024) + 'MB）'), { status: 413 }));
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('请求体不是合法 JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function cleanCriteria(list) {
  if (!Array.isArray(list)) return undefined;
  return list.slice(0, 20).map((c, i) => ({
    id: String(c.id || `c${i + 1}`),
    text: String(c.text || '').slice(0, 300),
    weight: Math.max(1, Math.min(5, Number(c.weight) || 2)),
    done: Boolean(c.done),
    evidence: String(c.evidence || '').slice(0, 500)
  }));
}

function cleanDeliverables(list) {
  if (!Array.isArray(list)) return undefined;
  return list.slice(0, 20).map((d) => ({ name: String(d.name || '').slice(0, 200), done: Boolean(d.done) }));
}

function cleanText(v, max = 4000) {
  return typeof v === 'string' ? v.slice(0, max) : undefined;
}

function cleanNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

const PAGE_ROUTES = new Map([
  ['/order', '/order.html'],
  ['/kitchen', '/kitchen.html'],
  ['/admin', '/admin.html'],
  ['/brief', '/brief.html'],
  ['/plan', '/plan.html'],
  ['/venue3d', '/venue3d.html'],
  ['/rates', '/rates.html'],
  ['/show', '/show.html'],
  ['/qr', '/qr.html']
]);

const LLM_UPSTREAM = 'https://llm.markyin.com/v1';
const LLM_ROUTES = new Set(['chat/completions', 'images/generations']);

export function createApp({ storeFile, pluginDir, publicDir, shopFile, venueFile, opcFile } = {}) {
  const store = createStore(storeFile || path.join(ROOT, 'data', 'store.json'));
  const shop = createShopStore(shopFile || path.join(ROOT, 'data', 'shop.json'));
  const shopHandler = createShopHandler({ shop, sendJson, readJson });
  const venue = createVenueStore(venueFile || path.join(ROOT, 'data', 'venue.json'));
  const venueHandler = createVenueHandler({ venue, sendJson, readJson });
  const opcHandler = createOpcHandler({ sendJson, readJson, configFile: opcFile });
  const stayHandler = createStayHandler({ sendJson, readJson });
  const pricemenuHandler = createPricemenuHandler({ sendJson, readJson });
  const plugins = loadPlugins(pluginDir);
  const pub = publicDir || path.join(ROOT, 'public');

  function applyPlan(order, { plugin = null, pluginScore = 0, variant = null, override = {} } = {}) {
    const target = getPlugin(plugin ? plugin.id : order.pluginId, plugins);
    const seedOrder = { ...order, ...override };
    const matched = matchPlugins(`${seedOrder.title || ''} ${seedOrder.client || ''} ${seedOrder.raw || ''}`, plugins).find((m) => m.plugin.id === target.id)?.score || 0;
    const effectiveScore = Math.max(pluginScore || 0, matched);
    const styleVariant = variant === null ? order.styleVariant || 0 : variant;
    const plan = buildPlan({
      order: seedOrder,
      plugin: target,
      pluginScore: effectiveScore,
      existingCriteria: order.criteria,
      styleVariant
    });
    return {
      ...seedOrder,
      pluginId: target.id,
      styleVariant,
      criteria: plan.criteria,
      deliverables: order.deliverables && order.deliverables.length ? order.deliverables : defaultDeliverables(),
      analysis: plan.analysis,
      questions: plan.questions,
      triage: plan.triage,
      blueprint: plan.blueprint,
      style: plan.style
    };
  }

  function decorate(order) {
    return {
      ...order,
      pluginName: getPlugin(order.pluginId, plugins)?.name || order.pluginId,
      progress: computeProgress(order)
    };
  }

  const MODEL_CDN = 'https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2';
  const MODEL_CACHE = path.join(pub, 'orders', '02', 'model');
  const MODEL_FULL_CACHE = path.join(pub, 'orders', '02', 'model_full');
  const MODEL_FULL_CDN = 'https://storage.googleapis.com/tfjs-models/savedmodel/ssd_mobilenet_v2';
  async function serveModelCache(res, filename, cacheDir, cdnUrl) {
    const cachePath = path.join(cacheDir, filename);
    try {
      const cached = await fs.promises.readFile(cachePath);
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'public, max-age=86400',
        'Content-Length': String(cached.length)
      });
      return res.end(cached);
    } catch {}
    try {
      const upstream = await fetch(`${cdnUrl}/${filename}`, {
        signal: AbortSignal.timeout(300000)
      });
      if (!upstream.ok) {
        res.writeHead(502);
        return res.end();
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      fs.promises.mkdir(cacheDir, { recursive: true }).then(() =>
        fs.promises.writeFile(cachePath, buf).catch(() => {})
      ).catch(() => {});
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'public, max-age=86400',
        'Content-Length': String(buf.length)
      });
      return res.end(buf);
    } catch {
      res.writeHead(502);
      return res.end();
    }
  }
  async function serveModelCacheLite(res, filename) {
    return serveModelCache(res, filename, MODEL_CACHE, MODEL_CDN);
  }
  async function serveModelCacheFull(res, filename) {
    return serveModelCache(res, filename, MODEL_FULL_CACHE, MODEL_FULL_CDN);
  }

  async function handleApi(req, res, parts, url) {
    const method = req.method;

    if (parts[0] === 'api' && parts[1] === 'llm' && method === 'POST') {
      const sub = parts.slice(2).join('/');
      if (!LLM_ROUTES.has(sub)) return sendJson(res, 404, { error: '不支持的转发路径' });
      const body = await readJson(req);
      const auth = req.headers.authorization || '';
      const headers = { 'Content-Type': 'application/json' };
      if (auth) headers.Authorization = auth;
      const upstream = await fetch(`${LLM_UPSTREAM}/${sub}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(180000)
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      return res.end(text);
    }

    const [, resource, id, action] = parts;

    if (resource === 'health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, plugins: plugins.length });
    }

    if (resource === 'lan' && method === 'GET') {
      // 按网卡名排除虚拟网卡（VirtualBox/VMware/WSL 等），手机连的是真实 Wi-Fi/以太网
      const VIRTUAL_RE = /virtual|vmware|vbox|host-?only|hyper-?v|vethernet|wsl|loopback|tap|tun|vpn|docker|bluetooth|蓝牙/i;
      const WIFI_RE = /wlan|wi-?fi|无线/i;
      const real = [];
      const wifi = [];
      const other = [];
      for (const [name, list] of Object.entries(os.networkInterfaces())) {
        for (const item of list || []) {
          if (item.family !== 'IPv4' || item.internal) continue;
          if (VIRTUAL_RE.test(name)) other.push(item.address);
          else if (WIFI_RE.test(name)) wifi.push(item.address);
          else real.push(item.address);
        }
      }
      const port = Number(process.env.PORT) || 4173;
      // 二维码要用手机可达的局域网地址；回环地址手机扫了打不开。手机通常连 Wi-Fi，WLAN 优先。
      return sendJson(res, 200, { port, addresses: [...wifi, ...real, ...other] });
    }

    if (resource === 'plugins' && method === 'GET') {
      return sendJson(
        res,
        200,
        plugins.map((p) => ({
          id: p.id,
          name: p.name,
          tagline: p.tagline,
          keywords: p.keywords,
          questions: p.questions,
          criteria: p.criteria,
          roleNames: p.roleNames
        }))
      );
    }

    if (resource === 'style-check' && method === 'POST') {
      const body = await readJson(req);
      return sendJson(res, 200, checkAiFlavor(cleanText(body.text, 20000) || ''));
    }

    if (resource === 'orders') {
      if (!id) {
        if (method === 'GET') return sendJson(res, 200, store.list().map(decorate));
        if (method === 'POST') {
          const body = await readJson(req);
          const raw = cleanText(body.raw, 8000) || '';
          const title = (cleanText(body.title, 120) || raw.split(/[。\n；;！!？?]/)[0] || '未命名订单').trim().slice(0, 30) || '未命名订单';
          const client = cleanText(body.client, 120) || '';
          const amount = cleanNumber(body.amount) ?? 0;
          const hours = Math.max(0.5, cleanNumber(body.hours) ?? 4);
          const haystack = `${title} ${client} ${raw}`;
          const matches = matchPlugins(haystack, plugins);
          let plugin;
          let pluginScore;
          if (body.pluginId && plugins.some((p) => p.id === body.pluginId)) {
            plugin = getPlugin(body.pluginId, plugins);
            pluginScore = matches.find((m) => m.plugin.id === plugin.id)?.score || 0;
          } else {
            const picked = pickPlugin(haystack, plugins);
            plugin = picked.plugin;
            pluginScore = picked.score;
          }
          const created = store.create({ title, client, amount, hours, raw, status: 'intake' });
          const planned = applyPlan(created, { plugin, pluginScore });
          const saved = store.update(created.id, planned);
          return sendJson(res, 201, { ...decorate(saved), suggestedPlugins: matches.slice(0, 3).map((m) => ({ id: m.plugin.id, name: m.plugin.name, score: m.score })) });
        }
        return sendJson(res, 405, { error: '不支持的请求方法' });
      }

      const order = store.get(id);
      if (!order) return sendJson(res, 404, { error: '订单不存在' });

      if (!action) {
        if (method === 'GET') return sendJson(res, 200, decorate(order));
        if (method === 'PATCH') {
          const body = await readJson(req);
          const patch = {};
          const title = cleanText(body.title, 120);
          const client = cleanText(body.client, 120);
          const raw = cleanText(body.raw, 8000);
          const notes = cleanText(body.notes, 4000);
          const amount = cleanNumber(body.amount);
          const hours = cleanNumber(body.hours);
          if (title !== undefined) patch.title = title;
          if (client !== undefined) patch.client = client;
          if (raw !== undefined) patch.raw = raw;
          if (notes !== undefined) patch.notes = notes;
          if (amount !== undefined) patch.amount = amount;
          if (hours !== undefined) patch.hours = Math.max(0.5, hours);
          if (typeof body.status === 'string' && STATUSES.has(body.status)) patch.status = body.status;
          const criteria = cleanCriteria(body.criteria);
          if (criteria) patch.criteria = criteria;
          const deliverables = cleanDeliverables(body.deliverables);
          if (deliverables) patch.deliverables = deliverables;
          let plugin = null;
          let pluginScore = 0;
          if (body.pluginId && plugins.some((p) => p.id === body.pluginId)) {
            plugin = getPlugin(body.pluginId, plugins);
            const hay = `${patch.title ?? order.title} ${patch.client ?? order.client} ${patch.raw ?? order.raw}`;
            pluginScore = matchPlugins(hay, plugins).find((m) => m.plugin.id === plugin.id)?.score || 0;
            patch.pluginId = plugin.id;
          }
          const needsReplan = ['raw', 'amount', 'hours', 'client', 'title'].some((k) => k in patch) || Boolean(plugin);
          const merged = { ...order, ...patch };
          const next = needsReplan ? applyPlan(order, { plugin, pluginScore, override: merged }) : merged;
          if (needsReplan) {
            if (patch.criteria) next.criteria = patch.criteria;
            if (patch.deliverables) next.deliverables = patch.deliverables;
          }
          const saved = store.update(id, next);
          return sendJson(res, 200, decorate(saved));
        }
        if (method === 'DELETE') {
          store.remove(id);
          res.writeHead(204);
          return res.end();
        }
        return sendJson(res, 405, { error: '不支持的请求方法' });
      }

      if (action === 'replan' && method === 'POST') {
        const body = await readJson(req);
        let plugin = null;
        let pluginScore = 0;
        if (body.pluginId && plugins.some((p) => p.id === body.pluginId)) {
          plugin = getPlugin(body.pluginId, plugins);
          pluginScore = matchPlugins(`${order.title} ${order.client} ${order.raw}`, plugins).find((m) => m.plugin.id === plugin.id)?.score || 0;
        }
        const variant = body.rotateStyle ? (order.styleVariant || 0) + 1 : order.styleVariant || 0;
        const planned = applyPlan(order, { plugin, pluginScore, variant });
        const saved = store.update(id, planned);
        return sendJson(res, 200, decorate(saved));
      }

      if (action === 'handover' && method === 'GET') {
        const plugin = getPlugin(order.pluginId, plugins);
        return sendJson(res, 200, { markdown: buildHandover(order, plugin), progress: computeProgress(order) });
      }

      if (action === 'ai-flavor' && method === 'GET') {
        return sendJson(res, 200, orderAiFlavor(order));
      }
    }

    return sendJson(res, 404, { error: '接口不存在' });
  }

  // 静态资源：文本类走 gzip（three.js 670KB→167KB）+ ETag 缓存，弱网/隧道下秒开
  const GZIP_EXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.md', '.txt']);
  const gzipCache = new Map();
  function gzipOf(filePath, data, stat) {
    const key = filePath + '|' + stat.mtimeMs + '|' + stat.size;
    let buf = gzipCache.get(key);
    if (!buf) {
      if (gzipCache.size > 120) gzipCache.clear();
      buf = zlib.gzipSync(data, { level: 6 });
      gzipCache.set(key, buf);
    }
    return buf;
  }

  function serveStatic(req, res, pathname) {
    const decoded = decodeURIComponent(pathname);
    // 本单只发布 #32 插件（public 下只有 orders/32/）。根路径 / 与 /orders/32（无尾斜杠）直接 200 返回住客页，
    // 不再 302：线上网关会消费并剥掉 ?sharecode=，跳转后的地址没码会被网关 403（「链接不完整」）。
    // 页面资源已改成绝对路径 /orders/32/xxx，所以在根路径下也能正常加载样式、脚本与接口。
    const stayIndex = path.join(pub, 'orders', '32', 'index.html');
    if ((decoded === '/' || decoded === '/orders/32') && fs.existsSync(stayIndex)) {
      const html = fs.readFileSync(stayIndex);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(html);
    }
    let rel = decoded === '/' ? '/index.html' : PAGE_ROUTES.get(decoded.replace(/\/$/, '')) || decoded;
    if (rel.endsWith('/')) rel += 'index.html';
    const filePath = path.resolve(pub, `.${rel}`);
    if (!filePath.startsWith(pub + path.sep) && filePath !== pub) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
      const ext = path.extname(filePath).toLowerCase();
      const type = MIME[ext] || 'application/octet-stream';
      const etag = `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', ext === '.html' ? 'no-cache' : 'public, max-age=600');
      res.setHeader('Vary', 'Accept-Encoding');
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304);
        return res.end();
      }
      fs.readFile(filePath, (err2, data) => {
        if (err2) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('Read error');
        }
        const wantsGzip = ext !== '.png' && ext !== '.jpg' && ext !== '.jpeg' && GZIP_EXT.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
        if (wantsGzip) {
          const gz = gzipOf(filePath, data, stat);
          res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip', 'Content-Length': gz.length });
          return res.end(gz);
        }
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
        res.end(data);
      });
    });
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === 'api' && parts[1] === 'shop') {
        return await shopHandler(req, res, parts);
      }
      if (parts[0] === 'api' && parts[1] === 'venue') {
        return await venueHandler(req, res, parts);
      }
      if (parts[0] === 'api' && parts[1] === 'opc') {
        return await opcHandler(req, res, parts);
      }
      if (parts[0] === 'api' && parts[1] === 'stay') {
        return await stayHandler(req, res, parts);
      }
      // 源码包下载：走 /api 通道返回真实 zip（线上网关会拦静态 .zip），供导师/复检随时取源码
      if (parts[0] === 'api' && parts[1] === 'source.zip' && (req.method === 'GET' || req.method === 'HEAD')) {
        let buf;
        try {
          buf = fs.readFileSync(path.join(ROOT, 'saig-32-guest-guide-source.zip'));
        } catch {
          return sendJson(res, 404, { error: '源码包还没打包，先运行 orders/32/make_source_zip.mjs' });
        }
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Length': buf.length,
          'Content-Disposition': 'attachment; filename="saig-32-guest-guide-source.zip"',
          'Cache-Control': 'no-store'
        });
        return res.end(req.method === 'HEAD' ? undefined : buf);
      }
      if (parts[0] === 'api' && parts[1] === 'pricemenu') {
        return await pricemenuHandler(req, res, parts);
      }
      if (parts[0] === 'api') {
        return await handleApi(req, res, parts, url);
      }
      if (req.method === 'GET' && url.pathname.startsWith('/orders/02/model_full/')) {
        const filename = url.pathname.replace('/orders/02/model_full/', '');
        if (filename && !filename.includes('..')) return await serveModelCacheFull(res, filename);
      }
      if (req.method === 'GET' && url.pathname.startsWith('/orders/02/model/')) {
        const filename = url.pathname.replace('/orders/02/model/', '');
        if (filename && !filename.includes('..')) return await serveModelCacheLite(res, filename);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        return res.end();
      }
      return serveStatic(req, res, url.pathname);
    } catch (err) {
      const status = err.status || 500;
      if (status === 500) console.error('[server]', err);
      if (!res.headersSent) sendJson(res, status, { error: err.message || '服务器内部错误' });
      else res.end();
    }
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env.PORT) || 4173;
  // 默认监听所有网卡：手机扫二维码要走电脑的局域网地址
  const host = process.env.HOST || '0.0.0.0';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`SAIG 接单交付工作台已启动: http://127.0.0.1:${port}`);
    for (const list of Object.values(os.networkInterfaces())) {
      for (const item of list || []) {
        if (item.family === 'IPv4' && !item.internal) console.log(`手机同一 Wi-Fi 可开: http://${item.address}:${port}`);
      }
    }
  });
}
