// 帧序列录制：CDP Page.captureScreenshot 按 fps 抓帧 → 存 PNG 序列（ffmpeg 装好后合成 mp4）
// 用法：node tools/record-frames.mjs <url> <outDir> <seconds> [fps]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';

const [url, outDir, secs = '5', fps = '4'] = process.argv.slice(2);
if (!url || !outDir) { console.log('用法: node record-frames.mjs <url> <outDir> <seconds> [fps]'); process.exit(1); }
mkdirSync(outDir, { recursive: true });
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = join(os.tmpdir(), 'rec-frames-' + Date.now());
const child = spawn(exe, ['--headless=new','--no-first-run','--disable-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  `--user-data-dir=${profile}`,'--remote-debugging-pipe','--window-size=1440,900','about:blank'],
  { stdio: ['ignore','ignore','ignore','pipe','pipe'] });
const to=child.stdio[3], from=child.stdio[4];
const pending=new Map(); let id=0, buf='';
from.setEncoding('utf8');
from.on('data',c=>{const p=(buf+c).split('\0');buf=p.pop();for(const r of p){if(!r)continue;let m;try{m=JSON.parse(r)}catch{continue}if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}}});
const call=(me,pa={},s)=>new Promise((res,rej)=>{const i=++id;const t=setTimeout(()=>{pending.delete(i);rej(new Error('timeout '+me))},15000);pending.set(i,m=>{clearTimeout(t);m.error?rej(new Error(m.error.message)):res(m.result)});to.write(JSON.stringify(s?{id:i,method:me,params:pa,sessionId:s}:{id:i,method:me,params:pa})+'\0')});
await call('Browser.getVersion');
const ct=await call('Target.createTarget',{url:'about:blank'});
const att=await call('Target.attachToTarget',{targetId:ct.targetId,flatten:true});
const sid=att.sessionId;
const c=(m,p={})=>call(m,p,sid);
await c('Page.enable'); await c('Runtime.enable');
await c('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
await c('Page.navigate',{url});
await new Promise(r=>setTimeout(r,2500));
const interval = 1000 / Number(fps);
const total = Math.round(Number(secs) * Number(fps));
console.log(`录制 ${secs}s @ ${fps}fps → ${total} 帧 → ${outDir}`);
let n = 0;
const t0 = Date.now();
for (let i = 0; i < total; i++) {
  const target = t0 + i * interval;
  const wait = target - Date.now();
  if (wait > 0) await new Promise(r=>setTimeout(r, wait));
  const { data } = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  writeFileSync(join(outDir, `f${String(i).padStart(5,'0')}.jpg`), Buffer.from(data, 'base64'));
  n++;
}
console.log(`完成：${n} 帧，耗时 ${((Date.now()-t0)/1000).toFixed(1)}s`);
child.kill(); process.exit(0);
