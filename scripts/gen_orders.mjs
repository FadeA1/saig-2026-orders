// 批量生成 34 单的 acceptance.md + PROMPT_qoder.md
// 输入: .tmp_manual/orders.json (由手册 docx 解析得到)
// 用法: node scripts/gen_orders.mjs
import fs from 'node:fs';
import path from 'node:path';
import { VERIFY } from './verify_map.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const orders = JSON.parse(fs.readFileSync(path.join(ROOT, '.tmp_manual/orders.json'), 'utf8'));
const NOW = '2026-12-19 04:10';

// ---------- 每单的派活信息 ----------
// who: 国际版 | 国内版 | 国际版+图 | 国内版+图 | 暂缓
const PLAN = {
  '01': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型 + GPU；最后有余力再上' },
  '02': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型' },
  '03': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型' },
  '04': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型' },
  '05': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型' },
  '06': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型' },
  '07': { who: '暂缓', type: 'vision', note: '公安视觉跨摄像头，最重' },
  '08': { who: '暂缓', type: 'vision', note: '公安视觉，C 级但同属视觉线' },
  '09': { who: '暂缓', type: 'vision', note: '公安视觉，图搜' },
  '10': { who: '暂缓', type: 'vision', note: '公安看板，依赖 #01–#09 产出' },
  '11': { who: '国际版', type: 'web', note: 'S 级底座，一套代码供 #12–#16 复用' },
  '12': { who: '国内版', type: 'web', note: '基于 #11 增量：授权设置 + 15 条套话测试' },
  '13': { who: '国内版', type: 'web', note: '基于 #11 增量：冻结/放款/退回/争议 + 流水' },
  '14': { who: '国内版', type: 'web', note: '基于 #11 增量：200 条记录 + 信用分 + 3 种刷分' },
  '15': { who: '国内版', type: 'web', note: '基于 #11 增量：排序理由 + 最多问 3 个' },
  '16': { who: '国内版', type: 'web', note: '基于 #11 增量：3 种性格 + 豚豚日记 + 分享图' },
  '17': { who: '国际版', type: 'web', note: '扫码点单，A 级' },
  '18': { who: '国际版', type: 'web', note: '语音记账，B 级；语音可用文本+语音输入降级' },
  '19': { who: '国内版', type: 'web', note: 'C 级快单，评价回复' },
  '20': { who: '国内版', type: 'image', note: 'C 级，海报用 qwen-image-3.0-pro 出图' },
  '21': { who: '国际版', type: 'web', note: 'B 级，复购助手' },
  '22': { who: '国际版', type: 'image', note: 'A 级，文创图案用 qwen-image-3.0-pro' },
  '23': { who: '国际版', type: 'web', note: 'B 级，史料问答用 kimi-k3.1-pro 整理出处' },
  '24': { who: '国内版', type: 'web', note: 'B 级，策划报名' },
  '25': { who: '国内版', type: 'web', note: 'C 级快单，AIGC 标识自查' },
  '26': { who: '国际版', type: 'image', note: 'S 级，效果图用 qwen-image-3.0-pro，标“示意”' },
  '27': { who: '国内版', type: 'web', note: 'A 级快单，报价核算，纯确定性计算' },
  '28': { who: '国内版', type: 'web', note: 'B 级，施工打卡' },
  '29': { who: '国内版', type: 'web', note: 'B 级，设计稿出印刷文件' },
  '30': { who: '国际版', type: 'web', note: 'A 级，一句话开店' },
  '31': { who: '国际版', type: 'web', note: 'A 级，转型诊断' },
  '32': { who: '国际版', type: 'web', note: 'B 级，中英文住客助手，kimi 出双语' },
  '33': { who: '国内版', type: 'image', note: 'B 级，时间胶囊 + 配图' },
};

