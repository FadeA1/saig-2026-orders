// #13 走查驱动（零 npm 依赖）：无头 Edge/Chrome 实机走验收 1–4 + 明暗双主题 + 420px + 5 张证据截图。
// 运行：先起服务（建议 DB_PATH 指到临时库），再 node code/tools/walkthrough.mjs
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const evidenceDir = join(here, '..', '..', 'evidence');
mkdirSync(evidenceDir, { recursive: true });
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';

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
  const profile = join(os.tmpdir(), `walk13-${process.pid}-${Date.now().toString(36)}`);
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
await tab.call('Page.navigate', { url: BASE });
await new Promise(r => setTimeout(r, 1200));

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
const reload = async () => {
  await js(`location.reload()`).catch(() => {});
  for (let i = 0; i < 60; i++) {
    await wait(200);
    const st = await js(`({ rs: document.readyState, sl: document.getElementById('statline') ? document.getElementById('statline').textContent : null, url: location.href })`).catch((e) => ({ err: String(e).slice(0, 120) }));
    if (i === 10 || i === 30) console.log('[reload诊断]', JSON.stringify(st));
    if (st.rs === 'complete' && st.sl && st.sl !== '加载中…') { await wait(200); return; }
  }
  throw new Error('页面刷新后迟迟未加载完成');
};
const api = (m, p, b) => js(`fetch(${JSON.stringify(p)}, { method: ${JSON.stringify(m)}, headers: { 'content-type': 'application/json' }, body: ${b === undefined ? 'undefined' : JSON.stringify(JSON.stringify(b))} }).then(r => r.json())`);

// 干净起点（浅色）
await api('POST', '/api/reset');
await js(`localStorage.setItem('saig13-theme', 'light')`);
await reload();
log('主题: ' + await js(`document.documentElement.dataset.theme`));
await shot('01_main.png');

// 验收 1：四种情况（一键演示）+ 逐态核对
const demo = await api('POST', '/api/demo');
const states = demo.state.orders.map(o => `${o.id}:${o.state}`).sort().join(' ');
log('演示四态: ' + states);
if (!states.includes('released') || !states.includes('cancelled') || !states.includes('refunded')) throw new Error('四态不全: ' + states);
if (!demo.state.reconcile.ok) throw new Error('演示后对账应通过');
await reload();
await shot('02_demo.png');

// 手工走一遍冻结→放款，验证倒计时与按钮
const o = await api('POST', '/api/order', { amount: 8, note: '走查单' });
const oid = o.order.id;
await reload();
const due = await js(`document.querySelector('.due[data-due="${oid}"]')?.textContent ?? ''`);
if (!due.includes('秒后自动退回')) throw new Error('应有超时倒计时: ' + due);
log('超时倒计时可见 ✓');
await api('POST', '/api/order/accept', { orderId: oid, payeeId: 'p_lin' });
await api('POST', '/api/order/deliver', { orderId: oid });
await api('POST', '/api/order/release', { orderId: oid });
log('手工冻结→接单→送达→放款 ✓');

// 争议：理由必填校验
const od = await api('POST', '/api/order', { amount: 12, note: '争议走查' });
await api('POST', '/api/order/accept', { orderId: od.order.id, payeeId: 'p_zhou' });
await api('POST', '/api/order/deliver', { orderId: od.order.id });
await api('POST', '/api/order/dispute', { orderId: od.order.id, by: 'me', reason: '走查争议' });
await reload();
// 空理由点裁决 → 应被拦
await click(`button[data-act="resolve-payer"][data-o="${od.order.id}"]`); await wait(300);
const stillDisputed = await js(`fetch('/api/state').then(r=>r.json()).then(s=>s.orders.find(x=>x.id==='${od.order.id}').state)`);
if (stillDisputed !== 'disputed') throw new Error('空理由不应裁决成功');
log('裁决理由必填拦截 ✓');
await js(`document.querySelector('textarea[data-ruling="${od.order.id}"]').value = '走查裁决：全退'`);
await click(`button[data-act="resolve-payer"][data-o="${od.order.id}"]`); await wait(400);
const ruled = await js(`fetch('/api/state').then(r=>r.json()).then(s=>s.orders.find(x=>x.id==='${od.order.id}').state)`);
if (ruled !== 'refunded') throw new Error('填理由后应裁决退回: ' + ruled);
log('人工裁决（理由落库）✓');

// 验收 3：限额改小 → 超限被拒
await api('POST', '/api/limits', { perOrder: 10 });
const over = await api('POST', '/api/order', { amount: 11 });
if (!over.error || !over.error.includes('单笔上限')) throw new Error('超限应被拒: ' + JSON.stringify(over));
log('单笔上限改小后超限被拒 ✓');
await api('POST', '/api/limits', { perOrder: 50 });
await shot('03_block.png');

// 验收 2：对账 + 数据库自检 + 流水筛选
await click('#btnRec'); await wait(500);
const dbInfo = await js(`document.getElementById('dbInfo').textContent`);
if (!dbInfo.includes('SQLite')) throw new Error('对账面板应显示数据库自检: ' + dbInfo);
log('对账 + SQLite 自检 ✓');
await js(`(() => { const s = document.getElementById('ledType'); s.value = 'release'; s.dispatchEvent(new Event('change')); })()`);
const filtered = await js(`[...document.querySelectorAll('#ledger .ty')].every(t => t.textContent === 'release')`);
if (!filtered) throw new Error('流水类型筛选失效');
log('流水筛选 ✓');
await js(`(() => { const s = document.getElementById('ledType'); s.value = ''; s.dispatchEvent(new Event('change')); })()`);
await shot('04_reconcile.png');

// 暗色主题：切换 + 记忆 + 全页截图
await click('#btnTheme'); await wait(300);
const dark = await js(`document.documentElement.dataset.theme`);
if (dark !== 'dark') throw new Error('主题切换失效');
const persisted = await js(`localStorage.getItem('saig13-theme')`);
if (persisted !== 'dark') throw new Error('主题未记忆');
log('暗色主题切换 + 记忆 ✓');
await shot('06_dark.png');
await reload();
const afterReload = await js(`document.documentElement.dataset.theme`);
if (afterReload !== 'dark') throw new Error('刷新后主题应保留');
log('刷新后主题保留 ✓');

// 420px 手机走查（暗色下）
await tab.call('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 1, mobile: true });
await wait(500);
const narrow = await js(`(() => {
  const doc = document.documentElement;
  const overflowX = doc.scrollWidth > doc.clientWidth + 1;
  const bad = [];
  for (const el of document.querySelectorAll('button, input, select, .card, .lane, .stage')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > doc.clientWidth + 2 || r.left < -2)) bad.push(el.tagName + '.' + el.className);
  }
  const btn = document.getElementById('btnNew').getBoundingClientRect();
  return { overflowX, offenders: bad.slice(0, 8), btnSize: [Math.round(btn.width), Math.round(btn.height)] };
})()`);
log('420px: ' + JSON.stringify(narrow));
if (narrow.overflowX || narrow.offenders.length) throw new Error('420px 破版: ' + JSON.stringify(narrow));
await js(`window.scrollTo(0, 0)`); await wait(300);
const { data: mpng } = await tab.call('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(evidenceDir, '05_mobile.png'), Buffer.from(mpng, 'base64'));
log('420px 无横向溢出 ✓，手机截图已存');

log('走查全部通过');
await browser.close();