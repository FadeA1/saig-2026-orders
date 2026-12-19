import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const files=fs.readdirSync('.').filter(f=>f.startsWith('_v_')&&f.endsWith('.svg'));
for (const f of files) {
  const svg=fs.readFileSync(f,'utf8');
  const html=`<!doctype html><html><body style="margin:0;background:#888"><div style="width:1100px">${svg.replace(/width="\d+"/,'width="1100"').replace(/height="\d+"/,'height="auto"')}</div></body></html>`;
  const h=f.replace('.svg','.html'); fs.writeFileSync(h, html);
  execFileSync(edge, ['--headless=new','--disable-gpu','--hide-scrollbars','--screenshot='+process.cwd()+'/'+f.replace('.svg','.png'),'--window-size=1100,900','file:///'+process.cwd().replace(/\\/g,'/')+'/'+h], {stdio:'ignore'});
}
console.log(files.length);
