// 截图小工具（仅本地复检/取证用，不属于任何一单的交付内容）：
// 起一个无头 Edge，开 CDP，按步骤点按钮 / 滚屏 / 截图 / 量手机端溢出。
// 用法见各单的临时脚本：await shoot({ url, out, steps: async (t) => { ... } })
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDGE = process.env.EDGE_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function shoot({ url, out, port = 19320, initial = [1440, 1000], steps }) {
  fs.mkdirSync(out, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-shot-'));
  const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}`, `--window-size=${initial[0]},${initial[1]}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); const l = await r.json(); const p = l.find((x) => x.type === 'page'); if (p) wsUrl = p.webSocketDebuggerUrl; } catch { /* 等 */ }
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) { edge.kill(); throw new Error('Edge 没起来'); }
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { r, j } = pend.get(m.id); pend.delete(m.id); m.error ? j(new Error(JSON.stringify(m.error))) : r(m.result); } };
  const send = (method, params = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value; };
  const view = async (w, h, mobile = false) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await sleep(300); };
  const shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(out, file), Buffer.from(r.data, 'base64')); console.log('saved', file); };
  const scrollTo = async (sel, off = -12) => { const y = await ev(`(()=>{ const el=typeof ${JSON.stringify(sel)}==='string'?document.querySelector(${JSON.stringify(sel)}):null; const y= el ? el.getBoundingClientRect().top + window.scrollY + ${off} : 0; window.scrollTo(0, y); return Math.round(y); })()`); await sleep(350); return y; };
  const scrollBy = async (dy) => { await ev(`window.scrollBy(0, ${dy})`); await sleep(300); };
  const waitToastGone = async (sel = '.toast') => { for (let i = 0; i < 40; i++) { const on = await ev(`(()=>{ const t=document.querySelector(${JSON.stringify(sel)}); return !!(t && t.classList.contains('show')); })()`); if (!on) break; await sleep(200); } };
  const metrics = async () => ev(`(()=>{ const de=document.documentElement; const small=[]; document.querySelectorAll('body *').forEach(e=>{ if([...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())){ const fs=parseFloat(getComputedStyle(e).fontSize); if(fs<11) small.push((e.className||e.tagName)+':'+fs); } }); return {sw:de.scrollWidth, cw:de.clientWidth, small:small.slice(0,15)}; })()`);
  const t = { send, ev, view, shot, scrollTo, scrollBy, waitToastGone, metrics, sleep };
  try {
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: initial[0], height: initial[1], deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url });
    await sleep(2200);
    await ev('document.fonts.ready.then(()=>1)').catch(() => 0);
    await steps(t);
  } finally {
    try { ws.close(); } catch { /* 忽略 */ }
    edge.kill(); await sleep(300);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 忽略 */ }
  }
}