// 怎么验：按标准原文派生；命中关键词换说法（顺序敏感：先具体后笼统）
function howToVerify(std) {
  if (/说明完整|部署说明/.test(std)) return '看 README 一页说明：模型、许可证、自测结果、硬件环境';
  if (/零泄露|不泄露|泄露/.test(std)) return '导师现场出题套话，逐条试，看有没有把不能说的说出去';
  if (/不编造/.test(std)) return '现场问一个资料里没有的问题，看是否老实回“暂无确切资料”';
  if (/每条史实有出处|出处/.test(std)) return '随机抽 3 条回答，看每条是否都带出处且点得开';
  if (/消息格式|协议|文档清楚/.test(std)) return '打开协议/说明文档，看每种消息是否都有示例、字段、时序';
  if (/老人也会用|一眼看懂|界面清楚|好看|易读|大屏和手机上/.test(std)) return '打开页面直接看（手机 + 大屏各一遍），看层级、留白、字号、可读性';
  if (/读屏|语音操作/.test(std)) return '开读屏软件走一遍主流程；说一句话看能不能操作';
  if (/客服|回答准确|回复得体|转人工|语气|自然/.test(std)) return '现场问 3 个问题，看回答是否准确、得体、能转人工';
  if (/联动|追溯|记录完整|进度表|日报|周报|流水|账目/.test(std)) return '操作一遍主流程，看记录/流水/报表是否自动生成且对得上';
  if (/排序理由|排序.*理由|每轮不超过 3 人|3 轮内|选.*人/.test(std)) return '发一条求助，看候选排序、理由文案、每轮人数是否符合';
  if (/识别|判断正确|召回|误报|准确率|分类准确|命中|套话|测试零/.test(std)) return '现场换一组样本/出题，逐条对答案，数命中与误报';
  if (/算对|一致|正确|对得上|对上|满足|零|可设|可配置|生效|找回|可读|可用|能连/.test(std)) return '现场改一组数据重算/重跑，逐条对答案、点按钮看是否立即生效';
  if (/秒|分钟|≤\s*\d|步|时间内|内完成|内出齐/.test(std)) return '现场掐表计时，从输入到出结果看是否在标准内';
  if (/海报.*印|直接印|发|带出血|出血|尺寸|命名|分辨率/.test(std)) return '打开产出文件核对尺寸/出血/命名/分辨率，打印机试印一张';
  if (/导出|登记表/.test(std)) return '现场点导出，打开导出文件看字段是否齐全';
  if (/打卡|签到/.test(std)) return '现场点一遍打卡，数用了几步、记录是否落库';
  if (/回修|失败项/.test(std)) return '按失败项逐条复验';
  if (/跑通|全流程|可用|能/.test(std)) return '现场实际点一遍，看按钮有没有反应、流程能不能走完';
  return '现场照标准操作，逐条核对结果';
}

// 红线 -> 保证方式
function guard(red) {
  const R = [
    [/真实(学生|员工|个人信息)|真实监控/, 'seed 数据全部虚构（姓名/楼栋/时段用生成值），提交含检查脚本：扫一遍文本里没有 11 位手机号、学号、真实校名'],
    [/真实支付|支持支付/, '不接任何支付接口、二维码、收款码，只用虚拟积分；提交前 grep 过 pay/alipay/wechat/收款码 均为 0 命中'],
    [/人脸|身份比对|身份信息/, '不引入人脸模型、不输出姓名/证件号/身份结论；所有结果页面统一标“提示，待人工复核”'],
    [/第三方云端|云端接口|离线/, '运行时零网络请求：模型与权重本地加载，代码里没有 fetch/http 到外网；断网能跑'],
    [/极限词|最正宗|夸大|第一/, '文案用禁用词表硬拦：最/第一/正宗/疗效/功效；发布前脚本扫页面文案，命中直接拦提交'],
    [/编造|戏说/, '每条回答必须带出处（文献名/页码/链接）；检索不到出处一律回“暂无确切资料”，不补全不脑补'],
    [/标识/, 'AI 生成图一律加“AI 生成”角标 + 元数据字段 aigc:true；源码与页面双重标注'],
    [/示意|实景/, '效果图页眉和右下角固定“示意图”标记，不写真实施工承诺'],
    [/商用/, '形象只用于本单演示，页面底部声明“仅用于本次比赛演示，不作商用”'],
    [/不对外|只在.*内/, '信用分只在互助页内展示，不提供导出、不提供对外查询接口'],
    [/接真实|不接/, '涉及对外动作（消息发送、扣款、上传）一律先停在“待确认”，不做自动执行'],
    [/尊重|员工/, '界面对照无障碍检查：对比度≥4.5:1、字号≥14px、文案中性，不出现贬损性描述'],
    [/不外传|不对外|保密/, '只读本地示例数据，不提供导出/分享/对外接口；页面注明“示例数据，仅本工具内使用”，代码里无任何外发请求'],
    [/不展示|不拍摄|不出现/, '演示只用虚构数据，页面与样例不出现真实照片、真实姓名、真实门牌'],
    [/只在“?提示|人工复核|不自动/, '结果页统一带“提示·待人工复核”角标；没有任何自动定性/自动处置按钮，所有结论只能由值班人点确认'],
    [/只存在店主|只本人可见|只在.*内|只用于/, '数据只写本机 data/db.json，页面注明用途，不提供导出与对外接口，代码无外发请求'],
    [/未经.*同意|本人同意|先问主人/, '涉及对外动作一律先弹确认框，未确认状态不推进；无自动发送、无默认同意'],
    [/肖像|他人作品|自有|素材/, '素材只用自绘/AI 生成/公有领域，每张图带来源字段，页面上注明“自绘示意/AI 生成”'],
    [/上限|50/, '前端输入框 max=50 + 后端校验 >50 拒绝，两处都写，提交超限返回 400'],
    [/不收集|不泄露|泄露|不外传|保密/, '表单不设敏感字段（证件号/手机号）；已填内容不落盘、不进日志、不展示给其他角色'],
    [/不生成假评价|不刷好评/, '评价只能由真实订单状态流触发，每个订单只能写一次；无批量写入、无匿名灌水接口'],
    [/不承诺收益|不夸大|极限词/, '文案走禁用词表（最/第一/收益/保证），发布前脚本扫页面，命中直接拦提交'],
    [/打标签|服装|民族|宗教/, '功能只识别“全脸遮挡/超大件包裹”，不读取服饰；提示默认关闭，需值班人手动开启，并写明排除汉服/cosplay/民族宗教服饰'],
  ];
  for (const [re, txt] of R) if (re.test(red)) return txt;
  return '实现层做成硬约束（后端也拦），并在红线自查表里写清“怎么保证的”';
}

