// #17 走查驱动（零 npm 依赖）：无头 Edge/Chrome 实机走验收 1–5 + 明暗双主题 + 420px + 截图。
// 运行：先起服务（建议 DB_PATH 指到临时库、PORT 避开占用），再 BASE_URL=... node code/tools/walkthrough.mjs
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const evidenceDir = join(here, '..', '..', 'evidence');
mkdirSync(evidenceDir, { recursive: true });
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8789';

function findBrowser() {
  const pf = process.env.PROGRAMFILES || 'C:\\Program Files';
  const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
  const local = process.env.LOCALAPPDATA || '';
  const list = [
    process.env.CHROME_PATH,
    join(pf, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Google/Chrome/Application/chrome.exe'),
    local && join(local, 'Google/Chrome/Application/chrome.exe'),
    join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
    join(pf, 'Microsoft/Edge/Application/msedge.exe'),
    '/usr/bin/google-chrome', '/usr/bin/chromium',
  ];
  return list.find(p => p && existsSync(p));
}
function startBrowser() {
  const exe = findBrowser();
  if (!exe) throw new Error('未找到 Chrome/Edge，可设 CHROME_PATH');
  const profile = join(os.tmpdir(), `walk17-${process.pid}-${Date.now().toString(36)}`);
  const child = spawn(exe, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    `--user-data-dir=${profile}`, '--remote-debugging-pipe', '--window-size=1440,900', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const to = child.stdio[3], from = child.stdio[4];
  const pending = new Map();
  let id = 0, buf = '';
  from.setEncoding('utf8');
  from.on('data', (chunk) => {
    const parts = (buf + chunk).split('\0');
    buf = parts.pop();
    for (const raw of parts) {
      if (!raw) continue;
      let m; try { m = JSON.parse(raw); } catch { continue; }
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m); }
    }
  });
  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const i = ++id;
    const t = setTimeout(() => { pending.delete(i); reject(new Error('CDP 超时: ' + method)); }, 30000);
    pending.set(i, (m) => { clearTimeout(t); m.error ? reject(new Error(method + ': ' + m.error.message)) : resolve(m.result); });
    to.write(JSON.stringify(sessionId ? { id: i, method, params, sessionId } : { id: i, method, params }) + '\0');
  });
  const close = async () => { try { await call('Browser.close'); } catch { /* 已退出 */ } child.kill(); };
  return { call, close };
}

const browser = startBrowser();
await browser.call('Browser.getVersion');
const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await browser.call('Target.attachToTarget', { targetId, flatten: true });
const tab = { call: (m, p = {}) => browser.call(m, p, sessionId) };
await tab.call('Page.enable');
await tab.call('Runtime.enable');
await tab.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

const js = async (expr) => {
  const { result, exceptionDetails } = await tab.call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error('页面脚本出错: ' + JSON.stringify(exceptionDetails.exception?.description ?? exceptionDetails.text));
  return result.value;
};
const click = (selr) => js(`(() => { const el = document.querySelector(${JSON.stringify(selr)}); if (!el) throw new Error('找不到 ' + ${JSON.stringify(selr)}); el.click(); return true; })()`);
const shot = async (name) => {
  const { data } = await tab.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(evidenceDir, name), Buffer.from(data, 'base64'));
  console.log('截图', name, Buffer.from(data, 'base64').length, 'bytes');
};
const log = (s) => console.log('[走查]', s);
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const api = (m, p, b) => js(`fetch(${JSON.stringify(p)}, { method: ${JSON.stringify(m)}, headers: { 'content-type': 'application/json' }, body: ${b === undefined ? 'undefined' : JSON.stringify(JSON.stringify(b))} }).then(r => r.json())`);
const goto = async (url) => {
  await tab.call('Page.navigate', { url });
  for (let i = 0; i < 60; i++) {
    await wait(200);
    const ok = await js(`document.readyState === 'complete' && document.getElementById('stateline') && !document.getElementById('stateline').textContent.includes('正在准备')`).catch(() => false);
    if (ok) { await wait(300); return; }
  }
  throw new Error('页面加载超时: ' + url);
};

// 干净起点（浅色）
await goto(BASE);
await api('POST', '/api/reset');
await js(`localStorage.setItem('saig17-theme', 'light')`);
await goto(BASE);
log('主题: ' + await js(`document.documentElement.dataset.theme`));
log('今日推荐: ' + await js(`document.getElementById('todayTxt').textContent.slice(0, 40)`));
await shot('01_main.png');

// 验收 1：扫码入口（?table=t3）→ 点菜 → 下单 → 后厨收单，掐表
const t0 = Date.now();
await goto(BASE + '/?table=t3');
const autoTable = await js(`document.querySelector('#tables button.on')?.textContent ?? ''`);
if (!autoTable.includes('3')) throw new Error('扫码应自动选中 3 号桌: ' + autoTable);
log('扫码自动选桌 ✓');
await click('#menu .dish[data-id="m01"] .qty button[data-d="1"]');
await click('#menu .dish[data-id="m12"] .qty button[data-d="1"]');
// 搭配建议应出现（面+饮品，缺小菜）
await wait(700);
const pairShown = await js(`document.getElementById('pairBox').classList.contains('show')`);
log('搭配建议出现: ' + pairShown);
await click('#btnOrder');
await wait(500);
const elapsed = Date.now() - t0;
const kdsHas = await js(`fetch('/api/state').then(r=>r.json()).then(s=>s.kds.length>0)`);
if (!kdsHas) throw new Error('后厨未收单');
log(`扫码→后厨收单 ${elapsed}ms（≤60000 ✓）`);
if (elapsed > 60000) throw new Error('超过 1 分钟');
await shot('02_order.png');

