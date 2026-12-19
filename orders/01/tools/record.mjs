// #01 录制驱动：CDP 操作浏览器 + 抓帧 → opencv 合成 mp4（零额外安装）
// 用法: node tools/record.mjs <out.mp4> [fps]
// 录制内容按视频要求 7 段编排，本脚本先录「完整产品演示」段验证管线。
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import os from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const [outMp4, fpsArg] = process.argv.slice(2);
const FPS = Number(fpsArg || 5);
const framesDir = join(root, 'record-frames');
mkdirSync(framesDir, { recursive: true });
for (const f of readdirSync(framesDir)) unlinkSync(join(framesDir, f));

const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = join(os.tmpdir(), 'rec01-' + Date.now());
const child = spawn(exe, ['--headless=new','--no-first-run','--disable-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  `--user-data-dir=${profile}`,'--remote-debugging-pipe','--window-size=1440,900','about:blank'],
  { stdio: ['ignore','ignore','ignore','pipe','pipe'] });
const to=child.stdio[3], from=child.stdio[4];
const pending=new Map(); let id=0, buf='';
from.setEncoding('utf8');
from.on('data',c=>{const p=(buf+c).split('\0');buf=p.pop();for(const r of p){if(!r)continue;let m;try{m=JSON.parse(r)}catch{continue}if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}}});
const call=(me,pa={},s)=>new Promise((res,rej)=>{const i=++id;const t=setTimeout(()=>{pending.delete(i);rej(new Error('timeout '+me))},30000);pending.set(i,m=>{clearTimeout(t);m.error?rej(new Error(m.error.message)):res(m.result)});to.write(JSON.stringify(s?{id:i,method:me,params:pa,sessionId:s}:{id:i,method:me,params:pa})+'\0')});
await call('Browser.getVersion');
const ct=await call('Target.createTarget',{url:'about:blank'});
const att=await call('Target.attachToTarget',{targetId:ct.targetId,flatten:true});
const sid=att.sessionId;
const c=(m,p={})=>call(m,p,sid);
await c('Page.enable'); await c('Runtime.enable');
await c('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});

const js=async e=>{const r=await c('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error('页面错误: '+JSON.stringify(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let frameNo=0;
const shot=async()=>{const {data}=await c('Page.captureScreenshot',{format:'jpeg',quality:85});writeFileSync(join(framesDir,`f${String(frameNo++).padStart(5,'0')}.jpg`),Buffer.from(data,'base64'))};
// 持续抓帧一段时间（期间页面可被操作）
const recordFor=async(ms)=>{const n=Math.round(ms/1000*FPS);for(let i=0;i<n;i++){await shot();await wait(1000/FPS)}};

await c('Page.navigate',{url:'http://127.0.0.1:8791'});
await wait(3000);
console.log('页面标题:', await js('document.title'));

// 段：完整产品演示 —— 逐个功能操作并录制
// 1) 初始界面
await recordFor(2000);
// 2) 点样例图（高密度）触发分析
const sampleBtns = await js(`[...document.querySelectorAll('#sample-list button, #sample-list .sample, #sample-list [data-id]')].map(b=>b.textContent.trim())`);
console.log('样例按钮:', JSON.stringify(sampleBtns));
await js(`(() => { const els=[...document.querySelectorAll('#sample-list *')].filter(e=>e.textContent.includes('高密度')); if(els.length) els[els.length-1].click(); })()`);
await wait(2500); // 等推理
await recordFor(2500);
console.log('人数:', await js(`document.getElementById('head-count').textContent`), '等级:', await js(`document.getElementById('level-badge').textContent`));
// 3) 改阈值（蓝→黄 调低，看等级变化）
await js(`(() => { const t=document.getElementById('t-yellow'); t.value='0.10'; t.dispatchEvent(new Event('input',{bubbles:true})); t.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await wait(800);
await recordFor(2000);
console.log('改阈值后等级:', await js(`document.getElementById('level-badge').textContent`));
// 4) 人工复核
await js(`(() => { const r=document.getElementById('review-count'); r.value=document.getElementById('sys-count').textContent||'10'; document.getElementById('btn-review').click(); })()`);
await wait(800);
await recordFor(2000);
// 5) 趋势推演（调净流入）
await js(`(() => { const f=document.getElementById('flow'); f.value='5'; f.dispatchEvent(new Event('input',{bubbles:true})); f.dispatchEvent(new Event('change',{bubbles:true})); })()`);
await wait(800);
await recordFor(2500);
// 6) 切换样例（稀疏）对比
await js(`(() => { const els=[...document.querySelectorAll('#sample-list *')].filter(e=>e.textContent.includes('稀疏')); if(els.length) els[els.length-1].click(); })()`);
await wait(2500);
await recordFor(2500);
console.log('稀疏人数:', await js(`document.getElementById('head-count').textContent`));

console.log(`共 ${frameNo} 帧，开始合成 mp4…`);
child.kill();

// opencv 合成
const py = join(root, '.venv', 'Scripts', 'python.exe');
const script = `
import cv2, os, glob
frames = sorted(glob.glob(r'${framesDir.replace(/\\/g,'\\\\')}\\\\f*.jpg'))
if not frames:
    print('no frames'); raise SystemExit(1)
h, w = cv2.imread(frames[0]).shape[:2]
out = cv2.VideoWriter(r'${(outMp4||join(root,'demo.mp4')).replace(/\\/g,'\\\\')}', cv2.VideoWriter_fourcc(*'mp4v'), ${FPS}, (w,h))
for f in frames:
    img = cv2.imread(f)
    if img.shape[:2] != (h,w): img = cv2.resize(img,(w,h))
    out.write(img)
out.release()
print('frames:', len(frames), 'size:', os.path.getsize(r'${(outMp4||join(root,'demo.mp4')).replace(/\\/g,'\\\\')}'))
`;
const { execFileSync } = await import('node:child_process');
console.log(execFileSync(py, ['-c', script], { encoding: 'utf8' }));
process.exit(0);