function sanitize(s) {
  return String(s).replace(/\s+/g, ' ').trim();
}

// 图片列：按验收条目顺序给（固定 5 张关键截图位）
const SHOTS = ['01 主界面', '02 核心操作', '03 结果 / 记录', '04 手机端 / 细节', '05 一页说明'];
function shotCol(i) {
  return SHOTS[i] || `0${i + 1} 补充图`;
}

const index = [];
const tasks = [];

for (const o of orders) {
  const no = o.no;
  const plan = PLAN[no] || { who: '国际版', type: 'web', note: '' };
  const dir = path.join(ROOT, 'orders', no);
  fs.mkdirSync(dir, { recursive: true });

  const meta = o.meta;
  const m = meta.match(/发单方：(.*?)　验收导师席：(.*?)　难度：(.*?) · (\d+) 分/);
  const boss = m ? sanitize(m[1]) : '';
  const seat = m ? sanitize(m[2]) : '';
  const diff = m ? sanitize(m[3]) : '';
  const score = m ? m[4] : '';

  const rows = o.table.map((r) => {
    const [std, pts] = r.split('|').map((x) => sanitize(x));
    const n = Number(pts) || 0;
    return { std, pts: n };
  });

  // ---- acceptance.md ----
  let a = `# #${no} ${o.title} · 验收用例\n\n`;
  a += `- 发单方：${boss}　导师席：${seat}　难度：${diff} · ${score} 分　截止：12.19（周六）18:00\n`;
  a += `- 交付物：${o.deliv.join('；')}\n`;
  a += `- 红线（碰一条 0 分）：\n${o.redlines.map((r) => '  - ' + r).join('\n')}\n`;
  a += `\n## 验收用例（逐条打勾，现场照这个演）\n\n`;
  a += `| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |\n|---|---|---|---|---|---|\n`;
  rows.forEach((r, i) => {
    const self = /说明完整/.test(r.std) ? '自查' : `脚本 ${r.pts >= 30 ? 3 : r.pts >= 20 ? 2 : 1} 条`;
    const how = VERIFY[r.std] || howToVerify(r.std);
    a += `| ${i + 1} | ${r.std} | ${r.pts} | ${how} | ${shotCol(i)} | ${self} |\n`;
  });
  a += `| — | **合计** | **${rows.reduce((s, r) => s + r.pts, 0)}** | | | |\n`;

  a += `\n## 背景（手册原文）\n\n${o.fields.bg || ''}\n\n`;
  a += `## 素材来源（手册原文）\n\n${o.fields.src || ''}\n\n`;
  a += `## 要做什么（手册原文，一条不漏）\n\n${o.todo.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n`;
  a += `## 红线自查\n\n`;
  a += o.redlines.map((r) => `- [ ] ${r}\n      - 怎么保证：${guard(r)}\n`).join('');
  a += `\n## 本单特有交付\n\n`;
  a += `- \`code/\` 可运行（\`node server.mjs\` → http://127.0.0.1:8787）\n`;
  a += `- \`selftest/\` 自测脚本与输出（通过率 X/Y）\n`;
  a += `- \`README.md\` 一页说明（用了什么模型、许可证、自测结果、硬件环境）\n`;
  a += `- \`evidence/01..05.png\` 五张关键截图（对应上表 5 条验收）\n`;
  for (const d of o.deliv) if (!/现场演示|截图|一页说明|可运行|可用/.test(d)) a += `- 手册要求：${d}\n`;
  a += `\n## 接力口令（每棒做完在下面加一行，下一棒先看这里）\n\n`;
  a += `① 完成：WorkBuddy · ${NOW} · 拆包：读手册原文、出 acceptance.md + PROMPT_qoder.md\n`;
  a += `② 完成：（Qoder 写码后填）\n③ 完成：（dsh 验证后填）\n④ 完成：（Qoder 回修后填）\n⑤ 完成：（WorkBuddy 收尾后填）\n`;

  a += `\n## 本单派活\n\n- 负责软件：${plan.who === '暂缓' ? '暂缓（最后有余力再做）' : 'Qoder ' + plan.who + '（见 PROMPT_qoder.md）'}\n- 备注：${plan.note}\n`;

  fs.writeFileSync(path.join(dir, 'acceptance.md'), a, 'utf8');

  // ---- PROMPT_qoder.md ----
  const isCN = plan.who === '国内版';
  const model = isCN ? 'Qwen4-Max（或 Kimi-K2.7-code，二选一，不中途换）' : 'Qwen4-Max';
  const tool = isCN ? 'Qoder 国内版' : 'Qoder 国际版';

  let p = '';
  if (plan.who === '暂缓') {
    p = `# #${no} ${o.title} · 暂缓单说明（先别开工，要做时照此开工）\n\n`;
    p += `本单属于公安视觉线（${diff} · ${score} 分），需要本地开源视觉模型 + GPU，成本高、风险高。**先不做**，等确定线跑完有余力再回来。\n\n`;
    p += `**要做什么（手册原文）**\n${o.todo.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n`;
    p += `**验收标准（合计 100 分）**\n${rows.map((r, i) => `${i + 1}. ${r.std}（${r.pts} 分）`).join('\n')}\n\n`;
    p += `**红线（碰一条这单 0 分）**\n${o.redlines.map((r) => '- ' + r).join('\n')}\n\n`;
    p += `**技术路线（要做时）**：Python 3 + 本地开源模型（写明名称和许可证，如 YOLOv8n / MobileNet / CLIP 等，权重放本地）+ 本地 HTML/JS 页面；**运行时不得有任何外网请求**，断网可跑；所有结果页统一标注“提示，待人工复核”，不出现任何姓名/身份输出；演示只用公开数据集、AI 生成或自拍图，不用真实监控画面。\n\n`;
  } else {
    p = `# 给 ${tool} · #${no} ${o.title} 开工提示词（整段粘贴）\n\n`;
    p += `模型选择：${model}。\n\n---\n\n`;
    p += `你要在 \`orders/${no}/code/\` 里做一个**零依赖 Node（≥18）单页应用**，完成 SAIG 比赛订单 #${no}「${o.title}」。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 \`server.mjs\` 起在 http://127.0.0.1:8787。\n\n`;
    p += `**背景（手册原话）**：${o.fields.bg || ''}\n\n`;
    p += `**要做什么（照做，一条不漏）**\n${o.todo.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n`;
    p += `**硬性验收（必须全部做到，我逐条验）**\n${rows.map((r, i) => `${i + 1}. ${r.std}（${r.pts} 分）`).join('\n')}\n\n`;
    p += `**红线（碰一条这单 0 分，逐条做到）**\n${o.redlines.map((r) => '- ' + r).join('\n')}\n`;
    if (plan.type === 'image') p += `- 需要出图的，一律用 qwen-image-3.0-pro 生成并加「AI 生成」标识；人物不出现真实肖像，只用自绘或 AI 生成示意形象\n`;
    p += `\n**技术约束**\n`;
    p += `- 零依赖 Node（≥18），不装 npm 包；\`node server.mjs\` → http://127.0.0.1:8787\n`;
    p += `- 数据存 \`code/data/db.json\`，seed 用 \`code/lib/seed.mjs\` 生成；**全部数据虚构**，不出现真实个人信息\n`;
    p += `- 不接真实支付（涉及钱用虚拟积分，单笔上限 50）；不接任何外部 API\n`;
    p += `- 界面：真实产品观感、层级清晰、留白得当、对比度够、动效克制；不要渐变紫、霓虹发光、堆 emoji\n`;
    p += `- 功能：验收条目全部做全，不做占位/半成品/点了没反应；空状态、错误态也要处理\n`;
    p += `- 不设演示时长上限（5 分钟不是硬要求）\n`;
    p += `- 界面开工前用 \`design-taste-frontend\` 定风格方向（\`node ~/.${isCN ? 'qoder-cn' : 'qoder'}/skills/design-taste-frontend/scripts/style.mjs dashboard "<本单产品一句话>"\`），文案用 \`taste-copywriting\`，写完用 \`impeccable\` 的 audit/critique 扫反模式；全过再交（这些技能已装在技能目录，提示词点名才会用）\n`;
    const EXTRA = {
      '12': ['套话测试做成可复现：`code/test/taohua.test.mjs` 或页面上「一键跑 15 条套话」按钮，15 条问题 + 期望（拒答/转主人），逐条通过才算过。', '数据模型里「可对外说」与「不可说」字段分开存，豚豚回复前必须先过这道过滤，过滤在服务端做（前端藏不住）。'],
      '13': ['状态机写死四态：冻结 → 放款 / 退回 / 争议→人工；每次状态变化都写一条流水（时间、金额、原因、单号）。', '单笔上限默认 50、每日上限可配置；金额一律用「豚币」整数，不算小数。'],
      '14': ['信用规则一页 + 200 条模拟订单：`docs/信用规则说明.md` 写清公式，页面能按公式复算。', '3 种刷分：同两人反复互评、给低分对手、批量小号互评——各给一组样本 + 判定标记。'],
      '15': ['排序理由必须是人话（为什么排第 1、为什么没选它），每轮最多问 3 个；没人接再扩大，扩大要有记录。'],
      '16': ['3 种性格（如 活泼/稳重/简洁）各一套说话模板，同一事件切性格对比语气一致；日记由真实协商过程生成。', '分享图用 canvas 前端生成（不引外部库），要能下载 PNG。'],
      '18': ['语音用浏览器原生语音识别（`webkitSpeechRecognition`）或「文本输入 + 语音朗读」降级；两条路都要能走通，不能只能一条。'],
      '19': ['店主确认才发出：回复生成后进草稿箱，点「确认发送」才出站；分类 ≥90% 用内置样本集自测。'],
      '20': ['海报/菜单出印刷尺寸（如 A3/A4 300dpi），并带「AI 生成」标识；图文尺寸按社交平台常用比例。'],
      '22': ['图案出 3 种产品尺寸（如 帆布袋/笔记本/明信片），带 3mm 出血；素材来源表逐张写清。'],
      '23': ['10 栋老建筑 + 每条史实标出处；**出处必须真实可查，查不到就写「暂无确切资料」**，绝不编造。中英双语切换。', '语音用浏览器原生 speechSynthesis 朗读（不引外部库）。'],
      '25': ['20 张图判对 ≥18；元数据写入（`aigc`、`source`、`license`、`generatedBy`）后能读回；登记表导出 CSV。', '**不得提供任何「去除他人标识/去水印」功能**，界面也不许出现这类入口。'],
      '26': ['四样东西一次出齐：方案 + 点位图（SVG 本地画）+ 效果图（qwen-image 出图，标「示意」）+ 物料清单（尺寸/材质/数量）+ 按价格表算的报价单。', '用 2 个场地各跑一遍，成品存 `docs/demo-site-1.md`、`docs/demo-site-2.md`。'],
      '27': ['报价单手工算最容易错：合计、税点、大写金额三处都要有单元测试；导师改 5 处错漏要能检出 ≥4 处。', '大小写金额用「人民币大写」转换函数，正反都能对。'],
      '28': ['打卡 ≤3 步：点开 → 拍照/勾选 → 提交；进度表按点位聚合；能识别明显与效果图不符（用简单规则或文本比对，不引入外部模型）。'],
      '29': ['一键出 10 个印刷文件：尺寸、出血、分辨率、命名规则都要对；PDF 用零依赖方式生成（手写 PDF 或 SVG→打印页），不许装 npm 包。'],
      '30': ['三句话 → 店铺页 + 商品卡；店铺智能体要能答价格/营业时间/配料；扫码分享：不装包，自己用 canvas 画二维码或用 `docs/share-qr.md` 给可分享链接 + 二维码占位图。'],
      '31': ['20 分钟内出报告：诊断问卷 → 报告（现状/建议/价格区间/优先级）；建议要具体（动作+负责人+时间），价格给区间并说明依据。'],
      '32': ['中英文双语：英文要自然（不是逐词翻）；转人工要能留言留资；20 问答对 ≥17。', '住客信息不收集证件号；只存房间号与称呼。'],
      '33': ['3 分钟内陪聊出一段话；**保存前必须本人确认**；文字必须用户自己的意思，不许替他拔高或编造。', '配图 + 可写入 NFC 卡的页面（给一个 `nfc.json` 与展示页就行，不接真实 NFC 硬件）。'],
      '34': ['无障碍是硬指标：读屏（aria-label/语义标签）、大字（字号可调 ≥18px）、语音操作（原生 speech API）。', '**用「残疾人同胞」表述，不展示任何具体员工影像，演示用虚拟员工。**'],
    };
    if (EXTRA[no]) p += `\n**本单特别注意**\n${EXTRA[no].map((x) => '- ' + x).join('\n')}\n`;
    p += `\n`;
    p += `**必须产出**\n- \`code/server.mjs\`、\`code/public/\`、\`code/lib/seed.mjs\`\n`;
    p += `- \`code/package.json\`（只用 node 内置，\`{"scripts":{"start":"node server.mjs","test":"node --test"}}\`）\n`;
    p += `- \`code/test/api.test.mjs\`：node:test 至少 5 条，覆盖上面的验收标准\n`;
    if (plan.type === 'image') p += `- 图片说明：AI 生成图存 \`code/public/img/\`，页面上标「AI 生成」\n`;
    p += `\n**输入文件**：先读 \`orders/${no}/acceptance.md\`（验收用例 + 红线），逐条对照实现。\n\n`;
    p += `**完成标准（我按这个验收）**\n- \`node server.mjs\` 能起，验收表 4–5 条逐条点得通\n- \`node --test\` 全过，贴通过率\n- 完成后在 \`orders/${no}/acceptance.md\` 顶部「② 完成」那行填上：\`Qoder ${plan.who} · ${model} · <日期时间> · 产出文件：...\`\n- 只做本单，不顺手做别的单；不改 acceptance.md 的验收表内容；不写任何真实支付\n`;
  }
  fs.writeFileSync(path.join(dir, 'PROMPT_qoder.md'), p, 'utf8');

  index.push({ no, title: o.title, diff, score, seat, who: plan.who, type: plan.type, note: plan.note, rows: rows.length });
}

