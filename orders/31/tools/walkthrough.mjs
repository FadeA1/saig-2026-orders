// 订单#31 实机走查 + 精装截图（CDP，零依赖）
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const SHOT = join(here, '..', 'screenshots');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8795';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = join(os.tmpdir(), 'walk31-' + Date.now());
const child = spawn(exe, ['--headless=new','--no-first-run','--disable-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader',`--user-data-dir=${profile}`,'--remote-debugging-pipe','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
const to=child.stdio[3],from=child.stdio[4];const pending=new Map();let id=0,buf='';
from.setEncoding('utf8');from.on('data',c=>{const p=(buf+c).split('\0');buf=p.pop();for(const r of p){if(!r)continue;let m;try{m=JSON.parse(r)}catch{continue}if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}}});
const call=(me,pa={},s)=>new Promise((res,rej)=>{const i=++id;const t=setTimeout(()=>{pending.delete(i);rej(new Error('timeout '+me))},30000);pending.set(i,m=>{clearTimeout(t);m.error?rej(new Error(m.error.message)):res(m.result)});to.write(JSON.stringify(s?{id:i,method:me,params:pa,sessionId:s}:{id:i,method:me,params:pa})+'\0')});
await call('Browser.getVersion');
const ct=await call('Target.createTarget',{url:'about:blank'});
const att=await call('Target.attachToTarget',{targetId:ct.targetId,flatten:true});
const sid=att.sessionId;const c=(m,p={})=>call(m,p,sid);
await c('Page.enable');await c('Runtime.enable');
await c('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
const js=async e=>{const r=await c('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const shot=async n=>{const {data}=await c('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});writeFileSync(join(SHOT,n),Buffer.from(data,'base64'));console.log('截图',n)};
const goto=async u=>{await c('Page.navigate',{url:u});for(let i=0;i<50;i++){await wait(200);const ok=await js(`document.readyState==='complete'`).catch(()=>false);if(ok){await wait(500);return}}throw new Error('load timeout')};

await goto(BASE);
console.log('标题:', await js('document.title'));
await shot('01-chat-start.png');

// 跑真实对话：用样例答案逐题提交
const ans = await js(`fetch('/api/cases/case-01/answers').then(r=>r.json())`);
const sess = await js(`fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({company:${JSON.stringify('走查企业')}})}).then(r=>r.json())`);
const qs = await js(`fetch('/api/config').then(r=>r.json()).then(c=>c.questions)`);
for (let i=0;i<qs.length;i++){
  await js(`fetch('/api/session/${sess.session.id}/answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:${JSON.stringify(qs[i].key)},value:${JSON.stringify(ans.answers[qs[i].key])}})}).then(r=>r.json())`);
}
const rep = await js(`fetch('/api/session/${sess.session.id}/report',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.json())`);
console.log('报告用时:', rep.meta.elapsedSec, '秒; 建议数:', rep.report.agents.length);
if (rep.meta.elapsedSec > 1200) throw new Error('超20分钟');
// 验证整改/分级/价格判断
const md = await js(`fetch('/api/session/${sess.session.id}/report.md').then(r=>r.text())`);
for (const kw of ['整改路线图','问题分级','价格判断标准','工期合理性分析']) if(!md.includes(kw)) throw new Error('报告缺 '+kw);
console.log('报告含整改/分级/价格判断/工期分析 ✓');
// 红线
const benefit = await js(`fetch('/api/session/${sess.session.id}/report.md').then(r=>r.text()).then(t=>/\\d+(\\.\\d+)?\\s*%|回本|ROI|投资回报/.test(t.replace(/<[^>]+>/g,' ')))`);
if (benefit) throw new Error('报告含收益数字');
console.log('红线零收益 ✓');

// 截报告页（含整改方案）
await goto(BASE + '/?demo=4');
await wait(1500);
await shot('04-report.png');
// 截报告iframe内整改路线图区域
const frameUrl = await js(`document.getElementById('report-frame').src`);
await goto(frameUrl);
await wait(800);
await js(`document.querySelector('h2#price')?.scrollIntoView()`);
await wait(400);
await shot('06-price-basis-extra.png');
// 整改路线图截图（滚到建议二）
await js(`window.scrollTo(0, 1400)`); await wait(400);
await shot('09-remediation.png');
// 问题分级截图
await js(`window.scrollTo(0, 600)`); await wait(400);
await shot('10-issues.png');

// 设置页
await goto(BASE);
await js(`document.querySelector('[data-view="settings"]').click()`);
await wait(600);
await shot('11-settings.png');
const aiStatus = await js(`document.getElementById('ai-status').textContent`);
console.log('AI设置状态:', aiStatus);

// 暗色主题（相对切换：先确保 light，再切 dark）
await js(`applyTheme('light')`);
await wait(200);
await js(`document.getElementById('themeToggle').click()`);
await wait(400);
const theme = await js(`document.documentElement.dataset.theme`);
if (theme!=='dark') throw new Error('主题切换失效: '+theme);
await js(`document.querySelector('[data-view="chat"]').click()`);
await wait(400);
await shot('12-dark.png');
console.log('暗色主题 ✓');

// 420px 手机
await c('Emulation.setDeviceMetricsOverride',{width:420,height:900,deviceScaleFactor:1,mobile:true});
await wait(500);
const narrow = await js(`(()=>{const d=document.documentElement;const bad=[];document.querySelectorAll('button,input,.qcard,.nav').forEach(e=>{const r=e.getBoundingClientRect();if(r.width>0&&(r.right>d.clientWidth+2||r.left<-2))bad.push(e.tagName)});return {overflowX:d.scrollWidth>d.clientWidth+1,bad:bad.slice(0,5)}})()`);
console.log('420px:', JSON.stringify(narrow));
if (narrow.overflowX||narrow.bad.length) throw new Error('420px破版');
await shot('05-mobile.png');
console.log('走查全部通过');
child.kill();process.exit(0);