// 零依赖静态服务器 — 双击 start.bat 启动
// Node >= 18
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import { exec } from 'node:child_process';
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
  '.txt': 'text/plain; charset=utf-8',
  '.bin': 'application/octet-stream'
};

const LOG = path.join(__dirname, 'run.log');
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  console.log(msg);
  try { fs.appendFileSync(LOG, line); } catch {}
}

const IMMUTABLE = new Set(['.png', '.jpg', '.jpeg', '.txt', '.bin', '.json']);
const isModelAsset = (rel) => /[\\/]model(_full)?[\\/]/.test(rel) || /(^|[\\/])(tf|coco-ssd)[.]min[.]js$/.test(rel);

function serveFile(res, relPath) {
  const filePath = path.join(__dirname, relPath);
  if (!filePath.startsWith(__dirname + path.sep) && filePath !== __dirname) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  try {
    const data = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    // 权重/图片/大体积依赖允许浏览器缓存，重开页面秒就绪；
    // HTML 与本地推理脚本仍 no-store，改代码后刷新即生效。
    const cacheable = isModelAsset(filePath) || (IMMUTABLE.has(ext) && ext !== '.json');
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': cacheable ? 'public, max-age=604800, immutable' : 'no-store',
      'Content-Length': data.length,
      'Access-Control-Allow-Origin': '*'
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not Found');
  }
}

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"`
    : process.platform === 'darwin' ? `open "${url}"`
    : `xdg-open "${url}"`;
  exec(cmd, (err) => { if (err) log(`浏览器未能自动打开: ${err.message}`); });
}

// 端口是否已被占用：能建立 TCP 连接即视为占用
function portBusy(port) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    let t;
    const done = (v) => { clearTimeout(t); sock.destroy(); resolve(v); };
    t = setTimeout(() => done(false), 800);
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
    sock.connect({ host: '127.0.0.1', port });
  });
}

function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  serveFile(res, '.' + pathname);
}

function announce(port) {
  const local = `http://127.0.0.1:${port}`;
  const ips = Object.values(os.networkInterfaces())
    .flat().filter(i => i.family === 'IPv4' && !i.internal)
    .map(i => `  http://${i.address}:${port}`);
  log(`服务已启动 ${local}  (目录: ${__dirname})`);
  console.log(`\n  车流统计与穿行识别 · 已启动\n  ${local}`);
  if (ips.length) console.log(ips.join('\n'));
  console.log('\n  保持本窗口打开即为运行中；关闭本窗口即停止服务。\n');
  openBrowser(local);
}

// 关键：即使 8080 上已有别的服务（哪怕是本程序的旧实例，可能指向别的、
// 甚至损坏的目录），也必须另开端口服务"当前这个文件夹"，
// 否则用户双击后看到的是别人的旧页面，且本窗口会立刻退出。
async function tryStart(port) {
  if (port > PORT + 20) {
    log(`启动失败：${PORT}~${PORT + 20} 全部被占用`);
    console.log('\n  [启动失败] 连续 20 个端口都被占用。');
    console.log('  提示：可指定端口，如  set PORT=9000 && node serve.js\n');
    return false;
  }
  if (await portBusy(port)) {
    if (port === PORT) log(`端口 ${port} 已有程序在监听，改用 ${port + 1}`);
    return tryStart(port + 1);
  }
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.once('error', (err) => {
      log(`端口 ${port} 绑定失败: ${err.code || err.message}`);
      try { server.close(); } catch {}
      resolve(tryStart(port + 1));
    });
    server.listen({ port, host: HOST, exclusive: true }, () => { announce(port); resolve(true); });
  });
}

log('--- start.bat 执行 ---');
tryStart(PORT).then((ok) => { if (!ok) process.exitCode = 1; });
