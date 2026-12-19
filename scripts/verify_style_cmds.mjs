// 验证 34 个 DESIGN_SPEC 里的 style.mjs 命令都能取到骨架（--json 干跑，不落盘）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCRIPT = 'C:/Users/liush/.dsh/skills/design-taste-frontend/scripts/style.mjs';
let ok = 0;
const bad = [];
for (let i = 1; i <= 34; i++) {
  const no = String(i).padStart(2, '0');
  const ds = fs.readFileSync(path.join(ROOT, 'orders', no, 'DESIGN_SPEC.md'), 'utf8');
  const m = ds.match(/取骨架命令（实测可用）：`node ~\/\.(?:qoder-cn|qoder|workbuddy)\/skills\/design-taste-frontend\/scripts\/style\.mjs ([^`]+)`/);
  if (!m) { bad.push(no + ' 未找到命令'); continue; }
  const args = m[1].replace(/ --start$/, '').match(/"([^"]+)"|(\S+)/g).map((s) => s.replace(/^"|"$/g, '').replace(/ --start$/, ''));
  // 重新拆：kind "brief" [--media x] --from id
  const argv = [];
  let inQ = false, cur = '';
  for (const ch of m[1]) { if (ch === '"') { inQ = !inQ; continue; } if (ch === ' ' && !inQ) { if (cur) { argv.push(cur); cur = ''; } continue; } cur += ch; }
  if (cur) argv.push(cur);
  const idxStart = argv.indexOf('--start');
  if (idxStart >= 0) argv.splice(idxStart, 1);
  argv.push('--json');
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...argv], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const j = JSON.parse(out);
    const want = argv[argv.indexOf('--from') + 1];
    if (j.picks && j.picks[0].id === want) { ok++; } else bad.push(no + ' 返回 ' + (j.picks && j.picks[0].id) + ' ≠ ' + want);
  } catch (e) { bad.push(no + ' 失败: ' + argv.join(' ')); }
}
console.log('style 命令可用:', ok + '/34');
if (bad.length) console.log('问题：\n' + bad.join('\n'));