// 验收 2：金额对账（m01 22 + m12 5 = 27）
const order = await js(`fetch('/api/state').then(r=>r.json()).then(s=>s.orders[0])`);
if (order.total !== 2700) throw new Error('金额应为 2700 分: ' + order.total);
const lineSum = order.lines.reduce((s, l) => s + l.price * l.qty, 0);
if (lineSum !== order.total) throw new Error('明细累加 ≠ 总额');
log('金额对账 ✓ 27.00 元 = 22 + 5');

// 验收 3：后台改价 + 售罄 → 前台即时生效
await click('.tabs .t[data-v="admin"]');
await wait(300);
await js(`(() => { const tr = document.querySelector('#mn tr[data-id="m02"]'); tr.querySelector('[data-f="price"]').value = '19'; })()`);
await click('#mn tr[data-id="m02"] [data-act="save"]');
await wait(400);
await click('#mn tr[data-id="m03"] [data-act="toggle"]');
await wait(400);
await click('.tabs .t[data-v="cust"]');
await wait(1800); // 轮询 1.5s
const m02Price = await js(`document.querySelector('#menu .dish[data-id="m02"] .pr').textContent`);
const m03Sold = await js(`document.querySelector('#menu .dish[data-id="m03"]').classList.contains('sold')`);
if (!m02Price.includes('19')) throw new Error('改价未即时生效: ' + m02Price);
if (!m03Sold) throw new Error('售罄未即时生效');
log('改价 18→19 即时生效 ✓ / 售罄即时生效 ✓');

// 后厨看板 + 状态流转
await click('.tabs .t[data-v="kds"]');
await wait(300);
const ticketCount = await js(`document.querySelectorAll('#kds .ticket').length`);
if (!ticketCount) throw new Error('后厨应有单');
await click('#kds .ticket [data-next="cooking"]');
await wait(300);
await click('#kds .ticket [data-next="ready"]');
await wait(300);
log('后厨状态流转 ✓');
await shot('03_kds.png');

// 店主后台：营收看板 + 二维码
await click('.tabs .t[data-v="admin"]');
await wait(500);
const kpi = await js(`document.getElementById('revKpis').textContent`);
if (!kpi.includes('27')) throw new Error('营收应含 27 元: ' + kpi.slice(0, 80));
const qrSvgOk = await js(`document.querySelector('#qrImg svg') !== null`);
if (!qrSvgOk) throw new Error('二维码未渲染');
const qrUrl = await js(`document.getElementById('qrUrl').textContent`);
log('营收看板 ✓ / 二维码 ✓ → ' + qrUrl);
await shot('04_admin.png');

// 暗色主题
await click('#btnTheme');
await wait(300);
const dark = await js(`document.documentElement.dataset.theme`);
if (dark !== 'dark') throw new Error('主题切换失效');
await goto(BASE); // 刷新验证记忆
const kept = await js(`document.documentElement.dataset.theme`);
if (kept !== 'dark') throw new Error('刷新后主题未保留');
log('暗色切换 + 刷新保留 ✓');
await shot('06_dark.png');

// 420px 手机走查（暗色）+ 老人模式三步下单
await tab.call('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 1, mobile: true });
await wait(500);
const narrow = await js(`(() => {
  const doc = document.documentElement;
  const overflowX = doc.scrollWidth > doc.clientWidth + 1;
  const bad = [];
  for (const el of document.querySelectorAll('button, input, select, .card, .dish')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > doc.clientWidth + 2 || r.left < -2)) bad.push(el.tagName + '.' + el.className);
  }
  return { overflowX, offenders: bad.slice(0, 8) };
})()`);
log('420px: ' + JSON.stringify(narrow));
if (narrow.overflowX || narrow.offenders.length) throw new Error('420px 破版: ' + JSON.stringify(narrow));
// 老人模式
await click('#btnElder');
await wait(400);
const elderOn = await js(`document.body.classList.contains('elder')`);
if (!elderOn) throw new Error('老人模式未开');
const bigBtn = await js(`(() => { const b = document.querySelector('#menu .dish .qty button[data-d="1"]'); const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()`);
log('老人模式 ✓ 加菜按钮尺寸 ' + JSON.stringify(bigBtn));
if (bigBtn[0] < 40 || bigBtn[1] < 40) throw new Error('老人模式按钮不够大');
await js(`window.scrollTo(0, 0)`);
await wait(300);
const { data: mpng } = await tab.call('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(evidenceDir, '05_mobile.png'), Buffer.from(mpng, 'base64'));
log('420px 无溢出 ✓ 手机截图已存');

log('走查全部通过');
await browser.close();