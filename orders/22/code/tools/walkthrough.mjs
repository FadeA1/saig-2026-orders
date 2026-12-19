// #22 走查驱动（零 npm 依赖）：无头 Edge/Chrome 实机走验收 1–4 + 明暗双主题 + 420px + 截图。
// 运行：先起服务（DB_PATH 指临时库、PORT 避开占用），再 BASE_URL=... node code/tools/walkthrough.mjs
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const evidenceDir = join(here, '..', '..', 'evidence');
mkdirSync(evidenceDir, { recursive: true });
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8792';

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
  const profile = join(os.tmpdir(), `walk22-${process.pid}-${Date.now().toString(36)}`);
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
    const ok = await js(`document.readyState === 'complete' && document.getElementById('statusline') && !document.getElementById('statusline').textContent.includes('正在载入')`).catch(() => false);
    if (ok) { await wait(300); return; }
  }
  throw new Error('页面加载超时: ' + url);
};

// 干净起点（浅色）
await goto(BASE);
await api('POST', '/api/reset');
await js(`localStorage.setItem('saig22-theme', 'light')`);
await goto(BASE);
log('主题: ' + await js(`document.documentElement.dataset.theme`));
const edCount = await js(`document.querySelectorAll('#stage .ed').length`);
if (edCount !== 3) throw new Error('应有三版并排: ' + edCount);
log('三版并排 ✓');
await shot('01_main.png');

// 验收 1/2：导出印刷稿 SVG + 尺寸核对
const svg = await api('POST', '/api/svg', { edition: 'A', product: 'postcard', marks: true });
if (!svg.svg.includes('crop-marks')) throw new Error('印刷稿缺裁切线');
if (!svg.svg.includes('AI 生成')) throw new Error('缺 AI 标识');
if (svg.spec.printW !== 154 || svg.spec.printH !== 106) throw new Error('明信片含出血应 154×106: ' + JSON.stringify(svg.spec));
log('明信片印刷稿 154×106mm（148×100+3mm 出血）✓ AI 标识 ✓');
await shot('02_product.png');

// 印刷预检
await click('#btnPreflight');
await wait(500);
const pfOk = await js(`document.querySelector('#preflightBox .sum')?.textContent ?? ''`);
if (!pfOk.includes('通过')) throw new Error('预检应通过: ' + pfOk);
log('印刷预检 ✓ ' + pfOk);
await shot('03_export_marks.png');

// 打包清单
await click('#btnPack');
await wait(500);
const packRows = await js(`document.querySelectorAll('#packBox .packTable tbody tr').length`);
if (packRows !== 3) throw new Error('打包清单应三行: ' + packRows);
log('三产品打包清单 ✓');

// 配色对比 + 切换
const pvCount = await js(`document.querySelectorAll('#palPreview .pv').length`);
if (pvCount !== 4) throw new Error('配色对比应四套: ' + pvCount);
await click('#palPreview .pv[data-pv="tile"]');
await wait(500);
const palNow = await js(`fetch('/api/state').then(r=>r.json()).then(s=>s.active.palette)`);
if (palNow !== 'tile') throw new Error('配色切换失效: ' + palNow);
log('配色对比 + 点选切换 ✓');

// 文案（模板）
await click('#btnCopyDesign');
await wait(400);
const copyTxt = await js(`document.getElementById('copyBox').textContent`);
if (!copyTxt.includes('出血')) throw new Error('设计说明应含出血: ' + copyTxt);
log('设计说明（本地模板）✓');

// 素材来源表
await js(`document.getElementById('sources').scrollIntoView()`);
await wait(300);
const srcRows = await js(`document.querySelectorAll('#sources tbody tr').length`);
if (srcRows < 5) throw new Error('来源表应 ≥5 行: ' + srcRows);
log('来源表 ' + srcRows + ' 行 ✓');
await shot('04_sources.png');

// 批注 + 定稿
await js(`document.getElementById('noteInput').value = '走查批注：转角齐整'`);
await click('#btnNote');
await wait(400);
await js(`document.getElementById('decisionBox').scrollIntoView()`);
await shot('05_decision.png');

// 暗色主题
await click('#btnDark');
await wait(300);
const dark = await js(`document.documentElement.dataset.theme`);
if (dark !== 'dark') throw new Error('主题切换失效');
await goto(BASE);
const kept = await js(`document.documentElement.dataset.theme`);
if (kept !== 'dark') throw new Error('刷新后主题未保留');
log('暗色切换 + 刷新保留 ✓');
await shot('07_dark.png');

// 420px 手机走查（暗色）
await tab.call('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 1, mobile: true });
await wait(500);
const narrow = await js(`(() => {
  const doc = document.documentElement;
  const overflowX = doc.scrollWidth > doc.clientWidth + 1;
  const bad = [];
  for (const el of document.querySelectorAll('button, input, select, .card, .ed')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > doc.clientWidth + 2 || r.left < -2)) bad.push(el.tagName + '.' + el.className);
  }
  return { overflowX, offenders: bad.slice(0, 8) };
})()`);
log('420px: ' + JSON.stringify(narrow));
if (narrow.overflowX || narrow.offenders.length) throw new Error('420px 破版: ' + JSON.stringify(narrow));
await js(`window.scrollTo(0, 0)`);
await wait(300);
const { data: mpng } = await tab.call('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(evidenceDir, '06_mobile.png'), Buffer.from(mpng, 'base64'));
log('420px 无溢出 ✓ 手机截图已存');

log('走查全部通过');
await browser.close();