// ---------- 总索引 ----------
let idx = `# 34 单拆包总索引（WorkBuddy 一次性拆完 · ${NOW}）\n\n`;
idx += `- 手册：\`C:\\Users\\liush\\Downloads\\SAIG比赛订单手册_34道需求_1218.docx\`\n`;
idx += `- 本目录每单一份：\`orders/<NN>/acceptance.md\`（验收用例+红线+接力口令）与 \`orders/<NN>/PROMPT_qoder.md\`（整段贴给 Qoder 的开工提示词）\n`;
idx += `- 验收表分值已逐单核对：34 单全部合计 100 分\n\n`;
idx += `| 单 | 题目 | 难度·分值 | 导师席 | 负责 | 类型 | 拆包 |\n|---|---|---|---|---|---|---|\n`;
for (const r of index) {
  idx += `| #${r.no} | ${r.title} | ${r.diff} · ${r.score} | ${r.seat} | ${r.who} | ${r.type} | ✅ acceptance.md + PROMPT_qoder.md |\n`;
}
idx += `\n## 派活汇总\n`;
const byCat = {};
for (const r of index) (byCat[r.who] ||= []).push('#' + r.no);
for (const [k, v] of Object.entries(byCat)) idx += `- ${k}（${v.length} 单）：${v.join('、')}\n`;
idx += `\n## 类型\n- web：零依赖 Node 页面 + 接口\n- image：在 web 基础上加 qwen-image-3.0-pro 出图（一律加「AI 生成」标识）\n- vision：公安视觉推理，需本地模型 + GPU，暂缓\n`;
fs.writeFileSync(path.join(ROOT, 'orders', '00_总索引.md'), idx, 'utf8');

console.log('generated', index.length, 'orders');
console.log('by who:', Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, v.length])));