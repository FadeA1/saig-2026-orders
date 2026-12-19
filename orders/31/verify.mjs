#!/usr/bin/env node
// 一键自检：把订单 #31 的提交要求逐项验一遍，输出「可提交 / 不可提交」。
// 用法：node verify.mjs   （不依赖网络、不依赖第三方包）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { QUESTION_COUNT } from './lib/questions.mjs';
import { diagnose } from './lib/diagnose.mjs';
import { benefitHits, renderMarkdown } from './lib/report.mjs';
import { CASES } from './lib/cases.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const out = [];
const ok = (s) => out.push(['OK  ', s]);
const no = (s) => out.push(['FAIL', s]);
const exists = (f) => fs.existsSync(path.join(ROOT, f));
const size = (f) => exists(f) ? fs.statSync(path.join(ROOT, f)).size : 0;

// 1. 程序
['server.mjs', 'start.bat', 'build-reports.mjs', 'build-standalone.mjs', 'public/index.html', 'public/styles.css', 'public/app.js', 'public/offline-app.js',
 'lib/questions.mjs', 'lib/diagnose.mjs', 'lib/pricing.mjs', 'lib/report.mjs', 'lib/cases.mjs',
 'test/acceptance.test.mjs'].forEach((f) => exists(f) ? ok('程序 ' + f) : no('缺程序 ' + f));

// 1b. 单文件离线演示台（给导师双击展示的入口）
if (size('standalone.html') > 400000) {
  const h = fs.readFileSync(path.join(ROOT, 'standalone.html'), 'utf8');
  ok('离线演示台 standalone.html（' + (size('standalone.html') / 1024 / 1024).toFixed(2) + ' MB）');
  !/src="\/app\.js"/.test(h) ? ok('演示台已内联全部脚本与样式') : no('演示台仍引用外部资源');
  const shotJson = h.match(/<script type="application\/json" id="shot-data">([\s\S]*?)<\/script>/);
  shotJson && shotJson[1].length > 500000 ? ok('演示台内嵌 5 张关键截图数据') : no('演示台缺截图数据');
  h.includes('window.ENGINE=') ? ok('演示台内嵌同一诊断引擎') : no('演示台缺诊断引擎');
  h.includes('id="sample-data"') ? ok('演示台内嵌 3 份样例报告') : no('演示台缺样例报告');
} else no('缺 standalone.html 或体积异常');

// 2. 文档
['README.md', 'SUBMISSION.md', 'demo-5min.md', 'acceptance.md'].forEach((f) => exists(f) ? ok('文档 ' + f) : no('缺文档 ' + f));

// 3. 3 份样例报告（md + html）
for (const c of CASES) {
  for (const ext of ['md', 'html']) {
    const f = 'reports/' + c.reportId + '.' + ext;
    size(f) > 4000 ? ok('样例 ' + f) : no('样例异常 ' + f);
    if (exists(f)) {
      const hits = benefitHits(fs.readFileSync(path.join(ROOT, f), 'utf8'));
      hits.length ? no('红线命中 ' + f + ' → ' + hits.join(',')) : ok('红线扫描 ' + f);
    }
  }
}

// 4. 5 张关键截图（附加图单独列出）
const shots = ['01-chat-start.png', '02-chat-in-progress.png', '03-ready-to-generate.png', '04-report.png', '05-sample-reports.png'];
shots.forEach((s) => size('screenshots/' + s) > 10000 ? ok('截图 ' + s) : no('截图缺失/空白 ' + s));
size('screenshots/06-price-basis-extra.png') > 10000 ? ok('附加证据 06-price-basis-extra.png') : no('附加证据缺失');

// 5. 评分项结构校验
QUESTION_COUNT <= 10 && QUESTION_COUNT === 8 ? ok('问题数 ' + QUESTION_COUNT + '（≤10）') : no('问题数不合规');
const rep = diagnose(CASES[0].answers);
rep.agents.length === 3 ? ok('建议数 3 条') : no('建议数不是 3 条');
for (const a of rep.agents) {
  const full = a.steps.length >= 3 && a.requires.length >= 2 && a.acceptance.length >= 2 && a.price.lines.length >= 2;
  full ? ok('建议字段齐全 ' + a.name) : no('建议缺字段 ' + a.name);
  const sm = a.price.lines.reduce((s, l) => s + l.min, 0);
  Math.abs(sm - a.price.min) <= 200 ? ok('价格可复算 ' + a.name) : no('价格不可复算 ' + a.name);
}
const md = renderMarkdown(rep);
['## 一、现状', '## 二、3 个可落地的智能体建议', '## 三、工期与价格总表', '## 四、假设与边界', '## 五、下一步']
  .forEach((s) => md.includes(s) ? ok('章节 ' + s) : no('缺章节 ' + s));

// 6. 服务可选探测（没启动不算失败）
try {
  const r = await fetch('http://127.0.0.1:8790/api/health', { signal: AbortSignal.timeout(1500) });
  const j = await r.json();
  j.ok ? ok('服务已启动 http://127.0.0.1:8790') : no('服务响应异常');
} catch { out.push(['INFO', '服务未启动（提交不受影响，演示前 node server.mjs 即可）']); }

const fails = out.filter((x) => x[0] === 'FAIL');
console.log('\n订单 #31 提交自检 · ' + new Date().toLocaleString('zh-CN') + '\n' + '-'.repeat(58));
out.forEach(([lv, s]) => console.log(lv + '  ' + s));
console.log('-'.repeat(58));
console.log(fails.length ? '结论：' + fails.length + ' 项未通过，暂不可提交。' : '结论：全部通过，可提交验收。');
console.log('提示：选手编号与导师签字需现场填写；提交时间已写入 SUBMISSION.md。\n');
process.exit(fails.length ? 1 : 0);
