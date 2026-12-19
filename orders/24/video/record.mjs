// 录制 #24 演示视频用的「素材采集」脚本（CDP）：按镜头抓 1440×900 页面截图 + 关键数据
// 产出：orders/24/video/shots/*.png + shots.json
// 只作录屏取证用，不属于 #24 交付内容。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDGE = process.env.EDGE_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:18944';
const OUT = path.resolve('orders/24/video/shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.mkdirSync(OUT, { recursive: true });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-rec-'));
const port = 19520;
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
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
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); console.log('shot', name); };
const scrollTo = async (sel, off = -16) => { const y = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return -1; const y=el.getBoundingClientRect().top+window.scrollY+${off}; window.scrollTo(0,y); return Math.round(y);})()`); await sleep(500); return y; };

const meta = { shots: [], data: {} };

try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(2600);
  await ev("fetch('/api/reset',{method:'POST'}).then(r=>r.json()).then(()=>location.reload())");
  await sleep(2600);

  // 01 首页封面
  await shot('01_cover.png');
  meta.shots.push({ file: '01_cover.png', cap: '首页封面：节目单风格，12.26 巨型日期 + 地点条 + 主题' });

  // 02 五项策划案
  await scrollTo('#plan', -16);
  await shot('02_plan.png');
  meta.shots.push({ file: '02_plan.png', cap: '五项策划案：时间 / 地点 / 人员 / 物料 / 预算' });

  // 03 预算区
  await ev(`(()=>{const el=document.querySelector('#pBudget'); window.scrollTo(0, el.getBoundingClientRect().top+window.scrollY-150); return 1;})()`);
  await sleep(450);
  await shot('03_budget.png');
  meta.shots.push({ file: '03_budget.png', cap: '预算：物料 599 + 其他 660 = 1259，人均 63' });

  // 04 换主题：写生
  await scrollTo('#bill', -16);
  await ev("document.querySelector('[data-theme=sketch]').click(); 1");
  await sleep(1500);
  await shot('04_theme_sketch.png');
  meta.shots.push({ file: '04_theme_sketch.png', cap: '换主题：写生，日期 12.27、预算 1599' });

  // 05 自定主题
  await ev("(()=>{const i=document.querySelector('#themeInput'); i.value='老街灯谜会'; document.querySelector('#btnTheme').click();})()");
  await sleep(1500);
  await shot('05_theme_custom.png');
  meta.shots.push({ file: '05_theme_custom.png', cap: '自定主题：老街灯谜会，通用模板五项齐全' });

  // 回摄影漫步，等 toast 消失
  await ev("document.querySelector('[data-theme=photowalk]').click(); 1");
  await sleep(3400);

  // 06 报名表
  await scrollTo('#sign', -16);
  await shot('06_sign_form.png');
  meta.shots.push({ file: '06_sign_form.png', cap: '报名表：只收称呼 / 联系方式 / 场次，用途声明在按钮上方' });

  // 07 填表并报名
  await ev("(()=>{const n=document.querySelector('#formName'), c=document.querySelector('#formContact'); n.value='陈师傅'; c.value='13612345678'; n.dispatchEvent(new Event('input')); c.dispatchEvent(new Event('input')); document.querySelector('#btnSignup').click();})()");
  await sleep(3600);
  await shot('07_signup_done.png');
  meta.shots.push({ file: '07_signup_done.png', cap: '现场报名一人：名单立刻出现 r04（136****5678）+ 确认提醒' });

  // 08 名单与提醒
  await scrollTo('.recs', -16);
  await shot('08_roster.png');
  meta.shots.push({ file: '08_roster.png', cap: '名单与提醒记录：脱敏名单 + 自动确认提醒' });

  // 09 单人提醒
  await ev("(()=>{const b=document.querySelector('[data-act=remind][data-id=r04]'); if(b) b.click();})()");
  await sleep(3600);
  await ev("(()=>{const b=document.querySelector('[data-act=attend][data-id=r02]'); if(b) b.click();})()");
  await sleep(3200);
  await scrollTo('.recs', -16);
  await shot('09_remind_ics.png');
  meta.shots.push({ file: '09_remind_ics.png', cap: '发提醒：活动前提醒 + ics 日历，状态变已提醒；r02 已签到' });

  // 10 海报
  await scrollTo('.tail', -16);
  await sleep(600);
  await shot('10_poster.png');
  meta.shots.push({ file: '10_poster.png', cap: '海报：1080×1350 纯矢量 SVG，右下 AI 生成标识' });

  // 11 一页小结
  await ev("document.querySelector('#btnSummary').click(); 1");
  await sleep(3400);
  await scrollTo('.tail', -16);
  await shot('11_summary.png');
  meta.shots.push({ file: '11_summary.png', cap: '活动后一页小结：到场 / 预算 / 做得好的 / 下次改进 / 下期沿用' });

  // 12 手机端
  await scrollTo('#bill', 0);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(700);
  await ev('window.scrollTo(0,0); 1');
  await sleep(600);
  await shot('12_mobile.png');
  meta.shots.push({ file: '12_mobile.png', cap: '手机端：竖脊平铺、巨型日期、地点与报名' });

  // 关键数据
  meta.data = await ev("fetch('/api/state').then(r=>r.json()).then(s=>({theme:s.plan.name, date:s.plan.dateLabel+' '+s.plan.week+' '+s.plan.timeLabel, place:s.plan.place, total:s.plan.budget.total, perHead:s.plan.budget.perHead, staff:s.plan.staffCount, mats:s.plan.materials.length, signups:s.signups.length, attended:s.attended, reminders:s.reminderTotal, posterOk:s.poster.audit.ok, summary:!!s.summary, log:s.log.slice(0,3).map(x=>x.act+' '+x.detail)}))");
  console.log(JSON.stringify(meta.data, null, 2));
} finally {
  try { ws.close(); } catch { /* 忽略 */ }
  edge.kill(); await sleep(300);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 忽略 */ }
}
fs.writeFileSync(path.resolve('orders/24/video/shots.json'), JSON.stringify(meta, null, 2));