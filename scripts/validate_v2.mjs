// 校验 34 单拆包产物完整性
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const orders = JSON.parse(fs.readFileSync(path.join(ROOT, '.tmp_manual/orders.json'), 'utf8'));
const NEED = ['acceptance.md', 'PROMPT_main.md', 'PROMPT_negative.md', 'PROMPT_qoder.md', 'DESIGN_SPEC.md', 'API_PLAN.md', 'TEST_PLAN.md', 'redcheck.mjs'];
const problems = [];
const stats = { rows: 0, reds: 0, redGuardOk: 0, redNegOk: 0, portOk: 0, designOk: 0, redcheckRuns: 0, styleIds: new Set() };

for (const o of orders) {
  const no = o.no;
  const dir = path.join(ROOT, 'orders', no);
  if (!fs.existsSync(dir)) { problems.push(`${no}: 缺文件夹`); continue; }
  for (const f of NEED) if (!fs.existsSync(path.join(dir, f))) problems.push(`${no}: 缺 ${f}`);

  const acc = fs.readFileSync(path.join(dir, 'acceptance.md'), 'utf8');
  const rows = o.table.map((r) => Number(r.split('|')[1].trim()));
  const sum = rows.reduce((a, b) => a + b, 0);
  stats.rows += rows.length;
  if (sum !== 100) problems.push(`${no}: 验收分合计 ${sum} ≠ 100`);
  // 验收条逐条出现在 acceptance
  for (const r of o.table) {
    const std = r.split('|')[0].trim();
    if (!acc.includes(std)) problems.push(`${no}: acceptance 缺验收条「${std.slice(0, 20)}」`);
  }

  const neg = fs.readFileSync(path.join(dir, 'PROMPT_negative.md'), 'utf8');
  const q = fs.readFileSync(path.join(dir, 'PROMPT_qoder.md'), 'utf8');
  stats.reds += o.redlines.length;
  for (const r of o.redlines) {
    if (neg.includes(r)) stats.redNegOk++; else problems.push(`${no}: 反面提示缺红线「${r}」`);
    if (!q.includes(r)) problems.push(`${no}: PROMPT_qoder 缺红线「${r}」`);
  }
  // guard 覆盖
  const guards = [...acc.matchAll(/怎么保证：(.*)/g)].map((m) => m[1]);
  if (guards.length !== o.redlines.length) problems.push(`${no}: guard 数 ${guards.length} ≠ 红线数 ${o.redlines.length}`);
  for (const g of guards) { if (/实现层做成硬约束/.test(g)) problems.push(`${no}: guard 兜底未消`); else stats.redGuardOk++; }

  // design spec 完整性
  const ds = fs.readFileSync(path.join(dir, 'DESIGN_SPEC.md'), 'utf8');
  if (!/^# #\d\d .* 设计规格/m.test(ds)) problems.push(`${no}: DESIGN_SPEC 标题异常`);
  if (!/## 1\. 风格定位/.test(ds) || !/## 4\. 功能升级/.test(ds)) problems.push(`${no}: DESIGN_SPEC 缺节`);
  const sid = ds.match(/风格 id：`([a-z0-9-]+)`/);
  if (sid) { stats.styleIds.add(sid[1]); stats.designOk++; } else problems.push(`${no}: DESIGN_SPEC 缺风格 id`);

  // 部署口径
  if (Number(no) <= 10) {
    if (!/本地离线/.test(acc) || !/禁止.*外网|不接任何云端/.test(fs.readFileSync(path.join(dir, 'API_PLAN.md'), 'utf8'))) problems.push(`${no}: 本地线口径缺失`);
    if (/线上可访问链接/.test(acc)) problems.push(`${no}: 本地线误标线上`);
  } else {
    if (!/PORT/.test(q) || !/0\.0\.0\.0/.test(q)) problems.push(`${no}: 缺 PORT/0.0.0.0 发布要求`);
    else stats.portOk++;
    const ap = fs.readFileSync(path.join(dir, 'API_PLAN.md'), 'utf8');
    if (!/LLM_API_KEY/.test(ap) || !/降级/.test(ap)) problems.push(`${no}: API_PLAN 缺降级/Key 规约`);
  }

  // redcheck 语法 + 演练（空 code → 无错退出）
  try {
    const out = execFileSync(process.execPath, [path.join(dir, 'redcheck.mjs')], { cwd: dir, encoding: 'utf8' });
    stats.redcheckRuns++;
    if (!/redcheck #/.test(out)) problems.push(`${no}: redcheck 输出异常`);
  } catch (e) {
    problems.push(`${no}: redcheck 运行失败 ${String(e.message).split('\n')[0]}`);
  }
  // 每次生成后不得残留旧文件名
  for (const old of ['PROMPT_dsh.md', 'PROMPT_fix.md', 'PROMPT_workbuddy.md']) {
    if (fs.existsSync(path.join(dir, old))) problems.push(`${no}: 残留旧文件 ${old}`);
  }
}

// 风格去重统计
const styleCount = {};
for (const o of orders) {
  const ds = fs.readFileSync(path.join(ROOT, 'orders', o.no, 'DESIGN_SPEC.md'), 'utf8');
  const sid = (ds.match(/风格 id：`([a-z0-9-]+)`/) || [])[1];
  styleCount[sid] = (styleCount[sid] || 0) + 1;
}
console.log('验收条总数:', stats.rows, '红线总数:', stats.reds);
console.log('反面提示覆盖红线:', stats.redNegOk + '/' + stats.reds, ' guard 覆盖:', stats.redGuardOk + '/' + stats.reds);
console.log('DESIGN_SPEC 合规:', stats.designOk + '/34', ' 风格去重数:', stats.styleIds.size);
console.log('线上 PORT/0.0.0.0 合规:', stats.portOk + '/24');
console.log('redcheck 可运行:', stats.redcheckRuns + '/34');
console.log('风格使用分布:', JSON.stringify(styleCount));
console.log(problems.length ? '\n问题 ' + problems.length + ' 条:\n' + problems.join('\n') : '\n✅ 全部校验通过');
process.exitCode = problems.length ? 1 : 0;