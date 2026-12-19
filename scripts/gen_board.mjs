// 生成进度看板 orders/进度看板.md
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './design_map.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const orders = JSON.parse(fs.readFileSync(path.join(ROOT, '.tmp_manual/orders.json'), 'utf8'));
const PLAN = {
  '01': '暂缓', '02': '暂缓', '03': '暂缓', '04': '暂缓', '05': '暂缓', '06': '暂缓', '07': '暂缓', '08': '暂缓', '09': '暂缓', '10': '暂缓',
  '11': '国际版', '12': '国内版', '13': '国内版', '14': '国内版', '15': '国内版', '16': '国内版', '17': '国际版', '18': '国际版', '19': '国内版',
  '20': '国内版', '21': '国际版', '22': '国际版', '23': '国际版', '24': '国内版', '25': '国内版', '26': '国际版', '27': '国内版', '28': '国内版',
  '29': '国内版', '30': '国际版', '31': '国际版', '32': '国际版', '33': '国内版', '34': '国际版',
};

let out = '# 34 单进度看板（截至 2026-12-19 05:00）\n\n';
out += '- 拆包：**34/34 ✅**（每单 8 文件，见 `orders/00_总索引.md`）\n';
out += '- 负责：国际版 11 单 · 国内版 13 单 · 暂缓 10 单（公安视觉本地线）\n';
out += '- 状态列：拆包 / 写码 / 验证 / 回修 / 收尾 / 链接（线上单填 shareLink）\n\n';
out += '| 单 | 题目 | 难度 | 负责 | 风格 | 部署 | 拆包 | 写码 | 验证 | 回修 | 收尾 | 线上链接 |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
for (const x of orders) {
  const m = x.meta.match(/难度：(.) · (\d+) 分/);
  const local = Number(x.no) <= 10;
  out += `| #${x.no} | ${x.title} | ${m[1]} · ${m[2]} | ${PLAN[x.no]} | ${DESIGN[x.no].style.id} | ${local ? '本地' : '线上'} | ✅ | ⬜ | ⬜ | ⬜ | ⬜ | ${local ? '—' : '⬜'} |\n`;
}
out += `\n## 更新规则\n\n`;
out += `- 写码完成：Qoder 在 \`acceptance.md\` 顶部「② 完成」填行 → 看板把该单「写码」改 ✅\n`;
out += `- 验证完成：dsh 出 \`selftest/run.log\` + \`REDTEAM.md\` → 「验证」✅\n`;
out += `- 回修完成：失败项清零 → 「回修」✅\n`;
out += `- 收尾完成：5 张截图 + README + 自查全勾 → 「收尾」✅\n`;
out += `- 线上单：发布成功后把返回的 \`shareLink\` 原样填进「线上链接」列（不要自己拼 URL）\n\n`;
out += `## 当前优先顺序（建议）\n\n`;
out += `1. #11 豚豚带饭（S 级底座，一套代码供 #12–#16）\n`;
out += `2. #12–#16（复制 #11 增量改）\n`;
out += `3. #27 / #25 / #29（确定性计算，最快出完整成品）\n`;
out += `4. #30 / #31 / #34（生成式页面）\n`;
out += `5. #23 / #32（史料问答，要核出处）\n`;
out += `6. #26 / #17–#22（出图/海报）\n`;
out += `7. #01–#10（暂缓，本地视觉线，有余力再做）\n\n`;
out += `## 一页命令速查\n\n`;
out += `\`\`\`bash\n`;
out += `node scripts/validate_v2.mjs        # 拆包产物校验（34 单 × 8 文件）\n`;
out += `node scripts/verify_style_cmds.mjs  # 34 个风格命令可用性\n`;
out += `cd orders/<NN> && node redcheck.mjs --strict   # 红线扫描（收尾用）\n`;
out += `cd orders/<NN>/code && node --test             # 验收测试\n`;
out += `\`\`\`\n`;
fs.writeFileSync(path.join(ROOT, 'orders/进度看板.md'), out, 'utf8');
console.log('board written');