// 生成 3 份样例报告（Markdown + HTML）到 reports/。
// 用法：node build-reports.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES } from './lib/cases.mjs';
import { diagnose } from './lib/diagnose.mjs';
import { renderMarkdown, renderHtml, benefitHits } from './lib/report.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'reports');
fs.mkdirSync(OUT, { recursive: true });

let bad = 0;
for (const c of CASES) {
  const t0 = new Date().toISOString();
  const rep = diagnose(c.answers);
  const t1 = new Date().toISOString();
  const meta = { reportId: c.reportId, company: c.company, caseNote: c.note, startedAt: t0, finishedAt: t1, elapsedSec: Math.max(0, Math.round((new Date(t1) - new Date(t0)) / 1000)), questionCount: 8 };
  const md = renderMarkdown(rep, meta);
  const html = renderHtml(rep, meta);
  const hits = [...benefitHits(md), ...benefitHits(html)];
  if (hits.length) { console.error('[红线] ' + c.reportId + ' 命中收益承诺词：' + hits.join(', ')); bad++; }
  fs.writeFileSync(path.join(OUT, c.reportId + '.md'), md, 'utf8');
  fs.writeFileSync(path.join(OUT, c.reportId + '.html'), html, 'utf8');
  console.log(c.reportId + '  ' + c.company);
  console.log('  建议：' + rep.agents.map((a) => a.name).join(' / '));
  console.log('  区间：' + rep.agents.map((a) => a.price.min + '–' + a.price.max).join('  '));
  console.log('  用时：' + meta.elapsedSec + ' 秒 · 红线检查 ' + (hits.length ? 'FAIL' : 'PASS'));
}
console.log('\n输出目录：' + OUT);
process.exit(bad ? 1 : 0);
