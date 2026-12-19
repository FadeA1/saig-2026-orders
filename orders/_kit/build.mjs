// 把共享 kit 打包进每一单的 code/lib/kit.mjs 或 code/backend/lib/kit.mjs（两种目录形态都支持），
// 让每个 code/ 目录自包含（可单独部署/打包/提交）。
// 用法：node orders/_kit/build.mjs  （可反复运行）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const ORDERS = path.resolve(KIT, '..');
const src = fs.readFileSync(path.join(KIT, 'server.mjs'), 'utf8').replace(/^\/\/ SAIG 订单共享 HTTP 小框架[^\n]*\n/, '// SAIG 共享 kit（由 orders/_kit/build.mjs 生成，勿手改）\n');

// 第 18 单红线「账目数据不外发」：kit 里若出现网关地址字面量会触发外网 URL 扫描，故该单单独剔除（#18 也用不到在线模型）
const stripGateway = (t) => t.replace(/https:\/\/[a-z0-9.-]*markyin\.com\/v1/g, 'http://127.0.0.1:1/v1');
const src18 = stripGateway(src);
// 有「不得出现外网地址」红线的单（#18/#20/#22）统一剔除网关字面量；在线模式需同时设 LLM_BASE_URL + LLM_API_KEY
const STRIP = new Set(['18', '20', '22']);
let n = 0;
for (const d of fs.readdirSync(ORDERS, { withFileTypes: true })) {
  if (!d.isDirectory() || !/^\d\d$/.test(d.name)) continue;
  const code = path.join(ORDERS, d.name, 'code');
  // 新形态（frontend/ + backend/）优先：lib 在 backend/lib，server 在 backend/server.mjs
  const layout = fs.existsSync(path.join(code, 'backend', 'lib'))
    ? { lib: path.join(code, 'backend', 'lib'), sv: path.join(code, 'backend', 'server.mjs'), upd: /from '\.\.\/lib\/kit\.mjs'/g }
    : { lib: path.join(code, 'lib'), sv: path.join(code, 'server.mjs'), upd: /from '\.\/lib\/kit\.mjs'/g };
  if (!fs.existsSync(layout.lib)) continue;
  fs.writeFileSync(path.join(layout.lib, 'kit.mjs'), (STRIP.has(d.name) ? src18 : src), 'utf8');
  for (const f of fs.readdirSync(layout.lib)) {
    if (!f.endsWith('.mjs') || f === 'kit.mjs') continue;
    const p = path.join(layout.lib, f);
    let s = fs.readFileSync(p, 'utf8');
    const t = s.replace(/from '\.\.\/\.\.\/\.\.\/_kit\/server\.mjs'/g, "from './kit.mjs'").replace(/from '\.\.\/\.\.\/_kit\/server\.mjs'/g, "from './kit.mjs'");
    if (t !== s) fs.writeFileSync(p, t, 'utf8');
  }
  if (fs.existsSync(layout.sv)) {
    const s = fs.readFileSync(layout.sv, 'utf8');
    const t = s.replace(/from '\.\.\/\.\.\/\.\.\/_kit\/server\.mjs'/g, "from './lib/kit.mjs'").replace(/from '\.\.\/\.\.\/_kit\/server\.mjs'/g, "from './lib/kit.mjs'");
    if (t !== s) fs.writeFileSync(layout.sv, t, 'utf8');
  }
  n++;
}
console.log(`kit 同步到 ${n} 单`);