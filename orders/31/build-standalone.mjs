// 生成「单文件离线演示台」standalone.html。
// 把已验收的诊断引擎、3 份样例报告、5 张关键截图与前端逻辑全部内嵌到一个 HTML 里：
// 双击即可打开，不需要 Node、不需要网络、不需要端口。用法：node build-standalone.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const write = (p, s) => fs.writeFileSync(path.join(ROOT, p), s, 'utf8');

// ---- 1. 打包确定性引擎（与服务端 / 样例报告用的是同一份源码） ----
const MODULES = ['lib/questions.mjs', 'lib/pricing.mjs', 'lib/diagnose.mjs', 'lib/report.mjs', 'lib/cases.mjs'];
const strip = (src) => src
  .replace(/^\s*import\s+[^;]*;\s*$/gm, '')
  .replace(/^export\s+(const|let|function|class)\s/gm, '$1 ');
const engine = MODULES.map((m) => '// ==== ' + m + ' ====\n' + strip(read(m))).join('\n');
const engineJs = '(function(){\n' + engine + '\n' +
  'window.ENGINE={QUESTIONS,QUESTION_COUNT,labelOf,emptyAnswers,complete,CASES,diagnose,renderMarkdown,renderHtml,benefitHits,INCLUDED,EXCLUDED,ROLE_RATES,money,range,quote,workdays};\n})();';

// ---- 2. 内嵌 3 份样例报告（直接取已交付文件，保证逐字一致） ----
const CASE_META = [
  { id: 'case-01', reportId: 'DX-0001', company: '江岸里·老街卤味（虚构）', note: '虚构企业，仅用于演示；由同一诊断引擎按预置答案生成' },
  { id: 'case-02', reportId: 'DX-0002', company: '汉正机械配件厂（虚构）', note: '虚构企业，仅用于演示；由同一诊断引擎按预置答案生成' },
  { id: 'case-03', reportId: 'DX-0003', company: '邻里修·社区维修服务（虚构）', note: '虚构企业，仅用于演示；由同一诊断引擎按预置答案生成' }
];
const samples = CASE_META.map((c) => ({
  ...c, md: read('reports/' + c.reportId + '.md'), html: read('reports/' + c.reportId + '.html')
}));

// ---- 3. 内嵌 5 张关键截图（base64，保证单文件自包含） ----
const SHOT_FILES = [
  ['01-chat-start.png', '对话开始：8 个问题逐题追问，侧栏实时显示用时与进度。'],
  ['02-chat-in-progress.png', '对话进行中：已答题目逐条留痕，答案可复核。'],
  ['03-ready-to-generate.png', '8 题问完：显示「可以出报告了」，一键生成。'],
  ['04-report.png', '诊断报告：现状、3 个可落地建议、工期与价格总表、假设与边界、下一步。'],
  ['05-sample-reports.png', '3 份样例报告：3 家虚构企业，同一引擎同一格式，可查看与下载。']
];
const shots = SHOT_FILES.map(([f, caption]) => ({
  file: f, caption, data: fs.readFileSync(path.join(ROOT, 'screenshots', f)).toString('base64')
}));

// ---- 4. 内联样式 ----
const EXTRA_CSS = `
/* offline standalone additions */
.topbar .acts{margin-left:auto}
.shot-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(390px,1fr));gap:20px;margin-top:8px}
.shot{margin:0;background:var(--card);border:1px solid var(--line);border-top:2px solid var(--ink);padding:14px}
.shot-no{font-family:ui-monospace,Consolas,monospace;font-size:10px;letter-spacing:.12em;color:var(--accent);margin-bottom:9px}
.shot img{display:block;width:100%;border:1px solid var(--line);cursor:zoom-in}
.shot figcaption{font-size:12px;color:var(--mute);line-height:1.6;margin-top:9px}
.score{width:100%;border-collapse:collapse;font-size:13px;margin:0 0 22px}
.score th,.score td{border:1px solid var(--line);padding:7px 10px;text-align:left}
.score th{background:var(--soft)}
.score td.num{font-family:ui-monospace,Consolas,monospace;text-align:right}
#lightbox{position:fixed;inset:0;background:rgba(28,26,23,.94);display:flex;align-items:center;justify-content:center;z-index:99;padding:26px;cursor:zoom-out}
#lightbox img{max-width:100%;max-height:100%;border:1px solid var(--line);background:#fff}
@media(max-width:900px){.shot-grid{grid-template-columns:1fr}}
`;

