// 生成单文件离线演示台 standalone.html（订单 #01）
// 内嵌样式、看板逻辑与 3 张样例图的预计算推理结果，双击即可看，无需服务。
// 用法： node build-standalone.mjs   （需先运行 tools/prerender.py）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const prerender = JSON.parse(read('reports/prerender.json'));

let html = read('public/index.html');
const rep = (from, to) => {
  if (!html.includes(from)) throw new Error('骨架未找到：' + from.slice(0, 70));
  html = html.replace(from, to);
};
rep('<title>大客流风险识别与预警 · 订单 #01</title>', '<title>大客流风险识别与预警 · 离线演示 · 订单 #01</title>');
rep('<link rel="stylesheet" href="/styles.css">', '<style>\n' + read('public/styles.css') + '\n</style>');
rep('<div class="brand-s">ORDER #01 · 江岸区公安分局 · T01 公共安全视觉 AI</div>',
  '<div class="brand-s">ORDER #01 · 离线演示版 · T01 公共安全视觉 AI · 内嵌预计算结果</div>');
rep('<label class="btn file">导入图片（导师换图测）<input id="file" type="file" accept="image/*" hidden></label>',
  '<label class="btn file">导入图片<input id="file" type="file" accept="image/*" hidden></label>');
rep('<div class="hint">只处理图片；导入的图仅发往本机 127.0.0.1，不上传任何第三方接口。</div>',
  '<div class="hint">离线演示台内嵌 3 张样例图的预计算结果，阈值、热力图、预警与趋势均可交互；导师现场换图测请运行本地程序（start.bat）。</div>');

const offline = {
  config: prerender.config,
  samples: prerender.samples.map((s) => ({ id: s.id, name: s.name, image: s.image, result: s.result }))
};
rep('<script src="/app.js"></script>',
  '<script>window.__OFFLINE__ = ' + JSON.stringify(offline).replace(/<\//g, '<\\/') + ';</script>\n' +
  '<script>\n' + read('public/app.js') + '\n</script>');

fs.writeFileSync(path.join(ROOT, 'standalone.html'), html, 'utf8');
console.log('生成 standalone.html · ' + (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2) + ' MB');
console.log('内嵌样例：' + offline.samples.map((s) => s.name + '=' + s.result.count + '人/' + s.result.level).join(' · '));
