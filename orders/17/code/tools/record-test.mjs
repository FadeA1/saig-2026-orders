// 试录 5 秒：验证 getDisplayMedia + MediaRecorder 在本机无头浏览器是否可用
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = join(os.tmpdir(), 'rec-test-' + Date.now());
const child = spawn(exe, ['--headless=new','--no-first-run','--disable-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  `--user-data-dir=${profile}`,'--remote-debugging-pipe','--auto-select-desktop-capture-source=Entire screen','about:blank'],
  { stdio: ['ignore','ignore','ignore','pipe','pipe'] });
const to=child.stdio[3], from=child.stdio[4];
const pending=new Map(); let id=0, buf='';
from.setEncoding('utf8');
from.on('data',c=>{const p=(buf+c).split('\0');buf=p.pop();for(const r of p){if(!r)continue;let m;try{m=JSON.parse(r)}catch{continue}if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}}});
const call=(me,pa={},s)=>new Promise(res=>{const i=++id;pending.set(i,res);to.write(JSON.stringify(s?{id:i,method:me,params:pa,sessionId:s}:{id:i,method:me,params:pa})+'\0')});
await call('Browser.getVersion');
const ct=await call('Target.createTarget',{url:'about:blank'});
const att=await call('Target.attachToTarget',{targetId:ct.result.targetId,flatten:true});
const sid=att.result.sessionId;
const c=(m,p={})=>call(m,p,sid);
await c('Page.enable'); await c('Runtime.enable');
await c('Page.navigate',{url:'http://127.0.0.1:8793'});
await new Promise(r=>setTimeout(r,2000));
const ev=async e=>{const r=await c('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.result?.exceptionDetails)return {err:JSON.stringify(r.result.exceptionDetails).slice(0,200)};return r.result?.result?.value};
// 检查 MediaRecorder 与 getDisplayMedia 是否存在
console.log('capabilities:', JSON.stringify(await ev(`({ mr: typeof MediaRecorder, gdm: !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia), gum: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) })`)));
// 尝试录 3 秒屏幕
const rec = await ev(`(async () => {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const chunks = [];
    const mr = new MediaRecorder(stream, { mimeType: 'video/webm' });
    mr.ondataavailable = e => chunks.push(e.data);
    mr.start();
    await new Promise(r => setTimeout(r, 3000));
    mr.stop();
    await new Promise(r => setTimeout(r, 500));
    stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, { type: 'video/webm' });
    const buf = await blob.arrayBuffer();
    return { ok: true, bytes: buf.byteLength };
  } catch (e) { return { ok: false, error: String(e) }; }
})()`);
console.log('record result:', JSON.stringify(rec));
child.kill(); process.exit(0);