// ---- 5. 复用已验收的页面骨架，做替换 ----
let html = read('public/index.html');
const rep = (from, to) => {
  if (!html.includes(from)) throw new Error('骨架未找到：' + from.slice(0, 60));
  html = html.replace(from, to);
};
rep('<title>企业 AI 转型快速诊断 · 订单 #31</title>', '<title>企业 AI 转型快速诊断 · 离线演示 · 订单 #31</title>');
rep('<link rel="stylesheet" href="/styles.css">', '<style>\n' + read('public/styles.css') + '\n' + EXTRA_CSS + '\n</style>');
rep('<div class="brand-s">ORDER #31 · 数命SPU社区</div>', '<div class="brand-s">ORDER #31 · 离线演示版 · 数命SPU社区</div>');
rep('<button class="nav" data-view="cases">03 样例报告</button>',
  '<button class="nav" data-view="cases">03 样例报告</button>\n      <button class="nav" data-view="shots">04 关键截图</button>');
rep('<div class="side-foot">离线运行 · 零依赖 Node<br>数据只在本机内存</div>',
  '<div class="side-foot">单文件离线 · 双击即用<br>无需 Node / 无需联网 / 无需端口</div>');
rep('<div class="progress"><span id="pbar"></span></div>',
  '<div class="acts"><button id="btn-demo" class="btn primary">5 分钟演示</button> <button id="btn-reset" class="btn">重开一单</button></div>\n        <div class="progress"><span id="pbar"></span></div>');
rep('<iframe id="report-frame" class="frame" title="诊断报告"></iframe>',
  '<span id="report-frame-label" class="hidden"></span>\n      <iframe id="report-frame" class="frame" title="诊断报告"></iframe>');

const SHOTS_SECTION = `    <section id="view-shots" class="view hidden">
      <div class="topbar">
        <div>
          <div class="eyebrow">EVIDENCE / 关键截图</div>
          <h1>5 张关键截图与验收对照</h1>
        </div>
      </div>
      <p class="lead">以下截图由本机浏览器对真实界面抓取并内嵌在本文件中，点击可放大。另附一张价格依据长图于 screenshots/06-price-basis-extra.png。</p>
      <table class="score">
        <tr><th>验收标准</th><th style="text-align:right">分值</th><th>对应证据</th></tr>
        <tr><td>20 分钟内出报告</td><td class="num">30</td><td>侧栏真实计时；规则引擎即时生成，报告头部写明诊断用时</td></tr>
        <tr><td>建议具体可落地</td><td class="num">35</td><td>报告第二章：每条建议含输入、流程、输出、触发、依赖、验收用例、边界</td></tr>
        <tr><td>价格区间有依据</td><td class="num">15</td><td>报告第三章：角色人天 × 日单价区间逐项列明，可复算；附加长图</td></tr>
        <tr><td>说明完整</td><td class="num">20</td><td>报告五章 + README + 演示脚本 + 验收勾选单 + 一键自检</td></tr>
      </table>
      <div id="shot-list" class="shot-grid"></div>
    </section>

`;
rep('  </main>', SHOTS_SECTION + '  </main>');

// 注意：必须先替换 </body>。内嵌的报告引擎与样例报告字符串里也含 </body>，
// 若先插入脚本，首次匹配会命中脚本内部的字符串字面量，破坏 JS。
rep('</body>', '<div id="lightbox" class="hidden"><img id="lightbox-img" alt="放大查看"></div>\n</body>');

const jsonScript = (id, obj) => '<script type="application/json" id="' + id + '">' +
  JSON.stringify(obj).replace(/<\//g, '<\\/') + '</script>';
rep('<script src="/app.js"></script>',
  '<script>\n' + engineJs + '\n</script>\n' +
  jsonScript('sample-data', samples) + '\n' +
  jsonScript('shot-data', shots) + '\n' +
  '<script>\n' + read('public/offline-app.js') + '\n</script>');

write('standalone.html', html);
console.log('生成 standalone.html');
console.log('  大小：' + (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2) + ' MB');
console.log('  内嵌：诊断引擎 / ' + samples.length + ' 份样例报告 / ' + shots.length + ' 张关键截图 / 前端逻辑');
